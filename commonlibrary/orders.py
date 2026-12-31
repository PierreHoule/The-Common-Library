"""What I would like to have, what the crawl holds of it, and what that would cost.

A wish names pages in one of five ways: a site, a list of addresses, a search of the index, some at random, or newer
captures of books already held. `reach` says from the map alone, at no cost, which blocks of the index speak of them.
`Survey` reads those blocks, no page among them. `choose` applies the rest of the wish and is the rule that the quote states.
"""

import random
import re
import threading
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from sys import intern
from urllib.parse import urlsplit

from .extract import HTML_TYPES
from .index import url_key
from .reader import PDF

HOST = re.compile(r"(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9][a-z0-9-]*[a-z0-9]")
FEW, MANY, LISTED = 60, 160, 400            # blocks read of a large domain, when asked to be thorough, and for a list
PER_BLOCK = 4                               # random pages taken from each block, to limit downloads
MOST = 5000                                 # books in one order
REFUSED = {401, 403, 407, 429, 451, 999}
LANGUAGES = {"eng": "English", "fra": "French", "deu": "German", "spa": "Spanish", "ita": "Italian", "por": "Portuguese", "nld": "Dutch",
             "pol": "Polish", "rus": "Russian", "jpn": "Japanese", "zho": "Chinese", "ara": "Arabic", "kor": "Korean", "tur": "Turkish",
             "swe": "Swedish", "ces": "Czech", "lat": "Latin", "ell": "Greek", "ukr": "Ukrainian", "vie": "Vietnamese", "ind": "Indonesian"}


class Unclear(ValueError):
    """The wish does not say what is wanted. The message is meant for the screen."""


def host_of(text):
    """'https://www.Aeon.co/essays/' becomes ('aeon.co', '/essays')."""
    text = text.strip().lower()
    try:
        parts = urlsplit(text if "://" in text else "http://" + text)
        host, path = (parts.hostname or "").removeprefix("*.").removeprefix("www."), parts.path.rstrip("/*")
    except ValueError:
        host, path = "", ""
    if not HOST.fullmatch(host) or "." not in host or re.fullmatch(r"[\d.]+", host):
        raise Unclear("That is not the name of a site, such as aeon.co.")
    return host, path


def reversed_(host):
    return ",".join(reversed(host.split(".")))


def addresses_of(lines):
    """Each line of a list that is an address, once."""
    out = {}
    for line in lines:
        url = line.strip()
        if url:
            url = url if re.match(r"https?://", url, re.I) else "https://" + url
            try:
                if "." not in (urlsplit(url).hostname or "") or re.search(r"\s", url) or len(url) > 2000:
                    raise ValueError
                out.setdefault(url_key(url), url)
            except ValueError:
                raise Unclear(f"This is not a web address: {line.strip()[:80]}") from None
    if not out:
        raise Unclear("The list is empty.")
    return out


def reach(index, wish, catalogue):
    """(numbers of the blocks to read, how many there are in all, does this key belong)."""
    kind, dice = wish["kind"], random.Random(f"{wish['seed']}/blocks")
    most = MANY if wish.get("thorough") else FEW
    if kind == "list":
        keys = addresses_of(wish["addresses"])
    elif kind == "update":
        sql, values = "SELECT DISTINCT key FROM volume WHERE withdrawn IS NULL AND crawl <> ?", [index.crawl]
        if wish.get("held") is not None:
            sql, values = sql + " AND collection_id = ?", [*values, wish["held"]]
        have = {r[0] for r in catalogue.db.execute("SELECT key FROM volume WHERE crawl = ?", (index.crawl,))}
        keys = {r[0] for r in catalogue.db.execute(sql, values)} - have
        if not keys:
            raise Unclear("Every volume there already has an edition from this crawl.")
    if kind in ("list", "update"):
        wanted = Counter(n for key in keys for n in index.span(key, key + "\x00"))
        lines = sorted(n for n, _ in wanted.most_common(LISTED))                   # those that answer for most books first
        return lines, len(wanted), lambda key: key in keys
    if kind == "site":
        host, path = host_of(wish["site"])
        p = reversed_(host)
        if path:
            low = url_key(f"http://{host}{path}")
            high, ours = low + "\x7f", lambda key: key.startswith(low)
        elif wish.get("subdomains"):
            low, high, ours = p + ")", p + "-", lambda key: key.startswith((p + ")", p + ","))
        else:
            low, high, ours = p + ")", p + "*", lambda key: key.startswith(p + ")")
        every = index.span(low, high)
    elif domain := kind == "query" and wish.get("domain", "").strip().lower().lstrip("*.").rstrip("."):
        if not HOST.fullmatch(domain):
            raise Unclear("That is not the end of a site's name, such as qc.ca.")
        p = reversed_(domain)
        every, ours = index.span(p + ")", p + "-"), lambda key: key.startswith((p + ")", p + ","))
    else:
        every, ours = range(len(index.ends)), lambda key: True
        if kind == "random":
            most = -(-wish["cap"] * 23 // (PER_BLOCK * 20))                        # some blocks have few pages to offer
    lines = sorted(dice.sample(every, most)) if len(every) > most else list(every)
    return lines, len(every), ours


def subject(wish):
    """What a survey was about. A quote may only be made from a survey of the same thing."""
    parts = {"site": ("site", "subdomains", "thorough"), "list": ("addresses",), "query": ("domain", "thorough"),
             "random": ("cap",), "update": ("held",)}[wish["kind"]]
    return (wish["kind"], wish.get("crawl"), wish["seed"], *(str(wish.get(p) or "") for p in parts))


class Survey:
    """Reading the index for one wish, in a thread of its own."""

    def __init__(self, index, wish, catalogue):
        self.index, self.wish, self.catalogue = index, wish, catalogue
        self.lines, self.total, self.belongs = reach(index, wish, catalogue)
        self.bytes = sum(index.line(n)[2] for n in self.lines)
        self.blocks, self.read, self.robots, self.statuses = [], 0, 0, Counter()
        self.state, self.error, self.stop = "reading", None, threading.Event()

    @property
    def share(self):
        """How much of what there is was read."""
        return len(self.lines) / self.total if self.total else 1

    def _rows(self, n):
        out = []
        for c in self.index.rows(self.index.line(n)):
            if self.belongs(c["key"]):
                for k in ("filename", "mime", "charset", "languages"):
                    c[k] = c[k] and intern(c[k])
                out.append(c)
        return out

    def run(self):
        """Read every block. Raises whatever the client raises."""
        newest = {}
        with ThreadPoolExecutor(2) as pool:
            for start in range(0, len(self.lines), 8):
                if self.stop.is_set():
                    self.state = "cancelled"
                    return self
                for rows in pool.map(self._rows, self.lines[start:start + 8]):
                    self.read += 1
                    kept = {}
                    for c in rows:
                        if c["key"].endswith(")/robots.txt"):
                            self.robots += 1
                            continue
                        self.statuses[c["status"] or 0] += 1
                        if readable(c) and c["timestamp"] >= newest.get(c["key"], c["timestamp"]):
                            newest[c["key"]] = c["timestamp"]
                            kept[c["key"]] = c
                    self.blocks.append(kept)
        # An address may appear in two neighbouring blocks. The newest capture of each is the one that counts.
        self.blocks = [[c for c in kept.values() if newest[c["key"]] == c["timestamp"]] for kept in self.blocks]
        self.state = "done"
        return self

    def report(self):
        """What was found, for the screen. When only part was read, the counts are estimates and say so."""
        out = {"state": self.state, "error": self.error, "read": self.read, "of": len(self.lines), "total": self.total, "bytes": self.bytes,
               "wish": self.wish, "crawl": self.index.crawl}
        if self.state != "done":
            return out
        rows = [c for b in self.blocks for c in b]
        html, pdf = [c for c in rows if c["mime"] != PDF], [c for c in rows if c["mime"] == PDF]
        times, asked = 1 / self.share if self.share else 1, sum(self.statuses.values())
        about = (lambda n: n) if times == 1 else (lambda n: int(float(f"{n * times:.2g}")))
        top = lambda values, n: [[k, about(v)] for k, v in Counter(values).most_common(n)]
        refused = sum(n for s, n in self.statuses.items() if s in REFUSED)
        pages = about(len(rows))
        verdict = ("absent" if not asked and not self.robots else "barred" if not asked else "refused" if refused > asked / 2 else
                   "empty" if not rows else "thin" if pages < 30 and self.wish["kind"] == "site" else "good")
        marks = {(c["filename"], c["offset"]) for c in rows}
        held = sum((r[0], r[1]) in marks for r in self.catalogue.db.execute(
            "SELECT filename, offset FROM volume WHERE crawl=? AND withdrawn IS NULL", (self.index.crawl,)))
        found = {c["key"] for c in rows}
        return out | {
            "about": times != 1, "share": self.share, "verdict": verdict, "captures": about(asked), "html": about(len(html)), "pdf": about(len(pdf)),
            "pdf_cut": sum(bool(c["truncated"]) for c in pdf) / len(pdf) if pdf else 0, "html_cut": sum(bool(c["truncated"]) for c in html) / len(html) if html else 0,
            "refused": refused / asked if asked else 0, "held": held, "statuses": top(self.statuses.elements(), 6),
            "languages": top(((c["languages"] or "?").split(",")[0] for c in html), 8), "sections": top((section(c["key"]) for c in rows), 12),
            "hosts": top((".".join(reversed(c["key"].split(")")[0].split(","))) for c in rows), 8),
            "lost": [u for k, u in addresses_of(self.wish["addresses"]).items() if k not in found][:200] if self.wish["kind"] == "list" else []}


def readable(c):
    return c["status"] == 200 and (c["mime"] in HTML_TYPES or c["mime"] == PDF)


def section(key):
    return "/" + key.split(")", 1)[1].lstrip("/").split("/")[0].split("?")[0]


def words_of(text):
    return [w for w in re.split(r"[,\s]+", (text or "").lower()) if w]


def matching(rows, wish):
    """The captures that fit the wish, before any cap."""
    wanted, unwanted, kinds = words_of(wish.get("contains")), words_of(wish.get("without")), wish.get("types", "html")
    listed = wish["kind"] in ("list", "update")                                    # named one by one, so nothing is second-guessed
    language, least = wish.get("language"), wish.get("least", 0) * 1024
    for c in rows:
        pdf, address = c["mime"] == PDF, c["url"].lower()
        if (kinds == "html" and pdf or kinds == "pdf" and not pdf) and not listed:
            continue
        if pdf and c["truncated"]:
            continue
        if wanted and not any(w in address for w in wanted) or any(w in address for w in unwanted):
            continue
        if language and not pdf and (c["languages"] or "")[:3] != language:
            continue
        if c["length"] < least or "?" in c["url"] and not listed and not wish.get("queries"):
            continue
        yield c


def choose(survey, wish):
    """(captures to fetch, how many matched, how many of those are held already)."""
    catalogue, crawl, seed = survey.catalogue, survey.index.crawl, wish["seed"]
    fits = [list(matching(rows, wish)) for rows in survey.blocks]
    count = sum(map(len, fits))
    if wish["kind"] == "random":
        # Widely spaced within each block, so that one large site does not fill the shelf.
        candidates = []
        for n, rows in zip(survey.lines, fits):
            dice, parts = random.Random(f"{seed}/{n}"), min(PER_BLOCK, len(rows))
            candidates += [rows[dice.randrange(i * len(rows) // parts, (i + 1) * len(rows) // parts)] for i in range(parts)]
        random.Random(seed).shuffle(candidates)
    else:
        candidates = sorted((c for rows in fits for c in rows), key=lambda c: c["key"])
        random.Random(f"{seed}/pages").shuffle(candidates)
        if wish.get("order") == "longest":
            candidates.sort(key=lambda c: -c["length"])
    chosen, digests, held = [], set(), 0
    for c in candidates:
        if len(chosen) >= wish["cap"]:
            break
        if reason := catalogue.has(c, crawl):
            held += reason == "already held"
        elif c["digest"] not in digests:
            digests.add(c["digest"])
            chosen.append(c)
    return chosen, count, held


def rule_of(survey, wish, chosen, count):
    """The rule in plain words. It is kept with the collection, so that I can see later what I took and why."""
    about = "" if survey.share == 1 else "about "
    count = count if survey.share == 1 else int(float(f"{count / survey.share:.2g}"))
    kind, n = wish["kind"], len(chosen)
    where = {"site": lambda: "".join(host_of(wish["site"])) + (" and its subdomains" if wish.get("subdomains") else ""),
             "query": lambda: "sites ending in ." + d if (d := wish.get("domain", "").strip("*. ").lower()) else "the whole crawl",
             "list": lambda: "a list of addresses", "random": lambda: "the whole crawl", "update": lambda: "books already held"}[kind]()
    if kind == "random":
        text = f"{n:,} pages at random from {where}, at most {PER_BLOCK} from each of {len(survey.lines):,} blocks of the index"
    elif kind == "list":
        text = f"{n:,} pages from {where}"
    elif kind == "update":
        text = f"{n:,} newer captures of {where}"
    else:
        how = "the longest" if wish.get("order") == "longest" else "chosen at random"
        text = f"{where}: {n:,} of {about}{count:,} matching pages" + (f", {how}" if n < count else "")
    limits = [f"address contains {' or '.join(repr(w) for w in words_of(wish.get('contains')))}" if words_of(wish.get("contains")) else "",
              f"address does not contain {' or '.join(repr(w) for w in words_of(wish.get('without')))}" if words_of(wish.get("without")) else "",
              f"in {LANGUAGES.get(wish['language'], wish['language'])}" if wish.get("language") else "",
              f"at least {wish['least']} KB" if wish.get("least") else "",
              {"html": "", "pdf": "complete PDFs only", "both": "with complete PDFs"}[wish.get("types", "html")] if kind not in ("list", "update") else "",
              "addresses with a question mark included" if wish.get("queries") and kind not in ("list", "update") else "",
              f"from {len(survey.lines)} of {survey.total:,} blocks of the index" if survey.share < 1 and kind != "random" else "",
              f"seed {wish['seed']}" if kind in ("random", "query", "site") and n < count and wish.get("order") != "longest" else ""]
    return "; ".join([text, *filter(None, limits)]) + f". Crawl {survey.index.crawl}."


def name_of(wish):
    """A short name for the slip."""
    kind = wish["kind"]
    if kind == "site":
        return "".join(host_of(wish["site"]))
    if kind == "query":
        return " ".join(filter(None, ["." + d if (d := wish.get("domain", "").strip("*. ").lower()) else "The whole crawl", ", ".join(words_of(wish.get("contains")))]))
    return {"list": "A list of addresses", "random": "Pages at random", "update": "Newer editions"}[kind]
