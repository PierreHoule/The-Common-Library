"""Choosing index rows: at random for the Cabinet, by a written rule for a site."""

import random
import re
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from .reader import PDF, READABLE

# A query such as ?ref=somewhere does not make it a different entry.
EDITION = re.compile(r"^/archives/(spr|sum|fall|win)(\d{4})/entries/([^/?]+)(?:/index\.html|/)?(?:\?.*)?$")
ENTRY = re.compile(r"^/entries/([^/?]+)(?:/index\.html|/)?(\?.*)?$")
SEASONS = {"spr": (0, "Spring"), "sum": (1, "Summer"), "fall": (2, "Fall"), "win": (3, "Winter")}


def path_of(capture):
    return capture["key"].split(")", 1)[1]


def cabinet(index, count, seed, per_block=4):
    """A few widely spaced readable rows from each of many random blocks. Same seed, same books."""
    ends = np.flatnonzero(np.frombuffer(index.map, np.uint8) == 10)
    order = random.Random(seed).sample(range(len(ends)), min(len(ends), count))
    chosen, held = [], set()

    def pick(line):
        end = int(ends[line])
        start = int(ends[line - 1]) + 1 if line else 0
        name, offset, length, ordinal = index.map[start:end].decode().split("\t")[1:]
        rows = [r for r in index.rows((name, int(offset), int(length), int(ordinal)))
                if r["status"] == 200 and r["mime"] in READABLE]
        dice, parts = random.Random(f"{seed}/{line}"), min(per_block, len(rows))
        return [rows[dice.randrange(i * len(rows) // parts, (i + 1) * len(rows) // parts)] for i in range(parts)]

    with ThreadPoolExecutor(2) as pool:
        for start in range(0, len(order), 20):
            for rows in pool.map(pick, order[start:start + 20]):
                for r in rows:
                    if r["digest"] not in held:
                        held.add(r["digest"])
                        chosen.append(r)
            if len(chosen) >= count:
                break
    return chosen[:count]


def site_rows(index, site):
    """Every successful, readable capture of one host, newest per address."""
    prefix = ",".join(reversed(site.removeprefix("www.").split(".")))
    newest = {}
    with ThreadPoolExecutor(2) as pool:
        for rows in pool.map(lambda b: list(index.rows(b)), list(index.blocks(prefix + ")", prefix + "*"))):
            for r in rows:
                if r["key"].startswith(prefix + ")") and r["status"] == 200 and r["mime"] in READABLE \
                        and r["timestamp"] >= newest.get(r["key"], r)["timestamp"]:
                    newest[r["key"]] = r
    return list(newest.values())


def by_rule(rows, rule, seed):
    """Apply one seeds.yaml rule. Returns (chosen captures, number that matched before the cap)."""
    if rule.get("one_per_entry"):
        matching = stanford_entries(rows)
    else:
        include = re.compile(rule.get("include", "."))
        exclude = re.compile(rule["exclude"]) if rule.get("exclude") else None
        matching = [r for r in rows if r["mime"] != PDF and include.search(path_of(r))
                    and not (exclude and exclude.search(path_of(r)))
                    and (rule.get("queries") or "?" not in r["key"])
                    and r["length"] >= rule.get("min_bytes", 0)]
    pdfs = [r for r in rows if r["mime"] == PDF and not r["truncated"]]
    dice = random.Random(f"{seed}/{rule['site']}")
    for group in (matching, pdfs):
        group.sort(key=lambda r: r["key"])
        dice.shuffle(group)
    return matching[:rule["cap"]] + pdfs[:rule.get("pdfs", 0)], len(matching)


def stanford_entries(rows):
    """One book per entry: the current version, or else the newest archived edition."""
    best = {}
    for r in rows:
        path = path_of(r)
        if m := ENTRY.match(path):
            slug, rank, edition = m[1], (9999, not m[2]), None          # a clean address is preferred
        elif m := EDITION.match(path):
            season, name = SEASONS[m[1]]
            slug, rank, edition = m[3], (int(m[2]), season), f"{name} {m[2]} edition"
        else:
            continue
        if slug not in best or rank > best[slug][0]:
            best[slug] = rank, r | {"edition": edition, "entry": slug}
    return [r for _, r in best.values()]
