// How a shot of the film goes: smooth lines through places at given times, how the drone leans on its way, and where the eye looks.
// Plain arithmetic, tested without a browser. Lengths are in metres, times in seconds, angles in radians.

import { FLIGHT } from "./droneplan.ts";

/** A time, and what holds then: a place, or a single number. */
export type Key = [number, ...number[]];
/** One take without a cut. It is kept as a file of its own. */
export interface Shot {
  name?: string; hour: string; seconds: number; /** What it shows, in a few words, for whoever chooses it from a list. */ about?: string;
  /** What chance there is follows from this number, so that a shot comes out the same each time. */ seed: number;
  /** How many pictures a second in the final film: 30, unless something moves fast. */ final_fps?: number;
  /** How long the world has been going on when the shot begins: where the clouds of leaves and the ripples are. */ start?: number;
  /** Where the drone is. The eye sits in it, unless `eye` says otherwise. */ fly?: Key[];
  /** Where the eye is, for a shot from outside the drone. */ eye?: Key[];
  /** What the eye looks at. */ look?: Key[];
  /** Or which way it looks, whatever it passes: degrees round from east by south, and degrees up. */ turn?: Key[];
  /**
   * For a shot in the Closed Stacks. Places are then in that building's own measure: from the middle of the shaft, and down from its first floor. `doors`: the floor
   * that says which way the doors of the lift look. `car`: how high its floor hangs, and how far its gates are open, from 0 to 1. `clear`: how many metres off
   * things have sunk into the dusk for the most part; 105 is what a visitor sees. `light`: how much more light the eye takes in than a visitor's.
   */
  stacks?: { doors: number; /** How many bays on either side show every volume, instead of 9, or how many from which second on. The more of them, the fewer sheets and shelves are left for the rest, so near the first floor and in the shaft 9 must do. */ bays?: number | [number, number][]; /** Whether the volumes get their own titles and colours from the crawl's index. Otherwise that is so while the eye goes slower than 4 metres a second. */ read?: boolean; car: Key[]; clear?: Key[]; light?: Key[]; /** Floors, counted from 0, whose first bays are read beforehand, since the eye comes to them fast and then slows down. */ ahead?: number[]; /** One volume that comes forward from its row: where it stands, counted from 1 as on the signs (floor, aisle, volume), and how many metres it is drawn out. */ volume?: { at: [number, number, number]; out: Key[] } };
  /** Where Aquinas's voice comes from while he is not in the picture. It is written down with each take. */ voice?: Key[];
  /** Angle of view, from the top of the picture to the bottom, in degrees. */ fov?: Key[];
  /** How fast it goes at the beginning and at the end: at rest, unless this says that it is under way. */ under_way?: [boolean, boolean];
  /** When the drone touches the ground, and how high the ground is there. */ lands?: { at: number; y: number };
  /** The drone as it stands, if nobody flies it. `since`: how long ago its propellers were switched off. */ drone?: { x: number; y: number; z: number; yaw: number; since: number };
  /**
   * When the eye gets out of the drone, once it has landed. It sets out from rest, and from then on `eye` says how far it is to the right of its place in
   * the seat, above it and behind it, and `look` what it looks at. So it never jumps, and the drone stays as it stood.
   */
  leave?: { at: number; eye: Key[]; look: Key[] };
  /** Aquinas, if he is out of doors: how high the ground is, his way over it (x and z), which way he faces, and what he looks at. Before `from` he is not there: it must be a moment at which nobody sees him come. */ aquinas?: { from?: number; y: number; way: Key[]; heading: Key[]; look: Key[]; light?: Key[]; /** How far his pincers are open, from 0 to 1. */ grip?: Key[]; /** Whether he has his writing board with him. Outside his work he has not. */ tray?: boolean };
  /** The middle of the 94 metres that have fine shadows, east and south of the house's own middle, if something slim stands far from the house. */ shadows?: [number, number];
  /** Whether the teleportals are there: they are, unless this is `false`. */ portals?: boolean;
  /** The ivy in the winter garden grows from nothing: see `Growth` in ivy.ts. */ ivy?: { first: [number, number]; from: number; rest: number; rate: number; spread: number };
  /** A drawing on a table in the Sorting Hall: the picture (a file, which is handed over whole), its middle, how many degrees it is turned, how wide and high it is, and how far it is unrolled, from 0 to 1. */ sheet?: { picture: string; at: [number, number, number]; turn: number; size: [number, number]; out: Key[] };
  /** How much more light the eye takes in than a visitor's, above ground: 1 if nothing is said. */ gain?: Key[];
  /** How much brighter Catalina's lantern burns as she speaks, moment by moment: 0.07 for seven hundredths. */ lantern?: Key[];
  /** In a path that a visitor recorded: from when to when they flew the drone. Nobody needs it to play the path, but whoever makes a scene of it may want to know. */ flown?: [number, number][];
  /** What somebody does at a moment, and with what: `fetch` has Liberace get the volume with that number and stand at the lectern with it, `lay` has him lay it down there, and `lift` sends the lift to a place on the telegraph in its machine room, counted from 0 for the sun room to 8 for floor 300. `cart` has Aquinas bring in the cart with what was ordered, and `stamp` has him look down at his counter and nod. `tend` has Catalina see to what lies on her table for so many seconds, and then look up; `look` has her look up from it for so many seconds and go on. */ acts?: [number, string, number][];
  /** The eruption in the north wing, for the building site there and for the villa: what its own clock says when the shot begins. See eruption.ts. */ eruption?: { clock: number };
  /** Moments of which a picture is kept. */ marks?: [number, string][];
}

export interface Moment { p: number[]; v: number[]; a: number[] }
/**
 * A line through places at given times, without a jump in speed or in the change of speed. At either end it rests, or, where `open`, goes on
 * as it was going. Before the first and after the last it stays where it is.
 */
export function line(keys: Key[], open: [boolean, boolean] = [false, false]): (t: number) => Moment {
  const n = keys.length, T = keys.map((k) => k[0]), many = keys[0].length - 1;
  for (let k = 1; k < n; k++) if (!(T[k] > T[k - 1])) throw new Error(`The times of a line must follow each other: ${T[k - 1]}, ${T[k]}.`);
  if (n === 1) return () => ({ p: keys[0].slice(1), v: Array(many).fill(0), a: Array(many).fill(0) });
  // How much it bends at each place: one set of equations for each direction, solved from the first to the last and back.
  const bend = Array.from({ length: many }, (_, c) => {
    const y = keys.map((k) => k[c + 1]), lo = new Array<number>(n).fill(0), mid = new Array<number>(n).fill(1), hi = new Array<number>(n).fill(0), r = new Array<number>(n).fill(0), h = (k: number) => T[k + 1] - T[k], s = (k: number) => (y[k + 1] - y[k]) / h(k);
    if (!open[0]) { mid[0] = 2 * h(0); hi[0] = h(0); r[0] = 6 * s(0); }
    if (!open[1]) { mid[n - 1] = 2 * h(n - 2); lo[n - 1] = h(n - 2); r[n - 1] = -6 * s(n - 2); }
    for (let k = 1; k < n - 1; k++) { lo[k] = h(k - 1); mid[k] = 2 * (h(k - 1) + h(k)); hi[k] = h(k); r[k] = 6 * (s(k) - s(k - 1)); }
    for (let k = 1; k < n; k++) { const w = lo[k] / mid[k - 1]; mid[k] -= w * hi[k - 1]; r[k] -= w * r[k - 1]; }
    const m = new Array<number>(n); for (let k = n - 1; k >= 0; k--) m[k] = (r[k] - (k < n - 1 ? hi[k] * m[k + 1] : 0)) / mid[k];
    return m;
  });
  return (t) => {
    const out = t < T[0] || t > T[n - 1], u = Math.min(T[n - 1], Math.max(T[0], t)); let k = 0; while (k < n - 2 && u > T[k + 1]) k++;
    const h = T[k + 1] - T[k], q = (T[k + 1] - u) / h, w = 1 - q, o: Moment = { p: [], v: [], a: [] };
    for (let c = 0; c < many; c++) {
      const A = keys[k][c + 1], B = keys[k + 1][c + 1], [m, l] = [bend[c][k], bend[c][k + 1]];
      o.p.push(q * A + w * B + ((q * q * q - q) * m + (w * w * w - w) * l) * h * h / 6);
      o.v.push(out ? 0 : (B - A) / h + ((1 - 3 * q * q) * m + (3 * w * w - 1) * l) * h / 6); o.a.push(out ? 0 : q * m + w * l);
    }
    return o;
  };
}

/** A setting that goes gently from one value to the next and never beyond either, as a line through them would. */
export function steady(keys: Key[]): (t: number) => number {
  return (t) => { let k = 0; while (k < keys.length - 1 && t >= keys[k + 1][0]) k++; const a = keys[k], b = keys[k + 1]; if (!b || t <= a[0]) return a[1]; const u = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u); };
}

const hold = (v: number, most: number) => Math.max(-most, Math.min(most, v)), part = (v: number) => Math.max(0, Math.min(1, v));
/** Which way a hull at one place has to turn to look at another. */
export const towards = (from: number[], to: number[]) => Math.atan2(to[0] - from[0], -(to[2] - from[2]));

/** The drone at a moment: where it is, how fast it goes, and how it leans into its way, as in `fly` of droneplan.ts. */
export interface Flown { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; roll: number; run: number; landed: boolean }
export interface Him { here: boolean; x: number; z: number; heading: number; look: number[]; light: number; grip: number }
export interface Plan { shot: Shot; car(t: number): { y: number; open: number; clear: number; light: number; drawn: number; bays: number } | null; voice(t: number): number[] | null; sheet(t: number): number; gain(t: number): number; lantern(t: number): number; drone(t: number): Flown | null; look(t: number): number[]; eye(t: number): number[] | null; /** How far the eye has gone from its seat: to the right, up, and back. */ out(t: number): number[] | null; fov(t: number): number; aquinas(t: number): Him | null }
export function plan(shot: Shot): Plan {
  const fly = shot.fly && line(shot.fly, shot.under_way), eye = shot.eye && line(shot.eye, shot.under_way), turn = shot.turn && line(shot.turn), at = shot.look && line(shot.look, shot.under_way), S = shot.stacks, car = S && line(S.car, shot.under_way), clear = steady(S?.clear ?? [[0, 105]]), bright = steady(S?.light ?? [[0, 1]]), drawn = steady(S?.volume?.out ?? [[0, 0]]), voice = shot.voice && line(shot.voice), fov = line(shot.fov ?? [[0, 62]]), A = shot.aquinas, his = A && { look: line(A.look), way: line(A.way), heading: line(A.heading), light: line(A.light ?? [[0, 0.75]]), grip: line(A.grip ?? [[0, 0.4]]) };
  if (!at && !(turn && eye)) throw new Error("A shot has to say what the eye looks at.");
  const look = (t: number) => { if (at) return at(t); const [round, up] = turn!(t).p.map((a) => (a * Math.PI) / 180), e = eye!(t).p; return { p: [e[0] + Math.cos(round) * Math.cos(up) * 10, e[1] + Math.sin(up) * 10, e[2] + Math.sin(round) * Math.cos(up) * 10] }; };
  const open = steady(shot.sheet?.out ?? [[0, 1]]), last = look(1e9).p, gone = shot.leave && { at: shot.leave.at, eye: line([[shot.leave.at, 0, 0, 0], ...shot.leave.eye]), look: line([[shot.leave.at, ...last], ...shot.leave.look]) };
  return {
    shot, sheet: open, gain: steady(shot.gain ?? [[0, 1]]), lantern: steady(shot.lantern ?? [[0, 0]]), car: (t) => { if (!car) return null; const [y, open] = car(t).p; return { y, open: part(open), clear: clear(t), light: bright(t), drawn: drawn(t), bays: typeof S!.bays === "object" ? S!.bays.reduce((n, [from, b]) => (t >= from ? b : n), 9) : S!.bays ?? 9 }; },
    voice: (t) => { const h = his && t >= (A!.from ?? -1e9) ? his.way(t).p : null; return h ? [h[0], A!.y + 1.5, h[1]] : voice?.(t).p ?? null; },
    look: (t) => (gone && t > gone.at ? gone.look(t).p : look(t).p), out: (t) => (gone && t > gone.at ? gone.eye(t).p : null), eye: (t) => eye?.(t).p ?? null, fov: (t) => fov(t).p[0],
    aquinas(t) { if (!his) return null; const [x, z] = his.way(t).p; return { here: t >= (A!.from ?? -1e9), x, z, heading: his.heading(t).p[0], look: his.look(t).p, light: his.light(t).p[0], grip: his.grip(t).p[0] }; },
    drone(t) {
      if (shot.drone) { const { x, y, z, yaw, since } = shot.drone; return { x, y, z, yaw, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, run: part(1 - (since + t) / 3.2), landed: true }; }
      if (!fly) return null;
      const { p, v, a } = fly(t), at = look(t).p, yaw = towards(p, at), s = Math.sin(yaw), c = Math.cos(yaw), down = shot.lands, landed = !!down && t >= down.at, low = down ? part((p[1] - down.y) / 1.2) : 1, lx = v[0] * 0.55 + a[0] * 0.45, lz = v[2] * 0.55 + a[2] * 0.45;
      return { x: p[0], y: landed ? down.y : p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], yaw, pitch: hold((FLIGHT.trim + (s * lx - c * lz) * 0.009) * low, FLIGHT.trim + 0.07), roll: hold((c * lx + s * lz) * 0.021 * low, 0.17), run: landed ? part(1 - (t - down.at) / 3.2) : 1, landed };
    },
  };
}

/** The same numbers in the same order for the same seed. */
export const dice = (seed: number) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** When each part of a picture is taken, and by how much of a dot it is set aside: evenly spread, and nearer places count for more. */
export function parts(steps: number, shutter: number) {
  const turned = (k: number, base: number) => { let f = 1, r = 0; while (k > 0) { f /= base; r += f * (k % base); k = Math.floor(k / base); } return r; }, tent = (u: number) => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u)) * 0.8;
  return Array.from({ length: steps }, (_, k) => ({ at: (shutter * (k + 0.5)) / steps, x: steps > 1 ? tent(turned(k + 1, 2)) : 0, y: steps > 1 ? tent(turned(k + 1, 3)) : 0, grain: (k * 0.6180339887) % 1 }));
}
