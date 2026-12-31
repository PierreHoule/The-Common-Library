"""Everything slow, one thing at a time, in one thread that the room never waits for.

Signed orders come first in the order of signing: fetch the pages, then read them into the catalogue's indexes. An order
survives the end of the program: it is kept in the catalogue with every page already done. Then the upkeep that was asked for:
rebuilding an index, looking for duplicates, back-ups, the map of another crawl, moving the data.

Only this thread uses the graphics card for the library, so there is never more than one such task.
"""

import threading
import time

import requests

from . import orders, upkeep
from .catalogue import ON_CART, OPEN
from .curation import Curation, Refused
from .jobs import Jobs
from .mind import is_local
from .net import Blocked
from .storage import GB, StorageRefused, destination, move_data

AWAY = 45                       # seconds without a sign of the room before I count as having left
LARGE = 1 * GB                  # a larger download needs a second yes
UPKEEP = {"words": "Rebuilding the word index", "meaning": "Reading every volume again for its meaning", "twins": "Looking for volumes that are the same",
          "backup": "Making a back-up", "restore": "Restoring a back-up", "move": "Moving the library's data", "map": "Fetching the map of another crawl",
          "plan": "Drawing up the plan of the Closed Stacks"}
ALONE = {"restore", "move"}     # nobody may use the library meanwhile
TROUBLE = (requests.RequestException, OSError, ValueError, RuntimeError)


class Works:
    def __init__(self, library, mind=lambda: None):
        self.library, self.mind = library, mind
        self.lock = None                                    # on the data directory, if this program holds one
        self.wake, self.closing, self.calling = threading.Event(), False, threading.Lock()
        self.thread, self.seen = None, 0.0
        self.shut, self.visits = None, 0                    # why the library is closed, and how many requests are inside
        self.survey, self.reader = None, None
        self.asked, self.past = [], []                      # upkeep still to do; what came of the last few
        self.task, self.stop = None, threading.Event()
        self._renew()

    def _renew(self):
        library = self.library
        self.jobs = Jobs(library.catalogue, library.client, library.cache, library.budget, library.crawl)
        self.curation = Curation(library.catalogue)
        self.trouble = None

    # ---- Starting and stopping ----

    def start(self):
        """Begin work, and take up whatever was signed and not finished when the program last ended."""
        with self.calling:
            if self.thread is None or not self.thread.is_alive():
                with self.library.catalogue.writing, self.library.catalogue.db as db:
                    db.execute("UPDATE job SET state='queued' WHERE state='running' AND signed IS NOT NULL")
                self.closing = False
                self.thread = threading.Thread(target=self._work, name="works", daemon=True)
                self.thread.start()
        self.wake.set()

    def close(self, patience=20):
        """Pause at the next book. An order goes on when the library opens again."""
        self.closing = True
        self.stop.set()
        self.wake.set()
        if self.survey:
            self.survey.stop.set()
        if self.thread:
            self.thread.join(patience)

    @property
    def away(self):
        return time.monotonic() - self.seen > AWAY

    # ---- Reading the index for a wish ----

    def reach(self, wish):
        """What the map alone can tell: nothing is downloaded."""
        s = orders.Survey(self.library.index_of(wish.get("crawl")), wish, self.library.catalogue)
        return {"blocks": len(s.lines), "total": s.total, "bytes": s.bytes, "least": max(0, s.total - 2) * 3000, "most": s.total * 3000}

    def look(self, wish):
        """Start reading. Replaces an earlier survey."""
        if self.survey:
            self.survey.stop.set()
        s = self.survey = orders.Survey(self.library.index_of(wish.get("crawl")), wish, self.library.catalogue)

        def read():
            try:
                s.run()
            except TROUBLE as e:
                s.state, s.error = "failed", explain(e)
        self.reader = threading.Thread(target=read, daemon=True)
        self.reader.start()

    def quote(self, wish, collection=None, new=None):
        """Turn the wish and what was found into an order that waits for a signature."""
        s = self.survey
        if not s or s.state != "done" or orders.subject(s.wish) != orders.subject(wish):
            raise Refused("The index has to be read first.")
        wild = wish["kind"] in ("random", "query")
        chosen, count, held = orders.choose(s, wish)
        if not chosen:
            raise Refused(f"All {held:,} pages that fit are on the shelves already." if held else "No page fits that.")
        rule = orders.rule_of(s, wish, chosen, count)
        if new is not None:
            collection = self.curation.create(new, 1 if wild else 0, "", wild)
        else:
            row = self.library.catalogue.db.execute("SELECT wild FROM collection WHERE id=?", (collection,)).fetchone()
            if not row:
                raise Refused("Choose a collection for them.")
            if wild and not row["wild"]:
                raise Refused("Pages that nobody has looked at go to the Cabinet, or to a new collection of their own.")
        return self.jobs.plan(orders.name_of(wish), collection, chosen, wish["kind"], s.index.crawl, wish, rule)

    # ---- Orders ----

    def order(self, job):
        """One order, with what I need to decide on it."""
        info = self.jobs.get(job)
        if info is None:
            return None
        q = self.library.catalogue.db.execute
        row = q("SELECT name, prefix FROM collection WHERE id=?", (info["collection_id"],)).fetchone()
        e = info["estimate"]
        refused = None
        if info["state"] == "planned":
            try:
                self.library.budget.require(e["disk"])
            except StorageRefused as x:
                refused = str(x)
        return {k: info[k] for k in ("id", "name", "state", "error", "kind", "crawl", "rule", "signed", "device", "created", "updated", "estimate", "progress")} | {
            "away": bool(info["away"]), "collection": row and row["name"], "prefix": row and row["prefix"], "large": e["download"] > LARGE, "refused": refused,
            "cart": q("SELECT count(*) FROM volume WHERE cart=? AND withdrawn IS NULL", (job,)).fetchone()[0]}

    def details(self, job):
        info = self.order(job)
        if info:
            rows = self.library.catalogue.db.execute("SELECT json_extract(capture, '$.url') FROM job_item WHERE job_id=? ORDER BY n LIMIT 12", (job,))
            info |= {"sample": [r[0] for r in rows], "notes": dict(self.jobs.notes(job))}
        return info

    def sign(self, job, device="gpu", away=False, large=False):
        info = self.order(job)
        if info is None:
            raise Refused("There is no such order.")
        if info["refused"]:
            raise StorageRefused(info["refused"])
        if info["large"] and not large and not info["signed"]:
            raise Refused(f"This order downloads {info['estimate']['download'] / GB:.1f} GB. Tick the box that says so.")
        if not self.jobs.sign(job, device, away):
            raise Refused("That order is under way or done.")
        q = self.library.catalogue
        with q.writing, q.db as db:
            db.execute("UPDATE collection SET rule = CASE WHEN COALESCE(rule, '') = '' THEN :r WHEN instr(rule, :r) THEN rule ELSE rule || char(10) || :r END "
                       "WHERE id = (SELECT collection_id FROM job WHERE id=:j)", {"r": info["rule"] or "", "j": job})
        self.start()

    def cancel(self, job):
        """What has arrived stays, and the rest can be sent for later."""
        info = self.jobs.get(job)
        if not info or info["state"] not in ("queued", "running"):
            raise Refused("That order is not under way.")
        self.jobs.cancel(job)

    def forget(self, job):
        """Tear up a quote, or clear away the slip of an order that is over."""
        info = self.jobs.get(job)
        if not info or not self.jobs.forget(job):
            raise Refused("That order is under way. Cancel it first.")
        q = self.library.catalogue
        with q.writing, q.db as db:             # a collection that was only made for this quote goes with it
            db.execute("DELETE FROM collection WHERE id=:c AND rule='' AND NOT EXISTS (SELECT 1 FROM volume WHERE collection_id=:c) "
                       "AND NOT EXISTS (SELECT 1 FROM job WHERE collection_id=:c)", {"c": info["collection_id"]})

    # ---- Upkeep ----

    def ask(self, kind, device="gpu", name=None):
        """Put a task in the queue. `name`: of a back-up, a folder or a crawl."""
        if any(t["kind"] == kind for t in self.asked) or self.task and self.task["kind"] == kind:
            raise Refused("That is under way already.")
        if kind == "move":
            source, target = destination(name, self.library.root)
            if not self.lock and self.library.root == upkeep.ROOT:
                raise Refused("The library cannot be moved from here.")
        elif kind == "restore":
            upkeep.path_of(self.library, name)
        elif kind == "map":
            if name not in {c["id"] for c in self.library.crawls.known}:
                raise Refused("There is no such crawl.")
            self.library.budget.require(self.library.crawls.report()["bytes"])
        elif kind == "plan":
            if self.library.stacks.ready:
                raise Refused("The plan is drawn already.")
            self.library.budget.require(5_000_000)
        self.asked.append({"kind": kind, "device": device, "name": name})
        self.start()

    def halt(self):
        """Call off the upkeep in hand, or whatever is waiting. An order is cancelled by its own slip."""
        self.asked.clear()
        if self.task and self.task["kind"] != "order" and self.task["kind"] not in ALONE:
            self.stop.set()

    # ---- The one thread ----

    def _work(self):
        while not self.closing:
            self.stop.clear()
            if self.closing:
                break
            try:
                busy = self._next()
            except Exception as e:                          # never let the thread die of one task
                self.trouble, busy = explain(e), False
                print(f"works: {e!r}")
            self.task = None
            if not busy:
                self.wake.wait(2)
                self.wake.clear()
        self.library.catalogue.close()

    def _next(self):
        if self.asked:
            self._upkeep(self.asked.pop(0))
            return True
        for r in self.library.catalogue.db.execute("SELECT id, away FROM job WHERE signed IS NOT NULL AND state IN ('cataloguing', 'queued') "
                                                   "ORDER BY state, signed, id").fetchall():
            if not r["away"] or self.away:
                self._order(r["id"])
                return True
        return False

    def _progress(self, done, total):
        self.task = self.task | {"done": done, "total": total}

    def _order(self, job):
        info = self.jobs.get(job)
        self.task = {"kind": "order", "job": job, "said": info["name"], "stage": "fetching", "done": 0, "total": 0}
        self.jobs.crawl = info["crawl"]
        pause = lambda: self.closing or bool(info["away"]) and not self.away
        if info["state"] == "queued":
            try:
                state = self.jobs.run(job, self._progress, workers=2, halt=pause, then="cataloguing")
            except TROUBLE as e:
                return self.jobs._state(job, "stopped", explain(e))
            if state == "queued":
                return
            # If it was cut short, what did come is catalogued all the same.
        self.task = self.task | {"stage": "cataloguing", "done": 0, "total": 0}
        error = self._catalogue(info["device"], pause)
        if not pause() and self.jobs.get(job)["state"] == "cataloguing":
            self.jobs._state(job, "done", error)

    def _engines(self, gpu):
        """The two programs that read for meaning and sort by topic."""
        from .classify import Classifier
        from .embed import Embedder
        return Embedder(self.library.folder, gpu=gpu, threads=8), Classifier(self.library.folder)

    def _catalogue(self, device, pause, everything=False):
        """Embed and classify. On the processor if I said so, if the librarian's language model has the card, or if the card fails."""
        mind = self.mind()
        gpu = device == "gpu" and not (mind and mind.on and is_local(mind.address))
        stop = lambda: self.stop.is_set() or pause()
        for card in (True, False) if gpu else (False,):
            try:
                embedder, classifier = self._engines(card)
                self.library.catalogue.index(embedder, classifier, everything, self._progress, 32 if card else 16, stop)
                return None
            except Exception as e:
                if not card:
                    return f"The books are here, but could not be classified ({explain(e)})"
                self.task = self.task | {"note": "The graphics card refused, so the processor does it."}

    def _upkeep(self, asked):
        kind, name, library = asked["kind"], asked["name"], self.library
        self.task = {"kind": kind, "said": UPKEEP[kind], "done": 0, "total": 0}
        stop, said, error = self.stop.is_set, "", None
        try:
            if kind == "words":
                said = "The word index is new." if library.catalogue.rebuild_words(self._progress, stop) else ""
            elif kind == "meaning":
                error = self._catalogue(asked["device"], lambda: self.closing, True)
                said = "Every volume was read again. Your corrections are as they were."
            elif kind == "twins":
                n = self.curation.scan(self._progress, stop)
                said = f"{n:,} pair{'' if n == 1 else 's'} of volumes look the same."
            elif kind == "backup":
                name = upkeep.backup(library, self._progress, stop)
                said = name and f"The back-up is {library.folder / 'backups' / name}"
            elif kind == "map":
                library.fetch_map(name)
                said = f"New orders now come from {name}. Every book stays."
            elif kind == "plan":
                said = f"The stacks of {library.crawl} can be entered." if library.stacks.build(self._progress, stop) else ""
            elif kind == "restore":
                upkeep.backup(library, self._progress, mark="-before-restoring")
                upkeep.unpack(library, name)
                self._alone("The catalogue is being restored.", lambda: upkeep.swap(library.catalogue.folder))
                said = "The catalogue is as it was then. The one you had was backed up first."
            elif kind == "move":
                move = lambda: move_data(name, library.root, library.budget.limit, self.lock, self._progress)
                count, size = self._alone("The library's data is being moved.", move)
                said = f"{count:,} files, {size / GB:.2f} GB, are now in {library.folder}"
            if stop() and not self.closing and kind not in ALONE and kind != "map":
                said = "Called off."
        except (*TROUBLE, StopIteration) as e:
            error = explain(e)
        self.past = [{"kind": kind, "said": said or "", "error": error, "at": time.time()}, *self.past][:6]

    def _alone(self, why, work):
        """Send everyone out, let go of every file, do it, and open again, wherever the data then is."""
        library = self.library
        if self.survey:
            self.survey.stop.set()
            if self.reader:
                self.reader.join(90)
            self.survey = None
        self.shut = why
        try:
            until = time.monotonic() + 60
            while self.visits:                              # let those who are inside finish
                if time.monotonic() > until:
                    raise RuntimeError("The library is still in use. Nothing was changed.")
                time.sleep(0.05)
            library.close()
            try:
                return work()
            finally:
                library.open(library.where())
                self._renew()
        finally:
            self.shut = None

    # ---- For the screen ----

    def status(self):
        if self.shut:
            return {"shut": self.shut, "task": self.task}
        q = self.library.catalogue.db.execute
        ids = [r[0] for r in q("SELECT id FROM job WHERE kind IS NOT NULL ORDER BY state = 'planned' DESC, id DESC LIMIT 20")]
        budget = self.library.budget
        used = budget.used()
        return {"shut": None, "task": self.task, "waiting": [UPKEEP[t["kind"]] for t in self.asked], "past": self.past, "trouble": self.trouble,
                "orders": [self.order(n) for n in ids], "survey": self.survey and self.survey.report() if self.survey and self.survey.state != "done" else None,
                "surveyed": bool(self.survey and self.survey.state == "done"),
                "cart": q(f"SELECT count(*) FROM volume WHERE {OPEN} AND {ON_CART}").fetchone()[0],
                "storage": {"used": used, "limit": budget.limit, "warning": used >= budget.warn}}


def explain(e):
    if isinstance(e, Blocked):
        return "Common Crawl is refusing requests or not answering. Wait a while before trying again."
    if isinstance(e, (StorageRefused, Refused)):
        return str(e)
    if isinstance(e, requests.RequestException):
        return "Common Crawl could not be reached."
    return f"{type(e).__name__}: {e}"[:200]
