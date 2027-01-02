"""The local service. Bound to 127.0.0.1, and answers only its own page.

    python -m commonlibrary.service [--port 8765] [--no-browser]
"""

import argparse
import functools
import sys
import threading
import webbrowser
from datetime import datetime
from pathlib import Path
from typing import Annotated, Literal

import requests
from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, Field

from .librarian import TOPICS, Librarian
from .library import BadAddress, Library, tidy_address
from .mind import Silent
from .net import Blocked
from .stacks import NoPlan
from . import paths
from .storage import ROOT, Lock, StorageRefused, data_dir
from .workrooms import add_routes
from .works import Works

WEB = Path(__file__).resolve().parent / "web"
ROOM = Path(__file__).resolve().parent.parent / "web" / "dist"            # the 3D room, built by Vite
SCREENSHOTS = ROOT / "screenshots"
LARGEST = 150_000_000                      # bytes of one screenshot: more than any screen gives
FILES = {"/plain": "index.html", "/app.js": "app.js", "/style.css": "style.css"}

TYPES = {".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
         ".gz": "application/octet-stream"}

# The page may load only its own script and style and talk only to this service. No images, fonts,
# frames, forms or plugins from anywhere, so even a mistake in rendering could not call out.
HEADERS = {
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; "
                               "connect-src 'self'; base-uri 'none'; form-action 'none'; "
                               "frame-ancestors 'none'; require-trusted-types-for 'script'; "
                               "trusted-types 'none'",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-DNS-Prefetch-Control": "off",
    "Cache-Control": "no-store",
}
# The room also draws PDFs. PDF.js does that in two workers, which the browser lets a page start only through a
# policy of that name; ours accepts the addresses of those two files and nothing else. Its spare fonts are our own.
ROOM_POLICY = HEADERS["Content-Security-Policy"].replace("trusted-types 'none'", "trusted-types workers; font-src 'self'")


class Request_(BaseModel):
    address: str
    accept_truncated: bool = False
    captured: Annotated[str, Field(pattern=r"^\d{14}$")] | None = None


class Bay(BaseModel):
    floor: int = Field(ge=0)
    aisle: int = Field(ge=0)
    first: int = Field(ge=0)
    count: int = Field(ge=1, le=4096)


class Sought(BaseModel):
    """A place in the stacks: of an address, of a volume of the catalogue, or as it is written on a spine."""
    address: str | None = Field(None, max_length=4000)
    volume: int | None = None


class Question(BaseModel):
    query: str
    collection: str | None = None
    prefix: Annotated[str, Field(pattern="^[A-Z]{1,3}$")] | None = None


class File(BaseModel):
    volume: int | None = None
    address: str | None = None


class Pin(BaseModel):
    pinned: bool


class Place(BaseModel):
    url: str = Field(max_length=4000)
    captured: str = Field(max_length=20)
    volume: int | None = None
    title: str = Field(max_length=1000)
    mode: Literal["text", "pages"] = "text"
    place: int = Field(0, ge=0)


class Mark(Place):
    quote: str = Field("", max_length=1000)
    note: str = Field("", max_length=20000)


class Note(BaseModel):
    note: str = Field(max_length=20000)


class Asked(BaseModel):
    """What was sought last, so that "more" means something."""
    query: str | None = Field(None, max_length=500)
    like: int | None = None
    topic: str | None = Field(None, max_length=100)
    room: Annotated[str, Field(pattern="^[A-Z]{1,3}$")] | None = None
    language: Literal["fra", "eng"] | None = None
    skip: int = Field(0, ge=0, le=195)


class Remark(BaseModel):
    """What a visitor says to the librarian. `words` holds the visitor's own remarks only, newest last."""
    words: list[Annotated[str, Field(min_length=1, max_length=2000)]] = Field(min_length=1, max_length=4)
    shown: list[int] = Field([], max_length=20)
    current: int | None = None
    last: Asked | None = None
    language: Literal["en", "fr"] = "en"
    found: int = Field(0, ge=0)


class Matter(BaseModel):
    """What the speaker is to talk about."""
    question: str = Field(min_length=1, max_length=2000)
    kind: Literal["found", "summary", "chat"]
    volumes: list[int] = Field([], max_length=5)
    language: Literal["en", "fr"] = "en"


class Model(BaseModel):
    on: bool
    address: str = Field("", max_length=300)
    model: str = Field("", max_length=200)


class CameraPath(BaseModel):
    name: str = Field("", max_length=200)
    path: dict


class Shelf(BaseModel):
    topic: str | None = Field(None, max_length=100)


def keep_screenshot(png, now=None):
    """Write a picture of the room to a file of its own, named after the moment. Nothing is ever overwritten."""
    SCREENSHOTS.mkdir(exist_ok=True)
    name = f"{now or datetime.now():%Y-%m-%d %H.%M.%S}"
    for n in range(1, 1000):
        path = SCREENSHOTS / (f"{name}.png" if n == 1 else f"{name} ({n}).png")
        try:
            with path.open("xb") as f:
                f.write(png)
            return path
        except FileExistsError:
            continue
    raise OSError("There are too many screenshots from one second.")


def create_app(library, port, works=None):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    librarian = functools.cache(lambda folder: Librarian(library))      # another one if the data has moved
    works = works or Works(library)
    works.mind = lambda: librarian(library.folder).mind
    hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
    origins = {f"http://{h}" for h in hosts}

    @app.middleware("http")
    async def only_our_own_page(request: Request, call_next):
        h = request.headers
        site = h.get("sec-fetch-site", "same-origin")
        allowed = (h.get("host") in hosts                       # defeats DNS rebinding
                   and h.get("origin", next(iter(origins))) in origins
                   and (site in ("same-origin", "none") or
                        (request.url.path in ("/", "/plain") and h.get("sec-fetch-mode") == "navigate")))
        inside = request.url.path.startswith("/api/") and request.url.path != "/api/works"
        if not allowed:
            reply = JSONResponse({"error": "Refused."}, 403)
        elif not inside:
            reply = await call_next(request)
        else:                                                   # while the data moves, nobody may hold any of it open
            works.visits += 1
            try:
                reply = JSONResponse({"error": works.shut}, 503) if works.shut else await call_next(request)
            finally:
                works.visits -= 1
        reply.headers.update(HEADERS)
        if request.url.path not in FILES:
            reply.headers["Content-Security-Policy"] = ROOM_POLICY
        return reply

    def attempt(work):
        """Run something that may go to Common Crawl, and say plainly what went wrong if it does."""
        try:
            return work()
        except BadAddress as e:
            return JSONResponse({"error": str(e)}, 400)
        except StorageRefused as e:
            return JSONResponse({"error": str(e)}, 507)
        except Blocked:
            return JSONResponse({"error": "Common Crawl is refusing requests or not answering. "
                                          "Wait a while before trying again."}, 503)
        except (requests.RequestException, OSError) as e:
            print(f"lookup failed: {e!r}", file=sys.stderr)
            return JSONResponse({"error": "The page could not be fetched from Common Crawl."}, 502)

    missing = lambda what="volume": JSONResponse({"error": f"No such {what}."}, 404)

    for path, name in FILES.items():
        app.add_api_route(path, lambda name=name: FileResponse(WEB / name), include_in_schema=False,
                          response_class=FileResponse)

    built = [f for f in ROOM.rglob("*") if f.is_file()] if ROOM.is_dir() else []
    for file in built:                          # a fixed list, so no request can name any other file
        packed = {"Content-Encoding": "gzip"} if file.suffix == ".gz" else None     # the browser unpacks it on the way
        app.add_api_route("/" + file.relative_to(ROOM).as_posix(),
                          lambda file=file, packed=packed: FileResponse(file, media_type=TYPES.get(file.suffix), headers=packed),
                          include_in_schema=False, response_class=FileResponse)
    front = ROOM / "index.html" if built else WEB / "index.html"
    app.add_api_route("/", lambda: FileResponse(front), include_in_schema=False, response_class=FileResponse)

    @app.post("/api/screenshot")
    async def screenshot(request: Request):
        png = bytearray()
        async for part in request.stream():
            png += part
            if len(png) > LARGEST:
                return JSONResponse({"error": "This picture is too large."}, 413)
        if not png.startswith(b"\x89PNG\r\n\x1a\n"):
            return JSONResponse({"error": "This is not a picture."}, 400)
        try:
            path = await run_in_threadpool(keep_screenshot, bytes(png))
        except OSError as e:
            print(f"screenshot not saved: {e!r}", file=sys.stderr)
            return JSONResponse({"error": "The screenshot could not be saved. Is the disk full?"}, 507)
        return {"file": f"{path.parent.name}/{path.name}"}

    @app.post("/api/paths")
    def keep_path(p: CameraPath):
        try:
            return {"file": paths.keep(p.name, p.path)}
        except ValueError as e:
            return JSONResponse({"error": str(e)}, 400)
        except OSError as e:
            return JSONResponse({"error": f"The path could not be saved. {e}"}, 500)

    @app.get("/api/paths/{name}")
    def one_path(name: str):
        try:
            return paths.path(name) or missing("path")
        except ValueError as e:
            return JSONResponse({"error": str(e)}, 400)

    @app.get("/api/shelves")
    def shelves():
        return library.catalogue.spines()

    @app.get("/api/ways")
    def ways():
        return library.catalogue.ways()

    @app.post("/api/volume")
    def volume(wanted: Request_):
        return attempt(lambda: library.look_up(wanted.address, wanted.accept_truncated, wanted.captured))

    @app.post("/api/search")
    def search(question: Question):
        return library.search(question.query, collection=question.collection, prefix=question.prefix)

    @app.get("/api/volume/{number}")
    def held(number: int):
        return library.volume(number) or missing()

    @app.post("/api/file")
    def file(wanted: File):
        """A PDF, for our own viewer. Never sent under a type that a browser would open by itself."""
        def work():
            body = library.pdf(wanted.volume, wanted.address)
            return Response(body, media_type="application/octet-stream") if body else JSONResponse(
                {"error": "No page of this file can be shown."}, 422)
        return attempt(work)

    @app.post("/api/volume/{number}/pin")
    def pin(number: int, wanted: Pin):
        return attempt(lambda: {"pinned": wanted.pinned} if library.pin(number, wanted.pinned) else missing("PDF"))

    @app.get("/api/reading")
    def reading():
        return library.reading.report()

    @app.post("/api/reading/about")
    def about(v: Place):
        return library.reading.about(v.url, v.captured)

    @app.put("/api/reading")
    def visit(v: Place):
        library.reading.visit(**v.model_dump())
        return {}

    @app.delete("/api/reading")
    def forget():
        library.reading.forget()
        return {}

    @app.post("/api/marks")
    def mark(m: Mark):
        return library.reading.mark(**m.model_dump())

    @app.put("/api/marks/{number}")
    def annotate(number: int, n: Note):
        return {} if library.reading.annotate(number, n.note) else missing("mark")

    @app.delete("/api/marks/{number}")
    def unmark(number: int):
        return {} if library.reading.unmark(number) else missing("mark")

    @app.post("/api/librarian")
    def remark(r: Remark):
        return attempt(lambda: librarian(library.folder).answer(r.words, r.shown, r.current, r.last and r.last.model_dump(), r.language, r.found))

    @app.post("/api/librarian/speak")
    def speak(m: Matter):
        """The language model's own words, for the screen. There is nothing it can set in motion."""
        try:
            return StreamingResponse(librarian(library.folder).speak(m.question, m.kind, m.volumes, m.language), media_type="text/plain")
        except Silent as e:
            return JSONResponse({"error": str(e)}, 503)

    @app.get("/api/librarian/model")
    def model():
        return librarian(library.folder).mind.status()

    @app.put("/api/librarian/model")
    def configure(m: Model):
        try:
            librarian(library.folder).mind.configure(m.on, m.address, m.model)
        except ValueError as e:
            return JSONResponse({"error": str(e)}, 400)
        return librarian(library.folder).mind.status()

    @app.put("/api/volume/{number}/topic")
    def move(number: int, shelf: Shelf):
        """Only ever called by a button that a visitor pressed on a slip."""
        if shelf.topic is not None and shelf.topic not in TOPICS:
            return JSONResponse({"error": "There is no such shelf."}, 422)
        return library.catalogue.move(number, shelf.topic) or missing()

    # ---- The Closed Stacks ----

    def below(work):
        def careful():
            try:
                return work()
            except NoPlan as e:
                return JSONResponse({"error": str(e)}, 409)
            except LookupError as e:
                return JSONResponse({"error": str(e.args[0]) if e.args else "No such place."}, 404)
        return attempt(careful)

    @app.get("/api/stacks")
    def stacks():
        return below(lambda: library.stacks.plan())

    @app.get("/api/stacks/sky")
    def sky():
        return below(lambda: library.stacks.sky())

    @app.post("/api/stacks/rows")
    def rows(b: Bay):
        return below(lambda: {"first": b.first, "rows": library.stacks.rows(b.floor, b.aisle, b.first, b.count)})

    @app.post("/api/stacks/find")
    def place(s: Sought):
        def work():
            if s.volume is not None:
                return library.place_of(s.volume) or missing()
            return library.stacks.read_place(s.address) or library.stacks.find(tidy_address(s.address))
        return below(work)

    @app.get("/api/storage")
    def storage():
        return library.storage()

    add_routes(app, library, works)
    return app


def main():
    import uvicorn
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--no-browser", action="store_true")
    args = ap.parse_args()
    try:
        with Lock(data_dir()) as lock:
            library = Library()
            works = Works(library)
            works.lock = lock
            works.start()                                       # takes up what was signed and not finished
            address = f"http://127.0.0.1:{args.port}/"
            print(f"The Common Library is open at {address}  (Ctrl+C closes it)")
            if not args.no_browser:
                threading.Timer(1.0, webbrowser.open, [address]).start()
            try:
                uvicorn.run(create_app(library, args.port, works), host="127.0.0.1", port=args.port, log_level="warning", access_log=False)
            finally:
                works.close()
    except StorageRefused as e:
        sys.exit(str(e))


if __name__ == "__main__":
    main()
