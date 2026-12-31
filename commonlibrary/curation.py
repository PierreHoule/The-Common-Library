"""Changes made by hand: topics, collections, the Cellar, the bin, and volumes that are the same.

A change is first drawn up as a slip, which says what would happen and to how many volumes. Nothing is done until that slip
is confirmed. Every change is kept with how things were, so that it can be undone, until the bin is emptied.
"""

import json
import re
import secrets
import unicodedata
from collections import OrderedDict

import numpy as np

from .catalogue import DOWN, FORMAT, ON_CART, OPEN, SUMMARY, TOPIC, now
from .search import terms

FIELDS = {"my_topic", "my_format", "my_place", "collection_id", "withdrawn", "merged", "cart"}
BY_HAND = "Chosen by hand."
PLACES = {"open": f"{OPEN} AND cart IS NULL", "basement": DOWN, "bin": "withdrawn IS NOT NULL", "cart": f"{OPEN} AND {ON_CART}"}
ALIKE, SAME = 0.965, 0.55                       # how near in meaning to be worth comparing, and how many words in common to be twins


class Refused(ValueError):
    """Cannot be done. The message is meant for the screen."""


def prefix_for(name, taken):
    """Two or three capitals for the shelfmarks of a collection, after its name."""
    plain = "".join(c for c in unicodedata.normalize("NFD", name.upper()) if "A" <= c <= "Z" or c == " ")
    words = [w for w in plain.split() if w not in ("THE", "OF", "AND", "DE", "DES", "DU", "LA", "LE", "LES", "ET", "A", "ON")] or plain.split() or ["X"]
    letters = "".join(words)
    tries = ["".join(w[0] for w in words[:3]), letters[:2], *(letters[0] + c for c in letters[1:]), letters[:3],
             *(letters[0] + chr(65 + i) for i in range(26)), *(chr(65 + i) + chr(65 + j) for i in range(26) for j in range(26))]
    return next(p for p in tries if len(p) in (2, 3) and p not in taken)


def shingles(text):
    words = re.findall(r"\w+", text.lower())
    return {hash(tuple(words[k:k + 5])) for k in range(max(1, len(words) - 4))}


class Curation:
    def __init__(self, catalogue):
        self.catalogue, self.slips = catalogue, OrderedDict()

    # ---- Finding ----

    def _where(self, asked):
        """SQL for a selection. `words` are matched as in the card catalogue, but all of them have to occur."""
        where, values = PLACES[asked.get("place") or "open"], []
        for key, sql in (("collection", "collection_id = ?"), ("topic", f"COALESCE({TOPIC}, 'Unclassified') = ?"), ("format", f"{FORMAT} = ?"),
                         ("site", "site = ?"), ("language", "substr(COALESCE(languages, ''), 1, 3) = ?"), ("crawl", "crawl = ?")):
            if asked.get(key):
                where += f" AND {sql}"
                values.append(asked[key])
        if asked.get("doubtful"):
            where += " AND my_topic IS NULL AND topic_p < 0.5"
        if words := [w.replace('"', "") for w in terms(asked.get("words") or "")]:
            where += " AND id IN (SELECT rowid FROM words WHERE words MATCH ?)"
            values.append(" AND ".join(f'"{w}"' for w in words[:12]))
        return where, values

    def find(self, asked, limit=40, skip=0):
        where, values = self._where(asked)
        order = "topic_p" if asked.get("doubtful") else "withdrawn DESC" if asked.get("place") == "bin" else "site, title COLLATE NOCASE"
        q = self.catalogue.db.execute
        return {"count": q(f"SELECT count(*) FROM volume WHERE {where}", values).fetchone()[0],
                "volumes": [dict(r) for r in q(f"SELECT {SUMMARY} FROM volume WHERE {where} ORDER BY {order}, id LIMIT ? OFFSET ?", (*values, limit, skip))]}

    def _numbers(self, volumes, asked):
        if volumes is not None:
            held = {r[0] for r in self.catalogue.db.execute(f"SELECT id FROM volume WHERE id IN ({','.join('?' * len(volumes))})", volumes)}
            return [n for n in volumes if n in held]
        where, values = self._where(asked)
        return [r[0] for r in self.catalogue.db.execute(f"SELECT id FROM volume WHERE {where} ORDER BY id", values)]

    # ---- Slips ----

    def draw(self, change, to=None, volumes=None, asked=None):
        """A slip for a change to some volumes. `change` is topic, format, collection, place, withdraw, restore or empty."""
        numbers = self._numbers(volumes, asked) if change != "empty" else self._numbers(None, {"place": "bin"})
        if not numbers:
            raise Refused("There is nothing to do it to.")
        many = f"{len(numbers):,} volume{'s' if len(numbers) > 1 else ''}"
        if change == "collection":
            row = self.catalogue.db.execute("SELECT name FROM collection WHERE id=?", (to,)).fetchone()
            if not row:
                raise Refused("There is no such collection.")
            said, fields = f"{many} to “{row[0]}”", {"collection_id": to}
        elif change in ("topic", "format"):
            said, fields = f"{many}: {change} " + (f"“{to}”" if to else "as the classifier has it"), {"my_" + change: to}
        elif change == "place":
            said, fields = f"{many} " + {"basement": "to the Cellar", "open": "up from the Cellar", None: "where the classifier would put them"}[to], {"my_place": to}
        elif change == "withdraw":
            said, fields = f"{many} to the bin", {"withdrawn": now()}
        elif change == "restore":
            said, fields = f"{many} out of the bin", {"withdrawn": None, "merged": None}
        else:
            said, fields = f"{many} removed for good", None
        slip = secrets.token_hex(8)
        self.slips[slip] = numbers, said, fields
        while len(self.slips) > 20:
            self.slips.popitem(last=False)
        titles = self.catalogue.summaries(numbers[:5])
        marks = self.catalogue.db.execute(f"SELECT count(*) FROM mark WHERE volume IN ({','.join('?' * len(numbers[:900]))})", numbers[:900]).fetchone()[0]
        return {"slip": slip, "count": len(numbers), "said": said, "final": fields is None, "marks": marks, "some": [titles[n]["title"] for n in numbers[:5]]}

    def confirm(self, slip):
        """Do what a slip says. A slip works once."""
        found = self.slips.pop(slip, None)
        if found is None:
            raise Refused("That slip is no longer valid. Draw up another.")
        numbers, said, fields = found
        if fields is None:
            return self.empty(numbers)
        return self.change(numbers, said, **fields)

    # ---- Doing and undoing ----

    def change(self, numbers, said, moves=(), **fields):
        """`moves`: (mark, to volume), for bookmarks that follow a merged volume."""
        assert fields.keys() <= FIELDS
        catalogue, kept = self.catalogue, []
        with catalogue.writing, catalogue.db as db:
            for n in numbers:
                row = db.execute(f"SELECT {', '.join(fields)} FROM volume WHERE id=?", (n,)).fetchone()
                if row and dict(row) != fields:
                    kept.append([n, dict(row)])
                    self._set(db, n, fields)
            marks = []
            for mark, to in moves:
                row = db.execute("SELECT url, captured, volume, title FROM mark WHERE id=?", (mark,)).fetchone()
                marks.append([mark, dict(row)])
                db.execute("UPDATE mark SET (url, captured, volume, title) = (SELECT url, captured, id, title FROM volume WHERE id=?) WHERE id=?", (to, mark))
            act = kept and db.execute("INSERT INTO act (made, said, before) VALUES (?,?,?)", (now(), said, json.dumps({"volumes": kept, "marks": marks}))).lastrowid
        return {"act": act or None, "count": len(kept), "said": said}

    @staticmethod
    def _set(db, n, fields):
        db.execute(f"UPDATE volume SET {', '.join(f + '=?' for f in fields)} WHERE id=?", (*fields.values(), n))
        if "collection_id" in fields:
            db.execute("UPDATE volume SET shelfmark = (SELECT prefix FROM collection WHERE id=collection_id) || printf('-%06d', id) WHERE id=?", (n,))

    def undo(self, act):
        catalogue = self.catalogue
        with catalogue.writing, catalogue.db as db:
            row = db.execute("SELECT * FROM act WHERE id=?", (act,)).fetchone()
            if not row or row["undone"]:
                raise Refused("That has been undone already." if row else "There is no such change.")
            before = json.loads(row["before"])
            mine = {n: set(was) for n, was in before["volumes"]}
            for later in db.execute("SELECT said, before FROM act WHERE id > ? AND undone IS NULL", (act,)):
                if any(n in mine and mine[n] & set(was) for n, was in json.loads(later["before"])["volumes"]):
                    raise Refused(f"Some of these volumes were changed again since. First undo: {later['said']}.")
            back = 0
            for n, was in before["volumes"]:
                if "collection_id" in was and not db.execute("SELECT 1 FROM collection WHERE id=?", (was["collection_id"],)).fetchone():
                    raise Refused("The collection they came from no longer exists.")
                if db.execute("SELECT 1 FROM volume WHERE id=?", (n,)).fetchone():
                    self._set(db, n, was)
                    back += 1
            for mark, was in before["marks"]:
                db.execute("UPDATE mark SET url=?, captured=?, volume=?, title=? WHERE id=?", (*was.values(), mark))
            db.execute("UPDATE act SET undone=? WHERE id=?", (now(), act))
        return {"count": back, "said": row["said"]}

    def acts(self, limit=30):
        rows = self.catalogue.db.execute("SELECT id, made, said, undone, json_array_length(before, '$.volumes') AS count FROM act ORDER BY id DESC LIMIT ?", (limit,))
        return [dict(r) for r in rows]

    def empty(self, numbers):
        """The only thing here that cannot be undone. Only what is in the bin can go, and only what the slip counted."""
        binned = [n for n in numbers if self.catalogue.db.execute("SELECT 1 FROM volume WHERE id=? AND withdrawn IS NOT NULL", (n,)).fetchone()]
        self.catalogue.remove(binned)
        with self.catalogue.writing, self.catalogue.db as db:
            db.executemany("DELETE FROM twin WHERE a=? OR b=?", [(n, n) for n in binned])
        self.catalogue.compact()
        return {"act": None, "count": len(binned), "said": f"{len(binned):,} removed for good"}

    # ---- Collections ----

    def collections(self):
        return [dict(r) for r in self.catalogue.db.execute(
            f"SELECT c.id, c.name, c.prefix, c.rule, c.level, c.wild, count(v.id) AS held, COALESCE(sum({OPEN}), 0) AS shelved "
            "FROM collection c LEFT JOIN volume v ON v.collection_id = c.id AND v.withdrawn IS NULL GROUP BY c.id ORDER BY c.level, c.prefix NOT IN ('S', 'C'), c.name")]

    def create(self, name, level=0, rule=BY_HAND, wild=False):
        name = " ".join(name.split())
        if not name or len(name) > 60:
            raise Refused("A collection needs a name of at most 60 letters.")
        with self.catalogue.writing, self.catalogue.db as db:
            every = db.execute("SELECT name, prefix FROM collection").fetchall()
            if name.lower() in {r["name"].lower() for r in every}:
                raise Refused("There is a collection of that name already.")
            return db.execute("INSERT INTO collection (name, prefix, rule, room, level, wild) VALUES (?,?,?,?,?,?)",
                              (name, prefix_for(name, {r["prefix"] for r in every}), rule, name, level, wild)).lastrowid

    def amend(self, number, name=None, level=None):
        with self.catalogue.writing, self.catalogue.db as db:
            row = db.execute("SELECT * FROM collection WHERE id=?", (number,)).fetchone()
            if not row or row["prefix"] in ("S", "C"):
                raise Refused("There is no such collection." if not row else "The two first collections keep their names and places.")
            name = " ".join((name or row["name"]).split())[:60]
            if db.execute("SELECT 1 FROM collection WHERE lower(name)=lower(?) AND id<>?", (name, number)).fetchone():
                raise Refused("There is a collection of that name already.")
            db.execute("UPDATE collection SET name=?, room=?, level=? WHERE id=?", (name, name, row["level"] if level is None else level, number))

    def dissolve(self, number):
        """An empty collection only: what it holds has to be moved or withdrawn first."""
        with self.catalogue.writing, self.catalogue.db as db:
            row = db.execute("SELECT prefix FROM collection WHERE id=?", (number,)).fetchone()
            if not row or row["prefix"] in ("S", "C"):
                raise Refused("That collection stays.")
            if db.execute("SELECT 1 FROM volume WHERE collection_id=?", (number,)).fetchone():
                raise Refused("It still holds volumes. Move or withdraw them first, and empty the bin.")
            if db.execute("SELECT 1 FROM job WHERE collection_id=? AND state IN ('queued', 'running', 'cataloguing')", (number,)).fetchone():
                raise Refused("An order for it is under way.")
            db.execute("DELETE FROM job_item WHERE job_id IN (SELECT id FROM job WHERE collection_id=?)", (number,))
            db.execute("DELETE FROM job WHERE collection_id=?", (number,))
            db.execute("DELETE FROM collection WHERE id=?", (number,))

    # ---- Volumes that are the same ----

    def scan(self, report=None, stop=lambda: False):
        """Look for pairs that say nearly the same: near in meaning first, then by the words they share. Editions of one address
        from different crawls are left alone, since they are meant to stand side by side."""
        catalogue = self.catalogue
        rows = catalogue.db.execute(f"SELECT id, key, crawl FROM volume WHERE embedded IS NOT NULL AND {OPEN} ORDER BY id").fetchall()
        ids, keys = np.array([r["id"] for r in rows], int), [r["key"] for r in rows]
        if len(ids) < 2:
            return 0
        vectors, pairs, words = np.asarray(catalogue.vectors()[ids], np.float32), [], {}
        for start in range(0, len(ids), 512):
            if stop():
                return 0
            near = vectors[start:start + 512] @ vectors.T
            for i, j in zip(*np.nonzero(near >= ALIKE)):
                if start + i < j and keys[start + i] != keys[j]:
                    pairs.append((int(ids[start + i]), int(ids[j])))
            if report:
                report(min(start + 512, len(ids)), len(ids))
        found = []
        for a, b in pairs:
            if stop():
                return 0
            for n in (a, b):
                if n not in words:
                    words[n] = shingles(catalogue.text(n))
            likeness = len(words[a] & words[b]) / max(1, len(words[a] | words[b]))
            if likeness >= SAME:
                found.append((a, b, likeness))
        with catalogue.writing, catalogue.db as db:
            db.execute("DELETE FROM twin WHERE settled IS NULL")
            db.executemany("INSERT OR IGNORE INTO twin (a, b, likeness) VALUES (?,?,?)", found)
        return len(found)

    def twins(self, limit=20):
        rows = self.catalogue.db.execute(
            f"""SELECT twin.* FROM twin JOIN volume x ON x.id = a JOIN volume y ON y.id = b
                WHERE settled IS NULL AND x.withdrawn IS NULL AND y.withdrawn IS NULL ORDER BY likeness DESC, a""").fetchall()
        cards = self.catalogue.summaries([n for r in rows[:limit] for n in (r["a"], r["b"])])
        return {"count": len(rows), "pairs": [{"a": cards[r["a"]], "b": cards[r["b"]], "likeness": r["likeness"]} for r in rows[:limit]]}

    def merge(self, a, b, keep):
        """Keep one of a pair and put the other in the bin, or keep both and remember that they differ."""
        a, b = sorted((a, b))
        catalogue = self.catalogue
        cards = catalogue.summaries([a, b])
        if len(cards) < 2 or any(c["withdrawn"] for c in cards.values()) or a == b:
            raise Refused("One of the two is no longer on the shelves.")
        if keep is None:
            with catalogue.writing, catalogue.db as db:
                db.execute("INSERT INTO twin (a, b, likeness, settled) VALUES (?,?,0,'different') ON CONFLICT (a, b) DO UPDATE SET settled='different'", (a, b))
            return {"act": None, "count": 0, "said": "Both stay"}
        if keep not in (a, b):
            raise Refused("Keep one of the two.")
        other = a if keep == b else b
        old = catalogue.db.execute("SELECT url, captured FROM volume WHERE id=?", (other,)).fetchone()
        marks = [(r[0], keep) for r in catalogue.db.execute("SELECT id FROM mark WHERE url=? AND captured=?", tuple(old))]
        return self.change([other], f"{cards[other]['shelfmark']} merged into {cards[keep]['shelfmark']}", marks, withdrawn=now(), merged=keep)

    # ---- The cart ----

    def shelve(self, job=None):
        """Put what came on the cart on the shelves."""
        with self.catalogue.writing, self.catalogue.db as db:
            return db.execute(f"UPDATE volume SET cart=NULL WHERE {ON_CART} AND (? IS NULL OR cart=?)", (job, job)).rowcount
