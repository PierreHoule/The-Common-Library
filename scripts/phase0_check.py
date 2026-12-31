"""Phase 0 acceptance: varied URLs through each index route, cross-checked, timed.

    python -m scripts.phase0_check static   (cluster.idx, Parquet, record fetch, text)
    python -m scripts.phase0_check api      (the rate-limited lookup server; stops at first refusal)
"""

import sys
import time

from commonlibrary import CRAWL
from commonlibrary.index import ClusterIndex, ParquetIndex, cdx_api
from commonlibrary.extract import HTML_TYPES, plain_text, read_page
from commonlibrary.library import choose
from commonlibrary.net import Blocked, Client
from commonlibrary.record import fetch
from commonlibrary.storage import data_dir

# (what it exercises, URL, expected outcome)
CASES = [
    ("plain article", "https://plato.stanford.edu/entries/aristotle/", "held"),
    ("other URL form", "http://WWW.iep.utm.edu/roger-bacon", "held"),
    ("famous but missing", "https://plato.stanford.edu/entries/kant/", "absent"),
    ("English magazine", "https://www.quantamagazine.org/", "held"),
    ("French site", "https://www.sciencepresse.qc.ca/", "held"),
    ("French press", "https://www.lapresse.ca/xtra/2025-02-10/le-toyota-bz4x/cueillir-l-hiver.php", "held"),
    ("accented URL", "https://fr.wikipedia.org/wiki/Málaga_Club_de_Fútbol", "held"),
    ("legacy encoding", "https://plato.stanford.edu/archives/fall1997/contents.html", "held"),
    ("PDF", "https://mpolyak.people.stanford.edu/sites/g/files/sbiybj24846/files/media/file/cv_polyakova_20260505.pdf", "held"),
    ("encoded query", "https://prek-math-te.stanford.edu/member-login/?redirect_to=https%3A%2F%2Fprek-math-te.stanford.edu%2Fmember-account%2F", "held"),
    ("site blocks crawler", "https://www.ledevoir.com/", "absent"),
    ("invented page", "https://plato.stanford.edu/entries/no-such-entry-xyzzy/", "absent"),
]


def place(captures):
    return {(c["filename"], c["offset"]) for c in captures if c["status"] == 200}


def static():
    client = Client()
    cluster = ClusterIndex(client, CRAWL, data_dir())
    parquet = ParquetIndex(client, CRAWL, data_dir())
    t = time.perf_counter()
    print(f"parquet ranges: {parquet.build()} footers fetched, {time.perf_counter() - t:.1f}s")
    failures = 0
    for what, url, expected in CASES:
        t = time.perf_counter()
        a = cluster.lookup(url)
        t_cluster = time.perf_counter() - t
        t = time.perf_counter()
        b = parquet.lookup(url)
        t_parquet = time.perf_counter() - t
        best = choose(a)
        outcome = "held" if best else "absent"
        good = place(a) == place(b) and expected == outcome
        print(f"\n[{what}] {url[:90]}\n  {outcome}; statuses {[c['status'] for c in a]}; routes agree "
              f"{place(a) == place(b)}; cluster {t_cluster:.2f}s, parquet {t_parquet:.2f}s")
        if best:
            t = time.perf_counter()
            record = fetch(client, best)
            t_record = time.perf_counter() - t
            title, body = None, ""
            if best["mime"] in HTML_TYPES:
                page = read_page(record.body, record.url, best["charset"])
                title, body = f"{page['title']} ({page['title_source']})", plain_text(page["blocks"])
            good &= record.digest_ok is True and record.url == best["url"]
            print(f"  record {t_record:.2f}s, {best['length']:,} B, digest {record.digest_ok}, "
                  f"{best['mime']}, {best['charset']}, {best['languages']}\n  title: {title}\n  text: "
                  f"{len(body):,} chars: {body[:140]!r}")
        print("  PASS" if good else "  FAIL", flush=True)
        failures += not good
    print(f"\n{len(CASES) - failures}/{len(CASES)} pass")
    return failures


def api():
    client = Client(concurrency=1, attempts=2)
    for what, url, _ in CASES:
        t = time.perf_counter()
        try:
            rows = cdx_api(client, CRAWL, url)
        except Blocked as e:
            print(f"[{what}] stopped after {time.perf_counter() - t:.1f}s: {e}")
            return 1
        print(f"[{what}] {len(rows)} rows, {time.perf_counter() - t:.2f}s", flush=True)
        time.sleep(1.5)
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit({"static": static, "api": api}[sys.argv[1]]())
