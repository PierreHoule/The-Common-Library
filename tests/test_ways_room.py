"""Stairs that carry their visitor, the way back to the start, and rides that can be skipped, in the real browser."""

import pytest

from test_browser import playwright, until  # noqa: F401  (fixtures)
from test_stacks_room import STILL, browser, shelves, still, tab, where  # noqa: F401  (fixtures)

START = "Math.hypot(room.visitor.x, room.visitor.z - 6.2) < 0.01 && room.visitor.y === 0"


def button(t):
    return t.inner_text("#home") if t.is_visible("#home") else ""


def test_up_the_iron_stair_by_walking_at_it_and_back_to_the_start_by_the_button(tab):
    tab.wait_for_timeout(400)
    assert button(tab) == ""                             # nobody has moved yet
    tab.focus("#scene")
    tab.evaluate("() => { room.visitor.yaw = 1.2; }")
    tab.keyboard.down("w")
    until(tab, "room.visitor.y > 1", 12)
    tab.keyboard.up("w")
    tab.wait_for_timeout(600)
    here = tab.evaluate("room.visitor.y")
    tab.wait_for_timeout(300)
    assert tab.evaluate("room.visitor.y") == pytest.approx(here, abs=0.01) and button(tab) == "Back to the start"
    tab.keyboard.down("w")
    until(tab, "room.visitor.y === 3.3 && !room.visitor.rail", 15)
    tab.keyboard.up("w")
    tab.click("#home")
    until(tab, "document.querySelector('#home').textContent === 'Skip to the start'", 3)
    until(tab, "room.visitor.y > 0.5 && room.visitor.y < 2.5", 15)
    tab.keyboard.press("s")                              # any key of movement ends it there
    until(tab, "!room.homing", 3)
    assert 0.3 < tab.evaluate("room.visitor.y") < 2.7
    tab.keyboard.press("h")
    until(tab, "room.homing", 3)
    until(tab, "!room.homing", 25)
    assert tab.evaluate(START)
    until(tab, "document.querySelector('#home').hidden", 2)


def test_the_stair_can_be_clicked_and_the_way_back_skipped(tab):
    tab.evaluate("() => { room.visitor.yaw = 1.15; }")
    tab.wait_for_timeout(300)
    x, y = tab.evaluate("room.on(...[2.1, 2.1, 5.52])")
    tab.mouse.move(x, y)
    until(tab, "document.querySelector('#caption').textContent === 'The stair: up to the gallery'", 3)
    tab.mouse.click(x, y)
    until(tab, "room.visitor.y === 3.3 && !room.visitor.rail", 25)
    tab.click("#home")
    until(tab, "room.homing", 3)
    tab.click("#home")
    until(tab, "!room.homing", 5)
    assert tab.evaluate(START)


def test_a_ride_is_gone_in_full_unless_it_is_skipped_and_the_way_back_begins_below(tab):
    tab.evaluate("void room.toFloor(2)")
    until(tab, "room.skippable", 15)
    until(tab, "document.querySelector('#home').textContent === 'Skip the ride' && /^Floor \\d of 3$/.test(document.querySelector('#passing').textContent)", 2)
    tab.click("#home")
    until(tab, f"{STILL} && room.lift.floor === 2", 10)
    assert tab.evaluate("room.visitor.y") == pytest.approx(-5.8)
    until(tab, "document.querySelector('#home').textContent === 'Back to the start'", 2)
    tab.click("#home")
    until(tab, "room.homing && !room.down", 25)
    until(tab, "!room.homing && !room.travelling", 25)
    assert tab.evaluate(START)


def test_the_stairs_of_the_stacks_and_the_walk_back_to_the_lift(tab):
    still(tab)
    tab.evaluate("void room.toFloor(1)")
    until(tab, f"{STILL} && room.whereabouts().floor === 1", 30)
    tab.evaluate("() => { room.settings.still = false; room.stage.motion.still = false; const c = -Math.PI / 3; Object.assign(room.visitor, { x: Math.cos(c) * 15.7, z: Math.sin(c) * 15.7, yaw: c + Math.PI / 2 + 0.25, pitch: 0 }); }")
    tab.focus("#scene")
    tab.keyboard.down("w")
    until(tab, "Math.abs(room.visitor.y + 5.8) < 1e-6 && !room.visitor.rail", 20)
    tab.keyboard.up("w")
    tab.keyboard.press("h")
    until(tab, "Math.hypot(room.visitor.x, room.visitor.z) < 1 && room.lift.moving", 40)
    tab.click("#home")
    until(tab, "!room.homing && !room.down", 15)
    assert tab.evaluate(START)


def test_with_reduced_motion_the_way_back_takes_no_time_and_nobody_bends_unasked(tab):
    tab.click("#open")
    assert tab.is_checked("[name=bend]")
    tab.check("[name=still]")
    assert not tab.is_checked("[name=bend]") and not tab.evaluate("room.visitor.stoops")
    tab.check("[name=bend]")
    assert tab.evaluate("room.visitor.stoops")
    tab.evaluate("void room.climb(true)")
    until(tab, "room.visitor.y === 3.3", 5)
    tab.click("#open")
    tab.click("#home")
    until(tab, "!room.homing", 5)
    assert tab.evaluate(START)


# ---- One book in the hand ----

def go_to(t, shelves, n):
    floor, aisle, row = where(shelves, n)
    t.evaluate("(w) => void room.take(w)", {"floor": floor, "aisle": aisle, "row": row})
    until(t, f"{STILL} && document.querySelector('#card h2')?.textContent === '{shelves.rows[n][1][8:]}'", 30)
    return {"floor": floor, "aisle": aisle, "row": row}


def test_a_volume_of_the_stacks_is_carried_up_and_read_at_the_lectern(tab, shelves):
    still(tab)
    n, other = [k for k in range(6200, 12_000) if shelves.rows[k][1] in shelves.held][:2]
    place = go_to(tab, shelves, n)
    title = f"Page {shelves.rows[n][1].rsplit('/', 1)[1]}"
    tab.click("#carry")
    until(tab, "room.held && room.hand.here", 10)
    assert tab.evaluate("room.down") and tab.evaluate("room.held.from") == place and title in tab.inner_text("#held") and tab.is_hidden("#card")
    # It has left a gap: what is in front of them now is not that volume.
    tab.focus("#scene")
    tab.keyboard.press("Enter")
    tab.wait_for_timeout(300)
    assert tab.is_hidden("#card") or tab.inner_text("#card h2") != shelves.rows[n][1][8:]
    # Another one takes its place in the hand, and the first goes back.
    second = go_to(tab, shelves, other)
    assert tab.inner_text("#carry") == "Take it instead of yours"
    tab.click("#carry")
    until(tab, f"room.held && room.held.from.row === {second['row']} && room.hand.here", 10)
    go_to(tab, shelves, n)
    tab.keyboard.press("Escape")
    # Up to the library with it, and to the lectern.
    tab.keyboard.press("h")
    until(tab, f"!room.homing && !room.down && {START}", 20)
    assert tab.is_visible("#held")
    tab.evaluate("void room.approach()")
    until(tab, "!room.visitor.air && Math.hypot(room.visitor.x, room.visitor.z) > 3")
    tab.mouse.move(640, 400)
    until(tab, "document.querySelector('#caption').textContent === 'The lectern: read the book you carry'", 3)
    tab.mouse.click(640, 400)
    until(tab, "room.reader.seated && !room.reader.busy", 15)
    assert tab.evaluate("room.reader.volume.title") == f"Page {shelves.rows[other][1].rsplit('/', 1)[1]}"
    assert tab.evaluate("room.held") is None and tab.is_hidden("#held")
    tab.keyboard.press("Escape")
    until(tab, "document.querySelector('#slip')?.innerText.includes('Go back down to it')", 15)


def test_a_carried_volume_can_be_sent_back_from_anywhere(tab, shelves):
    still(tab)
    n = next(k for k in range(6200, 12_000) if shelves.rows[k][1] in shelves.held)
    go_to(tab, shelves, n)
    tab.click("#carry")
    until(tab, "room.held && room.hand.here", 10)
    tab.click("#return")
    until(tab, "!room.held && !room.hand.here", 5)
    assert tab.is_hidden("#held") and "back in its place" in tab.inner_text("#said")
    go_to(tab, shelves, n)
    assert tab.inner_text("#carry") == "Take it with you"
    # One that nobody kept is not carried.
    lost = next(k for k in range(7000, 9000) if shelves.rows[k][1] not in shelves.held)
    go_to(tab, shelves, lost)
    tab.click("#carry")
    until(tab, "!document.querySelector('#slip').hidden || document.querySelector('#message').textContent !== ''", 15)
    assert tab.evaluate("room.held") is None and tab.is_hidden("#held")
