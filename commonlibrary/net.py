"""Polite HTTP: identified, two requests at once, a steady pace, exponential backoff, stop when blocked."""

import random
import threading
import time

import requests

DATA = "https://data.commoncrawl.org/"
CDX_API = "https://index.commoncrawl.org/"
USER_AGENT = "CommonLibrary/0.0 (personal research tool)"
RETRY_STATUS = {403, 429, 500, 502, 503, 504}


class Blocked(RuntimeError):
    """The server keeps refusing us. Stop; do not hammer it."""


class Client:
    # Two connections alone allowed 11 requests a second, and the data host answered with 403.
    def __init__(self, concurrency=2, attempts=5, sleep=time.sleep, per_second=3):
        self.session = requests.Session()
        self.session.headers["User-Agent"] = USER_AGENT
        self.gate = threading.Semaphore(concurrency)
        self.attempts = attempts
        self.sleep = sleep
        self.interval, self.next_start, self.pacing = 1 / per_second, 0.0, threading.Lock()
        self.requests = 0
        self.bytes = 0

    def _wait_turn(self):
        with self.pacing:
            start = max(time.monotonic(), self.next_start)
            self.next_start = start + self.interval
        time.sleep(max(0, start - time.monotonic()))

    def _slow_down(self, wait):
        """One refusal quietens every thread and halves the pace for good."""
        with self.pacing:
            self.interval = min(4, self.interval * 2)
            self.next_start = max(self.next_start, time.monotonic() + wait)

    def get(self, url, ok=(200, 206), **kwargs):
        """GET with retries. A status in `ok` is returned; other non-retryable ones raise."""
        kwargs.setdefault("timeout", (10, 60))
        last = None
        for attempt in range(self.attempts):
            wait = min(60, 2 ** (attempt + 1)) + random.random()
            try:
                with self.gate:
                    self._wait_turn()
                    self.requests += 1
                    r = self.session.get(url, **kwargs)
                self.bytes += len(r.content)
            except (requests.ConnectionError, requests.Timeout) as e:
                last = type(e).__name__
            else:
                if r.status_code in ok:
                    return r
                if r.status_code not in RETRY_STATUS:
                    r.raise_for_status()
                    raise requests.HTTPError(f"unexpected HTTP {r.status_code} for {url}")
                last = f"HTTP {r.status_code}"
                try:
                    wait = max(wait, min(120, float(r.headers.get("Retry-After", 0))))
                except ValueError:
                    pass
                if r.status_code in (403, 429, 503) and self.sleep is time.sleep:
                    self._slow_down(wait)
            if attempt < self.attempts - 1:
                self.sleep(wait)
        raise Blocked(f"{last} after {self.attempts} attempts: {url}")

    def get_range(self, path, offset, length):
        r = self.get(DATA + path, ok=(206,),
                     headers={"Range": f"bytes={offset}-{offset + length - 1}"})
        if len(r.content) != length:
            raise IOError(f"asked for {length} bytes, got {len(r.content)}: {path}")
        return r.content
