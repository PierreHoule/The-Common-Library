// Plays a path for the camera live, in the window itself: the same paths that the film is made from, and the same world around them, but
// one picture for every picture of the screen, where the film averages many. So it runs by a real clock, can be halted and wound, and
// ends when the visitor leaves it. Who may play what, and how the visitor comes back to where they stood, is in main.ts.

import type { Film } from "./film.ts";
import type { Shot } from "./filmplan.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Seconds after which the bar goes away by itself, and how far the arrow keys wind. */
const IDLE = 2.6, STEP = 5;
const clock = (s: number) => `${Math.floor(s / 60)}:${(Math.floor(s * 10 + 1e-6) / 10 % 60).toFixed(1).padStart(4, "0")}`;

export class Player {
  private film: Film; private size: () => { x: number; y: number }; private keep: () => void; private shot: Shot | null = null; private left: (() => void) | null = null;
  private halted = false; /** What went wrong on the way. */ private broken: unknown = null; private ready = false; /** Where to wind to, if they have asked for it. */ private wanted: number | null = null; private last = 0; private seen = 0; private held = ""; private count = { from: 0, n: 0, rate: 0 };

  /** `keep`: save the picture that is there. */
  constructor(film: Film, size: () => { x: number; y: number }, keep: () => void) {
    this.film = film; this.size = size; this.keep = keep; const on = (id: string, act: () => void) => $(id).addEventListener("click", () => { act(); $("player").focus({ preventScroll: true }); });
    on("p-play", () => this.turn()); on("p-again", () => this.again()); on("p-full", () => this.whole()); on("p-leave", () => this.leave());
    $("p-at").addEventListener("input", () => { this.wanted = Number($<HTMLInputElement>("p-at").value); this.stir(); });
    $("player").addEventListener("pointermove", (e) => { if (e.movementX || e.movementY) this.stir(); }); $("player").addEventListener("click", (e) => { if (e.target === e.currentTarget) this.turn(); });
    document.addEventListener("fullscreenchange", () => { $("p-full").textContent = document.fullscreenElement ? "Back to the window" : "Full screen"; });
    // While a path is played, no key does what it does in the room.
    for (const what of ["keydown", "keyup"] as const) addEventListener(what, (e) => { if (!this.left) return; e.stopImmediatePropagation(); if (what === "keydown") this.key(e); }, true);
  }

  /** Play it until they leave. */
  async play(shot: Shot, name: string) {
    const box = $("player"), at = $<HTMLInputElement>("p-at"); this.shot = shot; this.ready = this.halted = false; this.wanted = this.broken = null; this.held = ""; box.hidden = false; at.max = String(shot.seconds); at.value = "0"; $("p-name").textContent = name; $("p-play").textContent = "Pause"; $("p-time").textContent = ""; box.focus({ preventScroll: true });
    const gone = new Promise<void>((f) => (this.left = f));
    try { await this.film.begin(shot, {}, true); this.ready = true; this.last = this.count.from = 0; this.stir(); await gone; if (this.broken) throw this.broken; }
    finally { this.left = null; this.ready = false; this.shot = null; box.hidden = true; if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); }
  }
  leave() { this.left?.(); }
  private fail(e: unknown) { this.ready = false; this.broken = e; this.leave(); }
  /** One picture of the screen. `now`: its time, in thousandths of a second. */
  frame(now: number) {
    const dt = this.last ? Math.min(0.5, (now - this.last) / 1000) : 0; this.last = now; if (!this.ready || !this.shot) return;
    const { x, y } = this.size(), size = `${x} × ${y}`, { film } = this, end = this.shot.seconds;
    if (this.wanted !== null) { const to = this.wanted; this.wanted = null; this.ready = false; $("p-time").textContent = `On the way to ${clock(to)}…`; void film.wind(to).then(() => { film.go(0); this.ready = true; this.last = 0; }, (e) => this.fail(e)); return; }
    // Halted, the picture stays as it is, and is drawn again only if the window has changed.
    if (!this.halted || size !== this.held) { try { film.go(this.halted ? 0 : dt); } catch (e) { return this.fail(e); } this.held = size; }
    if (!this.halted && film.at >= end - 1e-6) { this.halted = true; this.stir(); }
    if (!this.count.from || this.halted) this.count = { from: now, n: 0, rate: this.count.rate }; else if (++this.count.n && now - this.count.from > 1000) this.count = { from: now, n: 0, rate: Math.round((this.count.n * 1000) / (now - this.count.from)) };
    if (this.seen > 0) { this.seen -= this.halted ? 0 : dt; if (this.seen <= 0) $("player").classList.add("idle"); this.write(size); }
  }
  private write(size: string) {
    const { at } = this.film, end = this.shot!.seconds, say = (id: string, text: string) => { if ($(id).textContent !== text) $(id).textContent = text; };
    say("p-play", !this.halted ? "Pause" : at >= end - 1e-6 ? "Play again" : "Play"); say("p-time", `${clock(at)} of ${clock(end)}`); say("p-size", `${size}${this.count.rate ? `, ${this.count.rate} pictures a second` : ""}`); if (document.activeElement !== $("p-at") || !this.halted) $<HTMLInputElement>("p-at").value = String(at);
  }
  /** Somebody has moved the mouse or pressed a key: show the bar for a while. */
  private stir() { this.seen = IDLE; $("player").classList.remove("idle"); }
  private turn() { if (!this.ready) return; if (this.halted && this.film.at >= this.shot!.seconds - 1e-6) return this.again(); this.halted = !this.halted; this.stir(); }
  private again() { this.wanted = 0; this.halted = false; this.stir(); }
  private whole() { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); this.stir(); }
  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.code === "Tab" || e.code === "Enter") return void this.stir();
    const by = e.shiftKey ? 1 : STEP, act = ({ Escape: () => this.leave(), Space: () => { if (!e.repeat) this.turn(); }, ArrowLeft: () => this.by(-by), ArrowRight: () => this.by(by), Home: () => this.again(), KeyF: () => { if (!e.repeat) this.whole(); }, KeyP: () => { if (!e.repeat && this.ready) this.keep(); } } as Record<string, () => void>)[e.code];
    if (act) { e.preventDefault(); if (e.code !== "KeyP") this.stir(); act(); }
  }
  private by(seconds: number) { if (this.shot) this.wanted = Math.max(0, Math.min(this.shot.seconds, (this.wanted ?? this.film.at) + seconds)); }
}
