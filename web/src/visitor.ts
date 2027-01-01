// The visitor: where they stand, how they walk, how they are taken somewhere, and how they lean over a book.

import { CatmullRomCurve3, Vector3 } from "three";
import { EYE } from "./plan.ts";
import { flight, type Point } from "./route.ts";
import { caseBefore, enters, eyesFor, flightAt, leaves, onStair, pushes, storied, swing, Way, type Flight } from "./ways.ts";
import { mix, motion, smooth, tween, U } from "./stage.ts";
import { floor, others, step } from "./walk.ts";

export const visitor = { x: 0, y: 0, z: 6.2, yaw: 0, pitch: 0.09, eye: 0, vx: 0, vz: 0, goal: null as Vector3 | null, /** Set while being taken somewhere. */ air: null as Vector3 | null, /** In the car of the lift, where one can look round but not walk. */ riding: false,
  /** How far they bend down, whether they do so by themselves before a low shelf, whether they were told to, and what is under the pointer, which stays where it is. */ bend: 0, stoops: true, crouched: false, hold: [0, 0] as [number, number],
  /** Sitting: how far the eyes then are from where they would be if they stood. They stand before the seat. */ rest: null as Vector3 | null, sunk: new Vector3(),
  /** Sitting in the drone, which goes where the keys say: see `steer`. */ flying: false, /** How many times larger things look than to the bare eye. */ zoom: 1,
  /** The way they are following. */ rail: null as Rail | null };
/** A way that carries the visitor. `sense` is the direction in which "ahead" takes them along it. Without `auto` they go only while a key is held. */
interface Rail { way: Way; s: number; v: number; sense: 1 | -1; auto: boolean; flight: Flight | null; /** How far they still are from the way itself. */ off: Point; /** Seconds since they last looked round by themselves. */ looked: number; /** Seconds since they last looked up or down on purpose. */ nodded: number; held: boolean; blocked: number; /** From how far along the way one goes faster and faster, up to the pace of the lift: an aisle is ten kilometres long. */ quick: number; done: (arrived: boolean) => void }
/** Leaning over the lectern: 0 is standing, 1 is reading. */
export const seat = { amount: 0, zoom: 1, pan: { x: 0, y: 0 }, aside: 0, wantAside: 0 };
export const keys = new Set<string>(), KEYS: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
export const TURNS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], PageUp: [0, 1], PageDown: [0, -1] };
export const direction = (yaw: number, pitch: number) => new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const TAU = Math.PI * 2;

/** Turn the head. Whoever does so on a stair goes on looking where they like. */
export function look(yaw: number, pitch: number) { visitor.yaw += yaw; const to = Math.max(-1.45, Math.min(1.45, visitor.pitch + pitch)); left += to - visitor.pitch; visitor.pitch = to; if (visitor.rail) visitor.rail.looked = 0;
  // A hand that turns the view sideways also moves it up or down a little. Only more than that is meant.
  nod += pitch; if (Math.abs(nod) > 0.1) { nod = tilting = 0; if (visitor.rail) visitor.rail.nodded = 0; else before = null; }
}

/** Close up, the head turns more slowly, so that what one sees goes by at the same pace. */
export const steady = () => 1 / Math.max(1, visitor.zoom);

// ---- Being carried along a way ----

/** How high they looked before a stair tilted their view, and how high it was left since. Off the stairs the view goes back there, unless they then look up or down themselves. `nod` is how far they have just done so. */
let before: number | null = null, left = 0, tilting = 0, nod = 0;
/** Turn the view up or down towards a height. It gathers speed and loses it again, and never starts or stops at one stroke. Without a height it comes to rest. */
function tilts(to: number | null, dt: number) { const d = to === null ? 0 : to - visitor.pitch; tilting += (Math.max(-0.5, Math.min(0.5, d * 1.6)) - tilting) * (1 - Math.exp(-dt * 7)); visitor.pitch += tilting * dt; return Math.abs(d) + Math.abs(tilting); }
function returns(dt: number) {
  if (before === null || visitor.rail) return; if (Math.abs(visitor.pitch - left) > 1e-6) { before = null; tilting = 0; return; }
  if (onStair(at())) return; if (tilts(before, dt) < 0.001) { before = null; tilting = 0; } left = visitor.pitch;
}

const at = (): Point => [visitor.x, visitor.y, visitor.z];
function board(way: Way, s: number, sense: 1 | -1, auto: boolean, flight: Flight | null, done: Rail["done"] = () => {}) {
  leave(false); const p = way.place(s);
  if (Math.abs(visitor.pitch - left) > 1e-6) { before = null; tilting = 0; } if (flight || way.p.some((q, i) => i > 0 && Math.abs(q[1] - way.p[i - 1][1]) > 0.35 * Math.hypot(q[0] - way.p[i - 1][0], q[2] - way.p[i - 1][2]))) before ??= visitor.pitch; left = visitor.pitch;
  visitor.goal = null; visitor.crouched = false; visitor.rail = { way, s, v: Math.min(1, Math.hypot(visitor.vx, visitor.vz)), sense, auto, flight, off: [visitor.x - p[0], visitor.y - p[1], visitor.z - p[2]], looked: 9, nodded: 9, held: !auto, blocked: 0, quick: Infinity, done };
}
/** Step off the way, wherever that is. */
export function leave(arrived = false) { const r = visitor.rail; if (!r) return; visitor.rail = null; visitor.vx = visitor.vz = 0; r.done(arrived); }
/** Walk along a way by oneself, at one's own pace. Any key of movement ends it. The answer is whether they arrived. */
export function follow(way: Way, quick = Infinity) { return new Promise<boolean>((done) => { keys.clear(); board(way, 0, 1, true, null, done); visitor.rail!.quick = quick; }); }

/** How fast one goes on a stair compared with a floor, and how fast the view may turn with the way, in radians a second. */
const STEEP = 0.45, SPIN = 1.05;
function carry(r: Rail, dt: number, ahead: number, pace: number) {
  const { way } = r, move = r.auto ? 1 : ahead, sense = r.sense * Math.sign(move || 1), left = sense > 0 ? way.long - r.s : r.s;
  let want = 0; const run = Math.min(r.s - r.quick, way.long - r.s); if (run > 0) pace = Math.max(pace, Math.min(8.4, pace * (1 + run / 14)));
  if (move) { want = Math.min(pace * (way.steep(r.s) ? STEEP : 1), (SPIN * Math.max(1, pace / 1.9)) / Math.max(1e-3, way.bend(r.s), way.bend(r.s + sense * 0.25), way.bend(r.s + sense * 0.5))); if (r.auto) want = Math.min(want, left * 3 + 0.2); }
  // Nobody is walked through. If they do not move on, one squeezes past.
  const [nx, ny, nz] = way.place(r.s + sense * 0.3), met = others.some((o) => o.r > 0 && Math.abs(o.y - ny) < 1 && Math.hypot(nx - o.x, nz - o.z) < o.r + 0.3 && Math.hypot(nx - o.x, nz - o.z) < Math.hypot(visitor.x - o.x, visitor.z - o.z));
  r.blocked = met && move ? r.blocked + dt : 0; if (met && r.blocked < 2) want = 0;
  r.v += (want - r.v) * (motion.still ? 1 : 1 - Math.exp(-dt * 7)); r.looked += dt; r.nodded += dt;
  if (r.v < 0.004 && !want) { r.v = 0; tilts(null, dt); return; }
  const was = way.heading(r.s), go = Math.min(left, r.v * dt); r.s += sense * go;
  const p = way.place(r.s), far = Math.hypot(...r.off), keep = far > 0 ? Math.max(0, far - Math.min(far * dt * 4, dt * 1.1)) / far : 0; r.off = r.off.map((v) => v * keep) as Point;
  [visitor.x, visitor.y, visitor.z] = p.map((v, k) => v + r.off[k]);
  visitor.yaw += way.heading(r.s) - was;
  // Look along the way, unless they would rather look elsewhere. Whoever only follows is turned back to it after a while.
  if (move > 0) {
    const on = r.s + sense * 0.3, steep = way.steep(on), climbs = (way.place(on + 0.1)[1] - way.place(on - 0.1)[1]) * r.sense > 0, off = swing(way.heading(r.s) + (r.sense < 0 ? Math.PI : 0) - visitor.yaw), height = steep ? (climbs ? /* In the turrets the steps and the walls are both in view. */ (storied(visitor.x, visitor.z) ? 0.4 : -0.42) : -0.72) : before ?? -0.04;
    if (r.looked > (r.auto ? 3 : 8)) visitor.yaw += Math.sign(off) * Math.min(Math.abs(off) * dt * 2.6, dt * 1.7); tilts(r.nodded > 3 ? height : null, dt);
  } else tilts(null, dt);
  if (left - go > 1e-6) return;
  const next = !r.auto && r.flight?.on(sense > 0);
  if (next && onStair(at())) { const { v, sense: s, looked, nodded } = r; board(next.way, sense > 0 ? 0 : next.way.long, s, false, next); Object.assign(visitor.rail!, { v, looked, nodded, off: [0, 0, 0] }); return; }
  const [x, y, z] = way.place(r.s), g = way.heading(r.s), v = r.auto ? 0 : r.v, [ox, , oz] = r.off;
  // Whoever came on from one side steps off there, if there is room, and is not put in the middle at one stroke.
  [visitor.x, visitor.y, visitor.z] = !r.auto && floor(x + ox, z + oz, y) !== null ? [x + ox, y, z + oz] : [x, y, z];
  leave(true); visitor.vx = Math.sin(g) * v * sense; visitor.vz = -Math.cos(g) * v * sense;
}
let pushed = 0;
/** Whoever walks at a stair, or already stands on one, is taken along it. */
function caught(dt: number, dx: number, dz: number, ahead: number) {
  const p = at(), go = { x: dx, z: dz }, gaze = { x: Math.sin(visitor.yaw), z: -Math.cos(visitor.yaw) }, side = Math.sign(ahead) as 1 | -1;
  if (onStair(p)) {
    if (leaves(p, go)) return false;
    const f = flightAt(p, true), g = f.way.heading(f.way.nearest(p)), up = Math.sin(g) * dx - Math.cos(g) * dz >= 0, flight = up ? f : flightAt(p, false);
    board(flight.way, flight.way.nearest(p), (up ? side : -side) as 1 | -1, false, flight); return true;
  }
  const to = enters(p, go, gaze);
  if (to) { board(to.flight.way, to.flight.way.nearest(p), (to.up ? side : -side) as 1 | -1, false, to.flight); return true; }
  pushed = pushes(p, go) ? pushed + dt : 0;
  if (pushed > 0.3 && ahead > 0) { pushed = 0; const f = flightAt(p, true), way = new Way([...flight([p[0], 0, p[2]], f.way.p[0]).map(([x, y, z]): Point => [x, y - EYE, z]), ...f.way.p.slice(1)]); board(way, 0, 1, false, { way, on: () => null }); return true; }
  return false;
}

// ---- Bending down ----

const TALL = Math.tan((31 * Math.PI) / 180); let sinking = 0;
/** Where the eyes are. */
export const eyes = () => new Vector3(visitor.x, visitor.eye - visitor.bend, visitor.z).add(visitor.sunk);
const UP = new Vector3();
/** Sit down, or get up again. */
function settle(dt: number) { const to = visitor.rest ?? UP; if (motion.still) visitor.sunk.copy(to); else visitor.sunk.lerp(to, 1 - Math.exp(-dt * 3.2)); if (!visitor.rest && visitor.sunk.lengthSq() < 1e-6) visitor.sunk.set(0, 0, 0); }
/** Before a low shelf the eyes sink until they face its titles, and what is under the pointer stays where it is. */
function stoop(dt: number, moving: boolean) {
  const p: Point = [visitor.x, visitor.y, visitor.z], shelf = visitor.riding || visitor.rail ? null : caseBefore(p, visitor.yaw, visitor.bend > 0.05 ? 1.5 : 1.3), high = visitor.eye - visitor.bend - visitor.y, seen = shelf ? high + shelf.far * Math.tan(visitor.pitch) : 9;
  if (visitor.crouched && !shelf && moving) visitor.crouched = false;
  let want = visitor.stoops && shelf && (seen > -0.5 || visitor.bend > 0.05) ? EYE - eyesFor(seen) : 0; if (visitor.crouched) want = Math.max(want, shelf ? EYE - Math.min(1.05, eyesFor(seen)) : EYE - 1.05);
  const was = visitor.bend;
  if (motion.still) { visitor.bend = want; sinking = 0; } else { sinking += (38 * (want - visitor.bend) - 12.4 * sinking) * dt; visitor.bend += sinking * dt; if (Math.abs(want - visitor.bend) < 1e-4 && Math.abs(sinking) < 1e-3) { visitor.bend = want; sinking = 0; } }
  const down = visitor.bend - was; if (!shelf || Math.abs(down) < 1e-7) return;
  // The place on the shelves that the pointer is on, seen from the old height and then from the new one.
  const [mx, my] = visitor.hold.map((v) => v / visitor.zoom), c = Math.cos(visitor.pitch), s = Math.sin(visitor.pitch), y = my * TALL, ahead = c - y * s, rise = s + y * c, rx = Math.cos(visitor.yaw), rz = Math.sin(visitor.yaw), fx = Math.sin(visitor.yaw), fz = -Math.cos(visitor.yaw), on = (fx * ahead + rx * mx * TALL) * shelf.nx + (fz * ahead + rz * mx * TALL) * shelf.nz;
  const k = on > 0.2 && ahead > 0.1 ? shelf.near / on : 0, F = k ? k * ahead : shelf.far, H = k ? k * rise : shelf.far * Math.tan(visitor.pitch);
  const to = Math.max(-1.45, Math.min(1.45, Math.atan2(H + down, F) - (k ? Math.atan(y) : 0))); left += to - visitor.pitch; visitor.pitch = to;
}

/** What the keys ask of the drone: W, A, S and D as on foot, and the arrows for up and down. */
export function steer() {
  const on = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b));
  return { side: on("KeyD", "KeyA"), ahead: on("KeyW", "KeyS"), up: on("ArrowUp", "ArrowDown"), look: visitor.yaw, fast: keys.has("ShiftLeft") || keys.has("ShiftRight") };
}
export function advance(dt: number, pace: number) {
  nod *= Math.exp(-dt); const by = dt * steady(); if (visitor.flying) { for (const k of keys) if (TURNS[k]) look(TURNS[k][0] * by * 1.5, TURNS[k][1] * by); return; }
  if (visitor.rest && (visitor.goal || visitor.rail || visitor.air || [...keys].some((k) => KEYS[k]))) visitor.rest = null;
  settle(dt);
  if (visitor.air && !visitor.riding) return; returns(dt);
  let side = 0, ahead = 0;
  for (const k of keys) {
    if (KEYS[k]) { side += KEYS[k][0]; ahead += KEYS[k][1]; }
    // Who turns with the arrows is steering more than looking round, and soon looks along the way again.
    if (TURNS[k]) { look(TURNS[k][0] * by * 1.5, TURNS[k][1] * by); if (visitor.rail && !visitor.rail.auto && TURNS[k][0]) visitor.rail.looked = 6; }
  }
  if (visitor.air) return stoop(dt, false);
  let dx = Math.cos(visitor.yaw) * side + Math.sin(visitor.yaw) * ahead, dz = Math.sin(visitor.yaw) * side - Math.cos(visitor.yaw) * ahead;
  let speed = pace * (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1.9 : 1);
  const r = visitor.rail;
  if (r) {
    if (r.auto && (side || ahead)) leave();                        // they take over, and on a stair the next lines carry them on
    else if (!r.auto && !ahead && !onStair(at())) leave();
    else {
      // Whoever has stopped may turn round, or step out where there is a doorway.
      if (!r.auto && ahead && !r.held && r.v < 0.1) { const g = r.way.heading(r.s), with_ = (Math.sin(g) * Math.sin(visitor.yaw) + Math.cos(g) * Math.cos(visitor.yaw)) * r.sense; if (with_ < -0.6) r.sense = -r.sense as 1 | -1; if (leaves(at(), { x: dx, z: dz })) leave(); }
      if (visitor.rail) { r.held = ahead !== 0; carry(r, dt, ahead, speed); left = visitor.pitch; visitor.eye += (visitor.y + EYE - visitor.eye) * (1 - Math.exp(-dt * 14)); return stoop(dt, true); }
    }
  }
  if (ahead && !side && caught(dt, dx, dz, ahead)) return stoop(dt, true);
  if (onStair(at()) && !visitor.goal && !ahead) dx = dz = 0;       // there is no room to step aside
  if (dx || dz) visitor.goal = null;
  else if (visitor.goal) {
    dx = visitor.goal.x - visitor.x; dz = visitor.goal.z - visitor.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) { visitor.goal = null; dx = dz = 0; } else speed = Math.min(speed * 1.25, d * 4 + 0.2);
  }
  const l = Math.hypot(dx, dz), ease = motion.still ? 1 : 1 - Math.exp(-dt * 11);
  visitor.vx += ((l ? (dx / l) * speed : 0) - visitor.vx) * ease; visitor.vz += ((l ? (dz / l) * speed : 0) - visitor.vz) * ease;
  if (Math.hypot(visitor.vx, visitor.vz) > 0.004) {
    const was = [visitor.x, visitor.z];
    if (!step(visitor, visitor.vx * dt, visitor.vz * dt)) visitor.vx = visitor.vz = 0;
    if (visitor.goal && Math.hypot(visitor.x - was[0], visitor.z - was[1]) < speed * dt * 0.12) visitor.goal = null;
  }
  visitor.eye += (visitor.y + EYE - visitor.eye) * (1 - Math.exp(-dt * 14)); stoop(dt, Math.hypot(visitor.vx, visitor.vz) > 0.3);
}

/** Turn on the spot to face something, no faster than one would look round. */
export function face(at: Vector3) {
  const mine = ++trip, yaw = visitor.yaw, pitch = visitor.pitch, d = at.clone().sub(eyes()), turn = ((((Math.atan2(d.x, -d.z) - yaw) % TAU) + TAU * 1.5) % TAU) - Math.PI, tilt = Math.atan2(d.y, Math.hypot(d.x, d.z)) - pitch;
  return tween(0.4 + Math.abs(turn) * 0.45, (k) => { if (mine === trip && !keys.size) { visitor.yaw = yaw + turn * smooth(k); visitor.pitch = pitch + tilt * smooth(k); } });
}
let trip = 0;
/** Let go of whatever the head was being turned to. */
export const unturned = () => { trip++; };
/** "Take me there": quick, but smooth, and turning no more than it must. With reduced motion, the lights dip instead. */
export async function glide(to: Point, look: Vector3, by: Point[] | null = null) {
  leave(); visitor.crouched = false; visitor.rest = null; sinking = 0;
  // Whoever is taken to a low shelf arrives bent down to it.
  const shelf = visitor.stoops ? caseBefore(to, Math.atan2(look.x - to[0], to[2] - look.z)) : null, low = shelf ? EYE - eyesFor(look.y - to[1]) : 0, bent = visitor.bend;
  const mine = ++trip, from: Point = [visitor.x, visitor.y, visitor.z], d = look.clone().sub(new Vector3(to[0], to[1] + EYE - low, to[2])), yaw = visitor.yaw, pitch = visitor.pitch;
  const turn = ((((Math.atan2(d.x, -d.z) - yaw) % TAU) + TAU * 1.5) % TAU) - Math.PI, tilt = Math.atan2(d.y, Math.hypot(d.x, d.z)) - pitch;
  keys.clear(); visitor.goal = null; visitor.vx = visitor.vz = 0;
  const points = (by?.map(([x, y, z]): Point => [x, y + EYE, z]) ?? flight(from, to)).map((p) => new Vector3(...p)), way = points.filter((p, k) => !k || p.distanceTo(points[k - 1]) > 0.05), far = way.length > 1 ? new CatmullRomCurve3(way, false, "centripetal") : null, long = far?.getLength() ?? 0;
  if (motion.still && long > 0.3) U.uFade.value = 0;
  if (long > 0.05 || Math.abs(turn) + Math.abs(tilt) > 0.03) await tween(Math.min(3.4, 0.55 + long * 0.17 + Math.abs(turn) * 0.22), (k) => {
    if (mine !== trip) return;
    const e = smooth(k);
    visitor.air = far ? far.getPointAt(e) : null; visitor.yaw = yaw + turn * e; visitor.pitch = pitch + tilt * e; visitor.bend = mix(bent, low, e);
  });
  if (mine !== trip) return false;
  [visitor.x, visitor.y, visitor.z] = to; visitor.eye = to[1] + EYE; visitor.air = null; visitor.bend = low;
  return true;
}

let leaning = 0;
export async function lean(over: boolean) {
  const mine = ++leaning, from = seat.amount, zoom = seat.zoom, pan = { ...seat.pan };
  await tween(0.95 * Math.abs(Number(over) - from), (k) => { if (mine !== leaning) return; seat.amount = mix(from, Number(over), smooth(k)); if (!over) { seat.zoom = mix(zoom, 1, k); seat.pan = { x: pan.x * (1 - k), y: pan.y * (1 - k) }; } });
}
