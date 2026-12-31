"""Photograph the room from its named positions, with the real graphics card, and time it.

    python -m scripts.look [--out folder] [--hours morning,dusk] [--views arrival,desk] [--size 2560x1440] [--time | --walk] [--url http://127.0.0.1:8765]

--time measures each view standing still. --walk measures the gaps between frames while moving, which also covers new titles.
"""

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from commonlibrary.storage import ROOT


WALK = """([y, r, pace, frames]) => new Promise(done => {
    const v = room.visitor, gaps = []; let a = 5, last = 0, n = 0;
    const go = (now) => {
        if (last) gaps.push(now - last);
        last = now; a += pace / r / 60;
        Object.assign(v, { x: Math.cos(a) * r, z: Math.sin(a) * r, y, eye: y + 1.62, yaw: Math.atan2(Math.cos(a), -Math.sin(a)) + 0.6, pitch: -0.1 });
        if (++n < frames) return requestAnimationFrame(go);
        gaps.sort((p, q) => p - q);
        done({ median: gaps[gaps.length >> 1], p95: gaps[Math.floor(gaps.length * 0.95)], worst: gaps.at(-1), over20: gaps.filter(g => g > 20).length, frames: gaps.length });
    };
    requestAnimationFrame(go); })"""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--out", default=str(ROOT / "reports" / "room"))
    ap.add_argument("--hours", default="morning,dusk,night")
    ap.add_argument("--views", default="")
    ap.add_argument("--size", default="2560x1440")
    ap.add_argument("--quality", default="high")
    ap.add_argument("--time", action="store_true")
    ap.add_argument("--walk", action="store_true")
    ap.add_argument("--url", default="http://127.0.0.1:8765")
    a = ap.parse_args()
    w, h = map(int, a.size.split("x"))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
        t = b.new_page(viewport={"width": w, "height": h})
        t.on("console", lambda m: print("console:", m.text[:1500]) if m.type in ("error", "warning") else None)
        t.on("pageerror", lambda e: print("error:", str(e)[:1500]))
        t.goto(f"{a.url}/#{'' if a.walk else 'view=arrival&'}quality={a.quality}&hour={a.hours.split(',')[0]}")
        for _ in range(240):                    # the page's security policy forbids wait_for_function
            if t.evaluate("!!window.room || document.querySelector('#message').textContent.endsWith('.')"):
                break
            t.wait_for_timeout(250)
        if not t.evaluate("!!window.room"):
            raise SystemExit(t.inner_text("#message"))
        print(t.evaluate("""() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); }"""))
        print("books", t.evaluate("room.books"), "left over", t.evaluate("room.left"))
        if a.walk:
            t.wait_for_timeout(1500)
            for name, *how in (("ground floor", 0, 6.9), ("gallery", 3.3, 7.15), ("middle of the room", 0, 3.0)) * 2:
                print(name, json.dumps({k: round(v, 1) for k, v in t.evaluate(WALK, [*how, 1.9, 480]).items()}), flush=True)
            return b.close()
        for hour in a.hours.split(","):
            t.evaluate("(h) => room.hour(h)", hour)
            for view in a.views.split(",") if a.views else t.evaluate("room.views"):
                t.evaluate("(v) => room.view(v)", view)
                if a.time:
                    print(hour, view, json.dumps({k: round(v, 1) for k, v in t.evaluate("room.time()").items()}), flush=True)
                else:
                    t.evaluate("(v) => new Promise(r => requestAnimationFrame(() => { room.view(v); r(); }))", view)
                    t.screenshot(path=str(out / f"{view}-{hour}.jpg"), type="jpeg", quality=88)
        print(json.dumps(t.evaluate("room.info()")))
        b.close()


if __name__ == "__main__":
    main()
