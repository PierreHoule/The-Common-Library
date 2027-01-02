"""Paths for the camera: what is in the folder, what can be played, and what a visitor's recording becomes."""

import json

import pytest
from fastapi.testclient import TestClient

from commonlibrary import paths
from commonlibrary.librarian import Librarian
from commonlibrary.library import Library
from test_service import ORIGIN, client  # noqa: F401  (fixture)

GOOD = {"hour": "night", "seconds": 4, "seed": 1, "eye": [[0, 0, 2, 9], [4, 0, 3, 8]], "look": [[0, 0, 1, 0]]}


@pytest.fixture(autouse=True)
def folder(tmp_path, monkeypatch):
    monkeypatch.setattr(paths, "PATHS", tmp_path / "paths")
    return tmp_path / "paths"


def put(folder, name, what):
    folder.mkdir(exist_ok=True)
    (folder / f"{name}.json").write_text(what if isinstance(what, str) else json.dumps(what), "utf-8")


def test_the_path_that_comes_with_the_library_can_be_played():
    for p in (paths.ROOT / "paths").glob("Round the house*.json"):
        assert paths.check(json.loads(p.read_text("utf-8")))["about"]


@pytest.mark.parametrize("wrong,says", [
    ({"hour": "noon"}, "hour"), ({"seconds": 0}, "seconds"), ({"seconds": True}, "seconds"), ({"eye": None}, "where the camera is"), ({"look": None}, "looks at"),
    ({"eye": [[0, 1, 2]]}, '"eye" has to be a list of 4'), ({"eye": [[0, 0, 2, 9], [0, 0, 3, 8]]}, "the time 0 comes after 0"), ({"fov": [[0, "wide"]]}, '"fov"'), ({"eye": [[0, 0, float("nan"), 9]]}, '"eye"'),
])
def test_what_is_wrong_is_said_in_plain_words(wrong, says):
    with pytest.raises(ValueError, match=says):
        paths.check(GOOD | wrong)


def test_the_list_has_every_file_and_says_which_cannot_be_played(folder, client):  # noqa: F811
    library = Library(folder.parent / "data", None, root=folder.parent)
    librarian = Librarian(library)
    ask = lambda text: librarian.answer([text], [], None, None, "en", 0)  # noqa: E731
    assert ask("camera paths")["paths"] == []
    put(folder, "Over the lake", GOOD | {"about": "Low over the water."})
    put(folder, "a broken one", '{\n  "hour": night\n}')
    a = ask("Show me the camera paths")
    assert a["intent"] == "paths" and [p["file"] for p in a["paths"]] == ["a broken one", "Over the lake"]
    assert a["paths"][0]["wrong"].startswith("Line 2") and a["paths"][1] == {"file": "Over the lake", "about": "Low over the water.", "hour": "night", "seconds": 4}
    assert ask("play over the lake")["play"] == "Over the lake" and "play" not in ask("play the camera paths")
    library.close()
    assert client.get("/api/paths/Over the lake").json()["eye"] == GOOD["eye"]
    assert client.get("/api/paths/a broken one").status_code == 400 and client.get("/api/paths/nothing").status_code == 404


def test_only_files_of_the_folder_can_be_read(folder, client):  # noqa: F811
    put(folder, "one", GOOD)
    (folder.parent / "secret.json").write_text(json.dumps(GOOD), "utf-8")
    for name in ("../secret", "..%2Fsecret", "..%5Csecret", str(folder.parent / "secret").replace("\\", "%5C")):
        assert client.get(f"/api/paths/{name}").status_code == 404


def test_a_recording_gets_a_file_of_its_own_and_nothing_is_overwritten(folder, client):  # noqa: F811
    send = lambda name, path=GOOD, **h: client.post("/api/paths", json={"name": name, "path": path}, headers=h)  # noqa: E731
    assert send("x", GOOD | {"hour": "noon"}).status_code == 400 and send("x", origin="https://evil.example").status_code == 403 and not folder.exists()
    assert [send(n).json()["file"] for n in ("Vers l'étang", "Vers l'étang", "../../up: and *away*?", "  ", "con", "a" * 200)] == ["Vers l'étang", "Vers l'étang (2)", "up and away", "Path", "Path con", "a" * 80]
    assert all(f.parent == folder for f in folder.rglob("*")) and len(list(folder.iterdir())) == 6
    text = (folder / "Vers l'étang.json").read_text("utf-8")
    assert json.loads(text) == GOOD and '\n  "eye": [[0, 0, 2, 9], [4, 0, 3, 8]],\n' in text
