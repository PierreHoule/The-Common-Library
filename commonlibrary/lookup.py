"""Find a URL in the crawl, fetch its record and print its text.

    python -m commonlibrary.lookup https://plato.stanford.edu/entries/aristotle/
"""

import argparse
import sys
import time

from .extract import plain_text
from .library import BadAddress, Library
from .net import Blocked
from .storage import StorageRefused


def main(argv=None):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("url")
    ap.add_argument("--chars", type=int, default=1500, help="how much text to print; 0 = all")
    args = ap.parse_args(argv)
    try:
        t = time.perf_counter()
        v = Library().look_up(args.url)
    except (Blocked, StorageRefused, BadAddress) as e:
        print(f"Stopped: {e}", file=sys.stderr)
        return 2
    print(f"{v['state']} in {v['crawl']}, {time.perf_counter() - t:.2f}s")
    for name in ("target", "statuses", "url", "captured", "type", "languages", "truncated",
                 "title", "title_source"):
        if v.get(name) not in (None, []):
            print(f"{name:13}{v[name]}")
    if v["state"] != "held":
        return 1
    text = plain_text(v["blocks"])
    print("\n" + ((text if args.chars == 0 else text[:args.chars]) or "[no text could be extracted]"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
