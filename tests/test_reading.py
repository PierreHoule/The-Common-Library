"""Using the room: from a question to an open book, in the real browser, without leaving the scene."""

import base64
import io
import socket
import threading
import time

import pytest
import uvicorn
from warcio.statusandheaders import StatusAndHeaders
from warcio.warcwriter import WARCWriter

from commonlibrary.jobs import Jobs
from commonlibrary.library import Library
from commonlibrary.service import ROOM, create_app
from hostile import hostile_pdf
from hostile import page as hostile_page
from test_browser import launch, outside, playwright, until  # noqa: F401  (fixtures)

WORDS = "the lantern keepers of the old harbour wrote down each night what the sea had said to them and what they had answered ".split()


def essay():
    def prose(n):
        return " ".join(WORDS[(n * 7 + k) % len(WORDS)] for k in range(90)).capitalize() + "."
    parts = "".join(f"<h2>Chapter {c + 1}</h2>" + "".join(f"<p>{prose(c * 9 + k)}</p>" for k in range(7)) for c in range(9))
    first = ('<p>The harbour lanterns are described in <a href="http://good.test/treatise.pdf">a treatise</a>, in <a href="http://lost.test/page">a lost page</a> '
             'and in <a href="http://hostile.test/x">a hostile page</a>, all of which may be asked for by following these links to them.</p>')
    return f"<html><head><title>The Lantern Keepers</title></head><body><article><h1>The Lantern Keepers</h1>{first}{parts}<p>The word quinquereme stands only here, at the end.</p></article></body></html>"


def warc(url, body, mime, cut=False):
    out = io.BytesIO()
    w = WARCWriter(out, gzip=True)
    w.write_record(w.create_warc_record(url, "response", payload=io.BytesIO(body), warc_headers_dict={"WARC-Truncated": "length"} if cut else None,
                                        http_headers=StatusAndHeaders("200 OK", [("Content-Type", mime)], protocol="HTTP/1.1")))
    return out.getvalue()


@pytest.fixture(scope="module")
def shelves(outside, tmp_path_factory):
    """A small library: two chosen books, and two from the ordinary web."""
    treatise = hostile_pdf(outside.url)
    books = [("S", "http://good.test/essay", essay().encode(), "text/html", None), ("S", "http://good.test/treatise.pdf", treatise, "application/pdf", None),
             ("C", "http://hostile.test/x", hostile_page(outside.url).encode(), "text/html", None), ("C", "http://hostile.test/any.pdf", hostile_pdf(outside.url) + b"\n%", "application/pdf", None)]
    cut = ("", "http://good.test/cut.pdf", treatise[:len(treatise) * 3 // 4], "application/pdf", "length")
    raw, rows = {}, {}
    for n, (_, url, body, mime, truncated) in enumerate([*books, cut]):
        raw[f"f{n}"] = warc(url, body, mime, bool(truncated))
        rows[url] = {"key": url, "url": url, "timestamp": "20261201000000", "status": 200, "mime": mime, "length": len(raw[f"f{n}"]), "offset": 0, "filename": f"f{n}",
                     "charset": "UTF-8", "languages": "eng", "truncated": truncated, "redirect": None, "digest": f"D{n}"}
    client = type("Client", (), {"get_range": lambda self, name, *a: raw[name]})()
    library = Library(tmp_path_factory.mktemp("reading"), client, crawl="CC-MAIN-2026-51")
    library._index = type("Index", (), {"lookup": lambda self, url: [rows[url]] if url in rows else []})()
    library.search._by_meaning = lambda *a: []                       # the model is not needed here
    jobs = Jobs(library.catalogue, client, library.cache, library.budget, library.crawl)
    for prefix in "SC":
        entries = [rows[url] for p, url, *_ in books if p == prefix]
        assert jobs.run(jobs.plan(prefix, library.catalogue.collection(prefix, prefix), entries), workers=1) == "done"
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(create_app(library, port), port=port, log_level="error"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.05)
    yield library, f"http://127.0.0.1:{port}/"
    server.should_exit = True


@pytest.fixture(scope="module")
def browser(playwright):
    if not (ROOM / "index.html").exists():
        pytest.skip("Build the room first: npm --prefix web run build")
    b = launch(playwright, args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
    yield b
    b.close()


@pytest.fixture
def tab(browser, shelves, outside):
    """A visitor in the room. Whatever they do, nothing from the archive may run or call out."""
    library, url = shelves
    outside.hits.clear()
    t = browser.new_page(viewport={"width": 1280, "height": 720})
    t.set_default_timeout(8000)
    wrong, asked = [], []
    t.on("pageerror", lambda e: wrong.append(str(e)))
    t.on("console", lambda m: wrong.append(m.text) if m.type in ("error", "warning") else None)
    t.on("dialog", lambda d: (wrong.append(d.message), d.dismiss()))
    t.on("download", lambda d: wrong.append("download"))
    t.on("request", lambda r: asked.append(r.url))
    t.goto(url)
    until(t, "!!window.room?.whole", 60)
    yield t
    assert t.url == url                                              # never left the scene
    assert outside.hits == [] and not wrong and t.evaluate("window.pwned") is None
    assert [u for u in asked if not u.startswith((url, "blob:"))] == []
    t.close()


OPEN = "!document.querySelector('#reader').hidden && !room.reader.busy"


def title(tab):
    return tab.evaluate("room.reader.volume.title")


def read(tab, order):
    tab.evaluate("(o) => { room.reader.order(o); }", order)
    until(tab, OPEN)


def click_link(tab, url):
    """With the mouse, on the page of the open book."""
    until(tab, f"room.reader.pages.links(1).some(l => l.url === '{url}')")
    tab.wait_for_timeout(700)
    x, y = tab.evaluate(f"(() => {{ const l = room.reader.pages.links(1).find(l => l.url === '{url}'); return room.spot(1, l.x + l.w / 2, l.y + l.h / 2); }})()")
    tab.mouse.move(x, y)
    until(tab, f"document.querySelector('#caption').textContent === 'Request {url}'")
    tab.mouse.click(x, y)


def test_from_a_question_to_an_open_book(tab, shelves):
    library, _ = shelves
    tab.focus("#scene")
    tab.keyboard.press("c")
    tab.keyboard.type("lantern keepers of the harbour")
    tab.keyboard.press("Enter")
    tab.wait_for_selector("#c-list li")
    assert "The Lantern Keepers" in tab.inner_text("#c-list")
    before = tab.evaluate("room.frames")
    tab.click("#c-list li:has-text('The Lantern Keepers') button:has-text('lectern')")
    until(tab, "room.lectern.state === 'riding'")                    # the lift brings it
    until(tab, OPEN)
    assert tab.evaluate("room.frames") > before + 40                 # and the room kept moving meanwhile
    assert title(tab) == "The Lantern Keepers" and tab.evaluate("room.lectern.state") == "open"
    assert "of" in tab.inner_text("#r-count") and tab.evaluate("room.reader.pages.count") > 9

    # Turning pages, and other sizes of text, keep to the same place.
    tab.keyboard.press("ArrowRight")
    until(tab, "room.lectern.left === 2")
    tab.keyboard.press("End")
    until(tab, "room.lectern.left === room.lectern.last")
    tab.fill("#r-page", "7")
    tab.press("#r-page", "Enter")
    until(tab, "room.lectern.left === 6")
    words = tab.evaluate("room.reader.pages.quote(room.reader.pages.placeOf(6)).slice(0, 40)")
    count = tab.evaluate("room.reader.pages.count")
    for _ in range(3):
        tab.click("#r-large")
        tab.wait_for_timeout(300)
    assert tab.evaluate("room.reader.pages.count") > count
    assert words[:20] in tab.evaluate("(() => { const p = room.reader.pages, l = room.lectern.left; return p.whole.slice(p.placeOf(l), p.placeOf(l + 2)); })()").replace("\n", " ")

    # Finding a word that stands only on the last page.
    tab.keyboard.press("Escape") if tab.is_visible("#slip") else None
    tab.focus("#scene")
    tab.keyboard.press("Control+f")
    tab.keyboard.type("QUINQUEREME")
    tab.keyboard.press("Enter")
    tab.wait_for_selector("#side >> text=1 of 1")
    until(tab, "room.lectern.left === room.lectern.last")

    # A note is kept, and leads back to its place.
    tab.click("#r-notes")
    tab.click("text=Add a note here")
    tab.fill("#side textarea", "Look up the word.")
    tab.press("#side textarea", "Tab")
    until(tab, "room.reader.marks[0]?.note === 'Look up the word.'")
    place = tab.evaluate("room.lectern.left")
    assert library.reading.report()["marks"][0]["note"] == "Look up the word."
    tab.focus("#scene")
    tab.keyboard.press("Escape"); tab.keyboard.press("Escape")
    until(tab, "room.lectern.state === 'empty' && !room.reader.busy")
    assert not tab.evaluate("room.reader.seated") and tab.evaluate("room.seat.amount") == 0
    until(tab, "!room.cards.desk.shelved(1).gone")                   # it is back on its shelf
    tab.click("#catalogue"); tab.click("#c-read")
    tab.click("#c-log .slip:has-text('The Lantern Keepers')")
    until(tab, OPEN)
    assert tab.evaluate("room.lectern.left") == place


def test_pages_are_the_right_way_up(tab):
    """Letters at the top of a page of the file are at the top of the page of the book, and the dark side is not a mirror image."""
    read(tab, {"id": 2})
    tab.keyboard.press("ArrowRight")
    until(tab, "room.lectern.left === 2 && room.lectern.held.includes(3)")
    tab.wait_for_timeout(600)
    corners = tab.evaluate("[room.spot(3, .06, .05), room.spot(3, .95, .95)]")
    box = {"x": corners[0][0], "y": corners[0][1], "width": corners[1][0] - corners[0][0], "height": corners[1][1] - corners[0][1]}
    picture = base64.b64encode(tab.screenshot(clip=box)).decode()
    other = tab.context.browser.new_page()
    dark = other.evaluate("""async (data) => { const i = new Image(); i.src = 'data:image/png;base64,' + data; await i.decode();
        const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); c.drawImage(i, 0, 0);
        const p = c.getImageData(0, 0, i.width, i.height).data, n = [0, 0, 0, 0];                         // top left, top right, bottom left, bottom right
        for (let y = 0; y < i.height; y++) for (let x = 0; x < i.width; x++) if (p[(y * i.width + x) * 4] < 110) n[(y > i.height / 2) * 2 + (x > i.width / 2)]++;
        return n; }""", picture)
    other.close()
    assert dark[0] + dark[1] > 20 * (dark[2] + dark[3] + 1) and dark[0] > dark[1]


def test_links_are_request_slips(tab):
    read(tab, {"id": 1, "place": 0})                                 # otherwise it opens where it was last left
    click_link(tab, "http://lost.test/page")
    tab.wait_for_selector("#slip >> text=Not in this crawl")
    assert tab.locator("#slip a").evaluate_all("(l) => l.map(a => a.href)") == ["http://lost.test/page", "https://web.archive.org/web/http://lost.test/page"]
    assert title(tab) == "The Lantern Keepers"                       # still open
    tab.click("#slip button")
    until(tab, "!room.reader.busy")

    click_link(tab, "http://hostile.test/x")
    until(tab, "room.reader.volume?.title.includes('<script>') && " + OPEN)
    tab.click("#r-about")
    assert "C-000003" in tab.inner_text("#side") and "http://hostile.test/x" in tab.inner_text("#side")
    tab.click("#r-flat")
    assert "ordinary paragraph" in tab.inner_text("#flat")
    assert tab.locator("#flat :is(script,img,svg,iframe,object,embed,video,audio,form,input,style,link,math,a)").count() == 0
    for e in tab.query_selector_all("#flat p, #flat td, #flat .slip"):
        e.hover()
    assert tab.locator("#flat .slip").all_inner_texts() == ["good link"]
    tab.keyboard.press("Escape")
    tab.click("#r-back")
    until(tab, "room.reader.volume?.title === 'The Lantern Keepers' && " + OPEN)
    assert tab.is_hidden("#r-back")


def test_a_chosen_pdf_shows_its_pages_and_obeys_nothing(tab, shelves):
    library, _ = shelves
    read(tab, {"id": 2})
    assert tab.evaluate("[room.reader.mode, room.reader.pages.count]") == ["pages", 4]
    until(tab, "room.lectern.held.includes(1)")
    links = tab.evaluate("room.reader.pages.links(1).map(l => l.url ?? l.page)")
    # Not the program, the script or the film. The file elsewhere is only another address to ask for.
    assert links[:2] == ["http://good.test/essay", 3] and len(links) == 3 and "/pdf-remote" in links[2]
    tab.click("#r-flat")
    until(tab, "document.querySelectorAll('#flat .textLayer span').length > 5")
    assert "treatise on lanterns" in tab.inner_text("#flat .leaf[data-page='1']")
    assert tab.locator("#flat :is(input,textarea,select,a,iframe,embed,object,form,script)").count() == 0
    until(tab, "document.querySelectorAll('#flat .spot').length === 3")
    wide = tab.evaluate("document.querySelector('#flat canvas').width")
    tab.click("#r-large")
    until(tab, f"(document.querySelector('#flat canvas')?.width ?? 0) > {wide}")
    tab.wait_for_timeout(300)
    tab.click("#flat .spot[aria-label='Go to page 3']")
    until(tab, "room.reader.page === 3")
    tab.keyboard.press("Escape")
    until(tab, "room.lectern.left === 2")

    # Kept until told otherwise, outside the cache that is cleared when full.
    tab.click("#r-about")
    tab.check("#side input[type=checkbox]")
    until(tab, "room.reader.volume.pinned === 1")
    assert len(list((library.folder / "pinned").rglob("*.warc.gz"))) == 1
    tab.uncheck("#side input[type=checkbox]")
    until(tab, "room.reader.volume.pinned === 0")
    assert not list((library.folder / "pinned").rglob("*.warc.gz"))


def test_a_random_pdf_shows_text_first(tab):
    read(tab, {"id": 4})
    assert tab.evaluate("room.reader.mode") == "text" and "treatise on lanterns" in tab.evaluate("room.reader.pages.whole")
    assert "Nobody has looked" in tab.get_attribute("#r-form", "title")
    tab.click("#r-form")
    until(tab, "room.reader.mode === 'pages' && room.lectern.state === 'open' && room.lectern.held.includes(1)")
    until(tab, "document.querySelector('#r-form').textContent === 'Show the text'")


def test_a_pdf_cut_short_warns_first(tab):
    tab.click("#catalogue")
    tab.fill("#c-query", "http://good.test/cut.pdf")
    tab.press("#c-query", "Enter")
    tab.wait_for_selector("#c-said >> text=cut short by the crawl")
    assert "Wayback Machine" in tab.inner_text("#c-list")
    tab.click("text=Fetch what there is")
    until(tab, OPEN)
    assert "incomplete" in tab.inner_text("#slip")
    tab.click("#slip button")
    tab.click("#r-form")
    until(tab, "room.reader.mode === 'pages' && room.lectern.held.includes(1)")
    assert tab.evaluate("room.reader.pages.count") >= 2


def test_being_guided_and_being_taken(tab):
    tab.evaluate("room.lead(3)")
    until(tab, "room.guide.burning > 8")                             # up the stair, to the gallery
    assert "gallery" in tab.inner_text("#said")
    tab.evaluate("room.whisk(3)")
    until(tab, "!document.querySelector('#card').hidden")
    assert tab.evaluate("room.visitor.y") == 3.3 and "<script>" in tab.inner_text("#card h2")
    until(tab, "room.guide.burning === 0")
    tab.click("#back")
    tab.evaluate("room.lead(1)")
    until(tab, "room.guide.burning > 8")
    end = tab.evaluate("room.guide.end")
    tab.evaluate("([x, y, z]) => Object.assign(room.visitor, { x, y, z, eye: y + 1.62 })", end)      # as if walked
    until(tab, "!document.querySelector('#card').hidden")
    assert "The Lantern Keepers" in tab.inner_text("#card h2")
    tab.click("#read")
    until(tab, OPEN)


def test_changing_ones_mind(tab):
    """Whatever was asked for last wins, and nothing is left hanging."""
    tab.evaluate("() => { room.reader.order({ id: 1 }); room.reader.order({ id: 2 }); room.reader.order({ id: 3 }); }")
    until(tab, OPEN)
    assert "<script>" in title(tab)
    tab.evaluate("() => { room.reader.order({ id: 1 }); room.reader.close(); }")
    until(tab, "room.lectern.state === 'empty' && !room.reader.busy")
    assert tab.is_hidden("#reader")
    until(tab, "![1, 2, 3].some(n => room.cards.desk.shelved(n).gone)")


def test_a_book_can_be_shut_while_a_page_is_still_being_painted(tab):
    read(tab, {"id": 1})
    tab.evaluate("""() => { const l = room.lectern, next = l.left + 1; l.pages.paint = () => new Promise(() => {});
        l.prints.delete(next); l.want(next); if (l.prints.get(next).texture) throw new Error("painted already"); room.reader.close(); }""")
    until(tab, "room.lectern.state === 'empty' && !room.reader.busy")


def test_with_reduced_motion_everything_still_works(tab):
    tab.click("#open"); tab.check("[name=still]"); tab.click("#open")
    read(tab, {"id": 1})
    tab.keyboard.press("ArrowRight")
    until(tab, "room.lectern.left === 2")
    tab.keyboard.press("Escape")
    until(tab, "room.lectern.state === 'empty' && !room.reader.busy")
    tab.evaluate("room.whisk(3)")
    until(tab, "room.visitor.y === 3.3")


def test_a_click_turns_the_page_however_close_one_looks(tab):
    read(tab, {"id": 1})
    tab.wait_for_timeout(600)
    spot = lambda side: tab.evaluate(f"room.spot({side}, .5, .5)")
    x, y = spot(1)
    for zoom in (1, 1.2, 2, 3.5):
        tab.evaluate("room.lectern.go(0)")
        until(tab, "room.lectern.left === 0 && room.lectern.turning < 0")
        tab.mouse.move(x, y)
        for _ in range(40):
            if tab.evaluate("room.seat.zoom") >= zoom - 0.01:
                break
            tab.mouse.wheel(0, -60)
            tab.wait_for_timeout(30)
        assert tab.evaluate("room.seat.zoom") >= zoom - 0.01
        tab.wait_for_timeout(500)
        close = tab.evaluate("room.seat.zoom")
        at = spot(1)
        assert 0 < at[0] < 1280 and 0 < at[1] < 720
        tab.mouse.click(*at)
        until(tab, "room.lectern.left === 2 && room.lectern.turning < 0")
        assert tab.evaluate("room.seat.zoom") == close                       # and it stays as close as it was
        tab.mouse.move(640, 300)                                             # dragging moves the view, and turns nothing
        tab.mouse.down(); tab.mouse.move(700, 330, steps=4); tab.mouse.up()
        tab.wait_for_timeout(300)
        assert tab.evaluate("room.lectern.left") == 2
