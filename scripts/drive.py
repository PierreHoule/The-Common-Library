"""Drive the room by hand, on port 8790. python scripts/drive.py outdir hour steps...   shot NAME | wait MS | key K | say TEXT | click SEL | js CODE | until JS | at X,Y.  Prints what the librarian says."""
import sys, time
from playwright.sync_api import sync_playwright
out, hour, *steps = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", args=["--enable-gpu","--use-angle=d3d11","--ignore-gpu-blocklist"])
    t = b.new_page(viewport={"width":1600,"height":900})
    t.on("pageerror", lambda e: print("PAGE ERROR", str(e)[:800])); t.on("console", lambda m: print("console", m.type, m.text[:900]) if m.type in ("error","warning") else None)
    for _ in range(40):
        try: t.goto(f"http://127.0.0.1:8790/#hour={hour}"); break
        except Exception: time.sleep(.5)
    t.evaluate("h => localStorage.setItem('room', JSON.stringify({hour: h}))", hour); t.reload()
    for _ in range(200):
        if t.evaluate("!!window.room"): break
        t.wait_for_timeout(150)
    else: print("never opened:", t.inner_text("#message")); sys.exit(1)
    t.wait_for_timeout(1200)
    start = time.time()
    for s in steps:
        do, _, x = s.partition(" ")
        if do == "shot": t.screenshot(path=f"{out}/{x}.jpg", type="jpeg", quality=88)
        elif do == "wait": t.wait_for_timeout(int(x))
        elif do == "key": t.keyboard.press(x)
        elif do == "click": t.click(x)
        elif do == "at": t.mouse.click(*map(float, x.split(",")))
        elif do == "js": print("js", t.evaluate(x))
        elif do == "until":
            for _ in range(170):
                if t.evaluate(x): break
                t.wait_for_timeout(150)
            else: print("NEVER", x, "|", t.evaluate("(() => { const l = room.librarian, b = l.body; return JSON.stringify([l.doing, l.carrying?.id, l.returning, b.x, b.y, b.z, room.lectern.state, room.reader.seated]); })()"))
        elif do == "say":
            n = t.evaluate("document.querySelectorAll('#t-log .theirs').length")
            t.fill("#t-words", x); t.keyboard.press("Enter")
            for _ in range(200):
                if t.evaluate("n => document.querySelectorAll('#t-log .theirs').length > n && !document.querySelector('#t-log[aria-busy], #t-log [aria-busy]')", n): break
                t.wait_for_timeout(50)
            print(f"[{time.time()-start:5.1f}] > {x}\n        ", t.evaluate("[...document.querySelectorAll('#t-log .theirs')].at(-1).innerText.replace(/\\n+/g,' / ').slice(0,420)"))
    b.close()
