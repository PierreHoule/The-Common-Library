// A path for the camera, made by walking or flying it: every moment is noted, and from that come a few places with their times, through which
// the smooth lines of filmplan.ts run as the visitor went. Plain arithmetic, tested without a browser. See recorder.ts for the rest.

import { LEVEL } from "./deep.ts";
import { line, type Key, type Shot } from "./filmplan.ts";

/** What the visitor sees at a moment. Metres, and degrees for the angle of view. */
export interface Sight { at: number[]; /** Which way they look, one metre long. */ way: number[]; fov: number; hour: string; portals: boolean; flying: boolean; /** In the Closed Stacks: how high the floor of the lift hangs, and how far its gates are open. */ car?: [number, number] }
interface Take { first: Sight; start: number; seconds: number; eye: Key[]; turn: Key[]; fov: Key[]; car: Key[]; flown: [number, number][] }

/** So many seconds lie between two moments that are kept. */
const EVERY = 0.05;
/** Faster than anybody goes here, in metres a second: whoever is farther on was put there. */
const LEAP = 30, SHORT = 1;
const far = (a: number[], b: number[]) => Math.hypot(...a.map((v, k) => v - b[k])), round = (v: number, to: number) => Math.round(v * to) / to;

/** As few of these moments as will do for a line that passes every one of them closely enough. */
export function fit(all: Key[], near: (k: number) => number, open: [boolean, boolean] = [false, false]): Key[] {
  const use = new Set([0, all.length - 1]);
  for (;;) {
    const keys = [...use].sort((a, b) => a - b), f = line(keys.map((k) => all[k]), open), before = use.size;
    for (let i = 1; i < keys.length; i++) { let worst = 1, at = -1; for (let k = keys[i - 1] + 1; k < keys[i]; k++) { const d = far(all[k].slice(1), f(all[k][0]).p) / near(k); if (d > worst) { worst = d; at = k; } } if (at >= 0) use.add(at); }
    if (use.size === before) return keys.map((k) => all[k]);
  }
}

/** The same moments, each as the mean of those around it: a key that is pressed moves the eye at once, and a hand on the mouse is never quite still. The ends stay as they are. */
export function calm(all: Key[], within: number): Key[] {
  return all.map(([t, ...v], k) => {
    const most = Math.min(within, t - all[0][0], all.at(-1)![0] - t); let sum = v.map(() => 0), much = 0;
    for (const way of [-1, 1]) for (let j = way < 0 ? k : k + 1; j >= 0 && j < all.length && Math.abs(all[j][0] - t) <= most; j += way) { const w = 1 - Math.abs(all[j][0] - t) / (most + 1e-3); much += w; sum = sum.map((s, c) => s + w * all[j][c + 1]); }
    return [t, ...sum.map((s) => s / much)];
  });
}

export class Sketch {
  private takes: Take[] = []; private was: Sight | null = null; /** How long it is by now. */ seconds = 0;
  /** So much time has gone by, and this is what they see now. */
  add(dt: number, s: Sight) {
    const w = this.was, cut = !w || s.hour !== w.hour || !s.car !== !w.car || far(s.at, w.at) > 1.2 + LEAP * dt; this.was = s;
    // One take has no cut in it, so whoever goes through a teleportal begins another.
    if (cut) this.takes.push({ first: s, start: this.seconds, seconds: 0, eye: [], turn: [], fov: [], car: [], flown: [] }); else this.seconds += dt;
    const t = this.takes.at(-1)!; t.seconds = this.seconds - t.start; if (t.eye.length && t.seconds - t.eye.at(-1)![0] < EVERY - 1e-6) return;
    const at = t.seconds, last = t.turn.at(-1)?.[1] ?? 0, up = (Math.asin(Math.max(-1, Math.min(1, s.way[1]))) * 180) / Math.PI, way = (Math.atan2(s.way[2], s.way[0]) * 180) / Math.PI;
    // Degrees go on past a full turn, or the camera would spin back.
    t.eye.push([at, ...s.at]); t.turn.push([at, way + (t.turn.length ? 360 * Math.round((last - way) / 360) : 0), up]); t.fov.push([at, s.fov]); if (s.car) t.car.push([at, ...s.car]);
    if (s.flying) { const f = t.flown.at(-1); if (f && at - f[1] < EVERY * 3 + dt) f[1] = at; else t.flown.push([at, at]); }
  }
  /** What has come of it: a path for every take that is worth keeping. */
  paths(about = ""): Shot[] {
    return this.takes.filter((t) => t.eye.length > 2 && t.eye.at(-1)![0] >= SHORT).map((t) => {
      const { first } = t, eye = calm(t.eye, 0.25), look = calm(t.turn, 0.3), n = eye.length, pace = (k: number) => { const a = eye[Math.max(0, k - 2)], b = eye[Math.min(n - 1, k + 2)]; return far(a.slice(1), b.slice(1)) / (b[0] - a[0]); }, open: [boolean, boolean] = [pace(0) > 0.3, pace(n - 1) > 0.3];
      const tidy = (keys: Key[], to: number) => keys.map(([at, ...v]) => [round(at, 1000), ...v.map((c) => round(c, to))] as Key), still = (keys: Key[]) => (keys.every((k) => far(k.slice(1), keys[0].slice(1)) < 1e-3) ? keys.slice(0, 1) : keys);
      return {
        ...(about && { about }), hour: first.hour, seconds: round(eye[n - 1][0], 1000), seed: 1, under_way: open, ...(!first.portals && { portals: false }), ...(t.flown.length && { flown: t.flown.map((f) => f.map((v) => round(v, 10)) as [number, number]) }),
        ...(t.car.length && { stacks: { doors: Math.max(0, Math.round(-t.car.at(-1)![1] / LEVEL)), car: still(tidy(fit(t.car, () => 0.02), 1000)) } }),
        // Whoever goes fast need not be followed so closely.
        eye: still(tidy(fit(eye, (k) => 0.03 + 0.03 * pace(k), open), 1000)), turn: still(tidy(fit(look, () => 0.7), 100)), fov: still(tidy(fit(t.fov, () => 0.4), 10)),
      };
    });
  }
}
