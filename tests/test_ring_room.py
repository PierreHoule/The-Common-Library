"""The sun room, the wings and the garden: the lift up to them, the way out and in, seats, and the way back, in the real browser."""

import math

import pytest

from commonlibrary import service
from test_browser import library_url, outside, playwright, room, until  # noqa: F401  (fixtures)
from test_stacks_room import browser, shelves, tab  # noqa: F401  (fixtures)

START = "Math.hypot(room.visitor.x, room.visitor.z - 6.2) < 0.01 && room.visitor.y === 0"


def walk(t, seconds, key="w"):
    t.focus("#scene")
    t.keyboard.down(key)
    t.wait_for_timeout(int(seconds * 1000))
    t.keyboard.up(key)


def test_the_lift_goes_up_to_the_sun_room_and_down_again(tab):
    tab.evaluate("() => room.place([-1.3, 0, 10.54], -1.57)")
    tab.mouse.move(640, 300)
    tab.mouse.move(640, 360)
    until(tab, "!document.querySelector('#caption').hidden && /sun room/.test(document.querySelector('#caption').textContent)", 5)
    tab.evaluate("() => room.choose()")
    assert [b.inner_text() for b in tab.query_selector_all("#slip button")] == ["Up to the sun room", "Down to the Closed Stacks", "Close"]
    tab.click("#slip button >> text=Up to the sun room")
    until(tab, "room.visitor.y === 5.9 && !room.travelling", 30)
    walk(tab, 2.5)
    assert tab.evaluate("room.visitor.x") < -4.2 and tab.evaluate("room.visitor.y") == pytest.approx(5.9)
    tab.evaluate("() => room.choose()")
    tab.click("#slip button >> text=Down to the library")
    until(tab, "room.visitor.y === 0 && !room.travelling", 40)
    walk(tab, 3.5)
    assert tab.evaluate("room.visitor.x") > -1


def test_through_a_passage_into_a_wing_and_home_on_foot(tab):
    tab.evaluate("() => room.place([0, 0, -10.5], 0)")
    walk(tab, 4)
    assert tab.evaluate("room.visitor.z") < -14.5
    tab.click("#home")
    until(tab, "room.homing", 3)
    until(tab, "!room.homing", 40)
    assert tab.evaluate(START)


def test_a_bench_can_be_sat_on_and_the_librarian_asked_from_the_garden(tab):
    tab.evaluate("() => room.sit([11.6, room.ground(11.6, 34.9), 34.9], -1.9, 0.7, 0.44)")
    until(tab, "room.visitor.sunk.length() > 0.7", 20)
    walk(tab, 0.6, "s")
    until(tab, "room.visitor.sunk.length() < 0.05", 5)
    assert not tab.evaluate("room.visitor.rest")
    tab.keyboard.press("h")
    until(tab, "room.homing", 3)
    tab.keyboard.press("h")                              # skipped: there at once
    until(tab, "!room.homing", 8)
    assert tab.evaluate(START)


def test_going_to_a_book_from_the_garden_begins_at_the_entrance(tab):
    tab.evaluate("() => { room.place([-40, room.ground(-40, 0), 0], 1.57); }")
    tab.wait_for_timeout(300)
    assert tab.evaluate("room.far()")
    tab.evaluate("() => void room.ashore()")
    until(tab, "!room.far()", 8)
    assert tab.evaluate(START)


def test_the_way_down_waits_for_a_car_that_is_up_in_the_sun_room(tab):
    tab.evaluate("() => room.place([-1.3, 0, 10.54], -1.57)")
    tab.evaluate("() => void room.hoist(true)")
    until(tab, "room.visitor.y === 5.9 && !room.travelling", 30)
    tab.evaluate("() => { room.place([0, 0, 6.2], 0); room.missed = 0; room.watch = setInterval(() => { if (!room.down && Math.hypot(room.visitor.x + 2.6, room.visitor.z - 10.54) < 0.7 && room.entrance.sunk < -0.05) room.missed++; }, 20); void room.sink(); }")
    until(tab, "room.down && !room.travelling", 60)
    assert tab.evaluate("() => { clearInterval(room.watch); return room.missed; }") == 0


def test_from_the_sun_room_straight_down_to_the_closed_stacks(tab):
    tab.evaluate("() => room.place([-1.3, 0, 10.54], -1.57)")
    tab.evaluate("() => void room.hoist(true)")
    until(tab, "room.visitor.y === 5.9 && !room.travelling", 30)
    tab.evaluate("() => room.choose()")
    tab.click("#slip button >> text=Down to the Closed Stacks")
    until(tab, "room.down && !room.travelling", 80)


def test_up_the_one_stair_from_the_gallery_and_home_from_the_sun_room(tab):
    tab.evaluate("() => room.place([0, 3.3, -7.3], 0)")
    walk(tab, 4.5)
    assert tab.evaluate("room.visitor.y") == pytest.approx(5.9) and tab.evaluate("room.visitor.z") < -11
    tab.click("#home")
    until(tab, "room.homing", 3)
    until(tab, "!room.homing", 60)
    assert tab.evaluate(START)


def test_up_a_turret_on_foot_and_home_again(tab):
    # As whoever holds the key down and looks where the steps go.
    tab.evaluate("""() => { const v = room.visitor, c = 26.3 * Math.SQRT1_2, g = 185 * Math.PI / 180; room.place([c + Math.cos(g) * 1.05, 0, c + Math.sin(g) * 1.05], 0);
        const wind = setInterval(() => { const x = v.x - c, z = v.z - c, way = Math.atan2(z, x) + Math.PI / 2 + (Math.hypot(x, z) - 1.05) * 1.2; if (v.y > 5.89) clearInterval(wind); else v.yaw = Math.atan2(Math.cos(way), -Math.sin(way)); }, 10); }""")
    tab.focus("#scene")
    tab.keyboard.down("w")
    until(tab, "room.visitor.y > 5.899", 20)            # one is carried up, at an even pace
    tab.keyboard.up("w")
    tab.evaluate("() => room.place([14.85, 5.9, 14.85], 0)")
    tab.click("#home")
    until(tab, "room.homing", 3)
    until(tab, "!room.homing", 90)
    assert tab.evaluate(START)


@pytest.mark.parametrize("turret", [0, 1, 2, 3])
def test_out_by_a_turret_and_back_in_again(tab, turret):
    # Out of a wing into the garden, turn round, and in again by the same doors, with the key held down all the while.
    tab.evaluate("""(k) => { const v = room.visitor, a = Math.PI / 4 + (k * Math.PI) / 2, x = Math.cos(a) * 26.3, z = Math.sin(a) * 26.3, at = (deg, r) => [x + Math.cos(a + deg * Math.PI / 180) * r, z + Math.sin(a + deg * Math.PI / 180) * r];
        const out = [at(127, 2.5), at(127, 1.5), at(110, 1.05), at(80, 1.05), at(50, 1.05), at(20, 1.2), at(0, 1.7), at(0, 2.6), at(0, 4.2)], way = [...out, ...out.slice(0, -1).reverse(), at(127, 3.3)]; let n = 0; window.trip = { out: false, back: false };
        const [sx, sz] = at(127, 3.3); room.place([sx, 0, sz], 0);
        const wind = setInterval(() => { const [tx, tz] = way[n]; if (Math.hypot(tx - v.x, tz - v.z) < 0.16) { if (n === out.length - 1) trip.out = v.y < -0.3; if (++n === way.length) { trip.back = Math.abs(v.y) < 0.01; clearInterval(wind); return; } } v.yaw = Math.atan2(way[n][0] - v.x, -(way[n][1] - v.z)); }, 8); }""", turret)
    tab.focus("#scene")
    tab.keyboard.down("w")
    try:
        until(tab, "trip.back", 30)
    finally:
        tab.keyboard.up("w")
    assert tab.evaluate("trip") == {"out": True, "back": True}


def spot(t, js):
    """Look straight at a place, and say what a click there would do."""
    t.evaluate("([p, to]) => { const y = p[1] + 1.65; room.place(p, Math.atan2(to[0] - p[0], -(to[2] - p[2])), Math.atan2(to[1] - y, Math.hypot(to[0] - p[0], to[2] - p[2]))); }", js)
    t.mouse.move(640, 361)
    t.mouse.move(640, 360)


def test_the_volumes_of_the_lobby_lead_down_to_what_they_list(tab, shelves):
    assert tab.evaluate("room.tomes.then((c) => c.tomes.length)") == sum(len(f) for f in shelves.library.stacks.plan()["floors"])
    at = tab.evaluate("room.tomes.then((c) => { const m = c.mesh.geometry.attributes.iPlace.array; return [m[0], m[1], m[2], m[3]]; })")
    from_ = [at[0] - math.cos(at[3]) * 0.8, 0, at[2] - math.sin(at[3]) * 0.8]
    spot(tab, [from_, at[:3]])
    until(tab, "/^General Catalogue, volume 1 ·/.test(document.querySelector('#caption').textContent)", 5)
    tab.mouse.click(640, 360)
    assert tab.inner_text("#card h2") == "General Catalogue, volume 1" and "captures" in tab.inner_text("#card dl")
    assert not tab.is_visible("#read") and not tab.is_visible("#carry")
    tab.click("#place")
    until(tab, "room.down && !room.travelling", 60)
    assert tab.evaluate("room.visitor.y") == 0


def test_seats_and_the_model_in_the_lobby(tab):
    spot(tab, [[-16.9, 0, -0.4], [-19.2, 1.2, 0]])
    until(tab, "document.querySelector('#caption').textContent === 'A model of the library'", 5)
    for says, at, to in [("A window seat", [-22.2, 0, 9.88], [-22.91, 0.4, 10.2]), ("A table in an alcove", [-20.4, 0, 9.07], [-21.58, 0.72, 9.6])]:
        spot(tab, [at, to])
        until(tab, f"document.querySelector('#caption').textContent.startsWith('{says}')", 5)
        tab.mouse.click(640, 360)
        until(tab, "room.visitor.sunk.length() > 0.55", 20)
        tab.wait_for_timeout(1800)                       # the view turns a little longer
        walk(tab, 0.6, "s")
        until(tab, "room.visitor.sunk.length() < 0.05", 5)
    tab.keyboard.press("h")
    until(tab, "room.homing", 3)
    until(tab, "!room.homing", 60)
    assert tab.evaluate(START)


def test_every_page_has_its_butterfly_and_a_click_on_it_opens_the_page(room, outside):  # noqa: F811
    """The one page of this library is a hostile one: its title is only ever text, here too."""
    outside.hits.clear()
    open_tab, url = room
    tab, wrong = open_tab(), []
    tab.on("pageerror", lambda e: wrong.append(str(e)))
    tab.goto(url)
    until(tab, "!!window.room")
    assert tab.evaluate("[room.collected, room.books]") == [1, 1]
    bug = tab.evaluate("room.insect(1)")
    spot(tab, [bug["from"], bug["at"]])
    until(tab, "document.querySelector('#caption').textContent.includes('hostile.test')", 5)
    assert tab.inner_text("#caption").startswith(bug["title"])
    tab.mouse.click(640, 360)
    until(tab, "!document.querySelector('#card').hidden", 5)
    assert tab.inner_text("#card h2") == bug["title"]
    assert not wrong and outside.hits == [] and tab.evaluate("window.pwned") is None
    tab.close()


def test_what_there_is_to_see_in_the_cabinet_says_what_it_is(tab):
    says = "document.querySelector('#caption').textContent"
    for at, to, start in [([18.6, 0, -4.6], [16.6, 1.5, -4.2], "A slice of a great tree"), ([15.9, 0, 4.1], [13.45, 1.3, 3.6], "An empty drawer"), ([19.6, 0, 6.4], [17.1, 0.47, 5.97], "The lily pool"), ([19.9, 0, 4.4], [17.66, 0.82, 4.45], "The bridge")]:
        spot(tab, [at, to])
        until(tab, f"{says}.startsWith('{start}')", 5)


def test_a_click_on_the_bridge_leads_onto_it_and_a_click_on_the_floor_down_again(tab):
    spot(tab, [[19.9, 0, 4.4], [17.66, 0.82, 4.45]])
    until(tab, "document.querySelector('#caption').textContent.startsWith('The bridge')", 5)
    tab.mouse.click(640, 360)
    until(tab, "Math.abs(room.visitor.y - 0.82) < 0.02", 12)
    until(tab, "!room.visitor.rail", 8)
    tab.wait_for_timeout(2500)          # they turn to look down at the fish
    spot(tab, [[17.656, 0.82, 4.454], [14.6, 0, 6.2]])
    tab.mouse.click(640, 360)
    until(tab, "room.visitor.y === 0 && room.visitor.x < 16", 12)


def test_a_seat_before_the_aquarium_and_the_fish_come_to_be_fed(tab):
    assert tab.evaluate("room.tank") and tab.evaluate("room.tank.then((s) => s.length)") == 4
    spot(tab, [[25.4, 0, 0], [27.1, 1.05, 0]])
    until(tab, "document.querySelector('#caption').textContent === 'The aquarium: feed the fish'", 5)
    tab.mouse.click(640, 360)
    until(tab, "/45 cardinal tetras/.test(document.body.innerText)", 5)
    spot(tab, [[23.6, 0, 0], [25.0, 0.45, 0]])
    until(tab, "document.querySelector('#caption').textContent === 'A bench before the aquarium: sit down'", 5)
    tab.mouse.click(640, 360)
    until(tab, "room.visitor.sunk.length() > 0.55", 20)
    tab.wait_for_timeout(1800)
    walk(tab, 0.6, "s")
    until(tab, "room.visitor.sunk.length() < 0.05", 5)
    tab.keyboard.press("h")
    until(tab, "room.homing", 3)
    until(tab, "!room.homing", 60)
    assert tab.evaluate(START)


def test_the_eyes_grow_used_to_the_light_of_the_cabinet_but_not_to_clouds(tab):
    white = "room.white"
    tab.evaluate("() => room.place([18.6, 0, -1], 1.57)")
    until(tab, f"{white}[2] > 1.6 && {white}[0] < 0.9", 12)
    tab.keyboard.press("Escape")
    tab.evaluate("() => { document.querySelector('#settings').hidden = false; }")
    tab.click("input[value=overcast]")
    until(tab, f"room.settings.hour === 'overcast' && Math.abs({white}[2] - 1) < 0.05", 15)
    tab.evaluate("() => room.place([0, 0, 6.2], 0)")
    tab.click("input[value=night]")
    tab.wait_for_timeout(1500)
    assert tab.evaluate(white) == pytest.approx([1, 1, 1], abs=0.05)


CRAFT = "room.drone.craft.at"


def aboard(tab, x=-23.0, z=2.6):
    """Walk up to the drone on the terrace and sit down in it."""
    tab.evaluate("([x, z]) => { localStorage.removeItem('drone'); Object.assign(room.drone.craft.at, { x: -19.6, y: 5.93, z: 0, yaw: -Math.PI / 2, landed: true, run: 0 }); room.place([x, 5.9, z], 1); }", [x, z])
    tab.evaluate("() => void room.drone.embark()")
    until(tab, "room.visitor.flying", 15)


def test_the_drone_flies_as_the_keys_say_and_lands_by_itself(tab):
    aboard(tab)
    tab.keyboard.down("ArrowUp"); tab.wait_for_timeout(2600); tab.keyboard.up("ArrowUp")  # noqa: E702
    assert tab.evaluate(f"{CRAFT}.y") > 8
    tab.evaluate("() => { room.visitor.yaw = -Math.PI / 2; }")
    walk(tab, 2.5, "w")
    x = tab.evaluate(f"{CRAFT}.x")
    assert x < -26, x
    until(tab, f"Math.hypot({CRAFT}.vx, {CRAFT}.vz) < 0.3", 12)      # it comes to rest by itself, and stays up
    assert not tab.evaluate(f"{CRAFT}.landed") and tab.evaluate(f"{CRAFT}.x") < x - 2
    tab.keyboard.press("h")
    until(tab, f"{CRAFT}.landed", 60)
    tab.keyboard.press("h")
    until(tab, "!room.visitor.flying && !room.visitor.air", 10)
    assert tab.evaluate(f"Math.hypot(room.visitor.x - {CRAFT}.x, room.visitor.z - {CRAFT}.z)") < 2.5


def test_whoever_is_called_away_in_the_air_is_in_the_library_and_the_drone_on_its_pad(tab):
    aboard(tab)
    tab.keyboard.down("ArrowUp"); tab.wait_for_timeout(2500); tab.keyboard.up("ArrowUp")  # noqa: E702
    tab.evaluate("() => void room.ashore()")
    until(tab, "!room.far()", 8)
    assert tab.evaluate(START)
    assert not tab.evaluate("room.visitor.flying || !!room.visitor.air")
    assert tab.evaluate(f"{CRAFT}.landed && Math.abs({CRAFT}.x + 19.6) < 0.1 && Math.abs({CRAFT}.y - 5.93) < 0.1")


def test_two_switches_in_the_drone_count_only_on_board(tab):
    seen = "room.drone.craft.meshes.still.every(m => m.visible)"
    tab.focus("#scene")
    tab.keyboard.press("v")
    assert tab.evaluate(seen) and tab.is_hidden("#craft") and tab.is_hidden("#lamps")
    aboard(tab)
    until(tab, "!document.querySelector('#craft').hidden", 5)
    assert tab.inner_text("#craft") == "Drone: shown" and tab.inner_text("#lamps") == "Headlights: on"
    tab.keyboard.press("v")
    tab.click("#lamps")
    until(tab, f"!({seen}) && room.drone.craft.lamp < 0.02", 8)
    assert tab.inner_text("#craft") == "Drone: hidden" and tab.inner_text("#lamps") == "Headlights: off"
    tab.keyboard.press("h")
    until(tab, f"!room.visitor.flying && !room.visitor.air && {seen}", 12)      # whoever stands beside it sees it
    assert tab.is_hidden("#craft") and not tab.evaluate("room.drone.craft.shown")


def test_the_wheel_brings_things_nearer_in_steps_and_shows_more_of_them(tab):
    zoom = "room.visitor.zoom"
    tab.mouse.move(640, 300)
    for _ in range(5):
        tab.mouse.wheel(0, -100)
        tab.wait_for_timeout(60)
    until(tab, f"{zoom} === 3", 6)                          # there are three steps in, and the wheel goes no farther
    assert tab.inner_text("#zoom") == "3.0×"
    until(tab, "document.querySelector('#zoom').hidden", 5)
    yaw = tab.evaluate("room.visitor.yaw")
    tab.mouse.down(); tab.mouse.move(740, 300, steps=4); tab.mouse.up()  # noqa: E702
    assert abs(tab.evaluate("room.visitor.yaw") - yaw) == pytest.approx(0.08, abs=0.01)      # the head turns three times more slowly
    tab.keyboard.press("0")
    until(tab, f"{zoom} === 1", 6)
    for _ in range(3):
        tab.keyboard.press("-")
    until(tab, f"Math.abs({zoom} * 1.5 - 1) < 1e-6", 6)


def test_the_teleportals_can_be_put_away_and_come_back(tab):
    under = "(() => { const V = room.visitor.sunk.constructor; return room.portals.under(new V(0, 1.6, 4), new V(0, -1, 0)); })()"
    there = "(() => { let n = 0; room.stage.scene.traverse((m) => { if (m.visible && m.material?.name === 'film') n++; }); return n; })()"
    assert tab.evaluate(there) == 7 and tab.evaluate(under)
    tab.click("#open")
    tab.uncheck("[name=portals]")
    until(tab, f"{there} === 0", 10)
    assert tab.evaluate(under) is None and tab.evaluate("JSON.parse(localStorage.room).portals") is False
    # One walks across the place where a ring stood, and stays there.
    tab.click("#open")
    tab.evaluate("() => room.before(0, 1)")
    walk(tab, 1.2)
    assert tab.evaluate("Math.hypot(room.visitor.x + 43, room.visitor.z + 9)") < 3
    # Whoever stands where a ring comes up is moved out of its way.
    tab.evaluate("() => room.before(0, 0.01)")
    tab.click("#open")
    tab.check("[name=portals]")
    until(tab, f"{there} === 7", 10)
    assert 1 < tab.evaluate("Math.hypot(room.visitor.x + 43, room.visitor.z + 9)") < 1.3


def test_a_screenshot_is_the_view_alone_as_large_as_on_the_screen(tab, tmp_path, monkeypatch):
    monkeypatch.setattr(service, "SCREENSHOTS", tmp_path / "screenshots")
    tab.focus("#scene")
    tab.wait_for_timeout(1500)
    tab.keyboard.press("p")
    until(tab, "document.querySelector('#said').textContent.startsWith('Saved: screenshots/')", 10)
    (file,) = (tmp_path / "screenshots").iterdir()
    assert f"screenshots/{file.name}" in tab.inner_text("#said")
    png = file.read_bytes()
    assert [int.from_bytes(png[k:k + 4], "big") for k in (16, 20)] == tab.evaluate("[document.querySelector('#scene').width, document.querySelector('#scene').height]")
    assert len(png) > 300_000                               # an empty canvas would make a far smaller file
    tab.click("#enquire")
    tab.fill("#t-words", "")
    tab.type("#t-words", "epic poem")
    tab.wait_for_timeout(500)
    assert len(list((tmp_path / "screenshots").iterdir())) == 1      # a letter that is typed is only a letter


@pytest.mark.parametrize("turret, x, y, says, tells", [
    (0, -0.332, 1.192, "The way to Latin", "Etruscans"), (1, 0, 1.25, "Ariadne", "clew"), (3, 0, 1.1, "Silphium, only sketched", "Cyrene")])
def test_what_is_shown_in_a_turret_tells_about_itself(tab, turret, x, y, says, tells):
    # All three are on the wall that no open door covers. `x` counts to the right, `y` from the floor.
    a = math.radians(45 + 90 * turret)
    face = a + math.radians(45)
    at = [26.3 * math.cos(a) + 0.95 * math.cos(face) - x * math.sin(face), 0, 26.3 * math.sin(a) + 0.95 * math.sin(face) + x * math.cos(face)]
    tab.evaluate("""([at, yaw, pitch]) => { room.place(at, yaw); room.visitor.pitch = pitch; }""", [at, math.atan2(math.cos(face), -math.sin(face)), math.atan2(y - 1.66, 0.83)])
    tab.mouse.move(600, 300)
    tab.mouse.move(640, 360)
    until(tab, f"!document.querySelector('#caption').hidden && document.querySelector('#caption').textContent.includes({says!r})", 8)
    tab.mouse.click(640, 360)
    until(tab, f"document.querySelector('#said').textContent.includes({tells!r})", 3)
    if turret == 0:
        assert tab.evaluate("room.outside.towers.route.uWayOn.value") == 1
