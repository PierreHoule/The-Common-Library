import io
import threading

import numpy as np
import pytest
import requests
from warcio.statusandheaders import StatusAndHeaders
from warcio.warcwriter import WARCWriter

from commonlibrary.catalogue import Catalogue, pack, unpack
from commonlibrary.jobs import Jobs
from commonlibrary.net import Blocked
from commonlibrary.restricted import looks_adult
from commonlibrary.sample import by_rule, stanford_entries
from commonlibrary.search import Search, fold, snippet, terms
from commonlibrary.storage import Budget, Cache, StorageRefused


def warc(n, body=None, ctype="text/html"):
    if body is None:
        body = (f"<html><head><title>Livre {n}</title></head><body><article><p>" +
                f"Le café numéro {n} raconte la forêt et l'été. " * 12 + "</p></article></body></html>").encode()
    out = io.BytesIO()
    w = WARCWriter(out, gzip=True)
    w.write_record(w.create_warc_record(f"http://a.org/{n}", "response", payload=io.BytesIO(body),
                                        http_headers=StatusAndHeaders("200 OK", [("Content-Type", ctype)], protocol="HTTP/1.1")))
    return out.getvalue()


def capture(n, **kw):
    return {"key": f"org,a)/{n}", "url": f"http://a.org/{n}", "timestamp": "20261201000000", "status": 200,
            "mime": "text/html", "digest": f"D{n}", "length": 1000, "offset": n, "filename": "x/f.warc.gz",
            "charset": "UTF-8", "languages": "fra", "truncated": None, "redirect": None, **kw}


class Net:
    """Serves records by offset; `at` maps an offset to an exception to raise."""

    def __init__(self, at=None):
        self.at, self.asked, self.lock = at or {}, [], threading.Lock()

    def get_range(self, name, offset, length):
        with self.lock:
            self.asked.append(offset)
        if offset in self.at:
            raise self.at[offset]
        return warc(offset)


@pytest.fixture
def shop(tmp_path):
    (tmp_path / "data").mkdir()

    def make(net, limit=10**9):
        budget = Budget(tmp_path / "data", tmp_path, limit=limit)
        catalogue = Catalogue(tmp_path / "data")
        made.append(catalogue)
        return Jobs(catalogue, net, Cache(tmp_path / "data" / "cache", budget), budget, "CC")
    made = []
    yield make
    for c in made:
        c.close()


def held(jobs):
    return [r[0] for r in jobs.catalogue.db.execute("SELECT offset FROM volume ORDER BY offset")]


def test_job_survives_a_crash_and_never_adds_twice(shop):
    net = Net({7: KeyboardInterrupt()})             # stands in for the program being killed
    jobs = shop(net)
    collection = jobs.catalogue.collection("C", "C")
    job = jobs.plan("test", collection, [capture(n) for n in range(12)])
    assert jobs.get(job)["estimate"]["books"] == 12
    with pytest.raises(KeyboardInterrupt):
        jobs.run(job, workers=1)
    before = held(jobs)
    assert len(before) < 12 and jobs.get(job)["state"] == "running"

    net = Net()
    jobs = shop(net)                                # a new process
    assert jobs.run(job, workers=1) == "done"
    assert held(jobs) == list(range(12))
    assert not set(before) & set(net.asked)         # finished books were not fetched again
    assert jobs.run(job) == "done"
    again = jobs.plan("again", collection, [capture(n) for n in range(12)])
    asked = len(net.asked)
    assert jobs.run(again, workers=1) == "done" and len(net.asked) == asked and len(held(jobs)) == 12


def test_blocked_stops_and_resumes(shop):
    jobs = shop(Net({3: Blocked("403")}))
    job = jobs.plan("t", jobs.catalogue.collection("C", "C"), [capture(n) for n in range(6)])
    assert jobs.run(job, workers=1) == "stopped" and "403" in jobs.get(job)["error"]
    jobs.client = Net()
    assert jobs.run(job, workers=1) == "done" and held(jobs) == list(range(6))


def test_cancel_failures_and_duplicates(shop):
    jobs = shop(Net({1: requests.HTTPError("404")}))
    job = jobs.plan("t", jobs.catalogue.collection("C", "C"), [capture(0), capture(1), capture(2, digest="D0")])
    assert jobs.run(job, workers=1) == "done"
    assert jobs.get(job)["progress"] == {"done": 1, "failed": 1, "skipped": 1}
    job = jobs.plan("t", 1, [capture(n) for n in range(20, 80)])
    assert jobs.run(job, report=lambda *a: jobs.cancel(job), workers=1) == "cancelled"
    assert 0 < len(held(jobs)) < 40
    assert jobs.run(job, workers=1) == "done" and len(held(jobs)) == 61


def test_job_over_the_limit_is_refused_before_any_download(shop):
    net = Net()
    jobs = shop(net, limit=200_000)
    job = jobs.plan("t", jobs.catalogue.collection("C", "C"), [capture(n) for n in range(50)])
    with pytest.raises(StorageRefused):
        jobs.run(job)
    assert not net.asked


class FakeEmbedder:
    name = "fake"

    def passages(self, texts):
        out = np.zeros((len(texts), 384), np.float32)
        out[:, 0] = 1
        return out

    def query(self, text):
        return self.passages([text])[0]


def label(topic):
    return lambda vectors, texts, urls: {"topics": [(topic, .9)] * len(vectors), "formats": [("News Article", .8)] * len(vectors)}


def test_search_accents_corrections_and_basement(shop, tmp_path):
    jobs = shop(Net())
    c = jobs.catalogue
    jobs.run(jobs.plan("t", c.collection("C", "C"), [capture(n) for n in range(4)]), workers=1)
    find = Search(c, tmp_path)
    find._embedder = FakeEmbedder()
    assert {r["title"] for r in find("foret ete", meaning=False)["results"]} == {f"Livre {n}" for n in range(4)}
    assert find("Forêt", meaning=False)["results"][0]["snippet"]
    assert find('"* OR (', meaning=False)["results"] == [] and find("  ")["results"] == []

    assert c.index(FakeEmbedder(), label("Politics")) == 4
    c.correct(1, topic="Literature")
    c.correct(2, topic="Adult Content")
    assert c.index(FakeEmbedder(), label("Health"), everything=True) == 4       # re-indexing
    assert c.volume(1)["topic"] == "Literature" and c.volume(1)["topic_checked"]
    assert c.volume(3)["topic"] == "Health"
    assert find("zxqv")["guess"] and not find("forêt")["guess"]
    c.shelves({"Philosophy": [c.volume(3)["site"]]})
    assert c.volume(3)["topic"] == "Philosophy" and c.volume(1)["topic"] == "Literature"      # my word still wins
    assert [b[0] for b in c.spines()["books"]].count(2) == 0 and len(c.spines()["books"]) == 3
    spines = c.spines()
    for book in (dict(zip(spines["fields"], b)) for b in spines["books"]):           # what a butterfly's pattern is made from
        digest = c.db.execute("SELECT digest FROM volume WHERE id=?", (book["id"],)).fetchone()[0]
        assert book["print"] == (digest or "")[:8] and len(book["captured"]) == 8
    c.shelves({})
    assert c.volume(3)["topic"] == "Health"
    result = find("forêt")
    assert 2 not in [r["id"] for r in result["results"]] and result["basement"] == 1
    assert len(c.vectors()) == 5
    assert find("cafés", meaning=False)["results"] and not find("café licorne", meaning=False)["results"][0]["by_words"] == "all"
    c.remove([1])
    assert "Livre 0" not in {r["title"] for r in find("forêt", meaning=False)["results"]} and c.volume(1) is None
    c.db.execute("INSERT INTO words (words) VALUES ('integrity-check')")


def test_address_filter():
    for bad in ("https://hdpornostars.com/x", "https://www.plan-baise.info/a", "http://a.org/sex/1", "https://x.com/escort-paris"):
        assert looks_adult(bad), bad
    for good in ("https://www.essex.ac.uk/", "https://a.org/sexton-hall", "https://a.org/analysis", "http://a.org/escorted-tours",
                 "https://a.org/page?x=porn"):
        assert not looks_adult(good), good


def test_text_round_trip_and_snippet():
    blocks = [{"kind": "paragraph", "runs": [{"text": "日本語 – été"}]}]
    assert unpack(pack(blocks)) == blocks
    text = "x " * 200 + "La Forêt boréale brûle."
    assert "Forêt" in snippet(text, terms("la foret")) and len(fold(text)) == len(text)


def test_stanford_prefers_current_then_newest_edition():
    def row(path, t="1"):
        return capture(0) | {"key": "edu,stanford,plato)" + path, "timestamp": t}
    rows = [row("/archives/win2023/entries/kant"), row("/archives/spr2024/entries/kant/index.html"),
            row("/archives/fall2023/entries/kant"), row("/entries/hume"), row("/archives/win2025/entries/hume"),
            row("/entries/kant/notes.html"), row("/archives/win2025/contents.html"),
            row("/entries/hume?ref=x"), row("/entries/plato?ref=x"), row("/archives/win2025/entries/plato")]
    got = {r["key"].split(")")[1]: r["edition"] for r in stanford_entries(rows)}
    assert got == {"/archives/spr2024/entries/kant/index.html": "Spring 2024 edition", "/entries/hume": None, "/entries/plato?ref=x": None}


def test_rules_cap_and_repeat():
    rows = [capture(n) for n in range(50)] + [capture(99, key="org,a)/tag/x"), capture(98, key="org,a)/7?utm=1"),
                                              capture(97, mime="application/pdf"), capture(96, mime="application/pdf", truncated="length")]
    rule = {"site": "a.org", "cap": 10, "exclude": "^/tag/", "pdfs": 5}
    first, matching = by_rule(rows, rule, 1)
    assert matching == 50 and len(first) == 11 and first == by_rule(list(reversed(rows)), rule, 1)[0]
