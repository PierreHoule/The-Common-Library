"""What the Sorting Hall (acquisitions and cataloguing) and the upkeep panel may ask of the service.

Anything that downloads, deletes or changes many volumes takes two requests: one that says what would happen, and one that a
button on the slip sends. No language model can reach any of this; its operations are listed in librarian.py.
"""

import time
from typing import Annotated, Literal

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import editions, orders, upkeep
from .curation import Refused
from .librarian import TOPICS
from .net import Blocked
from .storage import StorageRefused, destination

FORMATS = ("Academic Writing", "Content Listing", "Creative Writing", "Customer Support Page",
           "Discussion Forum / Comment Section", "FAQs", "Incomplete Content", "Knowledge Article", "Legal Notices", "Listicle",
           "News Article", "Nonfiction Writing", "Organizational About Page", "Organizational Announcement",
           "Personal About Page", "Personal Blog", "Product Page", "Q&A Forum", "Spam / Ads", "Structured Data",
           "Technical Writing", "Transcript / Interview", "Tutorial / How-To Guide", "User Reviews")
Language = Annotated[str, Field(pattern="^[a-z]{3}$")]
Crawl = Annotated[str, Field(pattern=r"^CC-MAIN-\d{4}-\d{2}$")]


class Wish(BaseModel):
    kind: Literal["site", "list", "query", "random", "update"]
    site: str = Field("", max_length=1000)
    subdomains: bool = False
    addresses: list[Annotated[str, Field(max_length=2100)]] = Field([], max_length=1000)
    domain: str = Field("", max_length=253)
    held: int | None = None                         # a collection, for newer editions
    contains: str = Field("", max_length=300)
    without: str = Field("", max_length=300)
    language: Language | None = None
    types: Literal["html", "pdf", "both"] = "html"
    least: int = Field(0, ge=0, le=100_000)         # kilobytes, compressed
    queries: bool = False
    order: Literal["random", "longest"] = "random"
    cap: int = Field(100, ge=1, le=orders.MOST)
    seed: int = Field(2026, ge=0, le=10**9)
    thorough: bool = False
    crawl: Crawl | None = None


class Quoted(BaseModel):
    wish: Wish
    collection: int | None = None
    new: str | None = Field(None, max_length=60)


class Signed(BaseModel):
    device: Literal["gpu", "cpu"] = "gpu"
    away: bool = False
    large: bool = False


class Asked(BaseModel):
    """Which volumes, for cataloguing in the Sorting Hall."""
    place: Literal["open", "basement", "bin", "cart"] = "open"
    collection: int | None = None
    topic: str | None = Field(None, max_length=100)
    format: str | None = Field(None, max_length=100)
    site: str | None = Field(None, max_length=253)
    language: Language | None = None
    crawl: Crawl | None = None
    words: str = Field("", max_length=300)
    doubtful: bool = False
    skip: int = Field(0, ge=0)


class Change(BaseModel):
    change: Literal["topic", "format", "collection", "place", "withdraw", "restore", "empty"]
    to: str | int | None = None
    volumes: list[int] | None = Field(None, max_length=1000)
    asked: Asked | None = None


class Named(BaseModel):
    name: str | None = Field(None, max_length=60)
    level: int | None = Field(None, ge=0, le=1)


class Pair(BaseModel):
    a: int
    b: int
    keep: int | None = None


class Upkeep(BaseModel):
    kind: Literal["words", "meaning", "twins", "backup", "restore", "move", "map", "plan"]
    device: Literal["gpu", "cpu"] = "gpu"
    name: str | None = Field(None, max_length=500)


class Name(BaseModel):
    name: str = Field(max_length=500)


def add_routes(app: FastAPI, library, works):
    def attempt(work):
        try:
            return work() or {}
        except (Refused, orders.Unclear, ValueError) as e:
            return JSONResponse({"error": str(e)}, 409)
        except StorageRefused as e:
            return JSONResponse({"error": str(e)}, 507)
        except Blocked:
            return JSONResponse({"error": "Common Crawl is refusing requests or not answering. Wait a while before trying again."}, 503)

    missing = lambda what: JSONResponse({"error": f"No such {what}."}, 404)

    # ---- The state of things: asked every few seconds by an open room, which also shows that somebody is in ----

    @app.get("/api/works")
    def state(here: bool = False):
        if here:
            works.seen = time.monotonic()
        return works.status()

    # ---- Acquisitions ----

    @app.post("/api/orders/reach")
    def reach(wish: Wish):
        return attempt(lambda: works.reach(wish.model_dump()))

    @app.post("/api/orders/survey")
    def survey(wish: Wish):
        return attempt(lambda: works.look(wish.model_dump()))

    @app.get("/api/orders/survey")
    def surveyed():
        return works.survey.report() if works.survey else {"state": "none"}

    @app.delete("/api/orders/survey")
    def enough():
        if works.survey:
            works.survey.stop.set()
        return {}

    @app.post("/api/orders")
    def quote(q: Quoted):
        return attempt(lambda: works.details(works.quote(q.wish.model_dump(), q.collection, q.new)))

    @app.get("/api/orders/{job}")
    def order(job: int):
        return works.details(job) or missing("order")

    @app.post("/api/orders/{job}/sign")
    def sign(job: int, s: Signed):
        return attempt(lambda: works.sign(job, s.device, s.away, s.large))

    @app.post("/api/orders/{job}/cancel")
    def cancel(job: int):
        return attempt(lambda: works.cancel(job))

    @app.delete("/api/orders/{job}")
    def forget(job: int):
        return attempt(lambda: works.forget(job))

    @app.post("/api/cart")
    def shelve():
        return {"shelved": works.curation.shelve()}

    @app.get("/api/crawls")
    def crawls():
        library.crawls.check()
        return library.crawls.report()

    @app.post("/api/crawls/use")
    def use(crawl: Name):
        """Order from another crawl whose map is here already."""
        return attempt(lambda: library.fetch_map(crawl.name) if crawl.name in library.crawls.held() else works.ask("map", name=crawl.name))

    @app.delete("/api/crawls/{crawl}")
    def drop(crawl: str):
        return attempt(lambda: library.drop_map(crawl))

    # ---- Cataloguing ----

    @app.post("/api/workshop")
    def find(asked: Asked):
        return works.curation.find(asked.model_dump(), skip=asked.skip)

    @app.post("/api/workshop/slip")
    def draw(c: Change):
        def work():
            if c.change == "topic" and c.to is not None and c.to not in TOPICS or c.change == "format" and c.to is not None and c.to not in FORMATS:
                raise Refused("There is no such shelf.")
            if c.change == "place" and c.to not in ("basement", "open", None):
                raise Refused("There is no such place.")
            if c.change != "empty" and c.volumes is None and c.asked is None:
                raise Refused("Say which volumes.")
            return works.curation.draw(c.change, c.to, c.volumes, c.asked and c.asked.model_dump())
        return attempt(work)

    @app.post("/api/workshop/slip/{slip}")
    def confirm(slip: str):
        def work():
            if works.task and works.task["kind"] in ("words", "backup", "restore"):
                raise Refused("The catalogue is being copied or rebuilt. Wait until that is over.")
            return works.curation.confirm(slip)
        return attempt(work)

    @app.get("/api/workshop/acts")
    def acts():
        return {"acts": works.curation.acts()}

    @app.post("/api/workshop/acts/{act}/undo")
    def undo(act: int):
        return attempt(lambda: works.curation.undo(act))

    @app.get("/api/collections")
    def collections():
        return {"collections": works.curation.collections(), "topics": [*TOPICS], "formats": FORMATS, "languages": orders.LANGUAGES}

    @app.post("/api/collections")
    def create(c: Named):
        return attempt(lambda: {"id": works.curation.create(c.name or "", c.level or 0)})

    @app.put("/api/collections/{number}")
    def amend(number: int, c: Named):
        return attempt(lambda: works.curation.amend(number, c.name, c.level))

    @app.delete("/api/collections/{number}")
    def dissolve(number: int):
        return attempt(lambda: works.curation.dissolve(number))

    @app.get("/api/twins")
    def twins():
        return works.curation.twins()

    @app.post("/api/twins")
    def settle(p: Pair):
        return attempt(lambda: works.curation.merge(p.a, p.b, p.keep))

    @app.get("/api/volume/{number}/editions")
    def others(number: int):
        numbers = editions.of(library.catalogue, number)
        cards = library.catalogue.summaries(numbers)
        return {"editions": [cards[n] for n in numbers]}

    @app.get("/api/volume/{number}/compare/{other}")
    def compare(number: int, other: int):
        a, b = library.catalogue.volume(number), library.catalogue.volume(other)
        if not a or not b:
            return missing("volume")
        return editions.compare(*sorted((a, b), key=lambda v: v["captured"]))

    # ---- Upkeep ----

    @app.get("/api/upkeep")
    def account():
        r = library.storage()
        return {k: r[k] for k in ("used", "limit", "warn_at", "warning", "data_dir", "data_counted", "cache", "cache_limit")} | upkeep.account(library, library.root) | {
            "backups": upkeep.backups(library), "volumes": library.catalogue.db.execute("SELECT count(*) FROM volume WHERE withdrawn IS NULL").fetchone()[0],
            "bin": library.catalogue.db.execute("SELECT count(*) FROM volume WHERE withdrawn IS NOT NULL").fetchone()[0]}

    @app.post("/api/upkeep")
    def ask(u: Upkeep):
        return attempt(lambda: works.ask(u.kind, u.device, u.name))

    @app.delete("/api/upkeep")
    def halt():
        works.halt()
        return {}

    @app.post("/api/upkeep/place")
    def place(p: Name):
        """Whether the data could go there, and what would go."""
        def work():
            source, target = destination(p.name, library.root)
            return {"from": str(source), "to": str(target), "bytes": upkeep.size_of(source)}
        return attempt(work)

    @app.delete("/api/upkeep/cache")
    def clear():
        return {"bytes": library.cache.clear()}

    @app.delete("/api/upkeep/backup/{name}")
    def discard(name: str):
        def work():
            path = upkeep.path_of(library, name)
            size = path.stat().st_size
            path.unlink()
            library.budget.added(-size)
        return attempt(work)
