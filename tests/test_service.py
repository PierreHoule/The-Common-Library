import gzip
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from commonlibrary import service
from commonlibrary.library import Library, choose, tidy_address
from commonlibrary.net import Blocked
from commonlibrary.service import create_app
from commonlibrary.storage import StorageRefused

ORIGIN = "http://127.0.0.1:8765"


class Stub:
    def look_up(self, address, accept_truncated=False, captured=None):
        if address in ("full", "blocked", "offline"):
            raise {"full": StorageRefused("limit"), "blocked": Blocked("x"), "offline": OSError("x")}[address]
        return {"state": "absent", "asked": tidy_address(address), "statuses": []}

    def storage(self):
        return {"used": 1}


@pytest.fixture
def client():
    return TestClient(create_app(Stub(), 8765, SimpleNamespace(shut=None, visits=0)), base_url=ORIGIN)


def ask(client, address="a.org", **headers):
    return client.post("/api/volume", json={"address": address}, headers=headers)


def test_the_file_of_finished_shapes_is_unpacked_on_the_way(tmp_path, monkeypatch):
    (tmp_path / "index.html").write_text("the room")
    (tmp_path / "shapes.gz").write_bytes(gzip.compress(b"corners" * 1000))
    monkeypatch.setattr(service, "ROOM", tmp_path)
    c = TestClient(create_app(Stub(), 8765, SimpleNamespace(shut=None, visits=0)), base_url=ORIGIN)
    r = c.get("/shapes.gz")
    assert r.content == b"corners" * 1000 and r.headers["content-type"] == "application/octet-stream"
    assert c.get("/").text == "the room" and "content-encoding" not in c.get("/index.html").headers


def test_own_page_is_answered_with_a_strict_policy(client):
    r = client.get("/")
    assert r.status_code == 200 and "default-src 'none'" in r.headers["content-security-policy"]
    assert ask(client, origin=ORIGIN).json()["asked"] == "https://a.org"
    assert client.get("/plain", headers={"sec-fetch-site": "none", "sec-fetch-mode": "navigate"}).status_code == 200
    assert client.get("/api/shelves", headers={"sec-fetch-site": "cross-site"}).status_code == 403
    assert client.get("/app.js").status_code == client.get("/style.css").status_code == 200


def test_everyone_else_is_refused(client):
    assert ask(client, origin="https://evil.example").status_code == 403
    assert ask(client, origin="null").status_code == 403
    assert ask(client, host="evil.example:8765").status_code == 403
    assert ask(client, **{"sec-fetch-site": "cross-site"}).status_code == 403
    assert client.get("/api/storage", headers={"sec-fetch-site": "same-site"}).status_code == 403


def test_errors_have_plain_messages(client):
    assert [ask(client, a).status_code for a in ("full", "blocked", "offline", "javascript:x", "nonsense")] \
        == [507, 503, 502, 400, 400]


def capture(**kw):
    return {"key": "k", "url": "https://a.org/f", "timestamp": "20261201000000", "status": 200, "mime": "text/html",
            "length": 9, "offset": 0, "filename": "f", "charset": None, "languages": None, "truncated": None,
            "redirect": None, **kw}


@pytest.mark.parametrize("captures,state", [
    ([], "absent"), ([capture(status=404)], "absent"),
    ([capture(status=301, redirect="/new")], "redirect"),
    ([capture(status=301, redirect="javascript:x")], "absent"),
    ([capture(mime="application/pdf", truncated="length")], "truncated_pdf"), ([capture(mime="image/png")], "unsupported"),
])
def test_states_known_from_the_index_need_no_download(tmp_path, captures, state):
    class NoNetwork:
        def get_range(self, *a):
            raise AssertionError("downloaded")
    library = Library(tmp_path, NoNetwork())
    library._index = type("Index", (), {"lookup": lambda self, url: captures})()
    v = library.look_up("a.org/f")
    library.catalogue.close()
    assert v["state"] == state
    if state == "redirect":
        assert v["target"] == "https://a.org/new"


def test_one_capture_of_several_can_be_asked_for(tmp_path):
    several = [capture(timestamp=t, mime="image/png") for t in ("20261201000000", "20261203000000", "20261202000000")]
    assert [choose(several, t)["timestamp"][6:8] for t in (None, "20261202000000", "20200101000000")] == ["03", "02", "03"]


def test_the_stacks_answer_plainly_when_there_is_no_plan_or_no_such_place(tmp_path):
    library = Library(tmp_path, SimpleNamespace(), root=tmp_path)
    c = TestClient(create_app(library, 8765, SimpleNamespace(shut=None, visits=0)), base_url=ORIGIN)
    assert c.get("/api/stacks").json()["ready"] is False
    bay = {"floor": 0, "aisle": 0, "first": 0, "count": 10}
    assert c.post("/api/stacks/rows", json=bay).status_code == 409
    assert c.post("/api/stacks/find", json={"address": "https://a.org/"}).status_code == 409
    assert c.post("/api/stacks/find", json={"volume": 99}).status_code == 404
    for wrong in ({"count": 5000}, {"first": -1}, {"floor": "x"}):
        assert c.post("/api/stacks/rows", json=bay | wrong).status_code == 422
    assert c.post("/api/volume", json={"address": "a.org", "captured": "yesterday"}).status_code == 422
    assert c.post("/api/stacks/rows", json=bay, headers={"origin": "https://evil.example"}).status_code == 403
    library.close()


PNG = b"\x89PNG\r\n\x1a\n" + b"some picture"


def test_a_screenshot_gets_a_file_of_its_own_and_nothing_else_is_written(client, tmp_path, monkeypatch):
    monkeypatch.setattr(service, "SCREENSHOTS", tmp_path / "screenshots")
    send = lambda body, **h: client.post("/api/screenshot", content=body, headers={"content-type": "image/png", **h})  # noqa: E731
    assert send(b"<html>").status_code == 400 and send(PNG, origin="https://evil.example").status_code == 403
    monkeypatch.setattr(service, "LARGEST", 100)
    assert send(PNG + b"0" * 100).status_code == 413
    assert not (tmp_path / "screenshots").exists()
    names = {send(PNG).json()["file"] for _ in range(3)}
    files = sorted((tmp_path / "screenshots").iterdir())
    assert len(names) == len(files) == 3 and {f"screenshots/{f.name}" for f in files} == names
    assert all(f.read_bytes() == PNG for f in files)
