"""Three ways to find a URL in a crawl's index.

ClusterIndex  static CDX files on the data host, located with a local copy of cluster.idx
ParquetIndex  columnar index on the data host, located with cached row-group key ranges
cdx_api       the rate-limited lookup server

Each returns a list of capture dicts (possibly empty) with the same keys.
"""

import gzip
import json
import mmap
import sqlite3
import struct
from concurrent.futures import ThreadPoolExecutor
from functools import cached_property
from pathlib import Path

import numpy as np
import surt

from .net import CDX_API, DATA

FIELDS = ("key", "url", "timestamp", "status", "mime", "digest", "length", "offset",
          "filename", "charset", "languages", "truncated", "redirect")


def url_key(url):
    """Sort-friendly key: http/https, www., letter case and a trailing slash all collapse."""
    if "://" not in url:
        url = "http://" + url
    return surt.surt(url)


def capture(key, timestamp, d):
    return {
        "key": key, "url": d["url"], "timestamp": timestamp,
        "status": int(d["status"]) if str(d.get("status", "")).isdigit() else None,
        "mime": d.get("mime-detected") or d.get("mime"), "digest": d.get("digest"),
        "length": int(d["length"]), "offset": int(d["offset"]), "filename": d["filename"],
        "charset": d.get("charset"), "languages": d.get("languages"),
        "truncated": d.get("truncated"), "redirect": d.get("redirect"),
    }


# ---- static CDX ---------------------------------------------------------------------------

class ClusterIndex:
    """cluster.idx names the first key of every ~3,000-row gzip block. Search it on disk."""

    def __init__(self, client, crawl, data_dir, budget=None, cache=None):
        self.client, self.crawl, self.cache = client, crawl, cache
        self.path = Path(data_dir) / "index" / f"{crawl}.cluster.idx"
        self.prefix = f"cc-index/collections/{crawl}/indexes/"
        if not self.path.exists():
            self.path.parent.mkdir(parents=True, exist_ok=True)
            part = self.path.with_suffix(".part")
            content = client.get(DATA + self.prefix + "cluster.idx").content
            if budget:
                budget.require(len(content))
            part.write_bytes(content)
            part.replace(self.path)
            if budget:
                budget.added(len(content))
        self._file = open(self.path, "rb")
        self.map = mmap.mmap(self._file.fileno(), 0, access=mmap.ACCESS_READ)

    def _line_at(self, pos):
        """(start, end) of the line containing byte `pos`."""
        start = self.map.rfind(b"\n", 0, pos) + 1
        end = self.map.find(b"\n", pos)
        return start, len(self.map) if end < 0 else end

    def _first_at_or_after(self, key):
        """Byte position of the first line whose key is >= key."""
        lo, hi = 0, len(self.map)
        while lo < hi:
            start, end = self._line_at((lo + hi) // 2)
            if self.map[start:end].split(b" ", 1)[0] < key:
                lo = end + 1
            else:
                hi = start
        return min(lo, len(self.map))

    def blocks(self, low, high):
        """Blocks that may hold keys in [low, high): (file, offset, length, ordinal)."""
        low, high = low.encode(), high.encode()
        pos = self._first_at_or_after(low)
        if pos > 0:                                   # the block before may contain `low`
            pos = self._line_at(pos - 1)[0]
        while pos < len(self.map):
            start, end = self._line_at(pos)
            head, name, offset, length, ordinal = self.map[start:end].decode().split("\t")
            if head.split(" ", 1)[0].encode() >= high:
                return
            yield name, int(offset), int(length), int(ordinal)
            pos = end + 1

    @cached_property
    def ends(self):
        """Where each line of the map ends."""
        ends = np.flatnonzero(np.frombuffer(self.map, np.uint8) == 10)
        return ends if self.map[-1:] == b"\n" else np.append(ends, len(self.map))

    def line(self, n):
        """The n-th block of the whole index."""
        start = int(self.ends[n - 1]) + 1 if n else 0
        name, offset, length, ordinal = self.map[start:int(self.ends[n])].decode().split("\t")[1:]
        return name, int(offset), int(length), int(ordinal)

    def span(self, low, high):
        """The numbers of the blocks that may hold keys in [low, high)."""
        first, last = (int(np.searchsorted(self.ends, self._first_at_or_after(k.encode()))) for k in (low, high))
        return range(max(0, first - 1), last)

    def close(self):
        self.map.close()
        self._file.close()

    def rows(self, block):
        name, offset, length, _ = block
        saved = f"blocks/{self.crawl}/{name}-{offset}.gz"
        packed = self.cache.get(saved) if self.cache else None
        if packed is None:
            packed = self.client.get_range(self.prefix + name, offset, length)
            if self.cache:
                self.cache.put(saved, packed)
        for line in gzip.decompress(packed).decode("utf-8").splitlines():
            key, timestamp, data = line.split(" ", 2)
            yield capture(key, timestamp, json.loads(data))

    def lookup(self, url):
        key = url_key(url)
        found = []
        for block in self.blocks(key, key + "\x00"):
            found += [c for c in self.rows(block) if c["key"] == key]
        return found


# ---- Parquet --------------------------------------------------------------------------------

class Ranges:
    """Row-group key ranges, read from the file footers once and kept in SQLite."""

    def __init__(self, client, crawl, data_dir, subset="warc"):
        self.client, self.crawl, self.subset = client, crawl, subset
        path = Path(data_dir) / "index" / f"{crawl}.parquet-ranges.sqlite"
        path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path)
        self.db.execute("CREATE TABLE IF NOT EXISTS row_group (file TEXT, n INT, first TEXT, "
                        "last TEXT, rows INT, bytes INT, PRIMARY KEY (file, n))")

    def files(self):
        listing = self.client.get(f"{DATA}crawl-data/{self.crawl}/cc-index-table.paths.gz")
        return [p for p in gzip.decompress(listing.content).decode().split()
                if f"/subset={self.subset}/" in p]

    def _footer(self, path):
        import pyarrow as pa
        import pyarrow.parquet as pq
        r = self.client.get(DATA + path, ok=(206,), headers={"Range": "bytes=-131072"})
        tail = r.content
        size = struct.unpack("<I", tail[-8:-4])[0] + 8
        if size > len(tail):
            tail = self.client.get(DATA + path, ok=(206,),
                                   headers={"Range": f"bytes=-{size}"}).content
        # A footer on its own is a valid zero-row-group-read Parquet file once re-framed.
        meta = pq.read_metadata(pa.BufferReader(b"PAR1" + tail[-size:]))
        column = meta.schema.names.index("url_surtkey")
        out = []
        for n in range(meta.num_row_groups):
            group = meta.row_group(n)
            stats = group.column(column).statistics
            out.append((path, n, stats.min, stats.max, group.num_rows, group.total_byte_size))
        return out

    def build(self, report=None, stop=lambda: False):
        """Fetch any footers not cached yet. Safe to interrupt and repeat."""
        have = {f for f, in self.db.execute("SELECT DISTINCT file FROM row_group")}
        todo = [p for p in self.files() if p not in have]
        with ThreadPoolExecutor(2) as pool:
            for start in range(0, len(todo), 8):        # a few at a time, so that it can be called off
                if stop():
                    break
                for rows in pool.map(self._footer, todo[start:start + 8]):
                    with self.db:
                        self.db.executemany("INSERT INTO row_group VALUES (?,?,?,?,?,?)", rows)
                if report:
                    report(min(start + 8, len(todo)), len(todo))
        return len(todo)


class ParquetIndex(Ranges):
    """Looks pages up with DuckDB, which skips the row groups that the ranges rule out."""

    def __init__(self, client, crawl, data_dir, subset="warc"):
        import duckdb
        super().__init__(client, crawl, data_dir, subset)
        path = Path(data_dir) / "index"
        self.duck = duckdb.connect(config={          # extensions stay inside the project folder
            "custom_user_agent": "CommonLibrary",
            "extension_directory": str((path / "duckdb").resolve())})
        self.duck.execute("INSTALL httpfs; LOAD httpfs; SET threads=2; "
                          "SET enable_object_cache=true; SET TimeZone='UTC'")

    def lookup(self, url):
        key = url_key(url)
        files = [f for f, in self.db.execute(
            "SELECT DISTINCT file FROM row_group WHERE first <= ? AND last >= ?", (key, key))]
        found = []
        for f in files:                               # DuckDB skips the other row groups itself
            rows = self.duck.execute(
                "SELECT url_surtkey, url, strftime(fetch_time, '%Y%m%d%H%M%S'), fetch_status, "
                "content_mime_detected, content_digest, warc_record_length, warc_record_offset, "
                "warc_filename, content_charset, content_languages, content_truncated, "
                "fetch_redirect FROM read_parquet(?) WHERE url_surtkey = ?",
                [DATA + f, key]).fetchall()
            found += [dict(zip(FIELDS, row)) for row in rows]
        return found


# ---- lookup server ----------------------------------------------------------------------------

def cdx_api(client, crawl, url):
    r = client.get(f"{CDX_API}{crawl}-index", ok=(200, 404),
                   params={"url": url, "output": "json"})
    if r.status_code == 404:                          # the server's way of saying "no captures"
        if "No Captures" not in r.text:
            raise IOError(f"lookup server 404: {r.text[:200]}")
        return []
    rows = [json.loads(line) for line in r.text.splitlines() if line.strip()]
    return [capture(d["urlkey"], d["timestamp"], d) for d in rows]
