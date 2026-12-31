"""The Closed Stacks: a fixed place for every successful capture in the crawl.

The building is the crawl's own columnar index. Its files are the floors, in the order of their keys and not of their numbers;
the row groups of a file are the aisles of that floor; the rows of a group stand on its shelves in their order. A place is therefore
three numbers, floor, aisle and row, and says where in the index a page is recorded. It holds for one crawl.

Only the ranges of the row groups are kept here. Rows are read when somebody comes near, a page of the index at a time.
"""

import re
import sqlite3
import threading
from bisect import bisect_left, bisect_right
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from .index import Ranges, url_key
from .net import DATA
from .parquet import footer, pages, thrift
from .restricted import looks_adult
from .sky import sky

TAIL = 832 * 1024               # the footer and the page indexes of a whole file; more is fetched if that was not all
SMALL = ("content_mime_detected", "content_languages", "content_truncated")            # a few KB each for a whole aisle
MOST = 4096                     # rows in one answer
PLACE = re.compile(r"\s*(\d{1,4})\s*[-. /]\s*(\d{1,3})\s*[-. /]\s*([\d ,\u00a0\u202f]{1,14})\s*")


class NoPlan(RuntimeError):
    """The ranges of this crawl's index have not been fetched yet."""


def label(floor, aisle, row):
    """How a place is written: floor, aisle, volume, all counted from one."""
    return f"{floor + 1}-{aisle + 1}-{row + 1}"


def boundary(key):
    """The key that a sign may show: the host, surname first as in the index, or nothing if the address is restricted."""
    host = key.split(")", 1)[0]
    return None if looks_adult(key) else host[:120]


class Stacks:
    def __init__(self, client, crawl, folder, cache=None):
        self.client, self.crawl, self.folder, self.cache = client, crawl, folder, cache
        self.path = folder / "index" / f"{crawl}.parquet-ranges.sqlite"
        self.floors, self.first, self.last, self.group = [], [], [], []
        self.lock, self.painting, self.recent = threading.RLock(), threading.Lock(), OrderedDict()
        self._read()

    def _read(self):
        if not self.path.exists():
            return
        db = sqlite3.connect(self.path)
        try:
            if db.execute("SELECT 1 FROM sqlite_master WHERE name='whole'").fetchone() or self._complete(db):
                rows = db.execute("SELECT file, n, first, last, rows FROM row_group ORDER BY first, last, n").fetchall()
            else:
                rows = []
        finally:
            db.close()
        for file, n, first, last, count in rows:
            if not self.floors or self.floors[-1]["file"] != file:
                self.floors.append({"file": file, "aisles": []})
            self.first.append(first)
            self.last.append(last)
            self.group.append((len(self.floors) - 1, len(self.floors[-1]["aisles"])))
            self.floors[-1]["aisles"].append({"n": n, "rows": count, "first": first, "last": last})
        if len({f["file"] for f in self.floors}) != len(self.floors):
            raise ValueError("The files of this index overlap, so they cannot be floors.")

    @staticmethod
    def _complete(db):
        """Ranges from before the mark `whole` existed. A crawl's index has 300 files of pages; an unfinished fetch has fewer."""
        return db.execute("SELECT count(DISTINCT file) FROM row_group").fetchone()[0] >= 300

    # ---- The plan of the building ----

    @property
    def ready(self):
        return bool(self.floors)

    def build(self, report=None, stop=lambda: False):
        """Fetch the ranges: about 40 MB. Safe to interrupt and repeat."""
        ranges = Ranges(self.client, self.crawl, self.folder)
        try:
            ranges.build(report, stop)
            if stop():
                return False
            with ranges.db:
                ranges.db.execute("CREATE TABLE IF NOT EXISTS whole (made TEXT)")
        finally:
            ranges.db.close()
        with self.lock:
            if not self.floors:
                self._read()
        return True

    def plan(self):
        return {"ready": self.ready, "crawl": self.crawl, "download": 40_000_000, "volumes": sum(a["rows"] for f in self.floors for a in f["aisles"]),
                "floors": [[[a["rows"], boundary(a["first"]), boundary(a["last"])] for a in f["aisles"]] for f in self.floors]}

    def sky(self):
        """The stars painted over the shaft."""
        with self.painting:
            return {"stars": sky(self.folder, self.crawl)}

    def _aisle(self, floor, aisle):
        if not self.ready:
            raise NoPlan("The plan of the stacks has not been drawn yet.")
        if not (0 <= floor < len(self.floors) and 0 <= aisle < len(self.floors[floor]["aisles"])):
            raise LookupError("There is no such aisle.")
        return self.floors[floor]["file"], self.floors[floor]["aisles"][aisle]

    # ---- Reading pages of the index ----

    def _recall(self, key, make, most=48):
        """Something decoded lately, or made now. The oldest is let go, so that a long walk takes no more memory than a short one."""
        with self.lock:
            if key in self.recent:
                self.recent.move_to_end(key)
                return self.recent[key]
            value = self.recent[key] = make()
            while len(self.recent) > most:
                self.recent.popitem(last=False)
            return value

    def _bytes(self, file, start, length):
        saved = f"stacks/{self.crawl}/{file.rsplit('/', 1)[-1].split('-', 2)[1]}/{start}-{length}"
        packed = self.cache.get(saved) if self.cache else None
        if packed is None:
            packed = self.client.get_range(file, start, length)
            if self.cache:
                self.cache.put(saved, packed)
        return packed

    def _tail(self, file):
        """The columns of a file, and a way to read its page indexes."""
        def make():
            saved = f"stacks/{self.crawl}/{file.rsplit('/', 1)[-1].split('-', 2)[1]}/tail"
            tail = self.cache.get(saved) if self.cache else None
            if tail is None:
                size = TAIL
                while True:
                    reply = self.client.get(DATA + file, ok=(206,), headers={"Range": f"bytes=-{size}"})
                    tail, whole = reply.content, int(reply.headers["Content-Range"].rsplit("/", 1)[1])
                    groups = footer(tail)
                    low = min(c.bounds[0] for g in groups for c in g.values()) if groups else 0
                    if groups and low >= whole - len(tail) or len(tail) >= whole:
                        break
                    size = whole - low if groups else size * 4
                tail = whole.to_bytes(8, "little") + tail
                if self.cache:
                    self.cache.put(saved, tail)
            whole, tail = int.from_bytes(tail[:8], "little"), tail[8:]
            return footer(tail), lambda part: thrift(tail, part[0] - whole + len(tail))[0]
        return self._recall((file, "tail"), make)

    def _layout(self, file, n, name):
        """Where the pages of a column are: [start, length, first row]."""
        def make():
            groups, index = self._tail(file)
            column = groups[n][name]
            return column, [(p[1], p[2], p[3]) for p in index(column.offsets)[1]]
        return self._recall((file, n, name, "layout"), make, 96)

    def _page(self, file, n, name, k):
        """The values of one page."""
        column, places = self._layout(file, n, name)
        # A column of few different values keeps them in a dictionary before its first page, and every page needs that.
        words = lambda: self._bytes(file, column.start, places[0][0] - column.start) if places[0][0] > column.start else b""
        return self._recall((file, n, name, k), lambda: pages(words() + self._bytes(file, *places[k][:2]), column))

    def _slice(self, file, n, name, first, last):
        """Rows first to last of one column."""
        if name in SMALL:
            column, _ = self._layout(file, n, name)
            return self._recall((file, n, name), lambda: pages(self._small(file, n)[name], column))[first:last]
        starts = [p[2] for p in self._layout(file, n, name)[1]]
        out = []
        for k in range(bisect_right(starts, first) - 1, bisect_left(starts, last)):
            part = self._page(file, n, name, k)
            out += part[max(0, first - starts[k]):last - starts[k]]
        return out

    def _small(self, file, n):
        """The three small columns lie close together, so one request brings them all."""
        columns = {name: self._layout(file, n, name)[0] for name in SMALL}
        low, high = min(c.start for c in columns.values()), max(c.end for c in columns.values())
        if high - low > 4_000_000:
            return {name: self._bytes(file, c.start, c.length) for name, c in columns.items()}
        whole = self._bytes(file, low, high - low)
        return {name: whole[c.start - low:c.end - low] for name, c in columns.items()}

    def _fetch(self, file, n, first, last):
        """Bring the big pages that are needed two at a time, so that a visitor waits less."""
        wanted = []
        for name in ("url", "fetch_time", "warc_record_length"):
            _, places = self._layout(file, n, name)
            starts = [p[2] for p in places]
            wanted += [places[k][:2] for k in range(bisect_right(starts, first) - 1, bisect_left(starts, last)) if (file, n, name, k) not in self.recent]
        if self.cache and len(wanted) > 1:
            with ThreadPoolExecutor(2) as pool:
                list(pool.map(lambda w: self._bytes(file, *w), wanted))

    # ---- What stands where ----

    def rows(self, floor, aisle, first, count):
        """Volumes in their order: [address, captured, format, languages, bytes, cut short]. A restricted one keeps its place and size only."""
        file, a = self._aisle(floor, aisle)
        first, last = max(0, first), min(a["rows"], first + min(count, MOST))
        if first >= last:
            return []
        with self.lock:
            self._fetch(file, a["n"], first, last)
            read = lambda name: self._slice(file, a["n"], name, first, last)
            column = self._layout(file, a["n"], "fetch_time")[0]
            text = lambda b: None if b is None else b.decode("utf-8", "replace")
            stamp = lambda t: datetime.fromtimestamp(t // (column.unit or 1000), timezone.utc).strftime("%Y%m%d%H%M%S")
            out = []
            for url, at, mime, languages, size, cut in zip(read("url"), read("fetch_time"), read(SMALL[0]), read(SMALL[1]), read("warc_record_length"), read(SMALL[2]), strict=True):
                url = text(url)
                out.append([None, None, None, None, size, False] if looks_adult(url) else [url, stamp(at), text(mime), text(languages), size, bool(cut)])
            return out

    def _span(self, key):
        """Every row with this key, as (floor, aisle, first row, number), and where it would stand if there is none."""
        found, gap = [], None
        raw = key.encode()
        for g in range(bisect_left(self.last, key), bisect_right(self.first, key)):
            floor, aisle = self.group[g]
            file, a = self._aisle(floor, aisle)
            column, places = self._layout(file, a["n"], "url_surtkey")
            _, index = self._tail(file)
            bounds = self._recall((file, a["n"], "bounds"), lambda: index(column.bounds))
            low, high = bounds[2], bounds[3]        # cut to 64 bytes, but still below and above everything in the page
            for k, (_, _, start) in enumerate(places):
                if low[k] <= raw <= high[k] or low[k] <= raw < low[k] + b"\xff":
                    keys = self._page(file, a["n"], "url_surtkey", k)
                    i, j = bisect_left(keys, raw), bisect_right(keys, raw)
                    if j > i:
                        found.append((floor, aisle, start + i, j - i))
                    elif i < len(keys):
                        gap = gap or (floor, aisle, start + i)
                elif low[k] > raw:
                    gap = gap or (floor, aisle, start)
                    break
        if not found and gap is None:                   # between two aisles, or after the last
            g = min(bisect_right(self.first, key), len(self.first) - 1)
            gap = (*self.group[g], 0) if self.first[g] > key else (*self.group[g], self.floors[self.group[g][0]]["aisles"][self.group[g][1]]["rows"] - 1)
        return found, gap

    def find(self, url, captured=None):
        """The place of a page. `held` is false if this crawl has no such page, and the place is then where it would have stood."""
        if not self.ready:
            raise NoPlan("The plan of the stacks has not been drawn yet.")
        with self.lock:
            found, gap = self._span(url_key(url))
            if not found:
                return {"held": False, "floor": gap[0], "aisle": gap[1], "row": gap[2], "place": label(*gap), "copies": 0}
            copies = []
            for floor, aisle, first, count in found:
                file, a = self._aisle(floor, aisle)
                count = min(count, MOST)
                urls, times = (self._slice(file, a["n"], name, first, first + count) for name in ("url", "fetch_time"))
                unit = self._layout(file, a["n"], "fetch_time")[0].unit or 1000
                for k, (u, t) in enumerate(zip(urls, times, strict=True)):
                    when = datetime.fromtimestamp(t // unit, timezone.utc).strftime("%Y%m%d%H%M%S")
                    copies.append(((when == captured, u.decode("utf-8", "replace") == url, when), (floor, aisle, first + k), u.decode("utf-8", "replace")))
            _, place, real = max(copies)
            return {"held": True, "floor": place[0], "aisle": place[1], "row": place[2], "place": label(*place), "copies": len(copies), "restricted": looks_adult(real)}

    def read_place(self, text):
        """A place as it is written, or None if that is something else."""
        m = PLACE.fullmatch(text or "")
        if not m:
            return None
        floor, aisle, row = int(m[1]) - 1, int(m[2]) - 1, int(re.sub(r"\D", "", m[3]) or 0) - 1
        _, a = self._aisle(floor, aisle)
        if not 0 <= row < a["rows"]:
            raise LookupError(f"That aisle holds {a['rows']:,} volumes.")
        return {"held": True, "floor": floor, "aisle": aisle, "row": row, "place": label(floor, aisle, row), "copies": 1, "restricted": False}
