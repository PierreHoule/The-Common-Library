"""Acquisition jobs: planned, estimated, resumable, cancellable, and safe to run twice.

Every book is written in the same transaction as its checkpoint, so whatever kills the program,
the next run carries on from the last finished book and never adds one twice.
"""

import json
import os
import threading
from collections import Counter
from concurrent.futures import FIRST_COMPLETED, ProcessPoolExecutor, ThreadPoolExecutor, wait

import requests

from .catalogue import now
from .net import Blocked
from .reader import PDF, read
from .record import fetch

MIN_CHARACTERS = 200            # an HTML page with less text than this is not worth a spine
PER_BOOK = 14_000               # bytes kept per volume: compressed text, keyword index, vector, row
PER_SECOND = 2.8                # books; the client's own pace is the limit


class Jobs:
    def __init__(self, catalogue, client, cache, budget, crawl):
        self.catalogue, self.client, self.cache, self.budget, self.crawl = catalogue, client, cache, budget, crawl

    def plan(self, name, collection_id, captures, kind=None, crawl=None, wish=None, rule=None):
        """Record what the job will do and what it will cost. Nothing is downloaded yet."""
        download = sum(c["length"] for c in captures)
        room_in_cache = max(0, self.cache.limit - self.cache.total)
        estimate = {"books": len(captures), "download": download,
                    "disk": len(captures) * PER_BOOK + min(download, room_in_cache),
                    "seconds": round(len(captures) / PER_SECOND)}
        with self.catalogue.writing, self.catalogue.db as db:
            job = db.execute("INSERT INTO job (name, collection_id, state, estimate, created, updated, kind, crawl, wish, rule) "
                             "VALUES (?,?,'planned',?,?,?,?,?,?,?)", (name, collection_id, json.dumps(estimate), now(), now(),
                             kind, crawl or self.crawl, wish and json.dumps(wish), rule)).lastrowid
            db.executemany("INSERT INTO job_item (job_id, n, capture) VALUES (?,?,?)",
                           [(job, n, json.dumps(c)) for n, c in enumerate(captures)])
        return job

    def get(self, job):
        row = self.catalogue.db.execute("SELECT * FROM job WHERE id=?", (job,)).fetchone()
        if row is None:
            return None
        row = dict(row)
        row["estimate"] = json.loads(row["estimate"])
        row["progress"] = dict(self.catalogue.db.execute(
            "SELECT state, count(*) FROM job_item WHERE job_id=? GROUP BY state", (job,)).fetchall())
        return row

    def notes(self, job):
        return Counter(dict(self.catalogue.db.execute(
            "SELECT note, count(*) FROM job_item WHERE job_id=? AND note IS NOT NULL GROUP BY note", (job,)).fetchall()))

    def sign(self, job, device="gpu", away=False):
        """My consent. Only a signed job is ever run by the library itself, and it is run until it is done or cancelled."""
        with self.catalogue.writing, self.catalogue.db as db:
            return db.execute("UPDATE job SET signed=COALESCE(signed, ?), state='queued', error=NULL, device=?, away=?, updated=? "
                              "WHERE id=? AND state IN ('planned', 'stopped', 'cancelled')", (now(), device, away, now(), job)).rowcount > 0

    def forget(self, job):
        """Drop a quote that was never signed, or the note of an order that is over. Books that came stay."""
        with self.catalogue.writing, self.catalogue.db as db:
            gone = db.execute("SELECT 1 FROM job WHERE id=? AND state IN ('planned', 'done', 'cancelled', 'stopped')", (job,)).fetchone()
            if gone:
                db.execute("DELETE FROM job_item WHERE job_id=?", (job,))
                db.execute("DELETE FROM job WHERE id=?", (job,))
            return gone is not None

    def _state(self, job, state, error=None):
        with self.catalogue.writing, self.catalogue.db as db:
            db.execute("UPDATE job SET state=?, error=?, updated=? WHERE id=?", (state, error, now(), job))

    def cancel(self, job):
        """Takes effect after the books in hand. What has arrived stays; run() can take it up again."""
        self._state(job, "cancelled")

    def _finish(self, job, n, state, note=None, add=None):
        with self.catalogue.writing, self.catalogue.db as db:
            if add:
                # What was ordered from inside the library waits on a cart. The terminal shelves its books at once.
                self.catalogue.add(db, *add, cart=db.execute("SELECT CASE WHEN signed IS NULL THEN NULL ELSE id END FROM job WHERE id=?", (job,)).fetchone()[0])
            db.execute("UPDATE job_item SET state=?, note=? WHERE job_id=? AND n=?", (state, note, job, n))

    def run(self, job, report=None, workers=None, halt=lambda: False, then="done"):
        """Do whatever is still pending. Returns the final state: 'queued' if `halt` asked for a pause.
        `then`: what a job that is done is marked as, if more is to follow. It is never marked as done in between."""
        info = self.get(job)
        crawl = info["crawl"] or self.crawl
        if info["state"] == "done":
            return "done"
        pending = [(n, json.loads(c)) for n, c in self.catalogue.db.execute(
            "SELECT n, capture FROM job_item WHERE job_id=? AND state='pending' ORDER BY n", (job,))]
        share = len(pending) / max(1, info["estimate"]["books"])
        self.budget.require(int(info["estimate"]["disk"] * share))
        self._state(job, "running")
        collection_id, total, stop = info["collection_id"], len(pending), threading.Event()

        def bring(capture):
            """Runs in a fetching thread."""
            if stop.is_set():
                return None
            record = fetch(self.client, capture, self.cache)
            arguments = (record.body, record.url, capture["mime"], capture["charset"],
                         bool(capture["truncated"] or record.truncated))
            if capture["mime"] == PDF:                      # has a process of its own already
                return read(*arguments)
            return parsing.submit(read, *arguments).result()

        workers = workers or min(6, max(1, (os.cpu_count() or 2) // 2))
        waiting, queue, finished, state, error = {}, iter(pending), 0, "done", None
        with ProcessPoolExecutor(workers) as parsing, ThreadPoolExecutor(8) as fetching:
            # The client itself allows only two requests at once; more threads just keep parsing busy.
            try:
                while True:
                    while len(waiting) < 16 and state == "done" and (item := next(queue, None)):
                        n, capture = item
                        if reason := self.catalogue.has(capture, crawl):
                            self._finish(job, n, "skipped", reason)
                            finished += 1
                        else:
                            waiting[fetching.submit(bring, capture)] = (n, capture)
                    if not waiting:
                        break
                    for future in wait(waiting, return_when=FIRST_COMPLETED).done:
                        n, capture = waiting.pop(future)
                        try:
                            page = future.result()
                        except Blocked as e:
                            state, error = "stopped", str(e)
                            stop.set()
                            continue
                        except (requests.RequestException, OSError, ValueError, StopIteration) as e:
                            self._finish(job, n, "failed", type(e).__name__)
                            finished += 1
                            continue
                        if page is None:                    # not fetched because we are stopping
                            continue
                        letters = sum(len(r["text"]) for b in page["blocks"] for r in b.get("runs", []))
                        if reason := self.catalogue.has(capture, crawl):
                            self._finish(job, n, "skipped", reason)
                        elif capture["mime"] != PDF and not page["searchable"]:
                            self._finish(job, n, "skipped", "no readable text")
                        elif capture["mime"] != PDF and letters < MIN_CHARACTERS \
                                and not any(b["kind"] in ("list", "table") for b in page["blocks"]):
                            self._finish(job, n, "skipped", "too little text")
                        else:
                            self._finish(job, n, "done", page.get("note"),
                                         (collection_id, crawl, capture, page))
                        finished += 1
                    if report:
                        report(finished, total)
                    if state == "done" and (cancelled := self.get(job)["state"] == "cancelled") | halt():
                        state = "cancelled" if cancelled else "queued"
                        stop.set()
            except BaseException:
                stop.set()
                raise
        with self.catalogue.writing:                    # the last books took a moment, in which I may have changed my mind
            now_is = self.get(job)["state"]
            if state == "queued" and now_is == "cancelled":
                state = "cancelled"
            elif state == "cancelled" and now_is == "queued":
                state = "queued"
            self._state(job, then if state == "done" else state, error)
        return state
