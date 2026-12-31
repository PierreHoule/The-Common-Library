"""Photograph the Closed Stacks from their named positions, with the real graphics card.

    python -m scripts.deeps [--out folder] [--views deep-shaft,deep-aisle] [--size 2560x1440] [--hour night] [--time] [--url http://127.0.0.1:8765]
"""

import argparse
import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

from commonlibrary.storage import ROOT


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--out", default=str(ROOT / "reports" / "room"))
    ap.add_argument("--views", default="")
    ap.add_argument("--size", default="2560x1440")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--hour", default="morning")
    ap.add_argument("--time", action="store_true")
    ap.add_argument("--url", default="http://127.0.0.1:8765")
    a = ap.parse_args()
    w, h = map(int, a.size.split("x"))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
        t = b.new_page(viewport={"width": w, "height": h})
        t.on("console", lambda m: print("console:", m.text[:3000]) if m.type in ("error", "warning") else None)
        t.on("pageerror", lambda e: print("error:", str(e)[:1500]))
        t.goto(f"{a.url}/#view=arrival&quality={a.quality}&hour={a.hour}")
        for _ in range(240):                    # the page's security policy forbids wait_for_function
            if t.evaluate("!!window.room || document.querySelector('#message').textContent.endsWith('.')"):
                break
            t.wait_for_timeout(250)
        if not t.evaluate("!!window.room"):
            raise SystemExit(t.inner_text("#message"))
        for view in a.views.split(",") if a.views else t.evaluate("room.depths"):
            began = time.time()
            print(view, json.dumps(t.evaluate("(v) => room.deep(v)", json.loads(view.replace(";", ",")) if view.startswith("[") else view)), round(time.time() - began, 1), "s", flush=True)
            if a.time:
                print("   ", json.dumps({k: round(v, 1) for k, v in t.evaluate("room.time()").items()}), json.dumps(t.evaluate("room.info()")), flush=True)
            else:
                t.evaluate("() => new Promise(r => requestAnimationFrame(() => { room.redraw(); r(); }))")
                t.screenshot(path=str(out / f"{view if not view.startswith('[') else 'custom'}.jpg"), type="jpeg", quality=88)
        b.close()


if __name__ == "__main__":
    main()
