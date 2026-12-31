"""Bookmarks, notes and the reading history. Kept beside the catalogue and sent nowhere.

A volume is known by its address and capture date, so pages read without being on a shelf count too.
A place is a page number when page images are shown, else a position in the text, which stays right at any text size.
"""

from .catalogue import now

SCHEMA = """
CREATE TABLE IF NOT EXISTS reading (
  url TEXT NOT NULL, captured TEXT NOT NULL, volume INTEGER, title TEXT NOT NULL, mode TEXT NOT NULL, place INTEGER NOT NULL,
  opened TEXT NOT NULL, PRIMARY KEY (url, captured)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS mark (
  id INTEGER PRIMARY KEY, url TEXT NOT NULL, captured TEXT NOT NULL, volume INTEGER, title TEXT NOT NULL, mode TEXT NOT NULL,
  place INTEGER NOT NULL, quote TEXT NOT NULL, note TEXT NOT NULL, made TEXT NOT NULL);
"""
KEPT = 2000                 # volumes remembered in the history


class Reading:
    def __init__(self, catalogue):
        self.catalogue = catalogue
        catalogue.db.executescript(SCHEMA)

    def _write(self, sql, values):
        with self.catalogue.writing, self.catalogue.db as db:
            return db.execute(sql, values)

    def report(self, limit=60):
        q = self.catalogue.db.execute
        return {"recent": [dict(r) for r in q("SELECT * FROM reading ORDER BY opened DESC LIMIT ?", (limit,))],
                "marks": [dict(r) for r in q("SELECT * FROM mark ORDER BY made DESC")]}

    def about(self, url, captured):
        q = self.catalogue.db.execute
        last = q("SELECT mode, place, opened FROM reading WHERE url=? AND captured=?", (url, captured)).fetchone()
        marks = q("SELECT * FROM mark WHERE url=? AND captured=? ORDER BY mode, place", (url, captured))
        return {"last": dict(last) if last else None, "marks": [dict(r) for r in marks]}

    def visit(self, url, captured, volume, title, mode, place):
        self._write("INSERT INTO reading VALUES (?,?,?,?,?,?,?) ON CONFLICT (url, captured) DO UPDATE SET "
                    "volume=excluded.volume, title=excluded.title, mode=excluded.mode, place=excluded.place, opened=excluded.opened",
                    (url, captured, volume, title, mode, place, now()))
        self._write("DELETE FROM reading WHERE opened < (SELECT opened FROM reading ORDER BY opened DESC LIMIT 1 OFFSET ?)", (KEPT,))

    def forget(self):
        """The history only. Bookmarks and notes stay."""
        self._write("DELETE FROM reading", ())

    def mark(self, url, captured, volume, title, mode, place, quote, note):
        n = self._write("INSERT INTO mark (url, captured, volume, title, mode, place, quote, note, made) VALUES (?,?,?,?,?,?,?,?,?)",
                        (url, captured, volume, title, mode, place, quote, note, now())).lastrowid
        return dict(self.catalogue.db.execute("SELECT * FROM mark WHERE id=?", (n,)).fetchone())

    def annotate(self, number, note):
        return self._write("UPDATE mark SET note=? WHERE id=?", (note, number)).rowcount > 0

    def unmark(self, number):
        return self._write("DELETE FROM mark WHERE id=?", (number,)).rowcount > 0
