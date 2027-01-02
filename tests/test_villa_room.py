"""The Villa of the Papyri in the north wing: the Selected Collection as scrolls, in the real browser, and how its sites are linked."""

import json
import random
import socket
import threading
import time

import pytest
import uvicorn

from commonlibrary.jobs import Jobs
from commonlibrary.library import Library
from commonlibrary.service import create_app
from fakecrawl import warc
from test_browser import playwright, until  # noqa: F401  (fixtures)
from test_ring_room import START, spot, walk
from test_stacks_room import browser  # noqa: F401  (fixtures)

CAPTION = "document.querySelector('#caption').textContent"
WORDS = "river lantern mountain copper violin harbour winter theorem garden engine paper sparrow marble telescope kitchen forest".split()
# Site by site: how many pages, and how many of them name which other site.
SITES = {"alpha.test": (24, {"beta.test": 9, "gamma.test": 2, "elsewhere.test": 24}), "beta.test": (12, {"alpha.test": 5}), "gamma.test": (6, {})}
TITLES = ["Plato's Republic", "The Church-Turing Thesis", "<img src=x onerror=window.pwned=1>"]


def body(site, n):
    dice = random.Random(f"{site}{n}")
    title = (TITLES[n] if site == "alpha.test" and n < len(TITLES) else f"{site} {n}").replace("<", "&lt;")
    links = "".join(f'<p>As it says in <a href="https://www.{to}/a?b=1">the other place</a>, {" ".join(dice.choices(WORDS, k=20))}.</p>' for to, k in SITES[site][1].items() if n < k)
    text = "".join(f"<p>{' '.join(dice.choices(WORDS, k=40)).capitalize()} {n}.</p>" for _ in range(4 + n % 5))
    return f"<html><head><title>{title}</title></head><body><article><h1>{title}</h1>{text}{links}</article></body></html>".encode()


class Net:
    def get_range(self, path, *_):
        site, n = path.rsplit("-", 1)
        return warc(f"https://{site}/{n}", body(site, int(n)))


def entries(sites=SITES):
    return [{"key": f"{s}/{n}", "url": f"https://{s}/{n}", "timestamp": "20261201000000", "status": 200, "mime": "text/html", "digest": f"{s}{n}", "length": 1000, "offset": 0,
             "filename": f"{s}-{n}", "charset": "UTF-8", "languages": "eng", "truncated": None, "redirect": None} for s in sites for n in range(sites[s][0])]


def fill(library, prefix="S", sites=SITES):
    jobs = Jobs(library.catalogue, Net(), library.cache, library.budget, "CC")
    assert jobs.run(jobs.plan("selected", library.catalogue.collection(f"Collection {prefix}", prefix), entries(sites)), workers=1) == "done"


@pytest.fixture(scope="module")
def villa(tmp_path_factory):
    library = Library(tmp_path_factory.mktemp("villa"), Net())
    fill(library)
    library.search._by_meaning = lambda *a: []
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(create_app(library, port), port=port, log_level="error"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.05)
    yield library, f"http://127.0.0.1:{port}/"
    server.should_exit = True


@pytest.fixture
def tab(browser, villa):  # noqa: F811
    t = browser.new_page(viewport={"width": 1280, "height": 720})
    t.set_default_timeout(8000)
    wrong, asked = [], []
    t.on("pageerror", lambda e: wrong.append(str(e)))
    t.on("console", lambda m: wrong.append(m.text) if m.type in ("error", "warning") else None)
    t.on("request", lambda r: asked.append(r.url))
    t.goto(villa[1])
    until(t, "!!window.room?.whole", 60)
    assert t.evaluate("Promise.race([room.villa.ready.then(() => 'ready'), new Promise((f) => setTimeout(() => f('late'), 30000))])") == "ready"
    yield t
    assert not wrong and [u for u in asked if not u.startswith((villa[1], "blob:"))] == [] and t.evaluate("window.pwned") is None
    t.close()


def number(library, title):
    return library.catalogue.db.execute("SELECT id FROM volume WHERE title = ?", (title,)).fetchone()[0]


def test_how_many_pages_of_a_site_name_another(tmp_path):
    library = Library(tmp_path / "data", Net())
    assert library.catalogue.ways() == []
    fill(library)
    want = [["alpha.test", "beta.test", 9], ["beta.test", "alpha.test", 5], ["alpha.test", "gamma.test", 2]]
    assert library.catalogue.ways() == want                       # sites that the collection does not hold are not on the map
    with library.catalogue.db as db:
        db.execute("UPDATE volume SET withdrawn = '2026-12-26' WHERE id IN (SELECT id FROM volume WHERE url LIKE 'https://beta.test/%' LIMIT 1)")
    assert library.catalogue.ways() == [want[0], ["beta.test", "alpha.test", 4], want[2]]
    library.catalogue.close()


def test_every_page_has_its_scroll_and_a_click_opens_it(tab, villa):
    assert tab.evaluate("room.villa.held") == 42
    for title in TITLES[1:]:                                      # one of them is hostile, and only ever text
        lies = tab.evaluate("(id) => room.villa.lies(id)", number(villa[0], title))
        if not lies:                                              # somebody took it to the couches
            continue
        spot(tab, [lies["from"], lies["at"]])
        until(tab, f"{CAPTION} === {json.dumps(title + ' · alpha.test, 2026')}", 5)
        tab.mouse.click(640, 360)
        until(tab, "!document.querySelector('#card').hidden", 5)
        assert tab.inner_text("#card h2") == title
        tab.keyboard.press("Escape")


def test_an_emblem_leads_to_the_page_that_is_named_after_its_thinker(tab, villa):
    at = tab.evaluate("room.villa.emblem('Turing')")
    assert at["page"]["title"] == "The Church-Turing Thesis"
    x, _, z = at["at"]
    r = (x * x + z * z) ** 0.5
    spot(tab, [[x * 15.6 / r, 0, z * 15.6 / r], at["at"]])
    until(tab, f"{CAPTION} === 'Turing: The Church-Turing Thesis · alpha.test'", 5)
    tab.mouse.click(640, 360)
    until(tab, "!document.querySelector('#card').hidden", 5)
    assert tab.inner_text("#card h2") == "The Church-Turing Thesis"
    tab.keyboard.press("Escape")
    nobody = tab.evaluate("room.villa.emblem('Spinoza')")
    assert nobody["page"] is None


def test_an_island_says_where_its_ships_go(tab):
    at = tab.evaluate("room.villa.isle('alpha.test')")
    spot(tab, [[0, 0, -16.6], at])
    until(tab, f"{CAPTION} === 'alpha.test: 24 pages'", 5)
    tab.mouse.click(640, 360)
    until(tab, "/link most to beta.test/.test(document.body.innerText) && /named most by beta.test/.test(document.body.innerText)", 5)


def test_the_machine_and_the_burnt_scroll_say_what_they_are(tab):
    for from_, to, says, then in [([-8.137, 0, -19.359], [-9.78, 1.5, -17.216], "A machine of the sky: turn the handle", "the sun is in"), ([0, 0, -24.4], [0, 1.1, -25.6], "A burnt scroll", "still rolled up")]:
        spot(tab, [from_, to])
        until(tab, f"{CAPTION} === '{says}'", 5)
        tab.mouse.click(640, 360)
        until(tab, f"document.body.innerText.includes('{then}')", 5)


def test_a_couch_to_lie_on_and_the_way_home(tab):
    for from_, to, says in [([6.4, 0, -17.0], [8.6, 0.42, -17.35], "A reading couch: sit down"), ([1.3, 0, -24.8], [2.05, 0.5, -27.0], "The bench in the bay: sit down")]:
        spot(tab, [from_, to])
        until(tab, f"{CAPTION}.endsWith('{says}')", 5)
        tab.mouse.click(640, 360)
        until(tab, "room.visitor.sunk.length() > 0.5", 20)
        tab.wait_for_timeout(1800)
        walk(tab, 0.6, "s")
        until(tab, "room.visitor.sunk.length() < 0.05", 5)
    tab.keyboard.press("h")
    until(tab, "room.homing", 3)
    until(tab, "!room.homing", 60)
    assert tab.evaluate(START)


def test_the_eyes_grow_used_to_the_light_of_the_villa(tab):
    tab.evaluate("() => room.place([0, 0, -21.5], 0)")
    until(tab, "room.white[0] < 0.9 && room.white[2] > 1.1", 12)
    tab.evaluate("() => room.place([0, 0, 6.2], 0)")
    until(tab, "Math.abs(room.white[0] - 1) < 0.03 && Math.abs(room.white[2] - 1) < 0.03", 12)
