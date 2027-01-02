"""The Closed Stacks in the real browser: found, walked, read from and left again, over a crawl that is small enough to hold in memory."""

import random
import socket
import threading
import time
from types import SimpleNamespace

import pytest
import uvicorn

from commonlibrary.index import url_key
from commonlibrary.library import Library
from commonlibrary.net import DATA
from commonlibrary.service import ROOM, create_app
from commonlibrary.storage import Lock
from commonlibrary.works import Works
from fakecrawl import article, warc
from test_browser import launch, playwright, until  # noqa: F401  (fixtures)
from test_stacks import CRAWL, Files, build, draw, place, stamp

GROUP = 2600
STILL = "room.down && !room.travelling"


def crawl():
    dice, urls = random.Random(11), []
    for n in range(17_000):
        urls.append(f"https://{dice.choice(['garden.test', 'harbour.test', 'news.example', 'papers.org', 'zoo.fr'])}/{dice.choice(['a', 'letters', 'notes'])}/{n}")
    urls += ["https://www.pornhub.com/"]
    return sorted(((url_key(u), u, 1_796_000_000_000 + n * 1000, "text/html" if n % 9 else "application/pdf", ["eng", "fra", None][n % 3], 400 + n * 7 % 90_000, None)
                   for n, u in enumerate(urls)), key=lambda r: (r[0], r[2]))


class Server(Files):
    """The index in whole files, and one page for every address in it."""

    def get_range(self, path, start, length):
        return super().get_range(path, start, length) if path in self.files else self.pages[path]


@pytest.fixture(scope="module")
def shelves(tmp_path_factory):
    folder, rows, cuts = tmp_path_factory.mktemp("house"), crawl(), [0, 6000, 12_000, 17_001]
    (folder / "data").mkdir()
    files, ranges = build(folder, rows, cuts, GROUP)
    (folder / "data" / "index").mkdir()
    (folder / "data" / "index" / f"{CRAWL}.cluster.idx").write_text("".join(f"{h})/ 20261201000000\tcdx-00000.gz\t0\t9\t{n}\n" for n, h in enumerate(
        ["org,papers"] * 700 + ["org,letters"] * 40 + ["org,maps"] * 9 + ["org,seeds"] * 5 + ["fr,zoo"] * 90 + ["com,pornhub"] * 60)), "utf-8", newline="\n")
    net = Server(files)
    net.pages = {url: warc(url, article(f"Page {url.rsplit('/', 1)[1]}", n)) for n, (_, url, *_r) in enumerate(rows) if n % 97 == 0}
    held = {url: {"key": key, "url": url, "timestamp": stamp(at), "status": 200, "mime": "text/html", "length": 1, "offset": 0, "filename": url, "charset": "UTF-8", "languages": "eng",
                  "truncated": None, "redirect": None, "digest": key} for key, url, at, *_ in rows if url in net.pages}
    library = Library(folder / "data", net, CRAWL, root=folder)
    library._index = type("Index", (), {"lookup": lambda self, url: [held[url]] if url in held else []})()
    library.search._by_meaning = lambda *a: []
    works = Works(library)
    works.lock = Lock(folder / "data").__enter__()
    works.start()
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(create_app(library, port, works), port=port, log_level="error"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.05)
    yield SimpleNamespace(url=f"http://127.0.0.1:{port}/", rows=rows, cuts=cuts, folder=folder / "data", net=net, ranges=ranges, library=library, held=held)
    server.should_exit = True
    works.close()
    library.close()
    works.lock.__exit__()


@pytest.fixture(scope="module")
def browser(playwright):  # noqa: F811
    if not (ROOM / "index.html").exists():
        pytest.skip("Build the room first: npm --prefix web run build")
    b = launch(playwright, args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
    yield b
    b.close()


@pytest.fixture
def tab(browser, shelves, request):
    if "before_the_plan" not in request.node.name and not shelves.library.stacks.ready:
        shelves.library.stacks.build()            # so that every test can be run by itself
    t = browser.new_page(viewport={"width": 1280, "height": 720})
    t.set_default_timeout(8000)
    wrong, asked = [], []
    t.on("pageerror", lambda e: wrong.append(str(e)))
    t.on("console", lambda m: wrong.append(m.text) if m.type in ("error", "warning") and "409" not in m.text else None)
    t.on("request", lambda r: asked.append(r.url))
    t.goto(shelves.url)
    until(t, "!!window.room?.whole", 60)
    yield t
    assert not wrong and [u for u in asked if not u.startswith((shelves.url, "blob:"))] == []
    t.close()


def still(t):
    t.evaluate("() => { room.settings.still = true; room.stage.motion.still = true; }")


def panel(t):
    return t.inner_text("#stacks")


def press(t, name):
    t.locator("#stacks").get_by_role("button", name=name, exact=True).first.click()


def seek(t, words):
    """With the keyboard alone: K, the address, Enter."""
    t.focus("#scene")
    t.keyboard.press("k")
    until(t, "document.activeElement?.name === 'address'")
    t.keyboard.press("Control+A")
    t.keyboard.type(words)
    t.keyboard.press("Enter")
    until(t, "document.activeElement?.textContent === 'Take me there'")


def there(t):
    w = t.evaluate("room.whereabouts()")
    return w and (w["floor"], w["aisle"])


def where(shelves, n):
    floor = max(k for k in range(3) if shelves.cuts[k] <= n)
    return floor, (n - shelves.cuts[floor]) // GROUP, (n - shelves.cuts[floor]) % GROUP


def test_before_the_plan_is_drawn_nobody_enters_and_the_room_can_draw_it(tab, shelves):
    still(tab)
    tab.focus("#scene")
    tab.keyboard.press("k")
    until(tab, "document.querySelector('#stacks').innerText.includes('Draw up the plan')")
    tab.wait_for_timeout(500)
    assert not tab.evaluate("room.down")
    press(tab, "Draw it up")
    until(tab, "document.querySelector('#stacks').innerText.includes('17,001 volumes on 3 floors')", 30)


def test_from_an_address_to_its_place_its_book_and_back_again(tab, shelves):
    still(tab)
    n = next(k for k in range(9000, 17_000) if shelves.rows[k][1] in shelves.held)
    floor, aisle, row = where(shelves, n)
    url = shelves.rows[n][1]
    seek(tab, url)
    assert f"{floor + 1}-{aisle + 1}-{row + 1}" in panel(tab)
    tab.keyboard.press("Enter")
    until(tab, f"{STILL} && document.querySelector('#card h2')?.textContent === '{url[8:]}'", 30)
    assert there(tab) == (floor, aisle)
    here = tab.evaluate("[room.visitor.x, room.visitor.y, room.visitor.z]")
    assert here[1] == pytest.approx(-2.9 * floor)
    tab.click("#read")
    until(tab, "!room.down && !document.querySelector('#reader').hidden && !room.reader.busy", 30)
    assert tab.evaluate("room.reader.volume.title") == f"Page {url.rsplit('/', 1)[1]}"
    tab.keyboard.press("Escape")
    until(tab, "document.querySelector('#slip')?.innerText.includes('Go back down to it')", 15)
    tab.get_by_role("button", name="Go back down to it").click()
    until(tab, f"{STILL} && document.querySelector('#card h2')?.textContent === '{url[8:]}'", 30)
    assert tab.evaluate("[room.visitor.x, room.visitor.y, room.visitor.z]") == pytest.approx(here, abs=0.02)


def test_an_address_that_nobody_kept_and_one_that_is_restricted(tab, shelves):
    still(tab)
    seek(tab, "https://garden.test/nowhere/at/all")
    assert "It is not in this crawl. This is where it would stand." in panel(tab)
    seek(tab, "https://www.pornhub.com/")
    said = panel(tab)
    assert "Restricted" in said and "judges addresses, not contents" in said and "Read it" not in said and "pornhub" not in tab.locator("#stacks h3").first.inner_text()
    press(tab, "Take me there")
    until(tab, f"{STILL} && document.querySelector('#card h2')?.textContent === 'A restricted volume'", 30)
    assert tab.is_hidden("#read") and "pornhub" not in tab.inner_text("#card")


def test_down_in_the_lift_out_on_foot_and_up_again(tab, shelves):
    """With everything moving, on foot, with the keys."""
    tab.evaluate("void room.sink()")
    until(tab, f"{STILL} && room.whereabouts().floor === 0", 40)
    assert tab.evaluate("Math.hypot(room.visitor.x, room.visitor.z) < 1.3")
    tab.keyboard.down("Shift")
    tab.keyboard.down("w")
    until(tab, "Math.hypot(room.visitor.x, room.visitor.z) > 13", 15)
    tab.keyboard.up("w")
    tab.keyboard.up("Shift")
    assert tab.evaluate("room.visitor.y") == 0
    tab.evaluate("void room.toFloor(2)")
    until(tab, f"{STILL} && room.whereabouts().floor === 2 && room.lift.floor === 2", 30)
    tab.evaluate("void room.rise()")
    until(tab, "!room.down && !room.travelling", 30)
    assert tab.evaluate("room.visitor.y === 0 && room.visitor.z > 10 && room.visitor.z < 11")


def test_the_same_place_looks_the_same_every_time(tab, shelves):
    still(tab)
    look = "() => { const k = document.querySelector('#scene'); room.redraw(); const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(k, 0, 0, 320, 180); return [...g.getImageData(0, 0, 320, 180).data]; }"
    pictures = []
    for _ in range(2):
        tab.evaluate("void room.take({ floor: 1, aisle: 1, row: 700 })")
        until(tab, f"{STILL} && !document.querySelector('#card').hidden", 30)
        tab.wait_for_timeout(1500)
        pictures.append(tab.evaluate(look))
        tab.evaluate("void room.take({ floor: 2, aisle: 0, row: 30 })")
        until(tab, f"{STILL} && room.whereabouts().floor === 2", 30)
    off = [abs(a - b) for a, b in zip(*pictures)]
    assert sum(pictures[0]) / len(pictures[0]) > 70 and sum(off) / len(off) < 1.5


def test_other_rooms_can_be_asked_for_from_below(tab, shelves):
    still(tab)
    tab.evaluate("void room.toFloor(1)")
    until(tab, f"{STILL} && room.whereabouts().floor === 1", 30)
    tab.focus("#scene")
    tab.keyboard.press("k")
    until(tab, "document.querySelector('#stacks').innerText.includes('You are on floor 2')")
    tab.locator("#stacks").get_by_role("button", name="The lift", exact=True).click()
    press(tab, "Up to the library")
    until(tab, "!room.down && !room.travelling", 20)


def test_a_volume_that_cannot_be_read_leaves_its_reader_where_they_stand(tab, shelves):
    still(tab)
    n = next(k for k in range(7000, 9000) if shelves.rows[k][1] not in shelves.held)
    floor, aisle, row = where(shelves, n)
    tab.evaluate("(w) => void room.take(w)", {"floor": floor, "aisle": aisle, "row": row})
    until(tab, f"{STILL} && document.querySelector('#card h2')?.textContent === '{shelves.rows[n][1][8:]}'", 30)
    tab.click("#read")
    until(tab, "!document.querySelector('#slip').hidden || document.querySelector('#message').textContent !== ''", 15)
    assert tab.evaluate("room.down") and there(tab) == (floor, aisle) and tab.is_hidden("#reader")


def test_with_the_keyboard_alone_a_spine_is_chosen_and_the_lift_called(tab, shelves):
    still(tab)
    tab.evaluate("void room.take({ floor: 1, aisle: 1, row: 700 })")
    until(tab, f"{STILL} && !document.querySelector('#card').hidden", 30)
    tab.keyboard.press("Escape")
    until(tab, "document.querySelector('#card').hidden")
    tab.focus("#scene")
    tab.keyboard.press("Enter")                          # the volume in the middle of the view
    until(tab, "!document.querySelector('#card').hidden", 5)
    assert tab.inner_text("#card h2") == shelves.rows[shelves.cuts[1] + GROUP + 700][1][8:]
    tab.keyboard.press("Escape")
    tab.focus("#scene")
    tab.keyboard.press("k")
    until(tab, "document.activeElement?.name === 'address'")   # the panel goes to this field when it has the plan, and would take the next key
    tab.locator("#stacks").get_by_role("button", name="The lift", exact=True).press("Enter")
    tab.locator("#stacks input[name=floor]").fill("1")
    tab.keyboard.press("Enter")
    until(tab, f"{STILL} && room.whereabouts().floor === 0 && room.lift.floor === 0", 20)


def test_whoever_is_wanted_upstairs_is_there_and_a_reload_begins_there(tab, shelves):
    still(tab)
    for leave in (lambda: tab.evaluate("void room.visit('counter')"), tab.reload):
        tab.evaluate("void room.toFloor(2)")
        until(tab, f"{STILL} && room.whereabouts().floor === 2", 30)
        leave()
        until(tab, "!!window.room && !room.down && !room.travelling", 40)
        assert tab.evaluate("Math.abs(room.visitor.y) < 0.01")
        still(tab)


def test_a_second_visit_costs_no_more_memory_than_the_first(tab, shelves):
    still(tab)
    dice, seen = random.Random(2), []
    for n in range(24):
        f = dice.randrange(3)
        tab.evaluate("(w) => void room.take(w)", {"floor": f, "aisle": dice.randrange(2), "row": dice.randrange(1000)})
        until(tab, STILL, 20)
        seen.append(tab.evaluate("[room.info().geometries, room.info().textures, room.below.stats.chunks, document.getElementsByTagName('*').length]"))
    assert max(s[0] for s in seen[12:]) <= max(s[0] for s in seen[:12]) and max(s[1] for s in seen[12:]) <= max(s[1] for s in seen[:12])
    assert max(s[2] for s in seen) <= 28 and max(s[3] for s in seen[12:]) <= max(s[3] for s in seen[:12]) + 5


def test_the_spines_before_a_visitor_are_lettered_soon_after_they_arrive(tab, shelves):
    """Lettered to the eye, that is: the picture is compared with one of the same spines blank, before any of the small lettering for a distance."""
    still(tab)
    look = """() => { const k = document.querySelector('#scene'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 640; c.height = 360; room.redraw(); g.drawImage(k, 0, 0, 640, 360);
        return [...g.getImageData(160, 100, 320, 130).data].filter((v, n) => n % 4 === 1); }"""
    blot = """(which) => { const b = room.below, s = b.books.slot; b.write = () => false; for (let k = 0; k < s.count; k++) which ? s.setY(k, -1) : s.setX(k, -1); s.needsUpdate = true; }"""
    changed = lambda a, b: sum(abs(x - y) > 24 for x, y in zip(a, b))
    for floor, row in ((0, 900), (2, 1900), (1, 300)):
        tab.evaluate("(w) => void room.take(w)", {"floor": floor, "aisle": 1, "row": row})
        until(tab, f"{STILL} && !document.querySelector('#card').hidden", 30)
        until(tab, "(() => { const b = room.below, p = b.proud, at = p && b.blocks.get(p.key); return at && b.books.slot.getY(at.at * 240 + p.n) >= 0; })()", 3)
    tab.wait_for_timeout(700)
    tab.evaluate(blot, 0)
    first, again = tab.evaluate(look), tab.evaluate(look)
    tab.evaluate(blot, 1)
    blank = tab.evaluate(look)
    assert changed(first, again) < 20 and changed(first, blank) > 400, (changed(first, again), changed(first, blank))


LOOK = """async (site) => {
  const { DOME, on } = room.painted, s = room.below.stars.find((s) => s.site === site), v = room.visitor, p = on(s.a, s.t).at, far = Math.hypot(p[0], p[2]), x = -p[0] / far * 13.9, z = -p[2] / far * 13.9;
  Object.assign(v, { x, z, y: 0, eye: 1.62, bend: 0, goal: null, yaw: Math.atan2(p[0] - x, z - p[2]), pitch: Math.atan2(p[1] - 1.62, Math.hypot(p[0] - x, p[2] - z)) });
  return room.below.stars.length;
}"""


def test_a_star_of_the_painted_sky_says_which_site_it_is(tab, shelves):
    still(tab)
    tab.evaluate("void room.toFloor(0)")
    until(tab, STILL)
    until(tab, "room.below.stars.length > 0")
    tab.mouse.move(640, 360)
    for site, says in (("papers.org", "papers.org · about 2.1 million captures in this crawl"), ("zoo.fr", "zoo.fr · about 270,000 captures in this crawl"),
                       (None, "A restricted site · about 180,000 captures in this crawl")):
        assert tab.evaluate(LOOK, site) == 6
        until(tab, f"document.querySelector('#caption').textContent === {says!r}")
    assert "pornhub" not in tab.request.get(shelves.url + "api/stacks/sky").text()
    # From a lower floor the galleries are in the way, and nothing is read through them.
    tab.evaluate("void room.toFloor(1)")
    until(tab, STILL + " && room.whereabouts() === null || room.visitor.y < -2")
    assert tab.evaluate("(() => { const p = room.below.stars[0], v = room.visitor; return room.below.star({ x: v.x, y: v.y + 1.62, z: v.z, toArray() { return [this.x, this.y, this.z]; } }, { y: 1, toArray: () => [0, 1, 0] }); })()") is None
