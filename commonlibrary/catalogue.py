"""The catalogue: every volume the library has read, in SQLite, with a keyword index.

Text is stored compressed. The keyword index holds no copy of it, so removing a volume has to hand
the index the original words again. Embeddings are a plain array beside the database, by volume id.
"""

import json
import re
import sqlite3
import threading
import zlib
import weakref
from collections import Counter
from datetime import datetime, timezone
from urllib.parse import urlsplit

import numpy as np

from .extract import plain_text
from .restricted import looks_adult

SCHEMA = """
CREATE TABLE IF NOT EXISTS collection (
  id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, prefix TEXT NOT NULL, rule TEXT, room TEXT);     -- the rest: see COLUMNS
CREATE TABLE IF NOT EXISTS volume (
  id INTEGER PRIMARY KEY AUTOINCREMENT, collection_id INTEGER NOT NULL REFERENCES collection,
  shelfmark TEXT UNIQUE, stacks TEXT,            -- stacks: place in the whole crawl, filled in Phase 7
  crawl TEXT NOT NULL, key TEXT NOT NULL, url TEXT NOT NULL, site TEXT NOT NULL, captured TEXT NOT NULL,
  filename TEXT NOT NULL, offset INTEGER NOT NULL, length INTEGER NOT NULL, digest TEXT,
  mime TEXT, languages TEXT, edition TEXT, pages INTEGER,
  title TEXT NOT NULL, title_source TEXT NOT NULL, characters INTEGER NOT NULL, content BLOB NOT NULL,
  truncated INTEGER NOT NULL, searchable INTEGER NOT NULL, incomplete INTEGER NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0, note TEXT,
  topic TEXT, topic_p REAL, format TEXT, format_p REAL,          -- provisional, from the classifier
  my_topic TEXT, my_format TEXT,                                 -- corrections; never overwritten
  adult_address INTEGER NOT NULL DEFAULT 0, embedded TEXT, added TEXT NOT NULL,
  UNIQUE (crawl, filename, offset));
CREATE TABLE IF NOT EXISTS shelf (site TEXT PRIMARY KEY, topic TEXT NOT NULL);       -- topics decided by site
CREATE INDEX IF NOT EXISTS volume_key ON volume (key);
CREATE INDEX IF NOT EXISTS volume_digest ON volume (digest);
CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5 (
  title, body, content='', tokenize="unicode61 remove_diacritics 2");
CREATE TABLE IF NOT EXISTS job (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, collection_id INTEGER NOT NULL, state TEXT NOT NULL,
  estimate TEXT NOT NULL, error TEXT, created TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS job_item (
  job_id INTEGER NOT NULL REFERENCES job, n INTEGER NOT NULL, capture TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending', note TEXT, PRIMARY KEY (job_id, n)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS act (                 -- what was changed by hand, and how it was before, so that it can be undone
  id INTEGER PRIMARY KEY AUTOINCREMENT, made TEXT NOT NULL, said TEXT NOT NULL, before TEXT NOT NULL, undone TEXT);
CREATE TABLE IF NOT EXISTS twin (                -- pairs of volumes that look alike; settled: 'different' is my word
  a INTEGER NOT NULL, b INTEGER NOT NULL, likeness REAL NOT NULL, settled TEXT, PRIMARY KEY (a, b)) WITHOUT ROWID;
"""
# Added since the first catalogues were made. Older ones, and old back-ups, receive them when they are opened.
COLUMNS = {
    "collection": {"level": "INTEGER NOT NULL DEFAULT 0",           # 0 the ground floor, 1 the gallery
                   "wild": "INTEGER NOT NULL DEFAULT 0"},           # nobody chose the pages one by one or by site
    "volume": {"adult_address": "INTEGER NOT NULL DEFAULT 0",
               "my_place": "TEXT",                                  # 'basement' or 'open': my word, against any classifier
               "withdrawn": "TEXT", "merged": "INTEGER",            # in the bin since, and the volume that took its place
               "cart": "INTEGER"},                                  # the job that brought it, until it is shelved
    "job": {"kind": "TEXT", "crawl": "TEXT", "wish": "TEXT", "rule": "TEXT", "signed": "TEXT",
            "device": "TEXT NOT NULL DEFAULT 'gpu'", "away": "INTEGER NOT NULL DEFAULT 0"},
}
# What a reader sees: my correction if there is one, else the shelf its site belongs to, else the classifier's opinion.
BY_SITE = "(SELECT shelf.topic FROM shelf WHERE shelf.site = volume.site)"
TOPIC, FORMAT = f"COALESCE(my_topic, {BY_SITE}, topic)", "COALESCE(my_format, format)"
# The Cellar, called the Basement until Phase 8; the code keeps that name. Excluded from ordinary search. It takes my word first. After that, chosen books need a
# classifier that is fairly sure; random ones go down on a suspicion or a telling address.
RANDOM = "collection_id IN (SELECT id FROM collection WHERE wild)"
BASEMENT = ("(my_place IS 'basement' OR my_place IS NULL AND (my_topic IS 'Adult Content' OR my_format IS 'Spam / Ads'"
            " OR (my_topic IS NULL AND topic IS 'Adult Content'"
            f"     AND topic_p >= CASE WHEN {RANDOM} THEN 0.25 ELSE 0.6 END)"
            f" OR (my_topic IS NULL AND adult_address AND {RANDOM})"
            " OR (my_format IS NULL AND format IS 'Spam / Ads' AND format_p >= 0.6)))")
# On the cart is what came with an order that is over. Until then its volumes are still on their way.
ON_CART = "(cart IS NOT NULL AND cart NOT IN (SELECT id FROM job WHERE state IN ('queued', 'running', 'cataloguing')))"
OPEN, DOWN = f"(withdrawn IS NULL AND NOT {BASEMENT})", f"(withdrawn IS NULL AND {BASEMENT})"     # for anyone to find; locked away
SUMMARY = f"""id, shelfmark, title, title_source, url, site, languages, captured, mime, edition, characters,
  searchable, incomplete, note, {TOPIC} AS topic, topic_p, {FORMAT} AS format, format_p,
  my_topic IS NOT NULL AS topic_checked, {BY_SITE} IS NOT NULL AS topic_by_site, my_format IS NOT NULL AS format_checked,
  {BASEMENT} AS basement, withdrawn, merged, cart, crawl, {RANDOM} AS wild,
  collection_id, (SELECT name FROM collection WHERE collection.id = collection_id) AS collection"""


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def pack(blocks):
    return zlib.compress(json.dumps(blocks, ensure_ascii=False, separators=(",", ":")).encode(), 9)


def unpack(blob):
    return json.loads(zlib.decompress(blob))


#: The sites that a packed page links to.
LINKED = re.compile(r'"href": ?"https?://(?:www\.)?([^/"?#:\\]+)', re.I)


class Connection(sqlite3.Connection):
    """One that can be remembered without being kept alive: threads come and go."""


class Catalogue:
    dimension = 384

    def __init__(self, folder):
        self.folder = folder / "catalogue"
        self.folder.mkdir(exist_ok=True)
        self.vectors_path = self.folder / "embeddings.f16"
        self.local, self.every = threading.local(), weakref.WeakSet()
        self.writing = threading.RLock()
        self.db.executescript("PRAGMA journal_mode=WAL;" + SCHEMA)
        for table, columns in COLUMNS.items():
            have = {r[1] for r in self.db.execute(f"PRAGMA table_info({table})")}
            for name, kind in columns.items():
                if name not in have:
                    with self.db as db:
                        db.execute(f"ALTER TABLE {table} ADD COLUMN {name} {kind}")
                        if name == "adult_address":
                            db.executemany("UPDATE volume SET adult_address=1 WHERE id=?", [
                                (r["id"],) for r in db.execute("SELECT id, url FROM volume").fetchall() if looks_adult(r["url"])])
                        if table == "collection":
                            db.execute(f"UPDATE collection SET {name}=1 WHERE prefix='C'")

    @property
    def db(self):
        """One connection per thread."""
        if not hasattr(self.local, "db"):
            # Other threads never use this connection, but whoever closes the library has to close it for them.
            self.local.db = sqlite3.connect(self.folder / "catalogue.sqlite", timeout=30, check_same_thread=False, factory=Connection)
            self.every.add(self.local.db)
            self.local.db.row_factory = sqlite3.Row
            self.local.db.execute("PRAGMA foreign_keys=ON")
        return self.local.db

    def close(self):
        if hasattr(self.local, "db"):
            self.local.db.close()
            self.every.discard(self.local.db)
            del self.local.db

    def close_all(self):
        """Let go of the files. Only when no other thread is at work here."""
        for db in list(self.every):
            db.close()
        self.local, self.every = threading.local(), weakref.WeakSet()

    def collection(self, name, prefix="X", rule=None, room=None):
        with self.writing, self.db as db:
            db.execute("INSERT INTO collection (name, prefix, rule, room, level, wild) VALUES (?,?,?,?,?,?) "
                       "ON CONFLICT (name) DO UPDATE SET rule=COALESCE(excluded.rule, rule)", (name, prefix, rule, room, prefix == "C", prefix == "C"))
        return self.db.execute("SELECT id FROM collection WHERE name=?", (name,)).fetchone()[0]

    def shelves(self, rules):
        """rules: {topic: [sites]}. Replaces the earlier ones."""
        with self.writing, self.db as db:
            db.execute("DELETE FROM shelf")
            db.executemany("INSERT INTO shelf VALUES (?,?)", [(s, t) for t, sites in (rules or {}).items() for s in sites])

    # ---- volumes ----

    def spines(self):
        """What the room needs to shelve every book outside the Cellar, in shelf order. What is still on the cart comes apart.
        On each floor its oldest collection comes first, and each of my own begins on a shelf of its own."""
        fields = ("id", "room", "level", "topic", "format", "site", "language", "characters", "title", "edition", "captured", "print")
        def rows(where, order="collection.level, collection.prefix NOT IN ('S', 'C'), collection.name,"):
            return [tuple(r) for r in self.db.execute(f"""SELECT volume.id, collection.prefix, collection.level, COALESCE({TOPIC}, 'Unclassified') AS shelf_topic,
                COALESCE({FORMAT}, '') AS shelf_format, site, substr(COALESCE(languages, ''), 1, 3), characters, title, edition,
                substr(captured, 1, 8), substr(COALESCE(digest, ''), 1, 8) FROM volume JOIN collection ON collection.id = collection_id WHERE {OPEN} AND {where}
                ORDER BY {order} shelf_topic, shelf_format, site, title COLLATE NOCASE, volume.id""")]
        names = {r[0]: r[1] for r in self.db.execute("SELECT prefix, name FROM collection")}
        return {"fields": fields, "books": rows("cart IS NULL"), "cart": rows(ON_CART, "cart,"), "collections": names}

    def ways(self):
        """How many pages of each site in the Selected Collection name a page of another: [from, to, pages], the most first."""
        where = f"FROM volume JOIN collection ON collection.id = collection_id WHERE {OPEN} AND cart IS NULL AND collection.prefix = 'S'"
        state = tuple(self.db.execute(f"SELECT COUNT(*), MAX(volume.id), SUM(volume.id) {where}").fetchone())
        if getattr(self, "_ways", (None,))[0] != state:
            sites, count = {r[0] for r in self.db.execute(f"SELECT DISTINCT site {where}")}, {}
            for site, content in self.db.execute(f"SELECT site, content {where}"):
                named = {host.lower() for host in LINKED.findall(zlib.decompress(content).decode())}
                for other in (named & sites) - {site}:
                    count[site, other] = count.get((site, other), 0) + 1
            self._ways = state, sorted(([a, b, n] for (a, b), n in count.items()), key=lambda w: (-w[2], w[0], w[1]))
        return self._ways[1]

    def has(self, capture, crawl):
        """Why this capture need not be added, or None."""
        q = self.db.execute
        row = q("SELECT withdrawn FROM volume WHERE crawl=? AND filename=? AND offset=?",
                (crawl, capture["filename"], capture["offset"])).fetchone()
        if row:
            return "in the bin" if row[0] else "already held"
        if capture.get("digest") and q("SELECT 1 FROM volume WHERE digest=? AND withdrawn IS NULL", (capture["digest"],)).fetchone():
            return "same content as another volume"
        return None

    def add(self, db, collection_id, crawl, capture, page, cart=None):
        """Insert inside the caller's transaction, so a job's checkpoint and its book agree."""
        text = plain_text(page["blocks"])
        cursor = db.execute(
            "INSERT INTO volume (collection_id, crawl, key, url, site, captured, filename, offset, length, digest,"
            " mime, languages, edition, pages, title, title_source, characters, content, truncated, searchable,"
            " incomplete, note, adult_address, added, cart) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (collection_id, crawl, capture["key"], page["url"],
             (urlsplit(page["url"]).hostname or "").removeprefix("www."), capture["timestamp"],
             capture["filename"], capture["offset"], capture["length"], capture["digest"], capture["mime"],
             capture["languages"], capture.get("edition"), page.get("pages"), page["title"], page["title_source"],
             len(text), pack(page["blocks"]), page["truncated"], page["searchable"], page["incomplete"],
             page.get("note"), looks_adult(page["url"]), now(), cart))
        number = cursor.lastrowid
        db.execute("UPDATE volume SET shelfmark = (SELECT prefix FROM collection WHERE id=?) || printf('-%06d', id) "
                   "WHERE id=?", (collection_id, number))
        if page["searchable"]:
            db.execute("INSERT INTO words (rowid, title, body) VALUES (?,?,?)", (number, page["title"], text))
        return number

    def volume(self, number):
        row = self.db.execute(f"SELECT {SUMMARY}, content, truncated, pages, pinned, stacks FROM volume WHERE id=?", (number,)).fetchone()
        if row is None:
            return None
        out = dict(row)
        out["blocks"] = unpack(out.pop("content"))
        return out

    def number_of(self, crawl, capture):
        row = self.db.execute("SELECT id FROM volume WHERE crawl=? AND filename=? AND offset=?",
                              (crawl, capture["filename"], capture["offset"])).fetchone()
        return row and row[0]

    def capture(self, number):
        """Where a volume's record lies in the crawl."""
        row = self.db.execute("SELECT url, filename, offset, length, mime, truncated FROM volume WHERE id=?", (number,)).fetchone()
        return row and dict(row)

    def summaries(self, numbers):
        marks = ",".join("?" * len(numbers))
        rows = self.db.execute(f"SELECT {SUMMARY} FROM volume WHERE id IN ({marks})", list(numbers))
        return {r["id"]: dict(r) for r in rows}

    def text(self, number):
        return plain_text(unpack(self.db.execute("SELECT content FROM volume WHERE id=?", (number,)).fetchone()[0]))

    def rebuild_words(self, report=None, stop=lambda: False, part=200):
        """Make the keyword index again from the texts, beside the old one, and then put it in its place."""
        with self.writing, self.db as db:
            db.execute("DROP TABLE IF EXISTS fresh")
            db.execute("""CREATE VIRTUAL TABLE fresh USING fts5 (title, body, content='', tokenize="unicode61 remove_diacritics 2")""")
        ids = [r[0] for r in self.db.execute("SELECT id FROM volume WHERE searchable ORDER BY id")]
        for start in range(0, len(ids), part):
            if stop():
                break
            rows = [(i, self.db.execute("SELECT title FROM volume WHERE id=?", (i,)).fetchone()[0], self.text(i)) for i in ids[start:start + part]]
            with self.writing, self.db as db:
                db.executemany("INSERT INTO fresh (rowid, title, body) VALUES (?,?,?)", rows)
            if report:
                report(min(start + part, len(ids)), len(ids))
        with self.writing, self.db as db:
            if stop():
                db.execute("DROP TABLE fresh")
                return False
            db.execute("DROP TABLE words")
            db.execute("ALTER TABLE fresh RENAME TO words")
        self.compact()
        return True

    def compact(self, least=2000):
        """Give the disk back what deleted text took up, if that is worth the trouble. While somebody is reading it cannot be done, and
        then it waits for the next time: the empty pages are used again in any case."""
        with self.writing:
            if self.db.execute("PRAGMA freelist_count").fetchone()[0] < least:
                return False
            try:
                self.db.execute("VACUUM")
                self.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            except sqlite3.OperationalError:
                return False
        return True

    def _forget_words(self, db, number):
        row = db.execute("SELECT title, searchable FROM volume WHERE id=?", (number,)).fetchone()
        if row["searchable"]:                   # the index keeps no copy, so it needs the words to forget them
            db.execute("INSERT INTO words (words, rowid, title, body) VALUES ('delete',?,?,?)",
                       (number, row["title"], self.text(number)))

    def remove(self, numbers):
        with self.writing, self.db as db:
            for n in numbers:
                self._forget_words(db, n)
                db.execute("DELETE FROM volume WHERE id=?", (n,))

    def replace(self, number, page):
        """Put a better reading of the same record in place of the old one. Run `index` afterwards."""
        text = plain_text(page["blocks"])
        with self.writing, self.db as db:
            self._forget_words(db, number)
            db.execute("UPDATE volume SET title=?, title_source=?, pages=?, characters=?, content=?, searchable=?, incomplete=?,"
                       " note=?, embedded=NULL WHERE id=?", (page["title"], page["title_source"], page["pages"], len(text),
                       pack(page["blocks"]), page["searchable"], page["incomplete"], page["note"], number))
            if page["searchable"]:
                db.execute("INSERT INTO words (rowid, title, body) VALUES (?,?,?)", (number, page["title"], text))

    def pin(self, number, keep):
        with self.writing, self.db as db:
            db.execute("UPDATE volume SET pinned=? WHERE id=?", (keep, number))

    def correct(self, number, topic=None, format=None):
        with self.writing, self.db as db:
            db.execute("UPDATE volume SET my_topic=COALESCE(?, my_topic), my_format=COALESCE(?, my_format) WHERE id=?",
                       (topic, format, number))

    def move(self, number, topic):
        """Set my topic for one volume, or None to forget it. Returns what it was, so that a move can be undone."""
        with self.writing, self.db as db:
            before = db.execute("SELECT my_topic FROM volume WHERE id=?", (number,)).fetchone()
            if before:
                db.execute("UPDATE volume SET my_topic=? WHERE id=?", (topic, number))
            return before and {"before": before[0]}

    # ---- embeddings and classes ----

    def vectors(self):
        """Read-only array; row n belongs to volume n. Row 0 and missing volumes are zero."""
        if not self.vectors_path.exists():
            return np.zeros((1, self.dimension), np.float16)
        rows = self.vectors_path.stat().st_size // (2 * self.dimension)
        return np.memmap(self.vectors_path, np.float16, "r", shape=(rows, self.dimension))

    def write_vectors(self, numbers, vectors):
        with self.writing, open(self.vectors_path, "r+b" if self.vectors_path.exists() else "w+b") as f:
            for number, vector in zip(numbers, vectors):
                f.seek(number * 2 * self.dimension)
                f.write(vector.astype(np.float16).tobytes())

    def boilerplate(self, sites):
        """Lines that many pages of one site share: menus, newsletter appeals. They say nothing of a page."""
        out = {}
        for site in sites:
            ids = [r[0] for r in self.db.execute("SELECT id FROM volume WHERE site=? AND searchable ORDER BY id LIMIT 200", (site,))]
            if len(ids) >= 8:
                seen = Counter(line for i in ids for line in {l.strip() for l in self.text(i).split("\n")})
                out[site] = {line for line, n in seen.items() if n >= max(4, len(ids) * 0.15)}
        return out

    def pending(self, model):
        """How many volumes still have to be embedded and classified."""
        return self.db.execute("SELECT count(*) FROM volume WHERE searchable AND (embedded IS NULL OR embedded != ?)", (model,)).fetchone()[0]

    def index(self, embedder, classifier, everything=False, report=None, part=256, stop=lambda: False):
        """Embed and classify volumes that lack it. My corrections are kept in their own columns."""
        where = "searchable" + ("" if everything else " AND (embedded IS NULL OR embedded != :model)")
        ids = [r[0] for r in self.db.execute(f"SELECT id FROM volume WHERE {where} ORDER BY id", {"model": embedder.name})]
        common = self.boilerplate(r[0] for r in self.db.execute(f"SELECT DISTINCT site FROM volume WHERE {where}", {"model": embedder.name}).fetchall())
        for start in range(0, len(ids), part):
            if stop():
                return start
            rows = {r["id"]: r for r in self.db.execute(
                f"SELECT id, title, title_source, url, site FROM volume WHERE id IN ({','.join('?' * part)})",
                (ids[start:start + part] + [0] * part)[:part])}
            group = [i for i in ids[start:start + part] if i in rows]          # some may have been withdrawn for good meanwhile
            texts = []
            for i in group:
                skip, text = common.get(rows[i]["site"], ()), self.text(i)
                kept = "\n".join(l for l in text.split("\n") if l.strip() not in skip)
                texts.append(kept if len(kept) > 100 else text)
            vectors = embedder.passages([(rows[i]["title"] + "\n" if rows[i]["title_source"] != "address" else "")
                                         + t[:6000] for i, t in zip(group, texts)])
            found = classifier(vectors, texts, [rows[i]["url"] for i in group])
            self.write_vectors(group, vectors)
            with self.writing, self.db as db:
                db.executemany("UPDATE volume SET embedded=?, topic=?, topic_p=?, format=?, format_p=? WHERE id=?",
                               [(embedder.name, *t, *f, i) for i, t, f in zip(group, found["topics"], found["formats"])])
            if report:
                report(min(start + part, len(ids)), len(ids))
        return len(ids)
