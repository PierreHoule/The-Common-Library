// Ways that carry whoever is on them: up and down the stairs, and back to the start. And how far one bends down to read a low shelf.
// Plain arithmetic, tested without a browser.

import { abroad, END as LAST_, FRONT, heading, level, LEVEL, resting, SPIRAL, START as FIRST, towards, TOWER, within, type Aisle } from "./deep.ts";
import { CASE, EYE, FACETS, byLanding, GALLERY, isArch, LANDING, NEWEL, STAIR, STAIR_X, STAIR_Z, STEP } from "./plan.ts";
import { STARWELL } from "./observatoryplan.ts";
import { DECK, inTurret, TURRET, TURRETS } from "./ring.ts";
import { landing, route, stairway, type Point } from "./route.ts";
import { trek } from "./trek.ts";

const TAU = Math.PI * 2, wrap = (a: number) => ((a % TAU) + TAU) % TAU;
/** An angle between a half turn to the left and a half turn to the right. */
export const swing = (a: number) => wrap(a + Math.PI) - Math.PI;
/** Set while the visitor is in the Closed Stacks. */
export const under = { plan: null as Aisle[][] | null };

// ---- A way, measured out ----

const GAP = 0.05;
/** A way with its corners rounded, as places at even distances, and which way one looks at each. */
export class Way {
  p: Point[] = []; turn: number[] = []; long: number;
  constructor(points: Point[]) {
    const q = points.filter((p, k) => !k || Math.hypot(p[0] - points[k - 1][0], p[1] - points[k - 1][1], p[2] - points[k - 1][2]) > 1e-3), even: Point[] = [q[0]];
    let next = GAP, gone = 0;
    for (let k = 1; k < q.length; k++) {
      const [a, b] = [q[k - 1], q[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      for (; next <= gone + l; next += GAP) { const t = (next - gone) / l; even.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
      gone += l;
    }
    if (q.length > 1) even.push(q[q.length - 1]);
    const n = even.length, reach = (k: number, most: number) => Math.min(most, k, n - 1 - k);
    this.p = even.map((p, k) => { const w = reach(k, 4); if (!w) return p; const s = [0, 0, 0]; for (let j = -w; j <= w; j++) for (let i = 0; i < 3; i++) s[i] += even[k + j][i]; return s.map((v) => v / (2 * w + 1)) as Point; });
    let last = 0;
    for (let k = 0; k < n; k++) {
      const a = this.p[Math.max(0, k - 6)], b = this.p[Math.min(n - 1, k + 6)], dx = b[0] - a[0], dz = b[2] - a[2];
      if (Math.hypot(dx, dz) > 1e-4) { const g = Math.atan2(dx, -dz); last = k ? last + swing(g - last) : g; }
      this.turn.push(last);
    }
    this.long = (n - 1) * GAP;
  }
  private at(s: number) { const k = Math.max(0, Math.min(this.p.length - 1, s / GAP)), i = Math.min(Math.floor(k), Math.max(0, this.p.length - 2)); return [i, k - i, Math.min(i + 1, this.p.length - 1)] as const; }
  place(s: number): Point { const [i, t, j] = this.at(s), a = this.p[i], b = this.p[j]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  heading(s: number) { const [i, t, j] = this.at(s); return this.turn[i] + (this.turn[j] - this.turn[i]) * t; }
  /** How sharply it bends, in radians to a metre, and whether it climbs. */
  bend(s: number) { return Math.abs(this.heading(s + 0.15) - this.heading(s - 0.15)) / 0.3; }
  steep(s: number) { return Math.abs(this.place(s + 0.1)[1] - this.place(s - 0.1)[1]) > 0.02; }
  nearest([x, y, z]: Point) { let best = 0, d = Infinity; this.p.forEach((p, k) => { const e = (p[0] - x) ** 2 + ((p[1] - y) * 1.5) ** 2 + (p[2] - z) ** 2; if (e < d) { d = e; best = k; } }); return Math.min(this.long, best * GAP); }
}

// ---- The stairs ----

/** A stair as somebody uses it. Its way runs from the bottom to the top. `on` gives the next one, for whoever goes on round without stepping out. */
export interface Flight { way: Way; on(up: boolean): Flight | null }

/** The middle of the gap in the balustrade, seen from the middle of the room. */
const MOUTH = STAIR.angle + 0.073;
const FOOT = STAIR.angle - STAIR.steps * STAIR.turn, LAST = STAIR.steps * STAIR.turn;
const iron = (a: number, r: number, y: number): Point => [STAIR_X + Math.cos(FOOT + a) * r, y, STAIR_Z + Math.sin(FOOT + a) * r];
const rotunda = (d: number, off: number): Point => [Math.cos(MOUTH + off) * d, GALLERY, Math.sin(MOUTH + off) * d];
/** Over the landing, through the gap in the balustrade, and off along the gallery. */
const TURN: Point[] = [rotunda(7.04, 0.03), rotunda(7.1, 0.08), rotunda(7.12, 0.15)], HEAD: Point[] = [...landing, ...TURN];
const SPINDLE: Point[] = (() => { const out: Point[] = [], from = -STAIR.turn / 2, to = LAST; for (let k = 0; k <= 60; k++) { const a = from + ((to - from) * k) / 60; out.push(iron(a, 0.56, Math.min(LANDING.y, (a / STAIR.turn + 0.5) * STAIR.rise))); } return out; })();
const IRON: Flight = { way: new Way([stairway[0], iron(-0.42, 0.92, 0), ...SPINDLE, ...HEAD]), on: () => null };

/** The winding stairs of stone: in the four turrets, and in the tower of the observatory. `base` is the height of the floor they start from, and `deck` how far they climb. `doors` are the ways in at the bottom and `upper` those at the top, as angles. */
const WELLS = [...TURRETS.map(({ a, x, z }) => ({ ...TURRET, a, x, z, base: 0, deck: DECK, doors: [TURRET.garden, TURRET.wing], upper: [TURRET.top] })), STARWELL], stepped = (t: { deck: number; climb: number }, a: number) => (t.deck * a) / t.climb;
/** A place in such a stair: by the angle from the side that looks outwards, and how far from its pole. */
const inside = (t: { a: number; x: number; z: number }, g: number, r: number, y: number): Point => [t.x + Math.cos(t.a + g) * r, y, t.z + Math.sin(t.a + g) * r];
/** Their ways, from before the first step up to the door at the top. */
const STONE: Flight[] = WELLS.map((t) => { const p: Point[] = [], w = t.walk; for (let k = 0; k <= 5; k++) p.push(inside(t, t.foot - 0.5 + k * 0.1, w, t.base)); const n = Math.round((t.climb * 110) / TURRET.climb); for (let k = 1; k <= n; k++) { const a = (t.climb * k) / n; p.push(inside(t, t.foot + a, w, t.base + Math.min(t.deck, stepped(t, a)))); } for (const r of [1.3, 1.7, 2.1, 2.6]) p.push(inside(t, t.top, r, t.base + t.deck)); return { way: new Way(p), on: () => null }; });
/** The winding stair somebody is in or before, if any. */
const near = (x: number, z: number) => { if (under.plan) return null; const S = STARWELL, far = Math.hypot(x - S.x, z - S.z); if (far < 5) return { t: WELLS[4], r: far, g: Math.atan2(z - S.z, x - S.x) - S.a, k: 4 }; const q = inTurret(x, z), k = TURRETS.indexOf(q.t); return q.r < 5 ? { t: WELLS[k], r: q.r, g: q.g, k } : null; };

/** Whether a place is on the stairs of a turret of the ring, whose walls tell something all the way up. */
export const storied = (x: number, z: number) => { const t = near(x, z); return !!t && t.r < t.t.outer; };

/** How far round the iron stair a place is from its foot, and how far from its pole. */
const about = (x: number, z: number) => ({ r: Math.hypot(x - STAIR_X, z - STAIR_Z), a: wrap(Math.atan2(z - STAIR_Z, x - STAIR_X) - FOOT) });

/** One flight in the stacks, from floor `low` up to the one above, at the corner that lies in direction `c`. `out`: whether it leads out to the gallery at its bottom and at its top. */
function turret(c: number, low: number, out: [boolean, boolean]): Flight {
  const cx = Math.cos(c), cz = Math.sin(c), y0 = 0 - low * LEVEL, way: Point[] = [], walk = [16.6, 17.1, 17.45], a0 = out[0] ? 0.32 : 0, a1 = TAU - (out[1] ? 0.32 : 0);
  if (out[0]) for (const d of walk) way.push([cx * d, y0, cz * d]);
  for (let k = 0; k <= 60; k++) { const a = a0 + ((a1 - a0) * k) / 60; way.push([cx * SPIRAL.at + Math.cos(c + Math.PI + a) * 0.6, y0 + (a / TAU) * LEVEL, cz * SPIRAL.at + Math.sin(c + Math.PI + a) * 0.6]); }
  if (out[1]) for (const d of [...walk].reverse()) way.push([cx * d, y0 + LEVEL, cz * d]);
  // Where there is no further floor, the stair leads out.
  return { way: new Way(way), on: (up) => (up ? (low - 1 > 0 ? turret(c, low - 1, [false, low - 2 <= 0]) : null) : low + 1 < under.plan!.length ? turret(c, low + 1, [low + 2 >= under.plan!.length, false]) : null) };
}
/** The corner stair nearest to a place, seen from the shaft: how far out one is on the line to it, how far to its right, and how far from its pole. */
function corner(x: number, z: number) {
  const w = towards(x, z), c = heading(w) + (Math.sign(within(w, x, z)[0] || 1) * Math.PI) / 6, cx = Math.cos(c), cz = Math.sin(c), dx = x - cx * SPIRAL.at, dz = z - cz * SPIRAL.at;
  return { c, cx, cz, out: x * cx + z * cz, right: -x * cz + z * cx, r: Math.hypot(dx, dz), a: wrap(Math.atan2(dz, dx) - c - Math.PI) };
}
type Look = { x: number; z: number };
/** Whoever turns to the left as they come in goes up, and whoever turns to the right goes down. Straight on is down, where most of the building is. */
function chooses(q: { cx: number; cz: number }, d: Look, floor: number) {
  if (floor === 0) return false; if (floor >= under.plan!.length - 1) return true;
  return (-d.x * q.cz + d.z * q.cx) / (Math.hypot(d.x, d.z) || 1) < -0.1;
}

/** On the first floor's landing one stands as on any floor. From there the steps are down to the right of the doorway. */
const rests = (q: { a: number; r: number }, y: number) => Math.abs(y) < 0.05 && q.a > 0.25 && resting(q.a, q.r);
/** How straight a direction leads from the landing to the first steps down, from -1 to 1. */
const steps = (q: { c: number; cx: number; cz: number }, x: number, z: number, d: Look) => { const a = q.c + Math.PI - 0.6, dx = q.cx * SPIRAL.at + Math.cos(a) * 0.6 - x, dz = q.cz * SPIRAL.at + Math.sin(a) * 0.6 - z; return (dx * d.x + dz * d.z) / (Math.hypot(dx, dz) * Math.hypot(d.x, d.z) || 1); };

/** Whether a place is on a stair itself, not on the floor before it. */
export function onStair([x, y, z]: Point) {
  if (under.plan) { const q = corner(x, z); return q.r < SPIRAL.outer - 0.1 && !rests(q, y); }
  const t = near(x, z); if (t) return t.r < t.t.inner && y - t.t.base > 0.015 && y - t.t.base < t.t.deck - 0.005;
  return y > 0.015 && y < GALLERY - 0.005 && about(x, z).r < 2.2;                                     // nothing else in the room lies between the two floors
}
/** The flight that somebody stands on. In the stacks two of them meet at each floor: `up` says which. */
export function flightAt(p: Point, up: boolean): Flight {
  if (!under.plan) { const t = near(p[0], p[2]); return t ? STONE[t.k] : IRON; }
  const q = corner(p[0], p[2]), high = (q.a / TAU) * LEVEL, last = under.plan.length - 1;
  let low = Math.round((high - p[1]) / LEVEL);
  // At the doorway itself, a little to one side or the other of the line where the floors meet.
  if (Math.abs(p[1] + level(p[1]) * LEVEL) < 0.2) { const f = level(p[1]); if (q.a < 0.55 || q.a > TAU - 0.55) low = up ? f : f + 1; }
  low = Math.max(1, Math.min(last, low));
  return turret(q.c, low, [low >= last, low - 1 <= 0]);
}

/**
 * Whether somebody who walks in the direction `go` and looks towards `look` means to use a stair, and which way. Nothing else is needed than to
 * walk at it: the way is then followed for them.
 */
export function enters(p: Point, go: Look, look: Look): { flight: Flight; up: boolean } | null {
  const [x, y, z] = p, l = Math.hypot(go.x, go.z); if (!l) return null;
  const to = (tx: number, tz: number) => { const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; return (dx * go.x + dz * go.z) / (d * l); };
  if (under.plan) {
    const f = level(y), q = corner(x, z); if (rests(q, y)) return steps(q, x, z, go) > 0.8 ? { up: false, flight: turret(q.c, 1, [under.plan.length <= 2, true]) } : null;
    if (Math.abs(y + f * LEVEL) > 0.05 || q.r < SPIRAL.outer - 0.1) return null;
    if (q.out < 16.35 || q.out > SPIRAL.at || Math.abs(q.right) > 0.5 || to(q.cx * SPIRAL.at, q.cz * SPIRAL.at) < 0.8) return null;
    // On the first floor, whoever makes for the left of the pole steps onto the landing.
    if (f === 0 && q.right + ((SPIRAL.at - 0.3 - q.out) * (go.z * q.cx - go.x * q.cz)) / (go.x * q.cx + go.z * q.cz) < -0.38) return null;
    const up = chooses(q, look, f); return { up, flight: up ? turret(q.c, f, [true, f - 1 <= 0]) : turret(q.c, f + 1, [f + 1 >= under.plan.length - 1, true]) };
  }
  const t = near(x, z);
  if (t) {
    const W = t.t, h = y - W.base, flight = STONE[t.k], aims = (g: number, r: number, most: number) => { const [a, , b] = inside(W, g, r, 0); return to(a, b) > most; }, along = W.foot + W.a;
    // The tower of the observatory has nothing but its stair: whoever walks in and does not turn round is on the way up.
    if (h > -0.42 && h < 0.42 && W.doors.length === 1 && t.r < W.inner - 0.12 && ((W.x - x) * go.x + (W.z - z) * go.z) / (t.r * l) > 0.25) return { flight, up: true };
    // Only from past the door to the wing, which is just before the first step: whoever comes from the garden may be on their way to it.
    if (h < 0.42) return t.r < W.inner && Math.abs(h) < 0.42 && Math.abs(swing(t.g - W.foot + 0.08)) < 0.48 && (-Math.sin(along) * go.x + Math.cos(along) * go.z) / l > 0.55 && aims(W.foot + 0.25, W.walk, 0.72) ? { flight, up: true } : null;
    return h > W.deck - 0.42 && t.r < 2.6 && t.r > 0.9 && Math.abs(swing(t.g - W.top)) * t.r < 0.5 && aims(W.top, 0.5, 0.8) ? { flight, up: false } : null;
  }
  if (y < 0.05) {
    const { r, a } = about(x, z), open = a > LAST - 0.02 || a < 0.5, [ex, , ez] = iron(0.05, 0.56, 0);
    return open && r < 1.6 && to(ex, ez) > 0.72 ? { flight: IRON, up: true } : null;
  }
  if (y < GALLERY - 0.05) return null;
  const c = Math.cos(MOUTH), s = Math.sin(MOUTH), out = x * c + z * s, across = -x * s + z * c;
  return out > 6.4 && out < 7.25 && Math.abs(across) < 0.6 && to(c * 6.2, s * 6.2) > 0.7 ? { flight: IRON, up: false } : null;
}
/** Whether they walk straight at the side of the iron stair, where there is no way on. */
export function pushes([x, y, z]: Point, go: Look) {
  if (under.plan || y > 0.05 || near(x, z)) return false; const { r, a } = about(x, z), l = Math.hypot(go.x, go.z) || 1;
  return a < LAST - 0.02 && a > 0.15 && r < STAIR.outer + 0.34 && ((STAIR_X - x) * go.x + (STAIR_Z - z) * go.z) / (r * l) > 0.88;
}
/** Leave the stair by the doorway one stands in. */
export function leaves([x, y, z]: Point, go: Look) {
  if (!under.plan || Math.abs(y + level(y) * LEVEL) > 0.24) return false;
  const q = corner(x, z), l = Math.hypot(go.x, go.z) || 1; return (q.a < 0.62 || q.a > TAU - 0.62) && -(q.cx * go.x + q.cz * go.z) / l > 0.64;
}

/** The whole way from a place, up or down a stair and out again, for whoever clicks it. */
export function wholeWay(p: Point, up: boolean): Way {
  const t = near(p[0], p[2]);
  if (t) {
    const pts = STONE[t.k].way.p; if (onStair(p)) { const at = Math.round(STONE[t.k].way.nearest(p) / GAP); return new Way([p, ...(up ? pts.slice(at + 3) : pts.slice(0, Math.max(1, at - 2)).reverse())]); }
    const way = up ? pts : [...pts].reverse(), first = trek(p, way[0]); return new Way([...(first ?? [p]), ...way.slice(3)]);
  }
  if (!under.plan) {
    if (onStair(p)) { const pts = IRON.way.p, near = Math.round(IRON.way.nearest(p) / GAP); return new Way([p, ...(up ? pts.slice(near + 3) : pts.slice(0, Math.max(1, near - 2)).reverse())]); }
    const turned = IRON.way.p.slice(3);
    // From wherever one is, round the furniture or along the gallery.
    if (up) { const { r, a } = about(p[0], p[2]), near = (a > LAST - 0.02 || a < 0.3) && r < 1.6; return new Way([...(near ? [p] : route(p, stairway[0])), ...(near ? IRON.way.p.filter((q) => q[1] > 0.02) : turned)]); }
    const top: Point = rotunda(7.12, 0), way = route(p, top); return new Way([...way.slice(0, -1), ...(way.length > 2 ? [] : [p]), rotunda(7.02, 0), ...SPINDLE.concat(landing).reverse(), iron(-0.42, 0.92, 0), stairway[0]]);
  }
  const q = corner(p[0], p[2]), f = level(p[1]);
  if (onStair(p)) { const fl = flightAt(p, up), low = Math.round(-fl.way.p[0][1] / LEVEL), pts = turret(q.c, low, [true, true]).way, near = Math.round(pts.nearest(p) / GAP); return new Way([p, ...(up ? pts.p.slice(near + 3) : pts.p.slice(0, Math.max(1, near - 2)).reverse())]); }
  const w = turret(q.c, up ? f : f + 1, [true, true]).way.p; return new Way([p, ...(up ? w : [...w].reverse()).filter((s) => Math.hypot(s[0] - q.cx * SPIRAL.at, s[2] - q.cz * SPIRAL.at) < Math.min(1.85, q.r - 0.1) || Math.abs(s[1] - p[1]) > 0.2)]);
}

/** What somebody points at, if it is a stair they can use from where they are, and whether that would take them up. */
export function pointed(p: Point, eye: Point, d: { x: number; y: number; z: number }): { up: boolean; far: number } | null {
  const flat = Math.hypot(d.x, d.z) || 1e-6;
  if (under.plan) {
    const q = corner(p[0], p[2]), f = level(p[1]);
    if (onStair(p)) {
      const y = Math.abs(p[1] + f * LEVEL) < 0.24; if (y && leaves(p, d)) return null;
      const w = flightAt(p, true).way, g = w.heading(w.nearest(p)); return { up: Math.sin(g) * d.x - Math.cos(g) * d.z > 0, far: 0.5 };
    }
    if (rests(q, p[1])) return d.y < 0.1 && steps(q, p[0], p[2], d) > 0.8 ? { up: false, far: 0.6 } : null;
    // Through its doorway.
    if (Math.abs(p[1] + f * LEVEL) > 0.05 || q.out > SPIRAL.at || q.r > 6) return null;
    const pace = d.x * q.cx + d.z * q.cz; if (pace < 0.2 * flat) return null;
    const t = Math.max(0, (17.35 - q.out) / pace), across = q.right + t * (-d.x * q.cz + d.z * q.cx), high = eye[1] + t * d.y - p[1];
    return Math.abs(across) < 0.58 && high > -0.05 && high < 2.4 ? { up: chooses(q, { x: q.cx * SPIRAL.at + -q.cz * (across * 1.6) - p[0] + d.x * 0.5, z: q.cz * SPIRAL.at + q.cx * (across * 1.6) - p[2] + d.z * 0.5 }, f), far: t } : null;
  }
  const tower = near(p[0], p[2]);
  if (tower) {
    // A step of the stair in a turret, wherever one sees it: from within, or through one of the doors.
    const T = tower.t, on = onStair(p), low = p[1] - T.base < T.deck - 0.4, doors = low ? T.doors : T.upper; let was = tower.r < T.inner;
    for (let t = 0.1; t < 7; t += 0.04) {
      const x = eye[0] + d.x * t, y = eye[1] + d.y * t - T.base, z = eye[2] + d.z * t, q = { r: Math.hypot(x - T.x, z - T.z), g: Math.atan2(z - T.z, x - T.x) - T.a };
      if (q.r > T.inner) { if (q.r < T.outer && !doors.some((g) => Math.abs(swing(q.g - g)) * q.r < 0.48)) return null; if (was && q.r > T.outer) return null; continue; }
      was = true; if (q.r < T.pole) return null;
      const from = wrap(q.g - T.foot); if ([from, from + TAU].some((a) => { const step = stepped(T, (Math.floor((a / T.climb) * T.steps) + 1) * (T.climb / T.steps)); return a < T.climb && y < step + 0.03 && y > step - 0.3; })) { if (!on) return { up: low, far: t }; const w = STONE[tower.k].way, g = w.heading(w.nearest(p)); return { up: Math.sin(g) * d.x - Math.cos(g) * d.z > 0, far: t }; }
      if (y < 0 || (y < T.deck && !low && from + TAU > T.climb && y > T.deck - 0.2)) return null;
    }
    return null;
  }
  const up = p[1] < GALLERY - 0.05, on = onStair(p);
  // The signs at either end.
  for (const [s, r] of [[NEWEL.sign, 0.32], [NEWEL.top, 0.3]] as const) { const v = [s[0] - eye[0], s[1] - eye[1], s[2] - eye[2]], t = v[0] * d.x + v[1] * d.y + v[2] * d.z; if (t > 0 && t < 9 && Math.hypot(v[0] - d.x * t, v[1] - d.y * t, v[2] - d.z * t) < r) return { up, far: t }; }
  const ox = eye[0] - STAIR_X, oz = eye[2] - STAIR_Z, b = (ox * d.x + oz * d.z) / flat, c = ox * ox + oz * oz - 0.95 ** 2, h = b * b - c; if (h < 0) return null;
  const from = Math.max(0, (-b - Math.sqrt(h)) / flat), to = Math.min(9, (-b + Math.sqrt(h)) / flat);
  for (let t = from; t < to; t += 0.03) {
    const x = eye[0] + d.x * t, y = eye[1] + d.y * t, z = eye[2] + d.z * t, { r, a } = about(x, z), step = (Math.floor(a / STAIR.turn) + 1) * STAIR.rise, [la, lb] = byLanding(x, z);
    if (r < 0.07 && y > 0 && y < 4.3 || (la > 0 && lb > 0 && Math.abs(y - LANDING.y) < 0.08 && (la / LANDING.wide) ** 2 + (lb / LANDING.deep) ** 2 < 1) || a < LAST && ((y < step + 0.06 && y > step - 0.16) || (r > 0.84 && y > step + 0.72 && y < step + 1.05))) {
      if (!on) return { up, far: t };
      const w = IRON.way, g = w.heading(w.nearest(p)); return { up: Math.sin(g) * d.x - Math.cos(g) * d.z > 0, far: t };
    }
  }
  return null;
}

// ---- Back to the lift, on foot ----

/** From anywhere on a floor of the stacks to the landing before the lift. */
export function toLift(p: Point): Point[] {
  const out: Point[] = [p]; let [x, y, z] = p;
  if (onStair(p)) { const q = corner(x, z), up = q.a > Math.PI, w = wholeWay(p, up); out.push(...w.p.slice(1)); [x, y, z] = w.p[w.p.length - 1]; }
  const f = level(y), flat = 0 - f * LEVEL, w = towards(x, z), [u, v] = within(w, x, z), put = (wing: number, a: number, b: number) => { const [i, j] = abroad(wing, a, b); out.push([i, flat, j]); }, crossed = (k: number) => (k - (f % 3) + 6) % 3 === 0;
  if (Math.hypot(x, z) < TOWER.landing + 0.2) return [p];
  if (v < 13.4) { put(w, 0, 2.15); return out; }
  let side = u;
  if (v > 14.7 && Math.abs(u) < FRONT) { side = Math.sign(u || 1) * Math.max(3.3, Math.min(3.8, Math.abs(u))); if (side !== u) put(w, side, v); put(w, side, 14.3); }
  if (!crossed(w)) {
    const way = side >= 0 ? 1 : -1, next = (w + way + 6) % 6, turn = crossed(next) ? way : -way, there = (w + turn + 6) % 6;       // of its two neighbours one at least has a bridge
    const c = heading(w) + (turn * Math.PI) / 6; out.push([Math.cos(c) * 16.45, flat, Math.sin(c) * 16.45]);
    if (crossed(there)) { put(there, 0, 14.2); put(there, 0, 2.15); } else { const c2 = heading(there) + (turn * Math.PI) / 6, last = (there + turn + 6) % 6; out.push([Math.cos(c2) * 16.45, flat, Math.sin(c2) * 16.45]); put(last, 0, 14.2); put(last, 0, 2.15); }
  } else { put(w, 0, 14.2); put(w, 0, 2.15); }
  return out;
}

/** On one floor of the stacks, from anywhere on it to a place in an aisle: `u` across it and `v` outwards. The second answer is how far along the way the aisle itself begins. */
export function toShelf(p: Point, wing: number, u: number, v: number): [Point[], number] {
  const out: Point[] = [p], f = level(p[1]), flat = 0 - f * LEVEL, put = (w: number, a: number, b: number) => { const [x, z] = abroad(w, a, b); out.push([x, flat, z]); }, side = Math.sign(u) * 3.5, long = () => out.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - out[k - 1][0], q[2] - out[k - 1][2]) : 0), 0);
  let [x, , z] = p, w = towards(x, z), [a, b] = within(w, x, z);
  if (Math.hypot(x, z) < 13.4) {                         // from the lift, by the nearest of its bridges
    const c = [0, 1, 2, 3, 4, 5].filter((k) => (k - (f % 3) + 6) % 3 === 0), away = (k: number) => Math.min((k - wing + 6) % 6, (wing - k + 6) % 6); w = c.reduce((m, k) => (away(k) < away(m) ? k : m)); if (Math.hypot(x, z) < TOWER.landing) out.push([0, flat, 0]); put(w, 0, 2.15); put(w, 0, 14.2); [a, b] = [0, 14.2];
  }
  if (!(w === wing && b > 16 && a * u > 0)) {
    if (b > 14.7 && Math.abs(a) < FRONT) { const s = Math.sign(a || 1) * 3.5; put(w, s, b); put(w, s, 14.3); }
    const turn = (wing - w + 6) % 6 > 3 ? -1 : 1; for (; w !== wing; w = (w + turn + 6) % 6) { const c = heading(w) + (turn * Math.PI) / 6; out.push([Math.cos(c) * 16.45, flat, Math.sin(c) * 16.45]); }
    put(wing, side, 14.3); put(wing, side, FIRST + 0.4);
  }
  const from = long(); if (Math.abs(u - side) > 0.05) put(wing, side, Math.max(FIRST + 0.5, v - 1.2)); put(wing, u, v); return [out, from];
}

// ---- Bending down to a low shelf ----

/** The bookcase before somebody who looks in the direction `yaw`: how far along that direction its front is, how far straight across, and which way it faces. */
export function caseBefore([x, y, z]: Point, yaw: number, reach = 1.3): { far: number; near: number; nx: number; nz: number } | null {
  const dx = Math.sin(yaw), dz = -Math.cos(yaw);
  if (under.plan) {
    const f = level(y), w = towards(x, z), a = under.plan[f]?.[w]; if (!a || Math.abs(y + f * LEVEL) > 0.05) return null;
    const [u, v] = within(w, x, z), g = heading(w), s = -Math.sin(g) * dx + Math.cos(g) * dz, side = Math.sign(s), on = Math.abs(s), near = FRONT - side * u, end = LAST_; if (on < 0.5 || near > reach || near < 0.1) return null;
    const far = near / on, at = v + (Math.cos(g) * dx + Math.sin(g) * dz) * far; return at > FIRST && at < end ? { far, near, nx: -Math.sin(g) * side, nz: Math.cos(g) * side } : null;
  }
  if (Math.abs(y) > 0.02 && Math.abs(y - GALLERY) > 0.02) return null;
  for (let k = 0; k < FACETS; k++) {
    if (isArch(k)) continue;
    const g = (k + 0.5) * STEP, nx = Math.cos(g), nz = Math.sin(g), on = dx * nx + dz * nz, near = CASE - (x * nx + z * nz); if (on < 0.5 || near > reach || near < 0.1) continue;
    const far = near / on; if (Math.abs(-(x + dx * far) * nz + (z + dz * far) * nx) < CASE * Math.tan(STEP / 2)) return { far, near, nx, nz };
  }
  return null;
}
/** How high the eyes should be, above the floor, to look at something so high: a little above a low shelf, so that the one below it is still seen from no more than some twenty degrees, and never on the floor. */
export function eyesFor(high: number) {
  const t = Math.max(0, Math.min(1, (1.4 - high) / 0.6)), k = t * t * (3 - 2 * t);
  return EYE + (Math.max(0.62, high + 0.15) - EYE) * k;
}
