"""The one entry point for the command line and the web service: look up an address, get a volume."""

import gc
import re
import threading
from urllib.parse import urlsplit

from . import CRAWL
from .catalogue import Catalogue
from .crawls import Crawls
from .extract import safe_link
from .index import ClusterIndex
from .net import Client
from .pdf import openable
from .reader import PDF, READABLE, read
from .reading import Reading
from .record import fetch, file_name
from .search import Search
from .stacks import Stacks
from .storage import ROOT, Budget, Cache, data_dir


class BadAddress(ValueError):
    pass


def tidy_address(text):
    url = (text or "").strip()
    if not re.match(r"^[a-z][a-z0-9+.-]*://", url, re.I):
        url = "https://" + url
    try:
        parts = urlsplit(url)
        good = (parts.scheme.lower() in ("http", "https") and "." in (parts.hostname or "")
                and not parts.username and not re.search(r"[\s\x00-\x1f]", url) and len(url) <= 4000)
    except ValueError:
        good = False
    if not good:
        raise BadAddress("That is not a web address.")
    return url


def choose(captures, captured=None):
    """Newest successful capture, else None. `captured`: the one of that moment, if there is one."""
    good = [c for c in captures if c["status"] == 200]
    good = [c for c in good if captured and c["timestamp"] == captured] or good
    return max(good, key=lambda c: c["timestamp"]) if good else None


class Library:
    def __init__(self, folder=None, client=None, crawl=CRAWL, root=ROOT):
        self.client, self.default, self.root, self.fixed = client or Client(), crawl, root, folder
        self._opening = threading.Lock()
        self.open(folder or data_dir())

    def open(self, folder):
        """Take up the data in this folder. Also after it has moved, or been replaced by a back-up."""
        self.folder = folder
        self.budget = Budget(folder, self.root)
        self.cache = Cache(folder / "cache", self.budget)
        self.crawls = Crawls(folder, self.client, self.default)
        self._index, self._others, self._stacks = None, {}, None
        self.catalogue = Catalogue(folder)
        self.search = Search(self.catalogue, folder)
        self.reading = Reading(self.catalogue)

    def where(self):
        """The folder that holds the data now: the configured one, unless this library was opened on another."""
        return self.fixed if self.fixed and self.root == ROOT else data_dir(self.root)

    def close(self):
        """Let go of every file, so that they can be moved. Nobody else may be using the library."""
        for index in (self._index, *self._others.values()):
            if hasattr(index, "close"):
                index.close()
        self._index, self._others, self._stacks = None, {}, None
        self.search._embedder = None
        self.catalogue.close_all()
        gc.collect()                            # vectors are read through a map of their file, which has to go too

    @property
    def crawl(self):
        """The crawl that new books are ordered from."""
        return self.crawls.current

    @property
    def index(self):
        with self._opening:                     # the first use may download the 113 MB map
            if self._index is None:
                self._index = ClusterIndex(self.client, self.crawl, self.folder, self.budget, self.cache)
            return self._index

    @property
    def stacks(self):
        """The whole crawl as a building. Changing the crawl changes the building."""
        with self._opening:
            if self._stacks is None or self._stacks.crawl != self.crawl:
                self._stacks = Stacks(self.client, self.crawl, self.folder, self.cache)
            return self._stacks

    def place_of(self, number):
        """Where a volume of the catalogue stands in the stacks. Looked up once, and then remembered with it."""
        row = self.catalogue.db.execute("SELECT url, captured, crawl, stacks FROM volume WHERE id=?", (number,)).fetchone()
        if row is None or row["crawl"] != self.crawl:
            return row and {"held": False, "crawl": row["crawl"]}
        if row["stacks"]:
            return self.stacks.read_place(row["stacks"])
        found = self.stacks.find(row["url"], row["captured"])
        if found["held"]:
            with self.catalogue.writing, self.catalogue.db as db:
                db.execute("UPDATE volume SET stacks=? WHERE id=?", (found["place"], number))
        return found

    def index_of(self, crawl):
        """The index of any crawl whose map is held."""
        if crawl in (None, self.crawl):
            return self.index
        if crawl not in self.crawls.held():
            raise BadAddress("The library has no map of that crawl.")
        with self._opening:
            if crawl not in self._others:
                self._others[crawl] = ClusterIndex(self.client, crawl, self.folder, self.budget, self.cache)
            return self._others[crawl]

    def fetch_map(self, crawl):
        """Download the map of another crawl and order from it from now on."""
        with self._opening:
            index = self._others.pop(crawl, None) or ClusterIndex(self.client, crawl, self.folder, self.budget, self.cache)
            if self._index is not None:
                self._others[self.crawl] = self._index
            self.crawls.use(crawl)
            self._index = index

    def drop_map(self, crawl):
        with self._opening:
            if index := self._others.pop(crawl, None):
                index.close()
            self.budget.added(-self.crawls.drop(crawl))

    def look_up(self, address, accept_truncated=False, captured=None):
        """A dict whose `state` is held, truncated_pdf, unsupported, redirect or absent."""
        url = tidy_address(address)
        captures = self.index.lookup(url)
        best = choose(captures, captured)
        out = {"asked": url, "crawl": self.crawl}
        if best is None:
            moved = [(c["timestamp"], target) for c in captures
                     if c["status"] and 300 <= c["status"] < 400 and c["redirect"]
                     and (target := safe_link(c["redirect"], c["url"]))]
            if moved:
                return out | {"state": "redirect", "target": max(moved)[1]}
            return out | {"state": "absent", "statuses": sorted({c["status"] for c in captures if c["status"]})}
        out |= {"url": best["url"], "captured": best["timestamp"], "type": best["mime"],
                "languages": best["languages"], "bytes": best["length"],
                "truncated": bool(best["truncated"])}
        number = self.catalogue.number_of(self.crawl, best)
        if number:                              # already on a shelf
            return out | self.volume(number)
        if best["mime"] not in READABLE:        # known from the index: nothing is downloaded
            return out | {"state": "unsupported"}
        if best["mime"] == PDF and best["truncated"] and not accept_truncated:
            return out | {"state": "truncated_pdf"}
        record = fetch(self.client, best, self.cache)
        page = read(record.body, record.url, best["mime"], best["charset"],
                    out["truncated"] or bool(record.truncated))
        return out | page | {"state": "held", "intact": record.digest_ok, "cached": record.cached}

    def volume(self, number):
        v = self.catalogue.volume(number)
        return v and v | {"state": "held", "from_catalogue": True}

    def pdf(self, number=None, address=None):
        """The PDF itself, mended if it was cut short, or None if there is none to show."""
        if number:
            capture = self.catalogue.capture(number)
        else:
            capture = choose(self.index.lookup(tidy_address(address)))
        if not capture or capture["mime"] != PDF:
            return None
        return openable(fetch(self.client, capture, self.cache).body)

    def pin(self, number, keep):
        """Keep a PDF out of the disposable cache, or let it go again."""
        capture = self.catalogue.capture(number)
        if not capture or capture["mime"] != PDF:
            return False
        if keep:
            fetch(self.client, capture, self.cache)
        self.cache.pin(file_name(capture), keep)
        self.catalogue.pin(number, keep)
        return True

    def storage(self):
        return self.budget.report(self.cache)
