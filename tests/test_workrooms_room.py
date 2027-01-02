"""The Sorting Hall in the real browser: a new site from the first question to an open book, with nothing but clicks and keys."""

import math
import socket
import threading
import time
from types import SimpleNamespace

import pytest
import uvicorn

from commonlibrary.library import Library
from commonlibrary.service import create_app
from commonlibrary.storage import Lock
from commonlibrary.works import Works
from fakecrawl import Net, Reader, sorter
from test_browser import playwright, until  # noqa: F401  (fixtures)
from test_reading import browser  # noqa: F401  (fixture)
from test_works import CRAWL, LATER, NEXT, NOW

READY = "!room.sorting && !room.reader.busy"


@pytest.fixture
def library(tmp_path):
    """A library that holds nothing yet, on a crawl held in memory. Each page takes a moment, as it would."""
    net = Net(CRAWL)
    get = net.get_range
    net.pause = 0.15
    net.get_range = lambda path, *a: (time.sleep(net.pause if "-w" in path else 0), get(path, *a))[1]
    lib = Library(tmp_path / "data", net, NOW, root=tmp_path)
    for name, prefix in (("Selected Collection", "S"), ("Cabinet of the Ordinary Web", "C")):
        lib.catalogue.collection(name, prefix)
    lib.search._embedder = Reader()
    works = Works(lib)
    works.lock = Lock(tmp_path / "data").__enter__()
    works._engines = lambda gpu: (Reader(), sorter)
    works.start()
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(create_app(lib, port, works), port=port, log_level="error"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        time.sleep(0.05)
    yield SimpleNamespace(net=net, url=f"http://127.0.0.1:{port}/", library=lib, works=works, port=port)
    server.should_exit = True
    works.close()
    thread.join(10)
    lib.close()
    works.lock.__exit__()


@pytest.fixture
def tab(browser, library):  # noqa: F811
    t = browser.new_page(viewport={"width": 1280, "height": 800})
    t.wrong, t.asked = [], []
    t.on("pageerror", lambda e: t.wrong.append(str(e)))
    t.on("request", lambda r: t.asked.append(r.url))
    t.goto(library.url)
    until(t, "!!window.room?.whole", 60)
    t.evaluate("() => { room.settings.still = true; room.stage.motion.still = true; }")
    yield t
    assert t.wrong == [] and all(u.startswith((library.url, "blob:", "data:")) for u in t.asked)
    t.close()


def press(t, panel, name):
    t.locator(f"#{panel}").get_by_role("button", name=name, exact=True).first.click()


def says(t, panel):
    return t.inner_text(f"#{panel}")


def order(t, site="garden.test", cap="6", home=None):
    """From the question to a signed slip."""
    t.focus("#scene")
    t.keyboard.press("o")
    if t.locator("#office .tabs [aria-pressed=true]").inner_text() != "New order":
        press(t, "office", "New order")
    t.fill("#office [name=site]", site)
    t.keyboard.press("Enter")
    until(t, "document.querySelector('#office').innerText.includes('Read the index')")
    press(t, "office", "Read the index")
    until(t, "!!document.querySelector('#office .terms')")
    t.fill("#office [name=cap]", cap)
    if home:
        t.select_option("#office .terms [name=collection]", "new")
        t.fill("#office .terms [name=new]", home)
    press(t, "office", "Ask for a quote")
    until(t, "!!document.querySelector('#office .quote')")


def test_a_new_site_from_start_to_finish(tab, library):
    assert tab.evaluate("room.books") == 0
    order(tab, home="Garden papers")
    slip = says(tab, "office")
    assert "Books\n6" in slip and "To download" in slip and "On disk afterwards" in slip and "Time\nabout" in slip and "Garden papers (GP)" in slip
    assert not any("-w" in path for path in library.net.asked)                # nothing was fetched before the signature
    until(tab, "room.registrar.mood === 2")
    frames = tab.evaluate("room.frames")
    press(tab, "office", "Sign the order")
    until(tab, "document.querySelector('#office').innerText.includes('under way')")
    assert tab.evaluate("room.goods.lit") and tab.locator("#office progress").count()
    until(tab, "room.cart.here && room.wire.status.cart === 6", 40)
    assert tab.evaluate("room.frames") > frames + 30                          # the room went on all the while
    assert tab.evaluate("room.books") == 0                                    # on the cart, not yet on the shelves
    until(tab, "document.querySelector('#office').innerText.includes('Shelve them')")
    press(tab, "office", "Shelve them")
    until(tab, f"room.books === 6 && {READY}")
    until(tab, "!room.cart.here && room.wire.status.cart === 0")
    tab.keyboard.press("Escape")
    # They can be found, stood before, and read, all without reloading the page.
    tab.focus("#scene")
    tab.keyboard.press("b")
    until(tab, "document.querySelectorAll('#workshop .volumes li').length === 6")
    assert "GP-000001" in says(tab, "workshop")
    tab.locator("#workshop .volumes .slip").first.click()
    until(tab, "room.lectern.state === 'open' && room.reader.volume && !room.reader.busy", 40)
    assert tab.evaluate("room.reader.volume.shelfmark").startswith("GP-") and "Your own collections: Garden papers (GP)" in tab.evaluate("document.querySelector('#stock').textContent")
    assert tab.evaluate("performance.getEntriesByType('navigation').length") == 1


def test_an_order_is_stopped_and_taken_up_again(tab, library):
    library.net.pause = 0.6
    order(tab, cap="24")
    press(tab, "office", "Sign the order")
    until(tab, "(room.wire.status.orders[0].progress.done ?? 0) > 1", 30)
    press(tab, "office", "Stop it")
    until(tab, "['stopped', 'cancelled'].includes(room.wire.status.orders[0].state)")
    until(tab, "document.querySelector('#office').innerText.includes('Go on with it')")
    library.net.pause = 0
    press(tab, "office", "Go on with it")
    until(tab, "!!document.querySelector('#office .quote')")
    press(tab, "office", "Sign the order")
    until(tab, "room.wire.status.orders[0].state === 'done'", 40)
    assert library.library.catalogue.db.execute("SELECT COUNT(*), COUNT(DISTINCT url) FROM volume").fetchone()[:] == (24, 24)


def test_a_site_that_refuses_and_one_that_is_not_there(tab):
    for site, words in (("closed.test", "robots.txt"), ("nowhere.test", "")):
        tab.focus("#scene")
        tab.keyboard.press("o")
        tab.wait_for_timeout(400)
        tab.fill("#office [name=site]", site)
        tab.keyboard.press("Enter")
        until(tab, "[...document.querySelectorAll('#office button')].some(b => b.textContent === 'Read the index')")
        press(tab, "office", "Read the index")
        until(tab, "[...document.querySelectorAll('#office button')].some(b => b.textContent === 'Look at the live page instead')")
        assert not tab.locator("#office .terms").count() and "Captures" in says(tab, "office")
        tab.keyboard.press("Escape")


@pytest.fixture
def stocked(tab, library):
    """Twenty-four books from the garden, on the shelves."""
    order(tab, cap="24")
    press(tab, "office", "Sign the order")
    until(tab, "room.wire.status.cart === 24 && room.cart.here", 60)
    until(tab, "[...document.querySelectorAll('#office button')].some(b => b.textContent === 'Shelve them')")
    press(tab, "office", "Shelve them")
    until(tab, f"room.books === 24 && {READY}")
    tab.keyboard.press("Escape")
    return tab


def slip(t, change, to=None):
    t.select_option("#workshop [name=change]", change)
    if to:
        t.select_option("#workshop [name=to]", to)
    press(t, "workshop", "Write the slip")
    until(t, "!!document.querySelector('#workshop .paper h3')")


def test_the_workshop(stocked, library):
    t, db = stocked, library.library.catalogue.db
    one = lambda sql: db.execute(sql).fetchone()[0]  # noqa: E731
    t.focus("#scene")
    t.keyboard.press("b")
    until(t, "document.querySelectorAll('#workshop .volumes li').length === 24")
    # A topic is corrected on a slip, the book moves, and it can be undone.
    t.locator("#workshop .volumes input").first.check()
    slip(t, "topic", "Literature")
    assert one("SELECT COUNT(*) FROM volume WHERE my_topic = 'Literature'") == 0     # a slip alone does nothing
    press(t, "workshop", "Sign")
    until(t, f"document.querySelectorAll('#workshop .done').length === 1 && {READY}")
    assert one("SELECT COUNT(*) FROM volume WHERE my_topic = 'Literature'") == 1
    press(t, "workshop", "Undo")
    until(t, "!document.querySelector('#workshop .done')")
    assert one("SELECT COUNT(*) FROM volume WHERE my_topic = 'Literature'") == 0
    # Withdrawn, seen in the bin, and the bin emptied.
    until(t, "document.querySelectorAll('#workshop .volumes li').length === 24")
    for k in range(3):
        t.locator("#workshop .volumes input").nth(k).check()
    slip(t, "withdraw")
    press(t, "workshop", "Sign")
    until(t, f"room.books === 21 && {READY}")
    press(t, "workshop", "Bin and log")
    until(t, "document.querySelector('#workshop').innerText.includes('3 volumes in the bin')")
    press(t, "workshop", "Empty it…")
    until(t, "[...document.querySelectorAll('#workshop button')].some(b => b.textContent === 'Remove them for good')")
    assert one("SELECT COUNT(*) FROM volume") == 24
    press(t, "workshop", "Remove them for good")
    until(t, "document.querySelector('#workshop').innerText.includes('The bin is empty')")
    assert one("SELECT COUNT(*) FROM volume") == 21
    # A collection of one's own.
    press(t, "workshop", "Collections")
    until(t, "!!document.querySelector('#workshop .terms')")
    t.fill("#workshop .terms [name=name]", "Night reading")
    press(t, "workshop", "Make it")
    until(t, "document.querySelector('#workshop').innerText.includes('Night reading (NR)')")
    press(t, "workshop", "Find")
    until(t, "document.querySelectorAll('#workshop .volumes li').length === 21")
    t.locator("#workshop .volumes input").first.check()
    slip(t, "collection", str(one("SELECT id FROM collection WHERE name = 'Night reading'")))
    press(t, "workshop", "Sign")
    until(t, f"!!document.querySelector('#workshop .done') && {READY} && document.querySelector('#stock').textContent.includes('Night reading (NR)')")


def test_a_new_crawl_and_two_editions_compared(stocked, library):
    t = stocked
    library.net.crawls[NEXT.name] = NEXT
    library.library.crawls.check(now=True)
    t.focus("#scene")
    t.keyboard.press("o")
    press(t, "office", "Crawls")
    until(t, f"document.querySelector('#office').innerText.includes('Fetch the map of {LATER}')")
    press(t, "office", f"Fetch the map of {LATER}")
    until(t, "!document.querySelector('#upkeep').hidden && !room.wire.status.task && room.wire.status.past.length > 0")
    t.keyboard.press("Escape")
    t.focus("#scene")
    t.keyboard.press("o")
    press(t, "office", "Crawls")
    until(t, f"document.querySelector('#office').innerText.includes('Orders come from\\n{LATER}')")
    press(t, "office", "Look for newer editions of what I hold")
    until(t, "[...document.querySelectorAll('#office button')].some(b => b.textContent === 'What does the crawl have?')")
    press(t, "office", "What does the crawl have?")
    until(t, "[...document.querySelectorAll('#office button')].some(b => b.textContent === 'Read the index')")
    press(t, "office", "Read the index")
    until(t, "!!document.querySelector('#office .terms')")
    press(t, "office", "Ask for a quote")
    until(t, "!!document.querySelector('#office .quote')")
    press(t, "office", "Sign the order")
    until(t, "room.wire.status.cart === 1", 40)
    until(t, "[...document.querySelectorAll('#office button')].some(b => b.textContent === 'Shelve them')")
    press(t, "office", "Shelve them")
    until(t, f"room.books === 25 && {READY}")
    t.keyboard.press("Escape")
    t.evaluate("n => void room.reader.order({ id: n })", library.library.catalogue.db.execute("SELECT MAX(id) FROM volume").fetchone()[0])
    until(t, "room.lectern.state === 'open' && !room.reader.busy", 40)
    t.keyboard.press("i")
    until(t, "document.querySelector('#side').innerText.includes('Other editions')")
    t.locator("#side").get_by_role("button", name="Compare").click()
    until(t, "document.querySelector('#compare ins')?.textContent.length > 0 && document.querySelector('#compare').innerText.includes('about pruning')")
    t.keyboard.press("Escape")
    assert t.is_hidden("#compare") and t.evaluate("room.reader.seated")


def test_upkeep(stocked, library, tmp_path_factory):
    t, db, elsewhere = stocked, library.library.catalogue, tmp_path_factory.mktemp("drive") / "library"
    t.focus("#scene")
    t.keyboard.press("u")
    until(t, "document.querySelector('#upkeep').innerText.includes('Together')")
    press(t, "upkeep", "Back-ups")
    until(t, "[...document.querySelectorAll('#upkeep button')].some(b => b.textContent === 'Make a back-up')")
    press(t, "upkeep", "Make a back-up")
    until(t, "document.querySelector('#upkeep').innerText.includes('24 volumes')", 30)
    db.db.execute("UPDATE volume SET withdrawn = '2026-12-24' WHERE id < 4")
    db.db.commit()
    press(t, "upkeep", "Go back to it…")
    press(t, "upkeep", "Restore this back-up")
    until(t, "!room.wire.status.shut && room.wire.status.past?.some(p => p.kind === 'restore' && !p.error)", 40)
    until(t, f"room.books === 24 && {READY}")
    assert library.library.catalogue.db.execute("SELECT COUNT(*) FROM volume WHERE withdrawn IS NULL").fetchone()[0] == 24
    press(t, "upkeep", "Move the data")
    until(t, "!!document.querySelector('#upkeep [name=place]')")
    t.fill("#upkeep [name=place]", str(elsewhere))
    press(t, "upkeep", "Look at that folder")
    until(t, "[...document.querySelectorAll('#upkeep button')].some(b => b.textContent === 'Move it')")
    press(t, "upkeep", "Move it")
    until(t, "!room.wire.status.shut && !room.wire.status.task && room.wire.status.past?.some(p => p.kind === 'move' && !p.error)", 40)
    assert library.library.folder == elsewhere and (elsewhere / "catalogue").exists()


@pytest.mark.parametrize("key,panel", [("o", "office"), ("b", "workshop"), ("u", "upkeep")])
def test_every_panel_works_from_the_keyboard_alone(tab, key, panel):
    tab.focus("#scene")
    tab.keyboard.press(key)
    assert tab.is_visible(f"#{panel}") and tab.evaluate(f"document.querySelector('#{panel}').contains(document.activeElement)")
    tab.wait_for_timeout(500)
    reached = set()
    tab.focus(f"#{panel} .tabs button")
    for _ in range(60):
        tab.keyboard.press("Tab")
        if not tab.evaluate(f"document.querySelector('#{panel}').contains(document.activeElement)"):
            break
        reached.add(tab.evaluate("document.activeElement.innerText || document.activeElement.name || document.activeElement.type"))
    assert "Close" in reached and len(reached) > 4, reached
    tab.set_viewport_size({"width": 390, "height": 780})
    for k in range(tab.locator(f"#{panel} .tabs button").count() - 1):                                                # and none is wider than a small window
        tab.locator(f"#{panel} .tabs button").nth(k).click()
        tab.wait_for_timeout(300)
        assert tab.evaluate(f"(p => p.scrollWidth <= p.clientWidth)(document.querySelector('#{panel}'))"), k
    tab.focus(f"#{panel} .tabs button")
    tab.keyboard.press("Escape")
    assert tab.is_hidden(f"#{panel}") and tab.evaluate("document.activeElement.id") == "scene"


def test_the_hall_can_be_walked_into_and_clicked(tab):
    tab.evaluate("() => void room.visit('counter')")
    until(tab, "Math.hypot(room.visitor.x - 7.24, room.visitor.z - 18.38) < 0.05")
    x, y = tab.evaluate("room.on(room.registrar.body.x, 1.2, room.registrar.body.z)")
    tab.mouse.click(x, y)
    until(tab, "!document.querySelector('#office').hidden")


def test_from_anywhere_in_the_hall_a_click_goes_to_what_is_under_it(tab):
    """The lift is behind the wing's wall. For a day it took every click made from the left half of the room."""
    turn = """([x, z, to]) => { const v = room.visitor, dx = to[0] - x, dz = to[2] - z; Object.assign(v, { x, z, y: 0, eye: 1.62, goal: null, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(to[1] - 1.62, Math.hypot(dx, dz)) }); }"""
    caption = lambda: tab.inner_text("#caption")

    def aim(x, z, to):
        tab.evaluate(turn, [x, z, to])
        tab.wait_for_timeout(60)
        px, py = tab.evaluate("(p) => room.on(...p)", to)
        tab.mouse.move(px + 1, py)
        tab.mouse.move(px, py)
        tab.wait_for_timeout(200)
        return px, py

    body = lambda who, h: [tab.evaluate(f"room.{who}.body.x"), h, tab.evaluate(f"room.{who}.body.z")]
    tab.evaluate("() => void room.visit('table')")
    until(tab, "room.visitor.z > 17")
    tab.wait_for_timeout(500)
    clicked = set()
    for x, z in ((-6.5, 17.6), (-2.6, 18.4), (0.0, 17.5), (2.8, 18.4), (6.5, 17.6)):                        # near, and across the room
        for who, words, panel in (("cataloguer", "Catalina, the cataloguer", "workshop"), ("registrar", "Aquinas, the registrar", "office")):
            to = body(who, 1.3)
            px, py = aim(x, z, to)
            far = ((to[0] - x) ** 2 + (to[2] - z) ** 2) ** 0.5
            assert caption() == words or (far > 6.6 and caption() == ""), (x, z, who, far, caption())       # nobody answers from more than 7 m away
            if far < 6.6 and abs(x) == 6.5:
                clicked.add(who)
                tab.mouse.click(px, py)
                until(tab, f"!document.querySelector('#{panel}').hidden")
                assert not tab.evaluate("room.down || room.travelling")
                tab.keyboard.press("Escape")
        for to in ([-13.0, 1.4, 14.0], [0, 1.6, 25.3], [-3.5, 1.6, 13.3], [13.0, 1.4, 14.0], [0, 1.4, 13.2]):          # and whatever the walls hold
            aim(x, z, to)
            assert "Closed Stacks" not in caption(), (x, z, to, caption())
    assert clicked == {"cataloguer", "registrar"}
    aim(-2.8, 10.54, [-4.2, 1.3, 10.0])                                                                     # in the lift itself it is the lift
    assert caption() == "The buttons of the lift: up to the sun room, or down to the Closed Stacks"


def test_the_androids_room_is_entered_by_its_arch_and_one_can_sit_there(tab):
    tab.evaluate("() => room.place([7.6, 0, 15.2], -0.5)")
    tab.evaluate("() => { const v = room.visitor; v.yaw = Math.atan2(6.6 - v.x, -(11.4 - v.z)); }")
    tab.focus("#scene")
    tab.keyboard.down("w")
    until(tab, "Math.hypot(room.visitor.x, room.visitor.z) < 12", 15)
    tab.keyboard.up("w")
    assert tab.evaluate("room.outside.near_.den && !room.far()")
    # Four alcoves side by side, and each says whose it is.
    tab.evaluate("() => { room.place([8.5, 0, 4.5], 0); const v = room.visitor; v.yaw = Math.PI / 2; }")
    for name, t in (("Catalina's alcove", 57), ("Liberace's alcove", 66), ("An alcove without a name", 75)):
        tab.evaluate("([t]) => { const v = room.visitor, a = t * Math.PI / 180, x = Math.sin(a) * 12.6, z = Math.cos(a) * 12.6; v.yaw = Math.atan2(x - v.x, -(z - v.z)); v.pitch = 0; }", [t])
        tab.wait_for_timeout(250)
        tab.mouse.move(641, 400)
        tab.mouse.move(640, 400)
        until(tab, f"document.querySelector('#caption').textContent === {name!r}", 5)
    # And home again on foot, out by the hall.
    tab.evaluate("() => { room.settings.still = room.stage.motion.still = false; void room.homeward(); }")
    until(tab, "Math.hypot(room.visitor.x, room.visitor.z) > 14", 20)
    tab.evaluate("() => room.skip()")
    until(tab, "Math.hypot(room.visitor.x, room.visitor.z - 6.2) < 0.01", 20)


def test_the_lift_is_sent_from_its_machine_room_and_comes_back_for_whoever_walks_up_to_it(tab):
    """One goes in by the door of the hall and turns the telegraph. The wheel turns only while the lift moves."""
    caption = lambda words: until(tab, f"document.querySelector('#caption').textContent === {words!r}", 5)

    def point(x, y, z):
        tab.evaluate("([x, y, z]) => { const v = room.visitor; v.yaw = Math.atan2(x - v.x, -(z - v.z)); v.pitch = Math.atan2(y - v.eye, Math.hypot(x - v.x, z - v.z)); }", [x, y, z])
        tab.wait_for_timeout(300)
        px, py = tab.evaluate("(p) => room.on(...p)", [x, y, z])
        tab.mouse.move(px + 1, py)
        tab.mouse.move(px, py)
        return px, py

    tab.evaluate("() => room.place([-7.4, 0, 15.6], 0)")
    x, y = point(-6.66, 1.2, 11.55)
    caption("The lift's machine room")
    tab.mouse.click(x, y)
    until(tab, "Math.hypot(room.visitor.x, room.visitor.z) < 12.5 && room.outside.near_.works && !room.far()", 20)
    tab.evaluate("() => { room.settings.still = room.stage.motion.still = false; }")
    # The dial leans back a little on its stand. 200 lies on its right side.
    stand = tab.evaluate("room.engine.dialAt(6)")
    tab.evaluate("([x, z]) => room.place([x, 0, z], 0)", stand["before"])
    x, y = point(*stand["at"])
    caption("Send the lift to floor 200 of the Closed Stacks")
    before = tab.evaluate("room.engine.shows")
    assert before["foot"] < -5, "the counterweight is far below, and its cables go down to it out of sight"
    assert before["pace"] == 0 and before["brake"] == 0 and abs(before["depth"]) < 0.01
    tab.mouse.click(x, y)
    until(tab, "room.engine.shows.pace > 8", 15)
    now = tab.evaluate("room.engine.shows")
    assert now["brake"] > 0.9 and now["balls"] > before["balls"] + 0.5 and now["wheel"] < before["wheel"] - 2 and now["hand"] > before["hand"]
    assert tab.evaluate("!room.down && !room.travelling") and "minute" in tab.inner_text("#said")
    # It is called back before it has arrived, and stands still at the library.
    tab.evaluate("() => room.dispatch(1)")
    until(tab, "room.entrance.at === 0", 40)
    until(tab, "room.engine.shows.brake < 0.05 && room.engine.shows.pace === 0", 5)
    # Sent up to the sun room, it comes down again for whoever stands before it in the passage.
    tab.evaluate("() => room.dispatch(0)")
    until(tab, "room.entrance.at === 1", 15)
    tab.evaluate("() => room.place([0, 0, 10.5], 0)")
    until(tab, "room.entrance.at === 0 && room.entrance.open === 1", 15)


def test_the_cellars_list_lies_on_the_cataloguers_table(tab):
    tab.evaluate("() => room.place([-9.6, 0, 17.6], 0)")
    box = tab.evaluate("room.ledger")
    tab.evaluate("([x, y, z]) => { const v = room.visitor; v.yaw = Math.atan2(x - v.x, -(z - v.z)); v.pitch = Math.atan2(y - v.eye, Math.hypot(x - v.x, z - v.z)); }", box)
    tab.wait_for_timeout(300)
    x, y = tab.evaluate("(p) => room.on(...p)", box)
    tab.mouse.move(x + 1, y)
    tab.mouse.move(x, y)
    until(tab, "document.querySelector('#caption').textContent.startsWith(\"The Cellar's ledger\")", 5)
    tab.mouse.click(x, y)
    until(tab, "document.querySelector('#workshop').innerText.includes('Cellar')", 15)


def test_the_cart_comes_up_in_the_hatch_and_goes_down_again(tab):
    """It is drawn out sideways, pushed to the counter, and always stands on the floor or on the platform."""
    tab.evaluate("() => { room.settings.still = room.stage.motion.still = false; room.place([0, 0, 22.5], 0.6); room.lowest = 0; room.trace = []; room.watch = setInterval(() => { const c = room.cart; if (!c.here) return; room.lowest = Math.max(room.lowest, c.low); if (c.low === 0) room.trace.push([c.x, c.z, c.turn, performance.now() / 1000]); }, 30); void room.registrar.bring(() => {}); }")
    until(tab, "room.cart.here && !room.registrar.busy", 100)
    assert tab.evaluate("room.lowest") > 2
    smooth = lambda way: all(max(abs(a[0] - b[0]), abs(a[1] - b[1])) < 0.35 for a, b in zip(way, way[1:]))
    # It is heavy, and turns slowly: at most half a radian a second, and a little more for uneven pictures.
    calm = lambda way: all(abs(math.remainder(a[2] - b[2], math.tau)) < 0.75 * max(0.25, b[3] - a[3]) for a, b in zip(way, way[8:]))
    way = tab.evaluate("room.trace")
    assert calm(way) and smooth(way)                                                                        # it never jumps
    assert way[-1][:2] == pytest.approx([11.92, 17.29], abs=0.05) and min(z for _, z, *_ in way) < 13
    tab.evaluate("() => { room.trace = []; void room.registrar.take(); }")
    until(tab, "!room.cart.here && !room.registrar.busy", 100)
    tab.evaluate("() => clearInterval(room.watch)")
    way = tab.evaluate("room.trace")
    assert calm(way) and smooth(way)


def test_with_the_cart_the_registrar_waits_for_whoever_stands_in_the_way(tab):
    tab.evaluate("() => { room.settings.still = room.stage.motion.still = false; room.place([2.0, 0, 18.5], Math.PI / 2); room.near = 9; room.watch = setInterval(() => { const c = room.cart, v = room.visitor; if (c.here && !c.low) room.near = Math.min(room.near, Math.hypot(c.x - v.x, c.z - v.z)); }, 30); void room.registrar.bring(() => {}); }")
    until(tab, "room.near < 1.4", 60)
    tab.wait_for_timeout(2500)
    here = tab.evaluate("[room.cart.x, room.cart.z]")
    tab.wait_for_timeout(1000)
    assert tab.evaluate("[room.cart.x, room.cart.z]") == pytest.approx(here, abs=0.02) and tab.evaluate("room.near") > 0.8          # it has stopped before them
    tab.evaluate("() => { clearInterval(room.watch); room.place([0, 0, 22], 0); }")
    until(tab, "room.cart.here && !room.registrar.busy", 100)                                                # and goes on when they step aside
    assert tab.evaluate("[room.cart.x, room.cart.z]") == pytest.approx([11.92, 17.29], abs=0.05)


def test_the_two_talk_by_lantern_before_whoever_looks_on_and_come_for_the_bell(tab):
    tab.evaluate("() => { room.settings.still = room.stage.motion.still = false; room.place([0, 0, 23.0], Math.PI); }")
    until(tab, "(() => { if (!room.registrar.idle || !room.cataloguer.idle) return false; void room.meeting.hold(4); return true; })()", 60)
    until(tab, "room.registrar.body.spoken > 0.5", 40)                                                                            # Aquinas has the first word
    apart = tab.evaluate("(() => { const a = room.registrar.body, b = room.cataloguer.body; return Math.hypot(a.x - b.x, a.z - b.z); })()")
    assert 2 < apart < 3.5
    tab.evaluate("room.hail('cataloguer')")                                                                                       # a word in passing
    until(tab, "room.cataloguer.paused && !document.querySelector('#workshop').hidden", 5)
    tab.keyboard.press("Escape")
    until(tab, "!room.cataloguer.paused", 10)
    assert tab.evaluate("room.registrar.busy && room.cataloguer.busy && !room.cataloguer.service.wanted")                         # and they go on
    tab.evaluate("room.place([8.0, 0, 18.6], 2.85, -0.3)")
    until(tab, "!document.querySelector('#ring').hidden", 5)
    assert tab.inner_text("#ring") == "Ring for Aquinas"
    tab.click("#ring")
    assert tab.is_visible("#office")
    until(tab, "!room.registrar.busy && !room.cataloguer.busy", 40)
    off = tab.evaluate("[room.registrar, room.cataloguer].map((c) => Math.hypot(c.body.x - c.post[0], c.body.z - c.post[2]))")
    assert max(off) < 0.05 and tab.evaluate("room.registrar.body.spoken") == 0
