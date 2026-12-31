"""Search by words and by meaning, merged."""

import re
import threading
import unicodedata

import numpy as np

from .catalogue import DOWN, OPEN, TOPIC

STOPWORDS = set("""a an and are as at be by for from how in is it of on or that the this to was what when where which who why
with do does did can au aux avec ce ces cette comment dans de des du elle en est et il ils je la le les leur mais ne nous on ou
où par pas pour pourquoi quand que quel quelle quelles quels qui quoi sa se ses son sont sur un une vous l d s c n qu""".split())
POOL = 100                  # candidates from each method
SMOOTH = 10                 # reciprocal-rank fusion: small, so that the best of each list counts
CLOSE = 0.80                # least similarity for a match by meaning; below this, everything resembles everything
TIERS = (("near", 1.0), ("all", 0.6), ("any", 0.25))        # how much a match by words is worth


def fold(text):
    """Lower case without accents, keeping every character's position."""
    return "".join(unicodedata.normalize("NFD", ch)[0].lower()[:1] or ch for ch in text)


def terms(query):
    words = re.findall(r"\w+", query)
    return [w for w in words if w.lower() not in STOPWORDS] or words


def snippet(text, words, width=220):
    folded = fold(text)
    words = [re.sub(r"(?<=\w{3})[sx]$", "", w) for w in words]
    spots = [m.start() for w in words if (m := re.search(rf"\b{re.escape(fold(w))}", folded))]
    start = max(0, min(spots) - 60) if spots else 0
    if start:
        start = text.find(" ", start) + 1 or start
    cut = text[start:start + width]
    return ("… " if start else "") + " ".join(cut.split()) + (" …" if start + width < len(text) else "")


class Search:
    def __init__(self, catalogue, folder):
        self.catalogue, self.folder = catalogue, folder
        self._embedder, self._opening = None, threading.Lock()

    @property
    def embedder(self):
        """On the CPU: one short query is quicker there, and the GPU stays free for the scene."""
        with self._opening:
            if self._embedder is None:
                from .embed import Embedder
                self._embedder = Embedder(self.folder, gpu=False, threads=4)
            return self._embedder

    def _by_words(self, words, where, values):
        """[(volume, tier)]: words close together first, then all of them anywhere, then any of them."""
        words = [w.replace('"', "").lower() for w in words[:12]]
        if not words:
            return []
        singular = [re.sub(r"(?<=\w{3})[sx]$", "", w) for w in words]
        forms = [dict.fromkeys((w, s, s + "s", s + "x")) for w, s in zip(words, singular)]
        groups = ["(" + " OR ".join(f'"{f}"' for f in f_) + ")" for f_ in forms]
        together = dict.fromkeys(tuple(v) for v in (words, singular, [s + "s" for s in singular]))
        queries = {
            "near": " OR ".join("NEAR(" + " ".join(f'"{w}"' for w in v) + ", 5)" for v in together) if len(words) > 1 else None,
            "all": " AND ".join(groups),
            "any": " OR ".join(groups) if len(words) > 1 else None}
        found = {}
        for tier, _ in TIERS:
            if queries[tier]:
                for r in self.catalogue.db.execute(
                        f"SELECT words.rowid FROM words JOIN volume ON volume.id = words.rowid WHERE words MATCH ? AND {where} "
                        f"ORDER BY bm25(words, 8.0, 1.0) LIMIT {POOL}", (queries[tier], *values)):
                    found.setdefault(r[0], tier)
        return list(found.items())

    def _by_meaning(self, vector, where, values):
        """Volumes nearest to a vector, or to the words it is to be made from."""
        allowed = np.array([r[0] for r in self.catalogue.db.execute(
            f"SELECT id FROM volume WHERE embedded IS NOT NULL AND {where}", values)], int)
        if not len(allowed):
            return []
        if isinstance(vector, str):
            vector = self.embedder.query(vector)
        score = np.asarray(self.catalogue.vectors()[allowed], np.float32) @ vector
        return [(int(allowed[i]), float(score[i])) for i in np.argsort(-score) if score[i] >= CLOSE]

    @staticmethod
    def _where(collection=None, prefix=None, topic=None, language=None):
        """Everything outside the Cellar, within the limits asked for."""
        where, values = OPEN, []
        for wanted, sql in ((collection, "collection_id = (SELECT id FROM collection WHERE name = ?)"),
                            (prefix, "collection_id IN (SELECT id FROM collection WHERE prefix = ?)"),   # S, C or one of my own
                            (topic, f"{TOPIC} = ?"), (language, "substr(COALESCE(languages, ''), 1, 3) = ?")):
            if wanted:
                where += " AND " + sql
                values.append(wanted)
        return where, values

    def like(self, number, limit=20, skip=0, **within):
        """The volumes nearest in meaning to one already held."""
        where, values = self._where(**within)
        near = [n for n in self._by_meaning(np.asarray(self.catalogue.vectors()[number], np.float32), where, values) if n[0] != number]
        return self._cards(near[skip:skip + limit], [])

    def tally(self, query):
        """How many volumes hold all of these words, or their plurals."""
        words = [re.sub(r"(?<=\w{3})[sx]$", "", w.replace('"', "").lower()) for w in terms(query)[:12]]
        match = " AND ".join(f'("{w}" OR "{w}s" OR "{w}x")' for w in words)
        return self.catalogue.db.execute("SELECT COUNT(*) FROM words JOIN volume ON volume.id = words.rowid "
                                         f"WHERE words MATCH ? AND {OPEN}", (match,)).fetchone()[0] if words else 0

    def some(self, limit=3, **within):
        """A few at random."""
        where, values = self._where(**within)
        rows = self.catalogue.db.execute(f"SELECT id FROM volume WHERE {where} ORDER BY random() LIMIT ?", (*values, limit))
        return self._cards([(r[0], None) for r in rows], [])

    def _cards(self, best, words):
        found = self.catalogue.summaries([n for n, _ in best])
        return {"query": "", "basement": 0, "guess": False, "results": [
            found[n] | {"snippet": snippet(self.catalogue.text(n), words), "by_words": None, "similarity": s} for n, s in best]}

    def __call__(self, query, limit=20, collection=None, meaning=True, prefix=None, topic=None, language=None, skip=0):
        query = query.strip()[:500]
        if not query:
            return {"query": query, "results": [], "basement": 0, "guess": False}
        where, values = self._where(collection, prefix, topic, language)
        words = terms(query)
        by_words = self._by_words(words, where, values)
        by_meaning = self._by_meaning(query, where, values) if meaning else []
        near = dict(by_meaning)
        # The meaning of one word alone is vague: a pocket knife came first for "étoiles". There, the word decides.
        brief = len(words) == 1 and any(tier != "any" for _, tier in by_words)
        score, place = {}, dict.fromkeys(dict(TIERS), 0)
        for number, tier in by_words:
            # One shared word proves little unless the meaning is close as well.
            if tier != "any" or number in near or not meaning:
                score[number] = dict(TIERS)[tier] * (1 if number in near or not meaning or brief else 0.5) / (SMOOTH + place[tier])
                place[tier] += 1
        for rank, (number, _) in enumerate(by_meaning[:POOL]):
            score[number] = score.get(number, 0) + (0.3 if brief else 1) / (SMOOTH + rank)
        best = sorted(score, key=lambda n: -score[n])[skip:skip + limit]
        found, tiers = self.catalogue.summaries(best), dict(by_words)
        results = [found[n] | {"snippet": snippet(self.catalogue.text(n), words), "by_words": tiers.get(n),
                               "similarity": near.get(n)} for n in best]
        hidden = [n for n, tier in self._by_words(words, DOWN, []) if tier != "any"] if not (values or skip) else []
        # Scores alone cannot tell a guess from an answer: nonsense can score higher than a real question.
        return {"query": query, "results": results, "basement": len(hidden), "guess": bool(results) and not by_words}
