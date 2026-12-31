// Ways through the room: on foot for "Guide me", and through the air for "Take me there". Plain arithmetic, tested without a browser.

import { CASE, EYE, GALLERY, LANDING, onLanding, STAIR, STAIR_X, STAIR_Z } from "./plan.ts";
import { inHall } from "./sortingplan.ts";
import { floor } from "./walk.ts";

export type Point = [number, number, number];
/** The grid covers the Rotunda and the Sorting Hall: `at` and `down` are the places of its columns and rows. */
const CELL = 0.16, SIDE = 239, ROWS = 230, SIZE = SIDE * ROWS, LEFT = -(SIDE - 1) / 2 * CELL, TOP = -7.68, TAU = Math.PI * 2, WALK = 7.12;
const at = (i: number) => LEFT + i * CELL, down_ = (j: number) => TOP + j * CELL;
const cell = (v: number, from: number, most: number) => Math.max(0, Math.min(most - 1, Math.round((v - from) / CELL)));
let open: Uint8Array | null = null;
/** Somebody to go round, if there is one. */
let round_: { x: number; z: number; r: number } | null = null;
const shy = (x: number, z: number) => round_ !== null && Math.hypot(x - round_.x, z - round_.z) < round_.r;
/** Open floor, and not so near the stair that a visitor passing by would find themselves on its first step. */
const free = (x: number, z: number) => (Math.hypot(x, z) < 13.2 || inHall(x, z)) && floor(x, z, 0) === 0 && Math.hypot(x - STAIR_X, z - STAIR_Z) > STAIR.outer + 0.3;
function ground() {
  if (!open) { open = new Uint8Array(SIZE); for (let j = 0; j < ROWS; j++) for (let i = 0; i < SIDE; i++) if (free(at(i), down_(j))) open[j * SIDE + i] = 1; }
  return open;
}
const clear = (a: Point, b: Point) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.05); for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / Math.max(1, n), z = a[2] + ((b[2] - a[2]) * k) / Math.max(1, n); if (!free(x, z) || shy(x, z)) return false; } return true; };

/** Across the ground floor, round the furniture. */
function across(from: Point, to: Point): Point[] {
  if (clear(from, to)) return [from, to];
  const map = round_ ? ground().map((v, k) => (v && !shy(at(k % SIDE), down_(Math.floor(k / SIDE))) ? 1 : 0)) : ground(), near = (p: Point) => {              // the closest open cell
    let best = -1, d = Infinity;
    const ci = cell(p[0], LEFT, SIDE), cj = cell(p[2], TOP, ROWS);
    for (let j = Math.max(0, cj - 5); j <= Math.min(ROWS - 1, cj + 5); j++) for (let i = Math.max(0, ci - 5); i <= Math.min(SIDE - 1, ci + 5); i++) { const e = (at(i) - p[0]) ** 2 + (down_(j) - p[2]) ** 2; if (map[j * SIDE + i] && e < d) { d = e; best = j * SIDE + i; } }
    return best;
  };
  const start = near(from), end = near(to);
  if (start < 0 || end < 0) return [from, to];
  const cost = new Float32Array(SIZE).fill(Infinity), back = new Int32Array(SIZE).fill(-1), done = new Uint8Array(SIZE), queue = [start], guess = new Float32Array(SIZE);
  const left = (k: number) => Math.hypot((k % SIDE) - (end % SIDE), Math.floor(k / SIDE) - Math.floor(end / SIDE));
  cost[start] = 0; guess[start] = left(start);
  while (queue.length) {
    let b = 0;
    for (let k = 1; k < queue.length; k++) if (guess[queue[k]] < guess[queue[b]]) b = k;
    const k = queue.splice(b, 1)[0];
    if (done[k]) continue;
    if (k === end) break;
    done[k] = 1;
    const i = k % SIDE, j = Math.floor(k / SIDE);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const I = i + di, J = j + dj, n = J * SIDE + I;
      if ((!di && !dj) || I < 0 || J < 0 || I >= SIDE || J >= ROWS || !map[n] || done[n] || !map[j * SIDE + I] || !map[J * SIDE + i]) continue;
      const c = cost[k] + Math.hypot(di, dj);
      if (c < cost[n]) { cost[n] = c; back[n] = k; guess[n] = c + left(n); queue.push(n); }
    }
  }
  const cells: Point[] = [];
  for (let k = end; k >= 0; k = back[k]) cells.push([at(k % SIDE), 0, down_(Math.floor(k / SIDE))]);
  const all = [from, ...cells.reverse(), to], out = [from];
  for (let k = 0; k < all.length - 1;) { let j = all.length - 1; while (j > k + 1 && !clear(all[k], all[j])) j--; out.push(all[j]); k = j; }
  return out;
}
/** Over the landing and up through the gap: where one steps, from the last step to the gallery. */
export const landing: Point[] = ([[0.22, 0.32, 0], [0.42, 0.2, 0], [LANDING.mid, 0.04, 0], [LANDING.mid, -0.1, 1], [LANDING.mid, -0.35, 1]] as const).map(([a, b, up]) => { const [x, z] = onLanding(a, b); return [x, up ? GALLERY : LANDING.y, z]; });
/** Up the iron stair, from the floor before it to the gallery. */
export const stairway: Point[] = (() => {
  const foot = STAIR.angle - STAIR.steps * STAIR.turn, out: Point[] = [], r = 0.56, top = STAIR.steps * STAIR.turn;
  out.push([STAIR_X + Math.cos(foot - 0.62) * 1.32, 0, STAIR_Z + Math.sin(foot - 0.62) * 1.32]);
  for (let a = -0.12; a <= top; a += STAIR.turn / 2) out.push([STAIR_X + Math.cos(foot + a) * r, Math.max(0, Math.min(LANDING.y, (a / STAIR.turn + 0.5) * STAIR.rise)), STAIR_Z + Math.sin(foot + a) * r]);
  out.push(...landing, [Math.cos(STAIR.angle + 0.07) * WALK, GALLERY, Math.sin(STAIR.angle + 0.07) * WALK]);
  return out;
})();
/** Along the gallery, the shorter way round, or the other way if somebody is standing in it. */
function round(from: Point, to: Point): Point[] {
  const a = Math.atan2(from[2], from[0]);
  let turn = ((((Math.atan2(to[2], to[0]) - a) % TAU) + TAU * 1.5) % TAU) - Math.PI;
  if (round_) { const met = ((((Math.atan2(round_.z, round_.x) - a) * Math.sign(turn)) % TAU) + TAU) % TAU; if (met < Math.abs(turn)) turn -= Math.sign(turn) * TAU; }
  const n = Math.max(1, Math.ceil(Math.abs(turn) / 0.07));
  return [from, ...Array.from({ length: n - 1 }, (_, k): Point => { const g = a + (turn * (k + 1)) / n; return [Math.cos(g) * WALK, GALLERY, Math.sin(g) * WALK]; }), to];
}
/** The way on foot from one place to another. */
export function route(from: Point, to: Point): Point[] {
  const up = from[1] > GALLERY / 2, down = to[1] > GALLERY / 2;
  if (!up && !down) {
    if (from[1] < 0.05) return across(from, to);
    return [...descend(from), ...across(stairway[0], to)];                                // from the stair itself
  }
  if (up && down) return from[1] < GALLERY - 0.05 ? [...climb(from), ...round(stairway[stairway.length - 1], to)] : round(from, to);
  if (down) return [...(from[1] < 0.05 ? across(from, stairway[0]) : []), ...(from[1] < 0.05 ? stairway.slice(1) : climb(from)), ...round(stairway[stairway.length - 1], to).slice(1)];
  return [...(from[1] < GALLERY - 0.05 ? descend(from) : [...round(from, stairway[stairway.length - 1]), ...stairway.slice(1, -1).reverse()]), ...across(stairway[0], to)];
}
const climb = (p: Point) => [p, ...stairway.filter((s) => s[1] > p[1] + 0.1)];
const descend = (p: Point) => [p, ...stairway.filter((s) => s[1] < p[1] - 0.1 && s !== stairway[0]).reverse()];

/** The same, going round somebody. */
export function detour(from: Point, to: Point, who: { x: number; z: number; r: number }) { round_ = who; try { return route(from, to); } finally { round_ = null; } }

/** Points at even distances along a way. */
export function spaced(way: Point[], gap: number, first = gap): Point[] {
  const out: Point[] = [];
  let next = first, gone = 0;
  for (let k = 1; k < way.length; k++) {
    const [a, b] = [way[k - 1], way[k]], long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (; next <= gone + long && long > 0; next += gap) { const t = (next - gone) / long; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
    gone += long;
  }
  return out;
}

/** Where to stand to look at something on a shelf: straight in front if there is room. */
export function before(x: number, y: number, z: number, facet: number, level: number): Point {
  const g = facet, c = Math.cos(g), s = Math.sin(g), across = -x * s + z * c, feet = level ? GALLERY : 0, low = y - feet < 1.05;
  for (const off of low ? [0.95, 0.85, 0.75, 0.65, 0.55] : [0.72, 0.64, 0.56, 0.5, 0.85]) for (const k of [1, 0.75, 0.5, 0.2]) {
    const d = CASE - off, px = c * d - s * across * k, pz = s * d + c * across * k;
    if (floor(px, pz, feet) === feet) return [px, feet, pz];
  }
  return [c * 7.1, feet, s * 7.1];
}

/**
 * Where the eyes go on "Take me there". On one floor, along the way on foot. Between floors, or far round the
 * gallery, out over the middle of the room, which turns the view less than the stair would.
 */
export function flight(from: Point, to: Point): Point[] {
  // To and from the wing there is only the passage, so a flight from the gallery first comes down before it.
  const gate: Point = [0, 0, 6.6], inWing = (p: Point) => inHall(p[0], p[2]), passage = (p: Point) => p[2] > 8 && !inWing(p);
  if (inWing(from) !== inWing(to)) {
    const through = (p: Point[]) => p.flatMap((q, k): Point[] => (k && inWing(p[k - 1]) !== inWing(q) ? [...(inWing(q) ? [11.4, 13, 14.2] : [14.2, 13, 11.4]).map((z): Point => [0, EYE, z]), q] : [q]));
    const walk = (a: Point, b: Point) => through(route(a, b).map((p): Point => [p[0], p[1] + EYE, p[2]]));
    return inWing(from) ? (to[1] > 1 ? [...walk(from, gate), ...flight(gate, to).slice(1)] : walk(from, to)) : from[1] > 1 ? [...flight(from, gate), ...walk(gate, to).slice(1)] : walk(from, to);
  }
  if (from[1] > 1 && passage(to)) return [...flight(from, gate), ...flight(gate, to).slice(1)];              // to the lift, which is in the passage
  if (to[1] > 1 && passage(from)) return [...flight(from, gate), ...flight(gate, to).slice(1)];
  const lift = (p: Point): Point => [p[0], p[1] + EYE, p[2]], polar = (p: Point) => [Math.hypot(p[0], p[2]), Math.atan2(p[2], p[0])] as const;
  const [r0, a0] = polar(from), [r1, a1] = polar(to), turn = Math.abs(((((a1 - a0) % TAU) + TAU * 1.5) % TAU) - Math.PI);
  if (from[1] < 1 && to[1] < 1) return route(from, to).map(lift);
  if (from[1] > 2 && to[1] > 2 && turn < 0.8) return route(from, to).map(lift);
  const inner = 4.3, over = GALLERY + EYE + 0.05, out = [lift(from)];
  if (r0 > inner + 0.5) out.push([Math.cos(a0) * inner, from[1] > 1 ? over : 2.1, Math.sin(a0) * inner]);
  if (from[1] < 1 && to[1] > 1) { const m = turn < 0.6 ? a1 : a0 + (((((a1 - a0) % TAU) + TAU * 1.5) % TAU) - Math.PI) * 0.6; out.push([Math.cos(m) * inner * 0.9, over - 0.4, Math.sin(m) * inner * 0.9]); }
  if (r1 > inner + 0.5) out.push([Math.cos(a1) * inner, to[1] > 1 ? over : 2.1, Math.sin(a1) * inner]);
  return [...out, lift(to)];
}
