"""Wander in the Closed Stacks for as long as wished, and watch whether anything grows.

    python -m scripts.wander [--minutes 30] [--url http://127.0.0.1:8790] [--out folder for pictures] [--seed 1]

Rides, walks and is taken to places chosen by chance over the whole crawl, as a visitor would be. Once a minute it asks the
browser to clear away whatever is no longer needed, and notes what is left: the page's own memory, what the graphics card holds,
and the processes of the browser and of the service. It reads the crawl's index as it goes, so point it at a trial copy.
"""

import argparse
import csv
import io
import random
import subprocess
import time
from pathlib import Path

from playwright.sync_api import sync_playwright


def processes():
    """Memory of every process, in MB, by its number."""
    text = subprocess.run(["tasklist", "/FO", "CSV", "/NH"], capture_output=True, text=True, stdin=subprocess.DEVNULL, errors="replace").stdout
    return {int(r[1]): int("".join(c for c in r[4] if c.isdigit()) or 0) / 1024 for r in csv.reader(io.StringIO(text)) if len(r) > 4 and r[1].isdigit()}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--minutes", type=float, default=30)
    ap.add_argument("--url", default="http://127.0.0.1:8790")
    ap.add_argument("--out", default="")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--service", type=int, default=0, help="process number of the service")
    a = ap.parse_args()
    dice, out = random.Random(a.seed), Path(a.out) if a.out else None
    with sync_playwright() as p:
        b = p.chromium.launch(channel="msedge", args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"])
        t, wrong = b.new_page(viewport={"width": 1600, "height": 900}), []
        t.on("pageerror", lambda e: wrong.append(str(e)[:300]))
        t.on("console", lambda m: wrong.append(m.text[:300]) if m.type in ("error", "warning") else None)
        t.goto(a.url)
        until = lambda what, s=60: any(t.evaluate(f"room?.skippable && room.skip(), ({what})" if "travelling" in what else what) or t.wait_for_timeout(100) for _ in range(s * 10))
        assert until("!!window.room")
        page, whole = t.context.new_cdp_session(t), b.new_browser_cdp_session()
        plan = t.evaluate("fetch('/api/stacks').then(r => r.json()).then(p => p.floors.map(f => f.map(x => x[0])))")
        flat = [(f, w, n) for f, aisles in enumerate(plan) for w, n in enumerate(aisles)]
        t.evaluate("void room.sink()")
        assert until("room.down && !room.travelling")
        start = last = time.time()
        done, far, rows, lost, blank = {"taken": 0, "rides": 0, "walks": 0, "ups": 0}, 0.0, [], 0, 0

        def measure():
            page.send("HeapProfiler.collectGarbage")
            page.send("HeapProfiler.collectGarbage")
            heap, info = page.send("Runtime.getHeapUsage"), t.evaluate("({ ...room.info(), ...room.below.stats, nodes: document.getElementsByTagName('*').length })")
            kinds, now = {}, processes()
            for q in whole.send("SystemInfo.getProcessInfo")["processInfo"]:
                kinds[q["type"]] = kinds.get(q["type"], 0) + now.get(q["id"], 0)
            rows.append({"minute": round((time.time() - start) / 60, 1), "heap": round(heap["usedSize"] / 1e6, 1), "backing": round(heap.get("backingStorageSize", 0) / 1e6, 1), "geometries": info["geometries"], "textures": info["textures"],
                         "blocks": info["blocks"], "chunks": info["chunks"], "signs": info["signs"], "nodes": info["nodes"], "gpu": round(kinds.get("GPU", 0)), "page": round(kinds.get("renderer", 0)),
                         "service": round(now.get(a.service, 0)), "walked": round(far), **done, "wrong": len(wrong)})
            print(" ".join(f"{k} {v}" for k, v in rows[-1].items()), flush=True)

        measure()
        while time.time() - start < a.minutes * 60:
            what = dice.random()
            if what < 0.42:
                f, w, n = dice.choices(flat, [x[2] for x in flat])[0]
                t.evaluate("(w) => void room.take(w)", {"floor": f, "aisle": w, "row": dice.randrange(n)})
                lost += not until("!room.travelling", 40)
                done["taken"] += 1
                t.wait_for_timeout(1500)
                blank += t.evaluate("room.below.stats.sharp") < 40          # by now the spines before the visitor should bear their addresses
            elif what < 0.55:
                t.evaluate("(f) => void room.toFloor(f)", dice.randrange(len(plan)))
                lost += not until("!room.travelling", 40)
                done["rides"] += 1
            elif what < 0.6:
                t.evaluate("void room.rise()")
                lost += not until("!room.down && !room.travelling", 40)
                t.wait_for_timeout(1000)
                t.evaluate("void room.sink()")
                lost += not until("room.down && !room.travelling", 60)
                done["ups"] += 1
            else:
                here = t.evaluate("[room.visitor.x, room.visitor.z]")
                if t.evaluate("room.whereabouts().aisle !== null"):          # along the aisle, out or back, looking at the shelves now and then
                    t.evaluate("(back) => { const v = room.visitor, w = Math.atan2(v.z, v.x); v.yaw = w + Math.PI / 2 + (back ? Math.PI : 0); }", dice.random() < 0.4)
                else:                                                            # out of the lift, by its open doors
                    t.evaluate("() => { room.visitor.yaw = room.lift.facing + Math.PI / 2; }")
                t.keyboard.press("Escape")
                t.focus("#scene")
                t.keyboard.down("Shift")
                t.keyboard.down("w")
                t.wait_for_timeout(dice.randrange(4000, 14_000))
                t.keyboard.up("w")
                t.keyboard.up("Shift")
                there = t.evaluate("[room.visitor.x, room.visitor.z]")
                far += ((there[0] - here[0]) ** 2 + (there[1] - here[1]) ** 2) ** 0.5
                done["walks"] += 1
            if time.time() - last > 60:
                last = time.time()
                measure()
                if out and len(rows) % 6 == 0:
                    t.screenshot(path=str(out / f"wander-{len(rows)}.jpg"), type="jpeg", quality=80)
        measure()
        b.close()
    half = [r for r in rows if r["minute"] > a.minutes / 6]
    first, second = half[:len(half) // 2], half[len(half) // 2:]
    mean = lambda list_, k: sum(r[k] for r in list_) / max(1, len(list_))
    for k in ("heap", "backing", "geometries", "textures", "nodes", "gpu", "page", "service"):
        print(f"{k}: {mean(first, k):.1f} in the first half, {mean(second, k):.1f} in the second")
    print("stuck", lost, "blank", blank, "wrong", wrong[:5])


if __name__ == "__main__":
    main()
