"""Orders and upkeep from wish to shelf, on a crawl small enough to hold in memory. No network, no model."""

import threading
import time
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from commonlibrary import orders
from commonlibrary.library import Library
from commonlibrary.net import Blocked
from commonlibrary.service import create_app
from commonlibrary.storage import GB, Lock
from commonlibrary.works import Works
from fakecrawl import Crawl, Net, Reader, article, sorter

NOW, LATER = "CC-MAIN-2026-51", "CC-MAIN-2027-05"
ORIGIN = "http://127.0.0.1:8765"


def pages():
    """Two hosts of one site, a site that refuses, a site with only its robots.txt, and some ordinary web."""
    out = [(f"https://garden.test/{part}/{n}", article(f"{part.title()} {n}", n + 100 * len(part), 80 + 40 * (n % 5)), {"languages": "fra" if part == "fleurs" else "eng"})
           for part in ("roses", "fleurs") for n in range(12)]
    out += [("https://garden.test/roses/7?print=1", article("Roses 7 in print", 7), {}), ("https://garden.test/guide.pdf", b"%PDF-1.4 not really", {"mime": "application/pdf"}),
            ("https://garden.test/cut.pdf", b"%PDF-1.4 not really cut", {"mime": "application/pdf", "truncated": "length"}), ("https://garden.test/old", None, {"status": 301}),
            ("https://garden.test/robots.txt", b"User-agent: *", {"mime": "text/plain"}), ("https://blog.garden.test/hello", article("Hello from the blog", 990), {}),
            ("https://closed.test/robots.txt", b"User-agent: *\nDisallow: /", {"mime": "text/plain"})]
    out += [(f"https://guarded.test/{n}", None, {"status": 403}) for n in range(5)] + [("https://guarded.test/", article("Front door", 5000), {})]
    return out + [(f"https://site{n:03}.test/page", article(f"Page of site {n}", 2000 + n), {}) for n in range(200)]


CRAWL = Crawl(NOW, pages())
NEXT = Crawl(LATER, [("https://garden.test/roses/1", article("Roses 1", 501, 120).replace(b"</article>", b"<p>A paragraph that was added a year later, about pruning.</p></article>"), {})], stamp="20270201000000")
WISH = {"kind": "site", "site": "https://www.garden.test/", "cap": 10}


@pytest.fixture
def house(tmp_path):
    """The whole service on a data folder of its own, with a client that sees it as the room does."""
    made = []

    def make(net=None, start=True):
        (tmp_path / "data").mkdir(exist_ok=True)
        library = Library(tmp_path / "data", net or Net(CRAWL, NEXT), NOW, root=tmp_path)
        library.catalogue.collection("Selected Collection", "S")
        library.catalogue.collection("Cabinet of the Ordinary Web", "C")
        library.search._embedder = Reader()
        works = Works(library)
        works.lock = Lock(tmp_path / "data").__enter__()
        works._engines = lambda gpu: (Reader(), sorter)
        app = TestClient(create_app(library, 8765, works), base_url=ORIGIN)
        h = SimpleNamespace(library=library, works=works, app=app, q=lambda sql, *v: library.catalogue.db.execute(sql, v).fetchall())
        made.append(h)
        if start:
            works.start()
        return h
    yield make
    for h in made:
        close(h)


def close(h):
    h.works.close()
    h.library.close()
    if h.works.lock:
        h.works.lock.__exit__()
        h.works.lock = None


def until(what, seconds=30):
    end = time.monotonic() + seconds
    while not (value := what()):
        assert time.monotonic() < end, "waited in vain"
        time.sleep(0.02)
    return value


def say(h, method, path, body=None, status=200):
    r = h.app.request(method, path, json=body)
    assert r.status_code == status, (path, r.status_code, r.text)
    return r.json()


def survey(h, **wish):
    say(h, "POST", "/api/orders/survey", WISH | wish)
    return until(lambda: (s := say(h, "GET", "/api/orders/survey"))["state"] != "reading" and s)


def order(h, status=200, collection=1, new=None, **wish):
    survey(h, **wish)
    return say(h, "POST", "/api/orders", {"wish": WISH | wish, **({"new": new} if new else {"collection": collection})}, status)


def fetched(h, job, *states):
    return until(lambda: (o := say(h, "GET", f"/api/orders/{job}"))["state"] in (states or ("done",)) and o)


# ---- Reading the index ----

def test_coverage_is_reported_before_anything_is_ordered(house):
    h = house()
    r = say(h, "POST", "/api/orders/reach", WISH)
    assert r["blocks"] >= 1 and not h.library.client.asked[1:]              # the map alone was needed
    s = survey(h)
    assert (s["verdict"], s["html"], s["pdf"], s["about"]) == ("good" if s["html"] >= 30 else "thin", 25, 2, False)
    assert dict(s["languages"]) == {"eng": 13, "fra": 12} and dict(s["sections"])["/fleurs"] == 12 and dict(s["statuses"])[301] == 1
    assert s["pdf_cut"] == 0.5 and [x[0] for x in s["hosts"]] == ["garden.test"]
    assert not any("-w" in a for a in h.library.client.asked)               # not one page was fetched
    assert "blog.garden.test" in dict(survey(h, subdomains=True)["hosts"])


@pytest.mark.parametrize("site, verdict", [("guarded.test", "refused"), ("closed.test", "barred"), ("nowhere.test", "absent"), ("site003.test", "thin")])
def test_what_a_poor_site_looks_like(house, site, verdict):
    assert survey(house(), site=site)["verdict"] == verdict


@pytest.mark.parametrize("wish, message", [({"site": "not a site"}, "name of a site"), ({"site": "file:///c:/x"}, "name of a site"), ({"kind": "list", "addresses": []}, "empty"),
                                           ({"kind": "list", "addresses": ["https://a.test/x", "javascript:alert(1)"]}, "not a web address"), ({"kind": "query", "domain": "a b"}, "end of a site")])
def test_a_wish_that_makes_no_sense_is_refused(house, wish, message):
    assert message in say(house(), "POST", "/api/orders/survey", WISH | wish, 409)["error"]


def test_the_rule_is_stated_and_repeatable(house):
    h = house()
    a, b = order(h), order(h)
    assert a["sample"] == b["sample"] and a["estimate"]["books"] == 10 and a["state"] == "planned"
    assert "garden.test: 10 of 24 matching pages, chosen at random" in a["rule"] and "seed 2026" in a["rule"]
    french = order(h, language="fra", contains="fleurs, tulipes", without="/3", cap=100)
    assert french["estimate"]["books"] == 11 and all("/fleurs/" in u for u in french["sample"])
    assert "in French" in french["rule"] and "does not contain '/3'" in french["rule"]
    assert order(h, queries=True, cap=100)["estimate"]["books"] == 25
    lengths = [order(h, order=o, cap=5)["estimate"]["download"] for o in ("longest", "random")]
    assert lengths[0] > lengths[1]


def test_only_part_of_a_large_domain_is_read_and_the_numbers_say_so(house, monkeypatch):
    monkeypatch.setattr(orders, "FEW", 2)
    h = house()
    s = survey(h, kind="query", domain="test")
    assert s["about"] and s["of"] == 2 and s["total"] >= 6 and s["html"] > 90
    q = order(h, kind="query", domain="test", new="From .test", cap=20)
    assert "of about" in q["rule"] and "2 of" in q["rule"] and q["prefix"] == "FT"
    order(h, 409, kind="query", domain="test", cap=20)                      # unseen pages may not join the chosen ones


def test_random_pages_and_a_list(house):
    h = house()
    q = order(h, kind="random", cap=12, collection=2)
    assert q["estimate"]["books"] == 12 and "at random" in q["rule"]
    lost = survey(h, kind="list", addresses=["garden.test/roses/1", "https://garden.test/none", "", "https://garden.test/roses/1"])
    assert lost["html"] == 1 and lost["lost"] == ["https://garden.test/none"]
    q = order(h, kind="list", addresses=["garden.test/roses/1", "https://garden.test/none"])
    assert q["sample"] == ["https://garden.test/roses/1"]


def test_a_quote_needs_a_survey_of_the_same_thing(house):
    h = house()
    survey(h)
    say(h, "POST", "/api/orders", {"wish": WISH | {"site": "site003.test"}, "collection": 1}, 409)


# ---- Orders ----

def test_from_a_wish_to_the_shelf(house):
    h = house()
    q = order(h, new="Garden Papers")
    assert not h.q("SELECT 1 FROM volume") and say(h, "GET", "/api/works")["orders"][0]["state"] == "planned"
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    o = fetched(h, q["id"])
    assert o["progress"] == {"done": 10} and o["cart"] == 10 and o["prefix"] == "GP"
    spines = say(h, "GET", "/api/shelves")
    assert not spines["books"] and len(spines["cart"]) == 10 and spines["collections"]["GP"] == "Garden Papers"
    assert h.q("SELECT count(*) FROM volume WHERE topic = 'Science & Tech.' AND embedded = 'fake'")[0][0] == 10
    assert say(h, "POST", "/api/cart")["shelved"] == 10
    spines = say(h, "GET", "/api/shelves")
    assert len(spines["books"]) == 10 and not spines["cart"]
    assert "10 of 24" in h.q("SELECT rule FROM collection WHERE prefix = 'GP'")[0][0]
    # The same wish again finds only what is not held.
    assert order(h, collection=3)["estimate"]["books"] == 10 and "4 of" not in order(h, collection=3, cap=100)["rule"][:2]
    assert say(h, "POST", "/api/search", {"query": "Roses", "prefix": "GP"})["results"]


def test_an_order_is_not_called_done_before_its_books_are_catalogued(house, monkeypatch):
    h, said = house(), []
    q, mark = order(h, new="In Order"), h.works.jobs._state
    monkeypatch.setattr(h.works.jobs, "_state", lambda job, state, error=None: (said.append(state), mark(job, state, error)))
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    fetched(h, q["id"])
    assert said[-2:] == ["cataloguing", "done"] and said.count("done") == 1


def test_nothing_is_fetched_without_a_signature(house):
    h = house()
    q = order(h, new="Never")
    time.sleep(0.3)
    assert not any("-w" in a for a in h.library.client.asked) and say(h, "GET", f"/api/orders/{q['id']}")["state"] == "planned"
    say(h, "DELETE", f"/api/orders/{q['id']}")
    say(h, "GET", f"/api/orders/{q['id']}", status=404)
    assert "Never" not in [c["name"] for c in say(h, "GET", "/api/collections")["collections"]]


def test_an_order_survives_the_end_of_the_program(house):
    gate, seen = threading.Event(), []
    net = Net(CRAWL, NEXT)
    h = house(net)
    q = order(h, cap=24)
    names = [r[0] for r in h.q("SELECT json_extract(capture, '$.filename') FROM job_item WHERE job_id = ? ORDER BY n", q["id"])]
    net.at = {n: lambda: seen.append(1) or gate.wait(10) for n in names[8:]}
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    until(lambda: h.q("SELECT count(*) FROM volume")[0][0] >= 3)
    threading.Timer(0.3, gate.set).start()
    close(h)                                                                # the program ends in the middle
    again = house(Net(CRAWL, NEXT))
    assert fetched(again, q["id"])["progress"] == {"done": 24}
    assert again.q("SELECT count(*), count(DISTINCT url), sum(embedded IS NOT NULL) FROM volume")[0][:] == (24, 24, 24)


def test_a_refusal_stops_the_order_and_it_can_be_taken_up(house):
    h = house()
    q = order(h)
    name = h.q("SELECT json_extract(capture, '$.filename') FROM job_item WHERE job_id = ? AND n = 6", q["id"])[0][0]
    h.library.client.at = {name: Blocked("403")}
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    o = fetched(h, q["id"], "stopped")
    assert "403" in o["error"]
    h.library.client.at = {}
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    assert fetched(h, q["id"])["progress"] == {"done": 10}


def test_an_order_can_be_cancelled_and_what_came_is_catalogued(house):
    h, gate = house(), threading.Event()
    q = order(h, cap=24)
    names = [r[0] for r in h.q("SELECT json_extract(capture, '$.filename') FROM job_item WHERE job_id = ? ORDER BY n", q["id"])]
    h.library.client.at = {n: lambda: gate.wait(10) for n in names[4:]}
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    until(lambda: h.q("SELECT count(*) FROM volume")[0][0])
    assert say(h, "GET", "/api/works")["cart"] == 0 == say(h, "POST", "/api/cart")["shelved"]        # the cart comes when it is full
    say(h, "DELETE", f"/api/orders/{q['id']}", status=409)                  # not while it runs
    say(h, "POST", f"/api/orders/{q['id']}/cancel")
    gate.set()
    until(lambda: not say(h, "GET", "/api/works")["task"])
    o = say(h, "GET", f"/api/orders/{q['id']}")
    assert o["state"] == "cancelled" and 0 < o["cart"] < 24 and not h.q("SELECT 1 FROM volume WHERE embedded IS NULL")


def test_signed_again_while_the_last_pages_are_still_coming_in(house):
    h, first, rest = house(), threading.Event(), threading.Event()
    q = order(h, cap=24)
    names = [r[0] for r in h.q("SELECT json_extract(capture, '$.filename') FROM job_item WHERE job_id = ? ORDER BY n", q["id"])]
    h.library.client.at = {n: lambda: rest.wait(10) for n in names[5:]} | {names[4]: lambda: first.wait(10)}
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    until(lambda: len(h.q("SELECT id FROM volume")) == 4)
    say(h, "POST", f"/api/orders/{q['id']}/cancel")
    first.set()
    until(lambda: len(h.q("SELECT id FROM volume")) == 5)                      # now the run knows that it is to stop
    time.sleep(0.1)
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    rest.set()
    assert fetched(h, q["id"], "done", "cancelled")["state"] == "done" and len(h.q("SELECT id FROM volume")) == 24


def test_an_order_that_waits_until_i_leave(house):
    h = house()
    say(h, "GET", "/api/works?here=1")
    q = order(h)
    say(h, "POST", f"/api/orders/{q['id']}/sign", {"away": True, "device": "cpu"})
    time.sleep(0.3)
    assert say(h, "GET", f"/api/orders/{q['id']}")["state"] == "queued"
    h.works.seen -= 100                                                     # nobody has been here for a while
    h.works.wake.set()
    assert fetched(h, q["id"])["cart"] == 10


def test_the_limit_and_the_large_download(house, monkeypatch):
    h = house()
    q = order(h)
    h.library.budget.limit = 1
    assert "limit" in say(h, "GET", f"/api/orders/{q['id']}")["refused"]
    say(h, "POST", f"/api/orders/{q['id']}/sign", {}, 507)
    h.library.budget.limit = 12 * GB
    monkeypatch.setattr("commonlibrary.works.LARGE", 1000)
    assert "GB" in say(h, "POST", f"/api/orders/{q['id']}/sign", {}, 409)["error"]
    say(h, "POST", f"/api/orders/{q['id']}/sign", {"large": True})
    fetched(h, q["id"])


def test_a_failing_card_falls_back_to_the_processor(house):
    h, tried = house(), []

    def engines(gpu):
        tried.append(gpu)
        if gpu:
            raise RuntimeError("out of memory")
        return Reader(), sorter
    h.works._engines = engines
    q = order(h)
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    assert fetched(h, q["id"])["error"] is None and tried == [True, False]
    h.works.library.catalogue.db.execute("SELECT 1")
    # And it is not tried at all while the librarian's language model may be using it.
    h.works.mind = lambda: SimpleNamespace(on=True, address="http://127.0.0.1:5001/v1")
    q = order(h, cap=3)
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    fetched(h, q["id"])
    assert tried == [True, False, False]


# ---- Upkeep ----

def stocked(h, **wish):
    q = order(h, **({"cap": 24} | wish))
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    fetched(h, q["id"])
    say(h, "POST", "/api/cart")


def upkeep(h, kind, **more):
    before = len(h.works.past)
    say(h, "POST", "/api/upkeep", {"kind": kind, **more})
    return until(lambda: len((s := say(h, "GET", "/api/works")).get("past", ())) > before and not s["shut"] and s["past"][0])


def test_a_new_crawl_is_offered_and_editions_can_be_compared(house):
    h = house()
    stocked(h)
    assert say(h, "GET", "/api/crawls")["newer"]["id"] == LATER
    say(h, "POST", "/api/crawls/use", {"name": "CC-MAIN-1999-01"}, 409)
    say(h, "POST", "/api/crawls/use", {"name": LATER})
    until(lambda: say(h, "GET", "/api/crawls")["current"] == LATER)
    assert say(h, "GET", "/api/crawls")["newer"] is None
    say(h, "DELETE", f"/api/crawls/{LATER}", status=409)                    # the one in use stays
    s = survey(h, kind="update", held=1)
    assert s["html"] == 1 and s["crawl"] == LATER
    stocked(h, kind="update", held=1)
    old, new = [r[0] for r in h.q("SELECT id FROM volume WHERE url = 'https://garden.test/roses/1' ORDER BY captured")]
    assert [e["crawl"] for e in say(h, "GET", f"/api/volume/{new}/editions")["editions"]] == [NOW, LATER]
    d = say(h, "GET", f"/api/volume/{new}/compare/{old}")
    assert d["same"] >= 2 and (d["gone"], d["come"]) == (0, 1) and d["parts"][-1]["pieces"] == [["+", "A paragraph that was added a year later, about pruning."]]
    say(h, "DELETE", f"/api/crawls/{NOW}")
    assert [c["id"] for c in say(h, "GET", "/api/crawls")["held"]] == [LATER] and h.q("SELECT count(*) FROM volume")[0][0] == 25


def test_rebuilding_keeps_my_corrections(house):
    h = house()
    stocked(h)
    n = h.q("SELECT id FROM volume WHERE title = 'Roses 3'")[0][0]
    say(h, "PUT", f"/api/volume/{n}/topic", {"topic": "Home & Hobbies"})
    with h.library.catalogue.db as db:
        db.execute("INSERT INTO words (words) VALUES ('delete-all')")
    assert not h.library.search("Roses 3", meaning=False)["results"]
    assert upkeep(h, "words")["error"] is None
    assert h.library.search("Roses 3", meaning=False)["results"][0]["id"] == n
    assert "corrections" in upkeep(h, "meaning")["said"] and h.library.catalogue.summaries([n])[n]["topic"] == "Home & Hobbies"


def test_deleted_text_gives_its_space_back(house):
    h = house()
    q = order(h, cap=24)
    say(h, "POST", f"/api/orders/{q['id']}/sign", {})
    fetched(h, q["id"])
    c, file = h.library.catalogue, h.library.catalogue.folder / "catalogue.sqlite"
    with c.writing, c.db as db:
        db.execute("CREATE TABLE ballast (x)")
        db.execute("INSERT INTO ballast VALUES (zeroblob(12000000))")
        db.execute("DROP TABLE ballast")
    texts = {n: c.text(n) for n, in h.q("SELECT id FROM volume")}
    assert not c.compact(10**6) and c.compact() and file.stat().st_size < 4e6
    assert {n: c.text(n) for n in texts} == texts and h.library.search("Roses 3", 3) and not c.compact()


def test_a_backup_brings_everything_back(house):
    h = house()
    stocked(h)
    assert upkeep(h, "backup")["error"] is None
    [b] = say(h, "GET", "/api/upkeep")["backups"]
    assert b["volumes"] == 24 and b["sound"]
    slip = say(h, "POST", "/api/workshop/slip", {"change": "withdraw", "asked": {"site": "garden.test"}})
    say(h, "POST", f"/api/workshop/slip/{slip['slip']}")
    say(h, "POST", f"/api/workshop/slip/{say(h, 'POST', '/api/workshop/slip', {'change': 'empty'})['slip']}")
    assert not h.q("SELECT 1 FROM volume")
    q = order(h, new="Later")                                               # and an order made since is gone afterwards
    assert upkeep(h, "restore", name=b["name"])["error"] is None
    assert h.q("SELECT count(*) FROM volume")[0][0] == 24 and h.library.search("Roses 3", meaning=False)["results"][0]["title"] == "Roses 3"
    say(h, "GET", f"/api/orders/{q['id']}", status=404)
    names = [x["name"] for x in say(h, "GET", "/api/upkeep")["backups"]]
    assert len(names) == 2 and names[0].endswith("-before-restoring.zip")
    say(h, "DELETE", f"/api/upkeep/backup/{names[1]}")
    say(h, "DELETE", "/api/upkeep/backup/..%5C..%5Csettings.json", status=507)


def test_a_damaged_backup_changes_nothing(house):
    h = house()
    stocked(h, cap=5)
    upkeep(h, "backup")
    path = next((h.library.folder / "backups").glob("*.zip"))
    raw = bytearray(path.read_bytes())
    raw[len(raw) // 2] ^= 255
    path.write_bytes(raw)
    assert "damaged" in upkeep(h, "restore", name=path.name)["error"]
    assert h.q("SELECT count(*) FROM volume")[0][0] == 5 and not list(h.library.catalogue.folder.glob("*.new"))


def test_the_data_moves_while_the_program_runs(house, tmp_path):
    h = house()
    stocked(h)
    list(h.library.catalogue.vectors()[:2])                                 # the file is mapped, as after any search
    say(h, "POST", "/api/upkeep/place", {"name": str(tmp_path / "data" / "within")}, 507)
    say(h, "POST", "/api/upkeep/place", {"name": "G:\\Library"}, 507)
    target = tmp_path.parent / (tmp_path.name + "-elsewhere")
    assert say(h, "POST", "/api/upkeep/place", {"name": str(target)})["bytes"] > 10_000
    assert upkeep(h, "move", name=str(target))["error"] is None
    assert not (tmp_path / "data").exists() and h.library.folder == target.resolve() and h.works.lock.path.parent == target.resolve()
    assert len(say(h, "GET", "/api/shelves")["books"]) == 24 and h.library.search("Roses 3", meaning=False)["results"]
    stocked(h, subdomains=True, cap=100)                                    # and work goes on there
    assert (target / "catalogue" / "catalogue.sqlite").exists() and h.q("SELECT count(*) FROM volume")[0][0] == 25


def test_while_the_library_is_shut_nobody_gets_in(house):
    h = house()
    h.works.shut = "The library's data is being moved."
    assert "moved" in say(h, "GET", "/api/shelves", status=503)["error"] and say(h, "GET", "/api/works")["shut"]
    h.works.shut = None
    say(h, "GET", "/api/shelves")


def test_the_cache_can_be_cleared(house):
    h = house()
    stocked(h, cap=5)
    assert say(h, "DELETE", "/api/upkeep/cache")["bytes"] > 0 and say(h, "GET", "/api/upkeep")["cache"] == 0


def test_the_works_belong_to_our_own_page_only(house):
    h = house()
    for method, path in (("POST", "/api/orders/survey"), ("POST", "/api/upkeep"), ("GET", "/api/works"), ("POST", "/api/workshop/slip")):
        assert h.app.request(method, path, json={}, headers={"origin": "https://evil.test"}).status_code == 403
    assert say(h, "POST", "/api/upkeep", {"kind": "format-drive"}, 422)
    say(h, "POST", "/api/orders/survey", WISH | {"cap": 10**6}, 422)
