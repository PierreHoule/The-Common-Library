"""Paths for the camera in the real browser: recorded on foot, kept as a file, played in the window, and left again with everything as it was."""

import json

import pytest

from commonlibrary import paths
from test_browser import outside, playwright, until  # noqa: F401  (fixtures)
from test_stacks_room import browser, shelves, tab  # noqa: F401  (fixtures)

WHERE = "() => { const v = room.visitor, d = room.drone.craft.at; return [v.x, v.y, v.z, v.yaw, v.pitch, v.flying, d.x, d.y, d.z, room.entrance.at, room.settings.hour].map((n) => typeof n === 'number' ? Math.round(n * 1e4) / 1e4 : n); }"
AWAY = "!document.body.classList.contains('playing') && !room.travelling && room.stage.U.uFade.value > 0.99"


@pytest.fixture(autouse=True)
def folder(tmp_path, monkeypatch):
    monkeypatch.setattr(paths, "PATHS", tmp_path / "paths")
    return tmp_path / "paths"


def test_a_walk_is_recorded_kept_and_played_again(tab, folder):  # noqa: F811
    tab.evaluate("() => room.place([0, 0, 3], 3.14159)")
    tab.focus("#scene")
    tab.keyboard.press("r")
    until(tab, "/0:0/.test(document.getElementById('rec-time').textContent) && room.visitor.vz === 0", 10)
    tab.wait_for_timeout(300)
    tab.keyboard.down("w")
    tab.wait_for_timeout(2500)
    tab.keyboard.up("w")
    until(tab, "Math.hypot(room.visitor.vx, room.visitor.vz) < 1e-3", 10)          # a busy machine draws few pictures, and the room is slower then
    tab.wait_for_timeout(600)
    end = tab.evaluate("[room.visitor.x, room.visitor.z]")
    tab.keyboard.press("r")
    assert tab.is_visible("#recorded") and not tab.is_visible("#recording")
    tab.fill("#rec-name", "Towards the passage")
    tab.type("#rec-about", "r, l and p are only letters here")
    there = tab.evaluate(WHERE)
    tab.click("#rec-play")
    until(tab, "room.film.at > 0.2", 40)
    said = json.loads((folder / "Towards the passage.json").read_text("utf-8"))
    assert said["about"] == "r, l and p are only letters here" and said["eye"][0][1:] == pytest.approx([0, 1.62, 3], abs=0.05)
    assert [said["eye"][-1][1], said["eye"][-1][3]] == pytest.approx(end, abs=0.05)
    assert not tab.is_visible("nav") and not tab.is_visible("#recorded")
    until(tab, "document.getElementById('p-play').textContent === 'Play again'", 30)
    assert [tab.evaluate("room.visitor.x"), tab.evaluate("room.visitor.z")] == pytest.approx(end, abs=0.05)
    tab.keyboard.press("Escape")
    until(tab, AWAY, 20)
    assert tab.evaluate(WHERE) == there and tab.is_visible("nav")


def test_the_librarian_plays_a_path_which_can_be_halted_wound_and_left(tab, folder):  # noqa: F811
    folder.mkdir()
    path = {"hour": "night", "seconds": 30, "seed": 1, "portals": False, "eye": [[0, -50, 3, 20], [30, -30, 12, 50]], "look": [[0, 0, 6, 0]]}
    (folder / "From the lake.json").write_text(json.dumps(path), "utf-8")
    for name in ("Unfinished", "2-Later", "10-Last"):
        (folder / f"{name}.json").write_text('{"hour": "night"', "utf-8")
    there = tab.evaluate(WHERE)
    tab.keyboard.press("l")
    tab.click("#t-help")
    tab.wait_for_selector("#t-log .link")
    assert [e.inner_text() for e in tab.query_selector_all("#t-log .link")] == ["“Show me the camera paths”", "“record a path”"]
    tab.click("#t-log .link")                            # a request that can be clicked
    tab.wait_for_selector("#t-log .paths li")
    assert [e.inner_text() for e in tab.query_selector_all("#t-log .paths h3")] == ["2-Later", "10-Last", "From the lake", "Unfinished"] and len(tab.query_selector_all("#t-log .paths button")) == 1
    tab.click("#t-log .paths button")
    until(tab, "room.film.at > 0.2", 40)
    tab.keyboard.press("Space")
    tab.wait_for_timeout(300)
    at = tab.evaluate("room.film.at")
    tab.wait_for_timeout(400)
    assert tab.evaluate("room.film.at") == at and tab.inner_text("#p-play") == "Play"
    for key, to in (("ArrowRight", at + 5), ("Shift+ArrowLeft", at + 4), ("Home", 0)):
        tab.keyboard.press(key)
        until(tab, f"Math.abs(room.film.at - {to}) < {0.02 if to else 2}", 20)
    eye = tab.evaluate("[room.visitor.x, room.visitor.z]")
    assert eye == pytest.approx([-50, 20], abs=2) and tab.evaluate("document.getElementById('scene').clientWidth / document.getElementById('scene').clientHeight") == pytest.approx(16 / 9, abs=0.01)
    tab.keyboard.press("l")                              # no key does here what it does in the room
    tab.keyboard.press("Escape")
    until(tab, AWAY, 20)
    assert tab.evaluate(WHERE) == there and tab.evaluate("!Object.hasOwn(performance, 'now') && room.talk.open")
    tab.click("#open")
    tab.click("#flights")                                # and the same from the settings
    until(tab, "document.querySelectorAll('#t-log .paths').length === 2", 10)
    assert not tab.is_visible("#settings") and tab.is_visible("#talk")
