"""The service behind reading: files, pins, bookmarks, notes and the history. No browser."""

import re

import pytest
from fastapi.testclient import TestClient

from commonlibrary.library import Library
from commonlibrary.pdf import openable, read_pdf
from commonlibrary.service import create_app
from hostile import hostile_pdf
from test_reading import warc
from test_service import ORIGIN, capture

PLACE = {"url": "https://a.org/f", "captured": "20261201000000", "title": "A title", "volume": None, "mode": "text", "place": 120}


@pytest.fixture
def library(tmp_path):
    fetched = []
    pages = {"https://a.org/f": (b"<p>not a pdf</p>", "text/html"), "https://a.org/f.pdf": (hostile_pdf("http://x.test"), "application/pdf"), "https://a.org/broken.pdf": (b"%PDF-1.7 nonsense", "application/pdf")}
    raw = {url: warc(url, body, mime) for url, (body, mime) in pages.items()}
    client = type("Client", (), {"get_range": lambda self, name, *a: (fetched.append(name), raw[name])[1]})()
    library = Library(tmp_path, client)
    library._index = type("Index", (), {"lookup": lambda self, url: [capture(url=url, filename=url, mime=pages[url][1])] if url in pages else []})()
    library.fetched = fetched
    yield library
    library.catalogue.close()


@pytest.fixture
def web(library):
    return TestClient(create_app(library, 8765), base_url=ORIGIN)


def test_a_file_is_only_ever_bytes(web):
    reply = web.post("/api/file", json={"address": "https://a.org/f.pdf"})
    assert reply.status_code == 200 and reply.content.startswith(b"%PDF")
    assert reply.headers["content-type"] == "application/octet-stream" and reply.headers["x-content-type-options"] == "nosniff"
    for address in ("https://a.org/f", "https://a.org/none", "https://a.org/broken.pdf"):
        assert web.post("/api/file", json={"address": address}).status_code == 422


def test_only_the_room_may_start_threads_and_only_from_our_files(web):
    room, plain = web.get("/api/reading").headers["content-security-policy"], web.get("/plain").headers["content-security-policy"]
    assert "trusted-types workers" in room and "unsafe" not in room and "http" not in room
    assert "workers" not in plain and "unsafe" not in plain


def test_history_bookmarks_and_notes(web, library):
    web.put("/api/reading", json=PLACE)
    web.put("/api/reading", json=PLACE | {"place": 900})             # the same volume again
    web.put("/api/reading", json=PLACE | {"url": "https://a.org/g", "mode": "pages", "place": 3})
    report = web.get("/api/reading").json()
    assert sorted((r["url"], r["place"]) for r in report["recent"]) == [("https://a.org/f", 900), ("https://a.org/g", 3)]
    mark = web.post("/api/marks", json=PLACE | {"quote": "<b>words</b>", "note": ""}).json()
    assert web.put(f"/api/marks/{mark['id']}", json={"note": "Why?"}).status_code == 200
    about = web.post("/api/reading/about", json=PLACE).json()
    assert about["last"]["place"] == 900 and [(m["quote"], m["note"]) for m in about["marks"]] == [("<b>words</b>", "Why?")]
    web.delete("/api/reading")                                       # forgetting what was read keeps the notes
    report = web.get("/api/reading").json()
    assert report["recent"] == [] and len(report["marks"]) == 1
    assert web.delete(f"/api/marks/{mark['id']}").status_code == 200 and web.delete(f"/api/marks/{mark['id']}").status_code == 404
    assert web.put("/api/reading", json=PLACE | {"mode": "script"}).status_code == 422
    assert web.put("/api/reading", json=PLACE, headers={"Origin": "https://evil.test"}).status_code == 403


def test_a_pinned_file_survives_the_cache(web, library):
    from commonlibrary.jobs import Jobs
    row = capture(url="https://a.org/f.pdf", filename="https://a.org/f.pdf", mime="application/pdf", digest="D")
    jobs = Jobs(library.catalogue, library.client, library.cache, library.budget, library.crawl)
    jobs.run(jobs.plan("t", library.catalogue.collection("S", "S"), [row]), workers=1)
    assert web.post("/api/volume/1/pin", json={"pinned": True}).json() == {"pinned": True}
    library.cache.limit = 0
    library.cache.put("records/other/1.warc.gz", b"x")               # clears everything that is not pinned
    before = len(library.fetched)
    assert web.post("/api/file", json={"volume": 1}).content.startswith(b"%PDF") and len(library.fetched) == before
    assert web.get("/api/volume/1").json()["pinned"] == 1
    assert web.post("/api/volume/1/pin", json={"pinned": False}).status_code == 200 and web.get("/api/volume/1").json()["pinned"] == 0
    assert web.post("/api/volume/9/pin", json={"pinned": True}).status_code == 404


@pytest.mark.parametrize("share,least", [(0.9, 3), (0.6, 1)])
def test_a_file_cut_short_gives_up_what_it_has(share, least):
    whole = hostile_pdf("http://x.test", pages=4)
    cut = whole[:int(len(whole) * share)]
    page = read_pdf(cut, "https://a.org/f.pdf", truncated=True)
    assert least <= page["pages"] <= 4 and page["incomplete"] and "treatise on lanterns" in str(page["blocks"])
    assert re.search(r"cut short", page["note"])
    assert openable(cut).startswith(b"%PDF") and openable(whole) == whole
    assert openable(b"%PDF-1.7 nonsense") is None and openable(cut + b"\ntrailer << /Encrypt 5 0 R >>") is None
