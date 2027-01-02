// How the androids get about: along a way, slower round corners, stopping for whoever is in front of them.

import { Vector3 } from "three";
import type { Automaton } from "./automaton.ts";
import { detour, route, type Point } from "./route.ts";
import { mix, motion, U } from "./stage.ts";

const TAU = Math.PI * 2, PACE = 1.3, PULL = 0.95, /** How fast something heavy is turned while it is pushed, in radians a second. */ SWING = 0.5;
/** Whether they keep themselves busy when nobody asks for anything. Not in the film, where all is settled beforehand. */
export const spare = { time: true };
/** Whether the lamps burn and the windows are black. */
export const night = () => (U.uDark.value as number) > 0.9;
export const wrap = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/** The visitor, as the androids see them. */
export interface Visitor { x: number; y: number; z: number; eye: Vector3; /** Which way they look, if that is known. */ way?: { x: number; z: number }; seated: boolean; /** Talking with the librarian. */ talking: boolean }
export interface Trip { way: Point[]; at: number; pace: number; to: Point; face: number | null; waited: number; asked: boolean; plain: boolean; /** Going sideways or backwards, without turning. */ still?: boolean; /** The way is that of something pushed along, whose middle is so far before them. */ before?: number; /** Called off: come to rest, and go no farther. */ halt?: boolean; done(ok: boolean): void }

/** A way at even steps, its corners rounded off as something heavy would take them. */
export function rounded(way: Point[], step = 0.04, soft = 0.26) {
  const cut: Point[] = [way[0]];
  for (let k = 1; k < way.length; k++) { const [a, b] = [way[k - 1], way[k]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step)); for (let j = 1; j <= n; j++) cut.push([mix(a[0], b[0], j / n), mix(a[1], b[1], j / n), mix(a[2], b[2], j / n)]); }
  const reach = Math.round(soft / step);
  return cut.map((p, k): Point => { const r = Math.min(reach, k, cut.length - 1 - k); if (!r) return p; let x = 0, z = 0; for (let j = k - r; j <= k + r; j++) { x += cut[j][0]; z += cut[j][2]; } return [x / (2 * r + 1), p[1], z / (2 * r + 1)]; });
}

/** A way for something heavy that is pushed: its bends begin and end gently, and it starts and arrives straight. So the first and the last stretch have to be longer than a metre. */
export function eased(way: Point[]) {
  const on = ([x, y, z]: Point, [a, , c]: Point): Point => { const d = Math.hypot(x - a, z - c); return [x + ((x - a) / d) * 1.2, y, z + ((z - c) / d) * 1.2]; }, n = way.length;
  return rounded(rounded([on(way[0], way[1]), ...way, on(way[n - 1], way[n - 2])], 0.04, 0.7), 0.04, 0.4).slice(30, -30);
}
/** Which way it goes at a point of a way, looked at over a quarter of a metre. */
function course(way: Point[], k: number) { const r = Math.max(1, Math.min(3, k, way.length - 1 - k)), a = way[Math.max(0, k - r)], b = way[Math.min(way.length - 1, k + r)]; return Math.atan2(b[0] - a[0], b[2] - a[2]); }

export class Mover {
  body: Automaton;
  /** Asks the visitor to let them pass. */
  pardon: () => void = () => {};
  protected who: Visitor = { x: 0, y: 0, z: 9, eye: new Vector3(0, 1.6, 9), seated: false, talking: false };
  protected trip: Trip | null = null;
  /** The way they mean to face. */
  protected face = 0;
  /** Standing still in the middle of something, for somebody who speaks to them, and the way they face meanwhile. */
  protected paused = false; protected toward: number | null = null;
  protected waits: { until: (dt: number) => boolean; done: () => void }[] = [];
  constructor(body: Automaton) { this.body = body; }

  /** Stop for somebody who speaks to them in the middle of something, and then go on with it. `front`: where there is no room to turn they look this way, and turn only a little. `hurry`: they are needed elsewhere. */
  protected listen(on: boolean, front: number | null, hurry: boolean) {
    const { body, who } = this, to = Math.atan2(who.x - body.x, who.z - body.z);
    if (on) { this.paused = true; this.toward = front === null ? to : front + Math.max(-0.6, Math.min(0.6, wrap(to - front))); }
    else if (this.paused) { this.toward = null; if (!this.trip || hurry || Math.abs(wrap(this.face - body.heading)) < 0.5) this.paused = false; }
  }
  protected until(cond: (dt: number) => boolean) { return new Promise<void>((done) => this.waits.push({ until: cond, done })); }
  protected settle(dt: number) { this.waits = this.waits.filter((w) => { if (!w.until(dt)) return true; w.done(); return false; }); }
  /** Along one floor. `plain` is straight across, where there is no other way. */
  protected glide(to: Point, face: number, ok: () => boolean, plain = false) {
    if (!ok()) return Promise.resolve(false);
    const { body } = this, from: Point = [body.x, body.y, body.z], { who } = this, way = rounded(plain ? [from, to] : who.seated || Math.abs(who.y - from[1]) > 1 || Math.hypot(who.x - to[0], who.z - to[2]) < 0.75 ? route(from, to) : detour(from, to, { x: who.x, z: who.z, r: 0.62 }));
    if (motion.still) { [body.x, , body.z] = to; this.face = body.heading = face; return Promise.resolve(true); }
    return new Promise<boolean>((done) => {
      const trip: Trip = { way, at: 0, pace: 0, to, face, waited: 0, asked: false, plain, done: (arrived) => { if (this.trip === trip) { this.trip = null; if (arrived || !plain) done(arrived); else this.trip = trip; } } };
      this.trip = trip;
    });
  }
  /** Along a way that is given, without going round anybody. `still`: facing the same way throughout. */
  protected follow(path: Point[], face: number, still = false) {
    const { body } = this, way = rounded(path), to = path[path.length - 1], before = path[path.length - 2], last = still ? face : Math.atan2(to[0] - before[0], to[2] - before[2]);
    if (motion.still) { [body.x, , body.z] = to; this.face = body.heading = last; return Promise.resolve(true); }
    // It is not broken off half way: there is no other way out of such places.
    return new Promise<boolean>((done) => { const trip: Trip = { way, at: 0, pace: 0, to, face: last, still, waited: 0, asked: false, plain: true, done: (arrived) => { if (this.trip === trip) this.trip = null; if (arrived) done(true); else this.trip = trip; } }; this.trip = trip; });
  }
  /** Push something along a way of its own: its middle keeps to the way and looks along it, and whoever pushes walks behind. So it turns only as it goes, never on the spot. */
  protected push(path: Point[], before: number) {
    const { body } = this, way = eased(path), last = way.length - 1;
    if (motion.still) { const h = course(way, last); this.face = body.heading = h; body.x = way[last][0] - Math.sin(h) * before; body.z = way[last][2] - Math.cos(h) * before; return Promise.resolve(true); }
    return new Promise<boolean>((done) => { const trip: Trip = { way, at: 0, pace: 0, to: path[path.length - 1], face: null, before, waited: 0, asked: false, plain: true, done: () => { this.trip = null; done(true); } }; this.trip = trip; });
  }
  /** What must not run into the visitor on a way that is given, and how much room each needs. */
  protected wide(): { x: number; z: number; r: number }[] { return []; }
  protected advance(dt: number) {
    const t = this.trip, { body, who } = this;
    if (!t) return;
    const last = t.way.length - 1, left = (last - t.at) * 0.04, near = t.way[Math.min(last, Math.floor(t.at) + 9)], dx = near[0] - body.x, dz = near[2] - body.z, far = Math.hypot(dx, dz) || 1;
    // Slower round corners and before stopping, and not at all if somebody is in the way.
    const next = t.way[Math.min(last, Math.floor(t.at) + 26)], bend = next === near ? 0 : Math.abs(wrap(Math.atan2(next[0] - near[0], next[2] - near[2]) - Math.atan2(dx, dz))), gap = Math.hypot(who.x - body.x, who.z - body.z), met = !t.plain && Math.abs(who.y - body.y) < 1 && !who.seated && gap < 0.95 && ((who.x - body.x) * dx + (who.z - body.z) * dz) / (gap * far + 1e-6) > 0.35;
    const block = t.plain && Math.abs(who.y - body.y) < 1 && this.wide().some((p) => { const x = who.x - p.x, z = who.z - p.z, d = Math.hypot(x, z); return d < p.r && x * dx + z * dz > 0.3 * d * far; });
    const want = met || block || t.halt || this.paused ? 0 : Math.min(PACE, Math.sqrt(2 * 0.75 * left) + 0.05) / (1 + 1.3 * Math.max(0, bend - 0.2));
    // What is pushed takes its bends no faster than SWING.
    let slow = want; if (t.before) for (let k = Math.floor(t.at), n = 0; n < 24 && k + 2 < last; n++, k++) slow = Math.min(slow, (SWING * 0.08) / (Math.abs(wrap(course(t.way, k + 2) - course(t.way, k))) + 1e-6));
    t.pace += Math.max(-2.6 * dt, Math.min(PULL * dt, slow - t.pace));
    if (this.paused) t.waited = 0; else if (block) { t.waited += dt; if (t.waited > 0.6 && !t.asked) { t.asked = true; this.pardon(); } }
    else if (met) {
      t.waited += dt;
      if (t.waited > 1.1 && !t.asked) { t.asked = true; this.pardon(); }
      if (t.waited > 1.6) { t.waited = 0.4; const way = detour([body.x, body.y, body.z], t.to, { x: who.x, z: who.z, r: 0.72 }); if (way.length > 2 || Math.hypot(who.x - body.x, who.z - body.z) > 0.95) { t.way = rounded(way); t.at = 0; } }
    } else t.waited = Math.max(0, t.waited - dt);
    if (t.halt && t.pace <= 0) { if (left > 0.5) { t.done(false); return; } t.halt = false; }
    t.at = Math.min(last, t.at + (t.pace * dt) / 0.04);
    const k = Math.floor(t.at), f = t.at - k, a = t.way[k], b = t.way[Math.min(last, k + 1)];
    body.x = mix(a[0], b[0], f); body.z = mix(a[2], b[2], f);
    if (t.before) { const from = course(t.way, k), h = from + wrap(course(t.way, Math.min(last, k + 1)) - from) * f; this.face = body.heading = h; body.x -= Math.sin(h) * t.before; body.z -= Math.cos(h) * t.before; }
    else if (left > 0.5 && last > 12 && !t.still) this.face = Math.atan2(dx, dz); else if (t.face !== null) this.face = t.face;
    if (t.at >= last - 0.01) t.done(true);
  }
  /** Turn towards the way they mean to face. */
  protected turn(dt: number) {
    const { body } = this, turn = wrap((this.toward ?? this.face) - body.heading), most = 2.4 * dt;
    body.heading = motion.still ? (this.toward ?? this.face) : body.heading + Math.max(-most, Math.min(most, turn * (1 - Math.exp(-dt * 5))));
  }
}
