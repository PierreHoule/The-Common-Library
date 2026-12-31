"""What does the crawl hold for a site? Reads index rows only; fetches no pages.

    python -m scripts.coverage erudit.org classiques.uqac.ca
"""

import collections
import sys
from concurrent.futures import ThreadPoolExecutor

from commonlibrary import CRAWL
from commonlibrary.index import ClusterIndex
from commonlibrary.net import Client
from commonlibrary.storage import data_dir


def survey(index, site, pool):
    prefix = ",".join(reversed(site.removeprefix("www.").split(".")))
    blocks = list(index.blocks(prefix + ")", prefix + "-"))
    rows = [c for block in pool.map(lambda b: list(index.rows(b)), blocks) for c in block
            if c["key"].startswith((prefix + ")", prefix + ","))]
    held = {c["key"]: c for c in rows if c["status"] == 200}.values()      # one per address
    html = [c for c in held if "html" in (c["mime"] or "")]
    pdf = [c for c in held if c["mime"] == "application/pdf"]
    return {
        "site": site, "rows": len(rows), "html": len(html), "pdf": len(pdf),
        "pdf_truncated": sum(bool(c["truncated"]) for c in pdf),
        "languages": collections.Counter((c["languages"] or "?").split(",")[0] for c in html),
        "sections": collections.Counter(
            c["key"].split(")", 1)[1].lstrip("/").split("/")[0].split("?")[0] for c in html),
        "hosts": collections.Counter(c["key"].split(")")[0] for c in held),
    }


def main(sites):
    sys.stdout.reconfigure(encoding="utf-8")
    index = ClusterIndex(Client(), CRAWL, data_dir())
    with ThreadPoolExecutor(2) as pool:
        for site in sites:
            s = survey(index, site, pool)
            share = f"{100 * s['pdf_truncated'] / s['pdf']:.0f}%" if s["pdf"] else "-"
            print(f"{site}: {s['rows']:,} rows; {s['html']:,} HTML; {s['pdf']:,} PDF ({share} truncated)")
            for name in ("languages", "sections", "hosts"):
                print(f"   {name}: {dict(s[name].most_common(8))}", flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
