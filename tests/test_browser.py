"""The hostile page, through the whole pipeline, in the real browser."""

import io
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest
import uvicorn
from playwright.sync_api import Error, sync_playwright
from warcio.statusandheaders import StatusAndHeaders
from warcio.warcwriter import WARCWriter

from commonlibrary.library import Library
from commonlibrary.service import ROOM, create_app
from hostile import page as hostile_page


class Outside:
    """Stands in for the rest of the internet and remembers every visit."""

    def __init__(self):
        self.hits = hits = []
        self.raw = b""
        outside = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path != "/raw":
                    hits.append(self.path)
                self.send_response(200)
                self.send_header("Content-Type", "text/html" if self.path == "/raw" else "text/plain")
                self.end_headers()
                self.wfile.write(outside.raw if self.path == "/raw" else b"")
            do_POST = do_GET

            def log_message(self, *a):
                pass
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()


@pytest.fixture(scope="module")
def outside():
    o = Outside()
    # The refresh would leave the control page before its other tricks could be observed.
    o.raw = hostile_page(o.url).replace('http-equiv="refresh"', 'name="refresh"').encode()
    yield o
    o.server.shutdown()


@pytest.fixture(scope="module")
def library_url(outside, tmp_path_factory):
    out = io.BytesIO()
    w = WARCWriter(out, gzip=True)
    w.write_record(w.create_warc_record(
        "http://hostile.test/x", "response", payload=io.BytesIO(hostile_page(outside.url).encode()),
        http_headers=StatusAndHeaders("200 OK", [("Content-Type", "text/html")], protocol="HTTP/1.1")))
    raw = out.getvalue()
    client = type("Client", (), {"get_range": lambda self, *a: raw})()
    library = Library(tmp_path_factory.mktemp("data"), client)
    row = {"url": "http://hostile.test/x", "timestamp": "20261201000000", "status": 200, "mime": "text/html",
           "length": len(raw), "offset": 0, "filename": "f", "charset": "UTF-8", "languages": "eng",
           "truncated": None, "redirect": None}
    library._index = type("Index", (), {
        "lookup": lambda self, url: [dict(row, mime="application/pdf", truncated="length")] if "pdf" in url else
        [row] if "hostile" in url else []})()
    from commonlibrary.jobs import Jobs
    jobs = Jobs(library.catalogue, client, library.cache, library.budget, "CC")
    entry = dict(row, key="test,hostile)/x", digest="D")
    assert jobs.run(jobs.plan("t", library.catalogue.collection("C", "C"), [entry]), workers=1) == "done"
    library.search._by_meaning = lambda *a: []          # the model is not needed here
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(create_app(library, port), port=port, log_level="error"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.05)
    yield f"http://127.0.0.1:{port}/plain"
    server.should_exit = True


def launch(p, **k):
    for channel in ("msedge", "chrome"):
        try:
            return p.chromium.launch(channel=channel, **k)
        except Error:
            continue
    pytest.fail("Neither Edge nor Chrome could be started")


@pytest.fixture(scope="module")
def playwright():
    with sync_playwright() as p:
        yield p


@pytest.fixture(scope="module")
def browser(playwright):
    b = launch(playwright)
    yield b
    b.close()


def test_control_the_trap_works(browser, outside):
    """Opened directly, the same page does run scripts and call out."""
    tab = browser.new_page()
    tab.goto(outside.url + "/raw")
    tab.wait_for_timeout(1000)
    assert tab.evaluate("window.pwned") == 1
    assert {"/fetch", "/img", "/iframe", "/script.js"} <= set(outside.hits)
    tab.close()


def test_library_runs_nothing_and_calls_nobody(browser, outside, library_url):
    outside.hits.clear()
    tab = browser.new_page()
    requested, dialogs, errors = [], [], []
    tab.on("request", lambda r: requested.append(r.url))
    tab.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    tab.on("pageerror", lambda e: errors.append(str(e)))
    tab.goto(library_url)
    tab.fill("#address", "http://hostile.test/x")
    tab.press("#address", "Enter")
    tab.wait_for_selector("h1")
    for element in tab.query_selector_all("main p, main li, main td, main .slip"):
        element.hover()
    tab.wait_for_timeout(1500)

    assert tab.evaluate("window.pwned") is None
    assert outside.hits == []
    assert [u for u in requested if not u.startswith(library_url.removesuffix('plain'))] == []
    assert not dialogs and not errors
    assert tab.url == library_url
    assert tab.locator("main :is(script,img,svg,iframe,object,embed,video,audio,form,input,style,link,math)").count() == 0
    assert tab.evaluate("""() => [...document.querySelectorAll('main *')].flatMap(e =>
        [...e.attributes].map(a => a.name)).filter(n => n.startsWith('on') || n === 'style')""") == []
    assert "ordinary paragraph" in tab.inner_text("main")            # it was really displayed
    assert "<script>" in tab.inner_text("h1")                        # shown as text, not obeyed

    tab.click("main .slip:has-text('good link')")                    # a link orders a volume
    tab.wait_for_selector("text=Not in this crawl")
    assert outside.hits == [] and [u for u in requested if not u.startswith(library_url.removesuffix('plain'))] == []
    tab.go_back()
    tab.wait_for_selector("h1")
    tab.fill("#address", "hostile.test/a.pdf")
    tab.press("#address", "Enter")
    tab.wait_for_selector("text=cut short by the crawl")

    # The same page as a book on the shelves, met through search.
    tab.fill("#address", "ordinary paragraph")
    tab.press("#address", "Enter")
    tab.wait_for_selector(".results li")
    assert "<script>" in tab.inner_text(".results")
    tab.click(".results .slip")
    tab.wait_for_selector("text=Shelfmark")
    tab.wait_for_timeout(500)
    assert outside.hits == [] and tab.evaluate("window.pwned") is None
    assert tab.locator("main :is(script,img,svg,iframe,object,embed,form,input,style,link)").count() == 0
    tab.close()


def test_policy_is_a_second_barrier(browser, outside, library_url):
    """Even if rendering code were wrong, the browser would refuse."""
    outside.hits.clear()
    tab = browser.new_page()
    tab.goto(library_url)
    tab.evaluate("""(o) => {
        try { document.body.innerHTML = '<img src=x onerror="window.pwned=1">'; } catch {}
        const i = new Image(); i.src = o + '/img'; document.body.append(i);
        const f = document.createElement('iframe'); f.src = o + '/iframe'; document.body.append(f);
        fetch(o + '/fetch').catch(() => {});
    }""", outside.url)
    tab.wait_for_timeout(1000)
    assert outside.hits == [] and tab.evaluate("window.pwned") is None
    tab.close()


@pytest.fixture(scope="module")
def room(playwright, library_url):
    """The room in a browser with the real graphics card."""
    if not (ROOM / "index.html").exists():
        pytest.skip("Build the room first: npm --prefix web run build")
    b = launch(playwright, args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
    yield lambda: b.new_page(viewport={"width": 1280, "height": 720}), library_url.removesuffix("plain")
    b.close()


def until(tab, what, seconds=20):
    """The page's own policy forbids wait_for_function."""
    for _ in range(seconds * 10):
        if tab.evaluate(what):
            return
        tab.wait_for_timeout(100)
    pytest.fail(f"Never happened: {what}. Message: {tab.inner_text('#message')}")


def test_the_room(room, outside):
    outside.hits.clear()
    open_tab, url = room
    tab = open_tab()
    requested, errors = [], []
    tab.on("request", lambda r: requested.append(r.url))
    tab.on("pageerror", lambda e: errors.append(str(e)))
    tab.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") else None)
    tab.goto(url)
    until(tab, "!!window.room")
    assert tab.evaluate("[room.books, room.left]") == [1, 0]

    # Walking: by key, by turning, by dragging, by clicking the floor.
    place = lambda: tab.evaluate("[room.visitor.x, room.visitor.z, room.visitor.yaw]")
    tab.focus("#scene")
    start = place()
    tab.keyboard.down("w")                                           # at once, while the rest of the house is still being made ready
    until(tab, f"room.visitor.z < {start[1] - 0.3}", 5)
    tab.keyboard.up("w")
    tab.keyboard.down("ArrowRight"); tab.wait_for_timeout(400); tab.keyboard.up("ArrowRight")
    turned = place()[2]
    assert turned > start[2] + 0.2
    tab.mouse.move(600, 300); tab.mouse.down(); tab.mouse.move(700, 300, steps=5); tab.mouse.up()
    assert place()[2] < turned - 0.1
    until(tab, "room.whole", 60)                                     # the click below needs a picture drawn since the turn
    tab.wait_for_timeout(300)
    before = place()
    tab.evaluate("room.visitor.yaw = Math.PI")
    tab.wait_for_timeout(200)
    tab.mouse.click(640, 640)
    tab.wait_for_timeout(1200)
    assert abs(place()[1] - before[1]) + abs(place()[0] - before[0]) > 0.3

    # The hostile book, on its shelf: its title is only ever text.
    face = """() => { const v = room.visitor, [x, y, z] = room.where(1).at, r = Math.hypot(x, z);
        Object.assign(v, { x: x / r * 7.15, z: z / r * 7.15, y: 3.3, eye: 4.92, goal: null, yaw: Math.atan2(x, -z), pitch: Math.atan2(y - 4.92, r - 7.15) }); }"""
    tab.evaluate(face)
    tab.wait_for_timeout(500)
    tab.mouse.move(*tab.evaluate("room.where(1).page"))
    until(tab, "document.querySelector('#caption').textContent.includes('<script>')")
    tab.mouse.click(*tab.evaluate("room.where(1).page"))
    assert "<script>" in tab.inner_text("#card h2") and "hostile.test" in tab.inner_text("#card dl")
    tab.keyboard.press("Escape")
    assert tab.is_hidden("#card")

    # A click beside the settings closes them and does nothing else; dragging to look round leaves them open.
    tab.click("#open")
    where = tab.evaluate("[room.visitor.x, room.visitor.z]")
    tab.mouse.move(300, 500); tab.mouse.down(); tab.mouse.move(360, 500, steps=4); tab.mouse.up()
    assert tab.is_visible("#settings")
    tab.click("#settings legend >> nth=0")
    assert tab.is_visible("#settings")
    tab.mouse.click(300, 600)
    assert tab.is_hidden("#settings") and tab.get_attribute("#open", "aria-expanded") == "false"
    tab.wait_for_timeout(400)
    assert tab.evaluate("[room.visitor.x, room.visitor.z]") == where and tab.is_hidden("#card")

    # Settings are kept.
    tab.click("#open")
    tab.check("[name=hour][value=night]")
    tab.check("[name=still]")
    until(tab, "room.settings.hour === 'night'")
    tab.wait_for_timeout(500)
    tab.reload()
    until(tab, "!!window.room")
    assert tab.evaluate("[room.settings.hour, room.settings.still]") == ["night", True]
    assert tab.evaluate("room.visitor.y") == 3.3                 # and so is the place
    # The hour only as long as the tab is open: a new visit begins in the morning.
    tab.evaluate("sessionStorage.removeItem('hour')")
    tab.reload()
    until(tab, "!!window.room")
    assert tab.evaluate("[room.settings.hour, room.settings.still]") == ["morning", True]

    # From the shelf to the open book, without the mouse.
    tab.focus("#scene")
    tab.keyboard.press("w")                                      # now the middle of the view counts, not the mouse
    tab.wait_for_timeout(300)
    tab.evaluate(face)
    until(tab, "document.querySelector('#caption').textContent.includes('<script>')")
    tab.keyboard.press("Enter")
    tab.keyboard.press("Enter")
    until(tab, "!document.querySelector('#reader').hidden && !room.reader.busy")
    assert tab.url == url and "ordinary paragraph" in tab.evaluate("room.reader.pages.whole")
    assert tab.evaluate("window.pwned") is None and outside.hits == [] and not errors
    assert [u for u in requested if not u.startswith(url)] == []
    tab.close()


def test_the_room_opens_from_its_file_of_finished_shapes_and_without_it(room):
    open_tab, url = room
    for there in (True, False):
        tab, said = open_tab(), []
        tab.on("console", lambda m, said=said: said.append(m.text))
        if not there:
            tab.route("**/shapes.gz", lambda r: r.fulfill(status=404, body="{}", content_type="application/json"))
        with tab.expect_response("**/shapes.gz") as file:
            tab.goto(url)
        until(tab, "!!window.room", 60)
        assert file.value.ok == there
        assert any("worked out again" in s for s in said) != there
        tab.close()


def test_without_3d_the_plain_catalogue_is_offered(room):
    open_tab, url = room
    tab = open_tab()
    tab.add_init_script("HTMLCanvasElement.prototype.getContext = () => null")
    tab.goto(url)
    until(tab, "document.querySelector('#message').textContent.includes('plain catalogue')")
    with tab.expect_popup() as plain:          # in a tab of its own, so that the room stays open
        tab.click("nav a")
    plain.value.wait_for_selector("#address")
    plain.value.close()
    tab.close()
