"""Which crawls the library knows: the one it orders from, others whose map it holds, and newer ones to offer.

Books belong to the crawl they came from for good. Changing the current crawl changes only what is ordered from now on.
"""

import json
import time

import requests

from .net import CDX_API, Blocked

DAY = 24 * 3600


class Crawls:
    def __init__(self, folder, client, default):
        self.path, self.maps, self.client = folder / "crawls.json", folder / "index", client
        kept = json.loads(self.path.read_text("utf-8")) if self.path.exists() else {}
        self.current, self.known, self.asked = kept.get("current", default), kept.get("known", []), kept.get("asked", 0)
        self.error = None

    def _save(self):
        part = self.path.with_suffix(".part")
        part.write_text(json.dumps({"current": self.current, "known": self.known, "asked": self.asked}, indent=1), "utf-8")
        part.replace(self.path)

    def held(self):
        """Crawls whose map is on this computer, newest first."""
        return sorted((p.name.removesuffix(".cluster.idx") for p in self.maps.glob("*.cluster.idx")), reverse=True)

    def check(self, now=False):
        """Ask Common Crawl for its list of crawls, at most once a day unless told to."""
        if not now and time.time() - self.asked < DAY:
            return
        try:
            listed = self.client.get(CDX_API + "collinfo.json").json()
            self.known = [{"id": str(c["id"])[:40], "name": str(c.get("name", c["id"]))[:80]} for c in listed if str(c["id"]).startswith("CC-MAIN-2")]
            self.asked, self.error = time.time(), None
            self._save()
        except (requests.RequestException, Blocked, OSError, ValueError, KeyError, TypeError, AttributeError) as e:
            self.asked, self.error = max(self.asked, time.time() - DAY + 900), f"The list of crawls could not be read ({type(e).__name__})."

    def use(self, crawl):
        if crawl not in self.held():
            raise ValueError("The library has no map of that crawl.")
        self.current = crawl
        self._save()

    def drop(self, crawl):
        """Let go of a map. The books from that crawl stay, and their records can still be fetched."""
        if crawl == self.current or crawl not in self.held():
            raise ValueError("That map is in use." if crawl == self.current else "There is no such map.")
        size = 0
        for p in self.maps.glob(crawl + ".*"):
            size += p.stat().st_size
            p.unlink()
        return size

    def report(self):
        held = self.held()
        sizes = [(self.maps / f"{c}.cluster.idx").stat().st_size for c in held]
        return {"current": self.current, "held": [{"id": c, "bytes": n} for c, n in zip(held, sizes)], "known": self.known, "asked": self.asked,
                "newer": next((c for c in self.known if c["id"] > self.current), None), "bytes": max(sizes, default=113_000_000), "error": self.error}
