// The machine room of the lift, in the corner between the lobby's passage and the lift itself: its measures, what stands in one's way
// there, its lamps, and the arithmetic of the machine. Plain arithmetic, tested without a browser. Angles are counted as in
// sortingplan.ts: in degrees from the south, more than nothing towards the west.

import { LEVEL, lasts, progress, THROAT } from "./deep.ts";

const D = Math.PI / 180; type P2 = [number, number]; type P3 = [number, number, number];
const spot = (t: number, r: number): P2 => [-Math.sin(t * D) * r, Math.cos(t * D) * r];

export const WORKS = {
  /** From the drum of the Rotunda to the back of the wing's wall, and from the shaft of the lift to the passage of the lobby. */
  r0: 8.55, r1: 13.06, x: -4.58, z: 1.6, high: 5.05,
  /** The door from the Sorting Hall, by the angle of its side: how wide, and where the arch begins. */
  door: { t: 30, w: 0.95, spring: 1.6, outer: 13.36 },
  /** The great wheel: where, how high its axle is, how wide it is, and how far from the axle the ropes run. */
  wheel: { t: 60, r: 10.5, y: 1.5, R: 1.72, rope: 1.675 },
  /** Where the ropes leave the wall of the shaft, and the two wheels that lead them there: how far before that place, how high, how wide. */
  shaft: { z: 9.15 }, sheaves: [[0.06, 4.35], [0.18, 3.42]] as P2[], sheave: 0.4,
  /** The railing round the machine, in the measure of the wheel: along the ropes from here to there, and how far to the side. By the brake
   * it draws in, so that there is a way to the switchboard: from `bend` on to `end`, and behind it to `back`. The motor is behind `motor`. */
  rail: { from: -2.66, to: 2.2, out: 0.98, bend: -1.0, end: 0.4, back: -0.5, motor: -1.15 },
  stand: { t: 36.5, r: 11.05 }, governor: { t: 36, r: 9.35 }, scale: { t: 45, w: 2.35, h: 4.72, y: 2.44, top: 0.19 },
  /** Along the hollow wall: a workbench, a seat, and a spare wheel that leans there. `x`: how far along its side. */
  bench: { t: 60, x: -0.6, w: 2.2, d: 0.56 }, seat: { t: 75, x: 0.82, w: 1.4, d: 0.55 }, spare: { t: 75, x: -0.85, w: 1.52, d: 0.22 },
  /** The switchboard on the wall towards the lobby's passage: where its middle is, how wide and how deep. */
  board: { x: -10.55, w: 3.3, d: 0.34 },
  /** The window on the shaft: from where to where, and the bay of the counterweight beside it. */
  window: { from: 9.06, to: 12.04, low: 0.12, high: 5.0, part: 9.82 }, weight: { x: -4.3, z: 9.42, y: 0.92 },
};
const W = WORKS;
/** The frame of the wheel: its middle on the floor, the way in which the ropes leave it, the way across, and how far it is to the shaft. */
export const RIG = (() => { const [x, z] = spot(W.wheel.t, W.wheel.r), a = W.x - x, b = W.shaft.z - z, reach = Math.hypot(a, b); return { x, z, u: [a / reach, b / reach] as P2, n: [-b / reach, a / reach] as P2, reach, turn: Math.atan2(-b, a) }; })();
/** A place in that frame, and the other way round. */
export const rigged = (x: number, z: number): P2 => { const a = x - RIG.x, b = z - RIG.z; return [a * RIG.u[0] + b * RIG.u[1], a * RIG.n[0] + b * RIG.n[1]]; };
export const unrigged = (l: number, s: number): P2 => [RIG.x + RIG.u[0] * l + RIG.n[0] * s, RIG.z + RIG.u[1] * l + RIG.n[1] * s];
/** Where a rope leaves the great wheel and where it meets one of the two others: over the top for the first, from below for the second. Then the angle at which it does. */
export function tangent(k: number): { from: P2; to: P2; turn: number; at: P2 } {
  const { y, rope: r0 } = W.wheel, r1 = W.sheave, at: P2 = [RIG.reach - W.sheaves[k][0], W.sheaves[k][1]], dx = at[0], dy = at[1] - y, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx), f = k ? a - Math.acos((r0 - r1) / l) : a + Math.acos((r0 + r1) / l), s = k ? 1 : -1;
  return { from: [r0 * Math.cos(f), y + r0 * Math.sin(f)], to: [at[0] + s * r1 * Math.cos(f), at[1] + s * r1 * Math.sin(f)], turn: k ? f : f + Math.PI, at };
}
const LOWER = tangent(1);
/** How high the lower rope is over a place in the frame of the wheel. */
const ropeAt = (l: number) => LOWER.from[1] + ((l - LOWER.from[0]) / (LOWER.to[0] - LOWER.from[0])) * (LOWER.to[1] - LOWER.from[1]);

/** The driver's stand looks at the window of the shaft. */
export const STAND = (() => { const [x, z] = spot(W.stand.t, W.stand.r), a = W.x - x, b = 10.6 - z, l = Math.hypot(a, b); return { x, z, turn: Math.atan2(-a / l, -b / l) }; })();
const standing = (x: number, z: number): P2 => { const c = Math.cos(STAND.turn), s = Math.sin(STAND.turn); return [STAND.x + c * x + s * z, STAND.z - s * x + c * z]; };
const posts: P3[] = [[...spot(W.governor.t, W.governor.r), 0.31], [...standing(0, -0.12), 0.21], [...standing(0.46, -0.1), 0.24], [...standing(0.73, 0.28), 0.04], [...standing(-0.73, 0.28), 0.04]];
/** How far along a side of the outer wall something is, and how far before it. */
const before = (x: number, z: number, side: number): P2 => { const t = Math.atan2(-x, z) - side * D, r = Math.hypot(x, z); return [r * Math.sin(t), W.r1 - r * Math.cos(t)]; };
/** Whether something stands where someone would be who takes up so much room. */
export function engined(x: number, z: number, body: number): boolean {
  const [l, s] = rigged(x, z), R = W.rail;
  const side = l > R.bend ? R.out : Math.max(R.end, R.end + ((l - R.from) / (R.bend - R.from)) * (R.out - R.end));
  if (l > R.from - 0.03 - body && l < R.to + 0.05 + body && s < side + 0.03 + body * (l > R.bend || l < R.from ? 1 : 1.06) && (s > R.back - 0.03 - body || l > R.motor - 0.03 - body)) return true;
  if (l > 0 && l < RIG.reach && Math.abs(s) < 0.14 + body && ropeAt(l) < 1.95) return true;
  if (posts.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + body)) return true;
  if ([W.bench, W.seat, W.spare, { ...W.scale, x: 0, d: 0.12 }].some((q) => { const [u, v] = before(x, z, q.t); return v < q.d + body && Math.abs(u - q.x) < q.w / 2 + body; })) return true;
  return z < W.z + W.board.d + body && Math.abs(x - W.board.x) < W.board.w / 2 + 0.12 + body;
}
/** Whether a place is in the machine room, or in the door that leads to it. */
export function inWorks(x: number, z: number, body = 0): boolean {
  if (x > W.x - body || z < W.z + body) return false; const r = Math.hypot(x, z); if (r < W.r0 + body) return false;
  const side = Math.round(Math.atan2(-x, z) / D / 15) * 15; if (before(x, z, side)[1] > body) return true;
  const [u, v] = before(x, z, W.door.t); return Math.abs(u) < W.door.w / 2 - (body && body - 0.06) && v > W.r1 - W.door.outer - (body && 0.55);
}

/** Lamps: angle, distance and height; how far they reach and how strong they are. */
export const WORKS_GLOBES: P3[] = [[31, 11.7, 3.6], [53, 11.9, 3.7], [61, 12.25, 3.75], [76, 11.4, 3.6], [74, 9.9, 3.6], [47, 9.6, 3.75]];
export const WORKS_LAMPS = WORKS_GLOBES.map(([t, r, y]) => { const [x, z] = spot(t, r); return { x, y, z, range: 9, power: 2.3 }; });

// ---- The machine ----

/** How far a floor of the stacks is below the library. A visitor who goes down has as far to go. */
export const depthOf = (floor: number) => THROAT - 1 + floor * LEVEL;
export const FLOORS = 300, SUN_ROOM = -5.9, LOWEST = depthOf(FLOORS - 1);
/** What is written on the telegraph, and how deep each of its places is. */
export const STOPS: { sign: string; name: string; depth: number }[] = [
  { sign: "SUN ROOM", name: "the sun room", depth: SUN_ROOM }, { sign: "LIBRARY", name: "the library", depth: 0 },
  ...[1, 50, 100, 150, 200, 250, 300].map((f) => ({ sign: f === 1 ? "FLOOR 1" : String(f), name: `floor ${f} of the Closed Stacks`, depth: depthOf(f - 1) })),
];
/** The angle of a place on the dial, from the top and clockwise. */
export const dialled = (k: number) => (-0.75 + (k * 1.5) / (STOPS.length - 1)) * Math.PI;
/** Which place of the dial lies at an angle, or -1 where nothing is written. */
export const pointedAt = (a: number) => { const k = Math.round(((a / Math.PI + 0.75) / 1.5) * (STOPS.length - 1)); return k >= 0 && k < STOPS.length ? k : -1; };
/** Where the hand of the dial stands for a depth: evenly between the places above and below. */
export function shown(depth: number) { const d = Math.max(SUN_ROOM, Math.min(LOWEST, depth)); let k = 1; while (k < STOPS.length - 1 && STOPS[k].depth < d) k++; const a = STOPS[k - 1].depth, b = STOPS[k].depth; return dialled(k - 1 + (d - a) / (b - a)); }
/** How far the balls of the governor swing out at a speed, from the upright. */
export const swung = (speed: number) => (20 + 40 * Math.min(1, Math.abs(speed) / 8.4) ** 1.3) * D;
/** How long a journey takes. Between the library and the sun room it goes slowly. */
export const journey = (from: number, to: number) => (Math.abs(to - from) < 6.2 ? 4.6 : lasts(Math.abs(to - from)));
export const gone = (from: number, to: number, seconds: number) => from + Math.sign(to - from) * progress(seconds, Math.abs(to - from));
/** The same in words. */
export const minutes = (s: number) => (s < 45 ? `about ${Math.max(5, Math.round(s / 5) * 5)} seconds` : s < 75 ? "about a minute" : s < 105 ? "about a minute and a half" : "nearly two minutes");
