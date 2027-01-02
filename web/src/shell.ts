// The outside of the library: the walls of the ring, its bays, turrets and portico, the terrace, the Rotunda's drum, attic and
// outer dome, and the sun room. Pure geometry, so it also runs offline. The insides of the wings are in wings.ts.

import { CatmullRomCurve3, Matrix4, Path, Shape, ShapeGeometry, ExtrudeGeometry, Vector3 } from "three";
import { dice, frame, Part, stands, type Finish } from "./build.ts";
import { LIFT, STEP } from "./plan.ts";
import { archivolt, archPath, move } from "./room.ts";
import { BAYS, BEDS, CEILING, DECK, DESKS, DRUM, EAVE, FLOODS, GLASS, IN, LIGHTS, OUT, PALM, PALMS, PORTICO, REACH, RISE, ROOFLIGHTS, swing, THICK, TURRET, TURRETS, WINDOW, WINGS } from "./ring.ts";

const PI = Math.PI, TAU = PI * 2, D = PI / 180, I = new Matrix4();
export type V2 = [number, number];
export type V3 = [number, number, number];
export type Kit = Record<string, Part>;
/** A set of parts that makes each one when it is first asked for. */
export const kit = (): Kit => new Proxy({} as Kit, { get: (t, k: string) => (t[k] ??= new Part()) });
export const rotX = (a: number) => new Matrix4().makeRotationX(a), rotY = (a: number) => new Matrix4().makeRotationY(a), rotZ = (a: number) => new Matrix4().makeRotationZ(a);
/** A frame at an angle and a distance from the middle whose z looks outwards. */
export const outward = (a: number, d: number, y = 0) => frame(a + PI, -d, y);
/** A bulb of glass as a profile: a ball of radius `r` round the height `y`, drawn out into a neck that ends at `top`. */
export const bulb = (r: number, y: number, top: number): V2[] => Array.from({ length: 19 }, (_, k): V2 => { const a = (k / 18) * PI, c = -Math.cos(a); return [k === 18 ? 0 : Math.sin(a) * r * (c > 0 ? 1 - 0.3 * c * c : 1), y + (c > 0 ? c * (top - y) : c * r)]; });
export const polar = (a: number, r: number): V2 => [Math.cos(a) * r, Math.sin(a) * r];

export interface Hole { w: number; sill: number; spring: number; x?: number }
const cut = (more: Finish = {}): Finish => ({ extra: [1, 0], bevel: 0.02, ...more });

/** The frame of a flat wall between two places on the plan. Its z looks to the left of whoever walks from the first to the second. */
export function between(a: V2, b: V2): { m: Matrix4; w: number } {
  const dx = b[0] - a[0], dz = b[1] - a[1], w = Math.hypot(dx, dz), x = [dx / w, dz / w], m = new Matrix4().set(x[0], 0, -x[1], (a[0] + b[0]) / 2, 0, 1, 0, 0, x[1], 0, x[0], (a[1] + b[1]) / 2, 0, 0, 0, 1);
  return { m, w };
}
export const outline = (w: number, y0: number, y1: number, holes: Hole[]) => {
  const s = new Shape(); s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y1); s.lineTo(-w / 2, y1); s.lineTo(-w / 2, y0);
  for (const h of holes) { const p = new Path(archPath(h.w, h.sill, h.spring, new Path()).getPoints(16).map((v) => v.setX(v.x + (h.x ?? 0)))); s.holes.push(p); }
  return s;
};
/** One face of a wall with openings, looking along z. */
export function face(P: Part, m: Matrix4, w: number, y0: number, y1: number, holes: Hole[], f: Finish = {}) { P.add(new ShapeGeometry(outline(w, y0, y1, holes), 16), m, f); }
/** The sides of an opening, from one depth to another. The sill of a doorway lies a little under the floors that meet there, or they would flicker. */
export function reveal(P: Part, m: Matrix4, h: Hole, z0: number, z1: number, f: Finish = {}) {
  const p = archPath(h.w, h.sill || -0.004, h.spring, new Path()).getPoints(16); p.push(p[0]);
  for (let k = 1; k < p.length; k++) { const [a, b] = [p[k - 1], p[k]], x = h.x ?? 0, l = Math.hypot(b.x - a.x, b.y - a.y); if (l > 1e-4) P.poly([[a.x + x, a.y, z0], [b.x + x, b.y, z0], [b.x + x, b.y, z1], [a.x + x, a.y, z1]], [-(b.y - a.y) / l, (b.x - a.x) / l, 0], m, f); }
}
/** A pane that fills an opening. Across it u runs from 0 to 1, and v from the sill to the top. The first two numbers of each corner say which design it has. */
export function pane(P: Part, m: Matrix4, h: Hole, z: number, design = 0) {
  const g = new ShapeGeometry(archPath(h.w, h.sill, h.spring, new Shape()), 16), p = g.attributes.position, top = h.spring + h.w / 2, first = P.p.length / 3, n = new Vector3(0, 0, 1).transformDirection(m), v = new Vector3();
  for (let k = 0; k < p.count; k++) { v.set(p.getX(k) + (h.x ?? 0), p.getY(k), z).applyMatrix4(m); P.vertex([v.x, v.y, v.z], [n.x, n.y, n.z], [p.getX(k) / h.w + 0.5, (p.getY(k) - h.sill) / (top - h.sill)], { ao: design, seed: 0.5 }, [h.w, top - h.sill]); }
  for (const i of Array.from(g.index!.array)) P.i.push(first + i);
}
/** Stone tracery: upright bars that end in small arches, and a wheel in the head. */
/** Thin bars of iron that hold a window, and a rim round it. */
export function bars(P: Part, m: Matrix4, h: Hole, z: number, thin: boolean, colour: number, r: () => number) {
  const x = h.x ?? 0, R = h.w / 2, f = (): Finish => ({ seed: r(), extra: [colour, 0], bevel: 0.004 }), d = thin ? 0.02 : 0.028, at = thin ? [-0.35, 0.35] : [-0.383, 0.383]; for (const u of at) { const top = h.spring + Math.sqrt(R * R - u * u); P.box(x + u, (h.sill + top) / 2, z, d, top - h.sill, d * 1.5, m, f()); } for (const y of thin ? [1.6, 2.6, 3.7] : [2.3, 3.5]) P.box(x, y, z, h.w, d, d * 1.5, m, f());
  P.tube([[x - R, h.sill, z], [x - R, h.spring, z], ...Array.from({ length: 17 }, (_, k): V3 => { const a = PI - ((k + 1) / 18) * PI; return [x + Math.cos(a) * R, h.spring + Math.sin(a) * R, z]; }), [x + R, h.spring, z], [x + R, h.sill, z]], 0.022, 6, m, f()); P.box(x, h.sill + 0.015, z, h.w, 0.03, 0.05, m, f());
}
/** What holds a picture in glass: a stone rim, and three thin bars of iron that leave the faces free. */
export function saddle(stone: Part, iron: Part, m: Matrix4, h: Hole, z: number, r: () => number) {
  const R = h.w / 2 - 0.02; stone.tube([[-R, h.sill, z], [-R, h.spring, z], ...Array.from({ length: 23 }, (_, k): V3 => { const a = PI - ((k + 1) / 24) * PI; return [Math.cos(a) * R, h.spring + Math.sin(a) * R, z]; }), [R, h.spring, z], [R, h.sill, z]], 0.045, 7, m, cut({ seed: r() }));
  for (const y of [1.575, 2.28, 3.5]) iron.box(0, y, z, 2 * R, 0.014, 0.022, m, { seed: r(), extra: [1, 0], bevel: 0.003 });
}
export function tracery(P: Part, m: Matrix4, h: Hole, z: number, r: () => number) {
  const x = h.x ?? 0, n = h.w > 1.6 ? 3 : 2, step = h.w / n, low = h.sill, high = h.spring - 0.12, top = h.spring + h.w / 2, f = () => cut({ seed: r(), bevel: 0.014 }), bar = 0.075, deep = 0.15;
  for (let k = 1; k < n; k++) P.box(x - h.w / 2 + k * step, (low + high) / 2, z, bar, high - low, deep, m, f());
  for (let k = 0; k < n; k++) P.tube(Array.from({ length: 11 }, (_, j): V3 => { const a = PI - (j / 10) * PI; return [x - h.w / 2 + (k + 0.5) * step + (Math.cos(a) * step) / 2, high + Math.sin(a) * step * 0.52, z]; }), 0.034, 6, m, f());
  const cy = (high + step * 0.52 + top) / 2 + 0.03, R = (top - high - step * 0.52) / 2 - 0.03;
  if (R > 0.12) { P.tube(Array.from({ length: 28 }, (_, j): V3 => [x + Math.cos((j / 28) * TAU) * R, cy + Math.sin((j / 28) * TAU) * R, z]), 0.034, 6, m, f(), true); if (n > 2) for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + PI / 6; P.tube([[x + Math.cos(a) * R * 0.32, cy + Math.sin(a) * R * 0.32, z], [x + Math.cos(a) * R, cy + Math.sin(a) * R, z]], 0.02, 5, m, f()); } }
  for (let y = low + 0.62; y < high - 0.2; y += 0.62) P.box(x, y, z, h.w, 0.022, 0.03, m, { bevel: 0.004, extra: [1, 0] });
}
/** What frames an opening on the outside: a moulding, a keystone and a sill on brackets. */
/** The sill stones stand this much proud of the lining of the opening, or the two would lie in one plane and flicker. */
export const PROUD = 0.003;
function dressing(P: Part, m: Matrix4, h: Hole, r: () => number, broad = 0.2, key = true) {
  const q = m.clone().multiply(move(h.x ?? 0, 0, 0)), f = () => cut({ seed: r() });
  archivolt(P, h.w, h.sill, h.spring, broad, 0.07, q, f()); archivolt(P, h.w + broad * 1.5, h.sill, h.spring, broad * 0.32, 0.12, q, f());
  if (key) { P.box(0, h.spring + h.w / 2 + broad * 0.62, 0.09, 0.24, broad * 1.7, 0.2, q, f()); P.box(0, h.spring + h.w / 2 + broad * 1.45, 0.11, 0.32, 0.07, 0.24, q, f()); }
  P.box(0, h.sill - 0.07 + PROUD, 0.08, h.w + broad * 2 + 0.16, 0.14, 0.24, q, f()); for (const s of [-1, 1]) P.box(s * (h.w / 2 + broad * 0.5), h.sill - 0.24, 0.06, 0.16, 0.22, 0.14, q, f());
}

/** A profile of (distance, height) carried round a polygon whose corners lie at these angles. The visible side is to the left of its direction, seen from outside upwards. */
export function girdle(P: Part, profile: V2[], corners: number[], f: Finish = {}, inside = false) {
  let run = 0;
  for (let s = 1; s < profile.length; s++) {
    const [r0, y0] = profile[s - 1], [r1, y1] = profile[s], len = Math.hypot(r1 - r0, y1 - y0); if (len < 1e-6) continue;
    for (let k = 1; k < corners.length; k++) {
      const a = corners[k - 1], b = corners[k], mid = (a + b) / 2, half = (b - a) / 2, on = Math.cos(half), sg = inside ? -1 : 1, nr = (sg * (y1 - y0)) / len, ny = (-sg * (r1 - r0) * on) / len, nl = Math.hypot(nr, ny), n: V3 = [(Math.cos(mid) * nr) / nl, ny / nl, (Math.sin(mid) * nr) / nl];
      const at = (r: number, y: number, g: number): V3 => [Math.cos(g) * r, y, Math.sin(g) * r], u0 = a * r0, u1 = b * r0;
      const v = [P.vertex(at(r0, y0, a), n, [u0, run], f), P.vertex(at(r0, y0, b), n, [u1, run], f), P.vertex(at(r1, y1, b), n, [u1, run + len], f), P.vertex(at(r1, y1, a), n, [u0, run + len], f)];
      if (inside) P.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); else P.i.push(v[0], v[2], v[1], v[0], v[3], v[2]);
    }
    run += len;
  }
}
/** A moulding along one side of a building with flat sides, seen from its middle: `m` looks out through that side, `tan` says how wide the side is for its distance, and `wall` how far off its wall is. It breaks off on either side of a doorway. */
function course(P: Part, m: Matrix4, profile: V2[], tan: number, wall: number, gap: V2 | null, f: Finish) {
  const runs: [(z: number) => number, (z: number) => number][] = gap ? [[(z) => -z * tan, () => gap[0]], [() => gap[1], (z) => z * tan]] : [[(z) => -z * tan, (z) => z * tan]];
  for (const [from, to] of runs) for (let k = 1; k < profile.length; k++) {
    const [z0, y0] = profile[k - 1], [z1, y1] = profile[k], l = Math.hypot(z1 - z0, y1 - y0); if (l < 1e-6 || to(wall) - from(wall) < 0.02) continue;
    P.poly([[from(z0), y0, z0], [to(z0), y0, z0], [to(z1), y1, z1], [from(z1), y1, z1]], [0, (z0 - z1) / l, (y1 - y0) / l], m, f);
    if (gap && y1 > y0) { const [x, n] = to(1) === gap[0] ? [gap[0], 1] : [gap[1], -1]; P.poly([[x, y0, wall], [x, y0, z0], [x, y1, z1], [x, y1, wall]], [n, 0, 0], m, f); }
  }
}
/** A flat floor or ceiling between two distances, as sectors. */
export function sector(P: Part, r0: number, r1: number, y: number, a0: number, a1: number, up: boolean, f: Finish = {}, n = Math.max(1, Math.ceil((a1 - a0) / (3 * D)))) {
  for (let k = 0; k < n; k++) { const a = a0 + ((a1 - a0) * k) / n, b = a0 + ((a1 - a0) * (k + 1)) / n, q = (g: number, r: number): V3 => [Math.cos(g) * r, y, Math.sin(g) * r]; P.poly([q(a, r0), q(b, r0), q(b, r1), q(a, r1)], [0, up ? 1 : -1, 0], I, f); }
}
/** The same where the ring reaches the turrets: it ends within their walls. What went on would lie across the stair inside them. */
export function rim(P: Part, r0: number, r1: number, y: number, a0: number, a1: number, up: boolean, f: Finish = {}) {
  const reach = REACH, wide = reach[4][0];
  const at = (g: number, r: number): V3 => [Math.cos(g) * r, y, Math.sin(g) * r], off = (a: number) => swing((a - PI / 4) * 4) / 4, n = Math.ceil((a1 - a0) / (3 * D)), stops = Array.from({ length: n + 1 }, (_, k) => a0 + ((a1 - a0) * k) / n).filter((a) => Math.abs(off(a)) > wide);
  for (let k = Math.floor((a0 - PI / 4) / (PI / 2)); k * (PI / 2) + PI / 4 < a1 + wide; k++) for (const [d] of reach) { const a = PI / 4 + (k * PI) / 2 + d; if (a > a0 - 1e-6 && a < a1 + 1e-6) stops.push(a); } stops.push(a0, a1);
  const line = [...new Set(stops.map((a) => +a.toFixed(6)))].sort((a, b) => a - b), far = (a: number) => { const d = off(a), next = reach.findIndex(([e]) => e > d + 1e-6), k = next < 0 ? 3 : Math.max(0, next - 1), [d0, u] = reach[k], [d1, v] = reach[k + 1]; return Math.min(r1, u + ((v - u) * (d - d0)) / (d1 - d0)); };
  for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], cut = Math.abs(off((a + b) / 2)) < wide; if (b - a > 1e-5) P.poly([at(a, r0), at(b, r0), at(b, cut ? far(b) : r1), at(a, cut ? far(a) : r1)], [0, up ? 1 : -1, 0], I, f); }
}
export const whole = (n: number, from = 0) => Array.from({ length: n + 1 }, (_, k) => from + (k / n) * TAU);
/** Where the outer wall of a wing ends, in degrees from its middle: within the wall of a turret. */
const ENDS = 40.7;
/** Corners of the outer wall, wing by wing. */
export const WALL_CORNERS = WINGS.map((w) => [-ENDS, -39, -29, -19, -9, 9, 19, 29, 39, ENDS].map((c) => w.angle + c * D));

/** A classical column with flutes: `h` high, `r` its radius at the foot. */
export function column(P: Part, m: Matrix4, r: number, h: number, seed: number, flutes = 20) {
  const f = cut({ seed }), base = r * 0.95, cap = r * 1.0;
  P.box(0, r * 0.16, 0, r * 2.7, r * 0.32, r * 2.7, m, { ...f, bevel: 0.015 });
  P.lathe([[r * 1.32, r * 0.32], [r * 1.38, r * 0.42], [r * 1.32, r * 0.54], [r * 1.12, r * 0.6], [r * 1.1, r * 0.68], [r * 1.2, r * 0.76], [r * 1.18, r * 0.86], [r * 1.02, base]], 28, m, f);
  // The shaft swells a little and draws in towards the top.
  const n = flutes * 4, rows = 7, first = P.p.length / 3, a = new Vector3();
  for (let j = 0; j <= rows; j++) { const t = j / rows, y = base + (h - base - cap) * t, R = r * (1 - 0.15 * t ** 1.7); for (let k = 0; k <= n; k++) { const g = (k / n) * TAU, q = (k % 4) / 4, dip = Math.sin(q * PI), d = R * (1 - 0.055 * dip), lean = Math.cos(q * PI) * 0.75 * (k % 4 === 0 ? 0 : 1), nx = Math.cos(g - lean), nz = Math.sin(g - lean); a.set(Math.cos(g) * d, y, Math.sin(g) * d).applyMatrix4(m); const N = new Vector3(nx, 0.02, nz).transformDirection(m); P.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], [y, g * r], { ...f, ao: 1 - 0.3 * dip }); } }
  for (let j = 0; j < rows; j++) for (let k = 0; k < n; k++) { const o = first + j * (n + 1) + k; P.i.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); }
  ionic(P, m, r, r * 0.85, h, f, flutes >= 20);
}
/**
 * An Ionic capital. A ring, a moulding carved with eggs, and before and behind it a band that rolls up into a spiral at either end; rolls drawn in
 * at the waist join the spirals at the sides, and a thin slab lies on top. `R`: the radius of the shaft under it. The spirals look along z.
 */
function ionic(P: Part, m: Matrix4, r: number, R: number, h: number, f: Finish, fine: boolean) {
  const at = 0.97 * r, big = 0.47 * r, mid = h - 0.17 * r - big, face_ = 0.97 * r, sunk = face_ - 0.05 * r, turns = fine ? 2.75 : 1.9, steps = Math.round(turns * (fine ? 18 : 8)), eye = 0.085 * r, far = (t: number) => big * (eye / big) ** (t / turns), side = fine ? 24 : 12, y = h - r;
  P.lathe([[R, y - 0.1 * r], [R, y - 0.05 * r], [R * 1.07, y - 0.03 * r], [R * 1.09, y + 0.005 * r], [R * 1.07, y + 0.04 * r], [R * 1.01, y + 0.06 * r], [R * 1.01, y + 0.12 * r], [R * 1.1, y + 0.2 * r], [R * 1.22, y + 0.33 * r], [R * 1.27, y + 0.45 * r], [R * 1.2, y + 0.52 * r]], side, m, f);
  // Eggs, each in its shell, and a dart between every two. Those behind the spirals are left out.
  if (fine) for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * TAU; if (Math.abs(Math.cos(a)) > 0.62) continue; const q = m.clone().multiply(move(Math.cos(a) * R * 1.13, y + 0.31 * r, Math.sin(a) * R * 1.13)).multiply(rotY(-a + PI / 2)).multiply(rotX(0.5)); P.lathe([[0, -0.13 * r], [0.045 * r, -0.1 * r], [0.078 * r, -0.02 * r], [0.082 * r, 0.05 * r], [0.06 * r, 0.11 * r], [0, 0.125 * r]], 9, q, f); const b = a + TAU / 48, e = m.clone().multiply(move(Math.cos(b) * R * 1.15, y + 0.3 * r, Math.sin(b) * R * 1.15)).multiply(rotY(-b + PI / 2)).multiply(rotX(0.5)); if (Math.abs(Math.cos(b)) < 0.6) P.box(0, 0, 0, 0.026 * r, 0.25 * r, 0.06 * r, e, { ...f, bevel: 0.01 * r }); }
  P.box(0, h - 0.315 * r, 0, 2 * at, 0.29 * r, 2 * sunk, m, { ...f, bevel: 0.001 });
  for (const s of [-1, 1]) {
    // The roll, with its ends, and a belt of three cords round its waist.
    const roll: V2[] = [[0, -sunk], [big * 0.97, -sunk], [big * 0.97, -sunk], [big, -sunk + 0.03 * r], [big * 0.97, -sunk + 0.09 * r]], waist = (t: number) => big * (0.6 + 0.37 * t ** 2); for (const t of [0.7, 0.45, 0.24]) roll.push([waist(t), -t * sunk]); for (const d of [0.09, 0, -0.09].slice(0, fine ? 3 : 0)) roll.push([big * 0.61, (-d - 0.045) * r], [big * 0.68, -d * r], [big * 0.61, (-d + 0.045) * r]); const back = roll.map(([a, z]): V2 => [a, -z]).reverse(); P.lathe([...roll, ...(fine ? back.slice(9) : back)], side, m.clone().multiply(move(s * at, mid, 0)).multiply(rotX(PI / 2)), f);
    // The band: from the middle along the top, and then round and round to the eye.
    for (const z of [-1, 1]) {
      const edge: [number, number, number, number, number][] = [[0, 0, 0, 1, 0]]; edge.length = 0; for (let k = 0; k <= steps; k++) { const t = (k / steps) * turns, a = PI / 2 - t * TAU; edge.push([at + Math.cos(a) * far(t), mid + Math.sin(a) * far(t), Math.cos(a), Math.sin(a), far(t)]); } edge.unshift([0, mid + big, 0, 1, big]); band(P, m, edge, s, z, sunk, 0.05 * r, big, f);
      const low: typeof edge = []; for (let k = 0; k <= 6; k++) { const u = k / 6; low.push([at * u, mid + far(1) - 0.05 * r * (1 - u * u), 0, 1, far(1)]); } band(P, m, low, s, z, sunk, 0.05 * r, big, f);
      P.lathe([[eye * 1.1, 0], [eye * 1.05, 0.045 * r], [eye * 0.6, 0.075 * r], [0, 0.085 * r]], fine ? 12 : 7, m.clone().multiply(move(s * at, mid, z * sunk)).multiply(rotX((z * PI) / 2)), f);
    }
  }
  P.box(0, h - 0.13 * r, 0, 2.3 * r, 0.09 * r, 2.3 * r, m, { ...f, bevel: 0.025 * r }); P.box(0, h - 0.045 * r, 0, 2.48 * r, 0.09 * r, 2.48 * r, m, { ...f, bevel: 0.012 * r });
}
/** A raised edge on the face of a capital. Each of its places has x, y, the way outwards, and how far it is from the eye: it grows thinner towards it. */
function band(P: Part, m: Matrix4, line: [number, number, number, number, number][], s: number, z: number, from: number, high: number, big: number, f: Finish) {
  const first = P.p.length / 3, a = new Vector3(), n = new Vector3(), cut_: [number, number, number, number][] = [[0, 0, 0.9, 0.3], [0.1, 1, 0.55, 0.83], [0.42, 1, -0.35, 0.93], [1, 0, -0.75, 0.66]];
  line.forEach(([x, y, c, d, far], k) => { const w = 0.3 * far * (0.55 + 0.45 * (far / big)), up = high * (0.45 + 0.55 * (far / big)); for (const [t, q, nr, nz] of cut_) { a.set(s * (x - c * w * t), y - d * w * t, z * (from + up * q)).applyMatrix4(m); n.set(s * c * nr, d * nr, z * nz).normalize().transformDirection(m); P.vertex([a.x, a.y, a.z], [n.x, n.y, n.z], [k * 0.05, t * w], f); } });
  for (let k = 0; k + 1 < line.length; k++) for (let j = 0; j < 3; j++) { const o = first + k * 4 + j; if (s * z > 0) P.i.push(o, o + 1, o + 4, o + 1, o + 5, o + 4); else P.i.push(o, o + 4, o + 1, o + 1, o + 4, o + 5); }
}
/** Turned balusters between two places, with a rail above. `where`: a list of the places they stand, for turned.ts. */
export const TURNED: V2[] = [[0.07, 0], [0.075, 0.05], [0.05, 0.08], [0.062, 0.12], [0.092, 0.24], [0.085, 0.32], [0.048, 0.47], [0.04, 0.53], [0.06, 0.56], [0.045, 0.59], [0.072, 0.63], [0.072, 0.67]];
function balusters(P: Part, a: V2, b: V2, y: number, r: () => number, where: number[]) {
  const { m, w } = between(a, b), q = m.clone().multiply(move(0, y, 0)), f = () => cut({ seed: r() }), n = Math.max(1, Math.round(w / 0.3));
  P.box(0, 0.09, 0, w, 0.18, 0.3, q, f()); P.box(0, 0.95, 0, w + 0.02, 0.07, 0.36, q, f()); P.box(0, 0.885, 0, w, 0.07, 0.27, q, f());
  for (let k = 0; k < n; k++) { const at = q.clone().multiply(move(-w / 2 + ((k + 0.5) * w) / n, 0.18, 0)), finish = f(); where.push(...stands(at, finish.seed!)); P.lathe(TURNED, 9, at, finish); }
}
const urn = (P: Part, m: Matrix4, k: number, seed: number) => P.lathe(([[0.16, 0], [0.17, 0.04], [0.08, 0.1], [0.06, 0.17], [0.13, 0.24], [0.24, 0.42], [0.27, 0.58], [0.23, 0.68], [0.13, 0.75], [0.15, 0.8], [0.21, 0.83], [0.13, 0.9], [0.06, 0.98], [0.045, 1.02], [0.06, 1.07], [0, 1.13]] as V2[]).map(([a, b]) => [a * k, b * k]), 20, m, cut({ seed }));

// ---- The walls of the ring ----

export const DESIGN = { east: 0, south: 3, west: 6, north: 9 } as Record<string, number>;
/** Every window of the ring: the frame of the wall it is in, its size, its design and where the glass stands. */
/** The windows of the winter garden, from the north to the south: a heron, irises, water lilies, a kingfisher, and irises and lilies again. */
const EAST = [2, 0, 1, 12, 0, 1];
/** The workers in the lobby (trades.ts), from its end at the Sorting Hall to that at the villa. */
export const WEST = [18, 17, 16, 15, 14, 13];
export function lights() {
  const out: { m: Matrix4; h: Hole; design: number; wing: number; kind: "wall" | "bay" | "door"; /** Whether one sees through it. */ clear?: boolean }[] = [];
  WINGS.forEach((w, wing) => {
    LIGHTS.forEach((l, k) => out.push({ m: outward(w.angle + l, OUT * Math.cos(5 * D)), h: WINDOW, design: w.name === "east" ? EAST[k] : w.name === "west" ? WEST[k] : DESIGN[w.name] + (Math.abs(k - 2.5) > 1 && Math.abs(k - 2.5) < 2 ? 1 : 0), wing, kind: "wall", clear: w.name === "north" || w.name === "south" }));
    if (w.name !== "west") for (const t of [-1, 0, 1]) out.push({ m: outward(w.angle, BAYS.at).multiply(rotY(t * 48 * D)).multiply(move(0, 0, BAYS.r * Math.cos(20 * D))), h: { w: BAYS.w - 0.3, sill: BAYS.sill, spring: BAYS.spring }, design: DESIGN[w.name] + 2, wing, kind: "bay", clear: true });
    else for (const s of [-1, 1]) out.push({ m: outward(w.angle, OUT * Math.cos(9 * D)), h: { w: 1.25, sill: 1.1, spring: 3.1, x: s * 2.75 }, design: DESIGN.west + 2, wing, kind: "door" });
  });
  return out;
}
export const FRONT: Hole = { w: 2.0, sill: 0, spring: 2.65 };
const DEEP = -0.34, FOOT = -1.4;

function ringWall(P: Kit, r: () => number) {
  const A = P.ashlar, S = P.dressed, all = lights();
  for (const l of all) {
    const w = l.kind === "wall" ? 2 * OUT * Math.sin(5 * D) : l.kind === "bay" ? 2 * BAYS.r * Math.sin(20 * D) : 0;
    if (w) face(A, l.m, w, FOOT, CEILING + 0.05, [l.h], { seed: r() });
    reveal(S, l.m, l.h, 0, DEEP, cut({ seed: r() })); dressing(S, l.m, l.h, r, l.kind === "wall" ? 0.21 : 0.14, l.kind !== "bay"); if (l.clear) { const name = WINGS[l.wing].name; if (name === "east") bars(P.iron, l.m, l.h, DEEP + 0.03, true, 1, r); pane(name === "north" ? P.northlook : name === "south" ? P.southlook : P.outlook, l.m, l.h, DEEP, 1); } else { if (l.design >= WEST[5]) saddle(S, P.iron, l.m, l.h, DEEP + 0.04, r); else tracery(S, l.m, l.h, DEEP + 0.08, r); pane(P.stained, l.m, l.h, DEEP, l.design); }
  }
  for (const w of WINGS) {
    // The front of the lobby, and next to the bays and the turrets a piece of plain wall.
    if (w.name === "west") { const m = outward(w.angle, OUT * Math.cos(9 * D)), width = 2 * OUT * Math.sin(9 * D); face(A, m, width, FOOT, CEILING + 0.05, [FRONT, ...all.filter((l) => l.kind === "door").map((l) => l.h)], { seed: r() }); reveal(S, m, FRONT, 0.02, -THICK * 0.6, cut({ seed: r() })); dressing(S, m, { ...FRONT, sill: 0.02 }, r, 0.24); }
    else for (const s of [-1, 1]) { const wide = OUT * Math.sin(9 * D) - 3.3; face(A, outward(w.angle, OUT * Math.cos(9 * D)).multiply(move(s * (3.3 + wide / 2), 0, 0)), wide, FOOT, CEILING + 0.05, [], { seed: r() }); }
    for (const s of [-1, 1]) { const [a, b] = [polar(w.angle + s * 39 * D, OUT), polar(w.angle + s * ENDS * D, OUT)], q = s > 0 ? between(a, b) : between(b, a); face(A, q.m.clone().multiply(rotY(PI)), q.w, FOOT, CEILING + 0.05, [], { seed: r() }); }
  }
  // The plinth, a band under the windows, and the cornice with its row of small blocks.
  const f = () => cut({ seed: r() });
  const plinth: V2[] = [[OUT + 0.22, FOOT], [OUT + 0.22, -0.1], [OUT + 0.19, 0.0], [OUT + 0.09, 0.09], [OUT + 0.09, 0.42], [OUT + 0.01, 0.5]];
  for (const c of WALL_CORNERS) for (const run of [c.slice(0, 5), c.slice(5)]) girdle(S, plinth, run, f());
  const flat = Math.cos(9 * D);
  course(S, outward(PI, 0), plinth.map(([d, y]) => [d * flat, y]), Math.tan(9 * D), OUT * flat, [-1.27, 1.27], f());          // it stops at the front door
  for (const w of WINGS) if (w.name !== "west") course(S, outward(w.angle, 0), plinth.map(([d, y]) => [d * flat, y]), Math.tan(9 * D), OUT * flat, [-3.64, 3.64], f());          // and runs into the sides of the bays
  for (const run of WALL_CORNERS) girdle(S, [[OUT, 4.98], [OUT + 0.08, 5.0], [OUT + 0.08, 5.16], [OUT + 0.02, 5.2], [OUT + 0.02, 5.42], [OUT + 0.14, 5.46], [OUT + 0.18, 5.58], [OUT + 0.5, 5.6], [OUT + 0.52, 5.72], [OUT + 0.6, 5.78], [OUT + 0.64, 5.9], [OUT + 0.6, 5.93], [OUT - 0.5, 5.96]], run, f());
  for (const run of WALL_CORNERS) for (let k = 1; k < run.length; k++) { const a = polar(run[k - 1], OUT + 0.02), b = polar(run[k], OUT + 0.02), { m, w } = between(b, a), n = Math.round(w / 0.32); for (let j = 0; j < n; j++) S.box(-w / 2 + ((j + 0.5) * w) / n, 5.51, 0.13, 0.17, 0.13, 0.26, m, f()); }
  // Pilasters on the corners.
  for (const w of WINGS) for (const c of [-39, -29, -19, -9, 9, 19, 29, 39]) {
    if (w.name !== "west" && Math.abs(c) === 9) continue;
    const m = outward(w.angle + c * D, OUT + 0.02);
    S.box(0, 0.18, 0.1, 0.92, 1.1, 0.42, m, f()); S.box(0, 0.8, 0.09, 0.84, 0.16, 0.36, m, f()); S.box(0, 2.8, 0.06, 0.66, 3.9, 0.24, m, f());
    for (const x of [-0.2, 0, 0.2]) S.box(x, 2.75, 0.185, 0.09, 3.3, 0.02, m, { ...f(), ao: 0.72, bevel: 0.009 });
    S.box(0, 4.72, 0.07, 0.74, 0.08, 0.3, m, f()); S.box(0, 4.86, 0.09, 0.84, 0.2, 0.36, m, f());
  }
  // The bays.
  for (const w of WINGS) if (w.name !== "west") {
    const c = outward(w.angle, BAYS.at), R = BAYS.r, at = (t: number, q: number): V2 => { const v = new Vector3(Math.sin(t) * q, 0, Math.cos(t) * q).applyMatrix4(c); return [v.x, v.z]; }, edge = [-92, -68, -28, -20, 20, 28, 68, 92].map((v) => v * D);
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7]]) { const q = between(at(edge[b], R), at(edge[a], R)); face(A, q.m.clone().multiply(rotY(PI)), q.w, FOOT, CEILING + 0.05, [], { seed: r() }); }
    const band = (profile: V2[], lead = false) => { const Q = lead ? P.lead : S, g = new Part(); girdle(g, profile, edge.map((t) => PI / 2 - t).reverse(), lead ? { seed: r() } : f()); for (let k = 0; k < g.p.length; k += 3) { const v = new Vector3(g.p[k], g.p[k + 1], g.p[k + 2]).applyMatrix4(c), n = new Vector3(g.n[k], g.n[k + 1], g.n[k + 2]).transformDirection(c); g.p.splice(k, 3, v.x, v.y, v.z); g.n.splice(k, 3, n.x, n.y, n.z); } const o = Q.p.length / 3; Q.p.push(...g.p); Q.n.push(...g.n); Q.u.push(...g.u); Q.d.push(...g.d); Q.i.push(...g.i.map((i) => i + o)); };
    band([[R + 0.22, FOOT], [R + 0.22, -0.1], [R + 0.09, 0.09], [R + 0.09, 0.42], [R + 0.01, 0.5]]);
    band([[R, 4.98], [R + 0.08, 5.0], [R + 0.08, 5.16], [R + 0.02, 5.2], [R + 0.02, 5.42], [R + 0.18, 5.56], [R + 0.42, 5.62], [R + 0.52, 5.78], [R + 0.55, 5.92], [R + 0.3, 5.98]]);
    bayRoof(P, c, R, edge, r, f);
    for (const t of [-24, 24, -72, 72]) { const m = c.clone().multiply(rotY(t * D)).multiply(move(0, 0, R * 0.985)); S.box(0, 0.11, 0.07, 0.5, 1.02, 0.34, m, f()); S.box(0, 0.73, 0.08, 0.42, 0.24, 0.3, m, f()); S.lathe([[0.16, 0.84], [0.17, 0.9], [0.13, 0.96], [0.132, 2.4], [0.115, 4.55], [0.14, 4.6], [0.125, 4.66], [0.17, 4.8]], 18, m.clone().multiply(move(0, 0, 0.06)), f()); S.box(0, 4.89, 0.08, 0.42, 0.18, 0.3, m, f()); }
  }
}

/** The roof of a bay: a shallow cap in lead that rises towards the terrace and ends at a low upstand of stone, just outside the balustrade and below its rail. */
function bayRoof(P: Kit, c: Matrix4, R: number, edge: number[], r: () => number, f: () => Finish) {
  const back = 0.52, top = 6.62, kerb = 6.16, seed = r(), n = 12;
  /** The corners of the bay at some distance from its middle, cut off where the terrace begins. */
  const round = (d: number): V2[] => { const p = edge.map((t): V2 => [Math.sin(t) * d, Math.cos(t) * d]), cut_ = (o: V2, q: V2): V2 => { const k = (q[1] - back) / (q[1] - o[1]); return [q[0] + (o[0] - q[0]) * k, back]; }; return [cut_(p[0], p[1]), ...p.slice(1, -1), cut_(p[p.length - 1], p[p.length - 2])]; };
  const foot = round(R + 0.3), rim = round(R + 0.22);
  /** From the rim (0) to the highest point (1), which lies in the middle of the upstand. */
  const on = ([x, z]: V2, k: number): V3 => { const q = k * (PI / 2); return [x * Math.cos(q), kerb + (top - kerb) * Math.sin(q), back + (z - back) * Math.cos(q)]; };
  for (let j = 1; j < rim.length; j++) {
    const [p, q] = [rim[j - 1], rim[j]], [u, v] = [foot[j - 1], foot[j]], w = Math.hypot(q[0] - p[0], q[1] - p[1]), out: V3 = [(p[1] - q[1]) * -1 / w, 0, (p[0] - q[0]) / w]; if (out[0] * (p[0] + q[0]) + out[2] * (p[1] + q[1]) < 0) { out[0] *= -1; out[2] *= -1; }
    P.lead.poly([[u[0], 5.96, u[1]], [v[0], 5.96, v[1]], [q[0], kerb, q[1]], [p[0], kerb, p[1]]], out, c, { seed });
    const ids: number[][] = []; for (let k = 0; k <= n; k++) { const t = k / n, h = t * (PI / 2), slope = ((top - kerb) * Math.cos(h)), run = Math.max(0.02, Math.sin(h)) * ((p[0] + q[0]) / 2 * out[0] + ((p[1] + q[1]) / 2 - back) * out[2]), N = new Vector3(out[0] * slope, run, out[2] * slope).normalize().transformDirection(c); ids.push([p, q].map((e, m) => { const g = new Vector3(...on(e, t)).applyMatrix4(c); return P.lead.vertex([g.x, g.y, g.z], [N.x, N.y, N.z], [m * w * Math.cos(h) + j * 1.7, t * R], { seed }); })); }
    for (let k = 0; k < n; k++) P.lead.i.push(...upwards(P.lead, [ids[k][0], ids[k][1], ids[k + 1][1]]), ...upwards(P.lead, [ids[k][0], ids[k + 1][1], ids[k + 1][0]]));
  }
  // Rolls over the corners and one along the rim, and the stone that the roof runs up to.
  rim.forEach((p, k) => { if (k && k < rim.length - 1) P.lead.tube(Array.from({ length: 13 }, (_, j) => { const v = on(p, (j / 12) * 0.985); return [v[0], v[1] + 0.012, v[2]] as V3; }), 0.032, 6, c, { seed: r() }); });
  P.lead.tube(rim.map(([x, z]): V3 => [x, kerb, z]), 0.035, 6, c, { seed: r() });
  const end = rim[rim.length - 1][0], wide = Math.abs(end), arc = (e: number, k: number): V2 => { const t = (k / 24) * PI; return [Math.cos(t) * (wide + e), kerb - 0.02 + e * 0.5 + (top - kerb + e * 0.5) * Math.sin(t)]; };
  const wall = new Shape(); wall.moveTo(-wide, 5.8); wall.lineTo(wide, 5.8); for (let k = 0; k <= 24; k++) wall.lineTo(...arc(0.0, k)); wall.closePath(); P.dressed.add(new ExtrudeGeometry(wall, { depth: 0.12, bevelEnabled: false }), c.clone().multiply(move(0, 0.03, back - 0.12)), f());
}
/** A triangle whichever way round it shows from above. */
function upwards(p: Part, t: number[]) { const [a, b, c] = t.map((k) => new Vector3(...(p.p.slice(k * 3, k * 3 + 3) as V3))); return b.sub(a).cross(c.sub(a)).y >= 0 ? t : [t[0], t[2], t[1]]; }

// ---- The portico ----

function portico(P: Kit, r: () => number) {
  const S = P.dressed, { x0, x1, half, high, steps } = PORTICO, f = () => cut({ seed: r() }), b = (a0: number, a1: number, y0: number, y1: number, z0: number, z1: number, p = S, more: Finish = {}) => p.box((a0 + a1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, a1 - a0, y1 - y0, z1 - z0, I, { ...f(), ...more });
  // The floor and its steps.
  b(x0 - 0.02, x1 + 0.5, FOOT, -0.001, -half, half); P.paving.poly([[x0, 0.004, -half + 0.05], [x1 + 0.45, 0.004, -half + 0.05], [x1 + 0.45, 0.004, half - 0.05], [x0, 0.004, half - 0.05]], [0, 1, 0], I, { seed: 0.3 });
  const n = 4; for (let k = 0; k < n; k++) b(x0 - ((k + 1) * steps) / n, x0 - (k * steps) / n + 0.04, FOOT, -((k + 1) * 0.6) / (n + 1), -half - 0.25, half + 0.25);
  for (const s of [-1, 1]) { b(x0 - steps, x0 + 0.02, FOOT, 0.16, s * (half + 0.42) - 0.42, s * (half + 0.42) + 0.42); b(x0 - steps - 0.06, x0 + 0.08, 0.16, 0.24, s * (half + 0.42) - 0.48, s * (half + 0.42) + 0.48); urn(S, move(x0 - steps / 2, 0.24, s * (half + 0.42)), 0.95, r()); b(x0 - 0.02, x1 + 0.4, FOOT, -0.02, s * (half + 0.12) - 0.13, s * (half + 0.12) + 0.13); }
  // Six columns, and two half pillars against the wall.
  for (let k = 0; k < 6; k++) column(S, move(x0 + 0.65, 0, -half + 0.65 + (k * (2 * half - 1.3)) / 5).multiply(rotY(PI / 2)), 0.36, high, r());
  for (const s of [-1, 1]) for (const [y0, y1, e] of [[0, 0.5, 0.08], [0.5, high - 0.3, 0], [high - 0.3, high, 0.08]]) b(x1 - 0.25, x1 + 0.35, y0, y1, s * (half - 0.65) - 0.33 - e, s * (half - 0.65) + 0.33 + e);
  // The beam with the name, the ceiling, and the cornice.
  b(x0 + 0.12, x0 + 1.12, high, high + 0.32, -half, half); b(x0 + 0.16, x0 + 1.08, high + 0.32, high + 0.62, -half + 0.03, half - 0.03); for (const s of [-1, 1]) b(x0 + 0.5, x1 + 0.4, high, high + 0.62, s * (half - 0.5) - 0.5, s * (half - 0.5) + 0.5);
  const roof = high + 0.62; b(x0 - 0.05, x1 + 0.6, roof, roof + 0.12, -half - 0.2, half + 0.2); b(x0 - 0.28, x1 + 0.02, roof + 0.12, roof + 0.34, -half - 0.45, half + 0.45); b(x1, x1 + 0.7, roof + 0.12, DECK - 0.03, -half - 0.45, half + 0.45);
  for (let k = 0; k < 34; k++) b(x0 - 0.02, x0 + 0.14, roof + 0.0, roof + 0.115, -half - 0.1 + ((k + 0.5) * (2 * half + 0.2)) / 34 - 0.08, -half - 0.1 + ((k + 0.5) * (2 * half + 0.2)) / 34 + 0.08);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const cx = x0 + 1.95 + i * 1.3, cz = (j - 2) * 1.85; P.dressed.poly([[cx - 0.75, high + 0.4, cz - 1], [cx + 0.75, high + 0.4, cz - 1], [cx + 0.75, high + 0.4, cz + 1], [cx - 0.75, high + 0.4, cz + 1]], [0, -1, 0], I, cut({ ao: 0.55, seed: r() })); }
  for (let i = 0; i <= 3; i++) b(x0 + 1.2 + i * 1.3, x0 + 1.4 + i * 1.3, high + 0.1, high + 0.45, -half + 0.9, half - 0.9); for (let j = 0; j <= 5; j++) b(x0 + 1.1, x1 + 0.4, high + 0.12, high + 0.45, (j - 2.5) * 1.85 - 0.1, (j - 2.5) * 1.85 + 0.1);
  // The gable, with a globe in a wreath: a web of lines round the world.
  const y = roof + 0.34, w = half + 0.45, up = 1.95, tri = (e: number, x: number, z: number, d: number, p: Part, more: Finish = {}) => { const s = new Shape(); s.moveTo(-w + e, 0); s.lineTo(w - e, 0); s.lineTo(0, up - (e * up) / w); s.lineTo(-w + e, 0); p.add(new ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), move(x, y + z, 0).multiply(rotY(-PI / 2)), { ...f(), ...more }); };
  tri(0.35, x0 + 0.75, 0, 0.45, S, { ao: 0.9 });
  for (const s of [-1, 1]) { const l = Math.hypot(w, up), q = move(0, y + up / 2 + 0.1, (s * w) / 2).multiply(rotX((s * Math.atan2(up, w)))); S.box((x0 - 0.28 + x0 + 0.5) / 2, 0, 0, 0.78, 0.2, l + 0.1, q, f()); S.box((x0 - 0.1 + x0 + 0.5) / 2, -0.16, 0, 0.5, 0.14, l - 0.1, q, f()); }
  leads(P, x0 + 0.45, x1 - 0.02, y, w, up, r);
  const g = move(x0 + 0.27, y + 0.72, 0).multiply(rotY(-PI / 2)), circle = (rx: number, ry: number, t = 0): V3[] => Array.from({ length: 36 }, (_, k) => { const a = (k / 36) * TAU, x = Math.cos(a) * rx, q = Math.sin(a) * ry; return [x * Math.cos(t) - q * Math.sin(t), x * Math.sin(t) + q * Math.cos(t), 0.03]; });
  S.lathe([[0.56, -0.05], [0.56, 0.02], [0.5, 0.06], [0.0, 0.1]], 32, g.clone().multiply(rotX(PI / 2)), f()); for (const [a, c, t] of [[0.5, 0.5, 0], [0.5, 0.17, 0], [0.17, 0.5, 0], [0.36, 0.5, 0], [0.5, 0.34, 0], [0.62, 0.62, 0]]) S.tube(circle(a, c, t).map(([x, q, z]) => [x, q, z + 0.09 * Math.sqrt(Math.max(0, 1 - (x * x + q * q) / 0.36))]), 0.02, 6, g, f(), true);
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const t = 0.25 + k * 0.27, a = -PI / 2 + s * t, m = g.clone().multiply(move(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0.04)).multiply(rotZ(a + (s * PI) / 2 + s * 0.35)); S.add(new ExtrudeGeometry(leaf(0.26, 0.1), { depth: 0.03, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 5 }), m, f()); }
  for (const s of [-1, 1]) { S.tube(Array.from({ length: 9 }, (_, k): V3 => [s * (1.1 + k * 0.32), -0.3 + Math.sin(k * 0.9) * 0.1, 0.05]), 0.035, 6, g, f()); for (let k = 0; k < 7; k++) S.add(new ExtrudeGeometry(leaf(0.3 - k * 0.022, 0.12), { depth: 0.03, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 5 }), g.clone().multiply(move(s * (1.25 + k * 0.33), -0.28 + Math.sin(k * 0.95) * 0.1, 0.05)).multiply(rotZ((k % 2 ? 0.8 : -0.7) * s + (s < 0 ? PI : 0))), f()); }
  for (const z of [-w + 0.1, 0, w - 0.1]) { b(x0 - 0.2, x0 + 0.4, y + (z ? 0.1 : up + 0.05), y + (z ? 0.5 : up + 0.4), z - 0.3, z + 0.3); urn(S, move(x0 + 0.1, y + (z ? 0.5 : up + 0.4), z), z ? 0.72 : 0.95, r()); }
  // The name, cut in the beam and gilded: see signs in shell's caller.
  // A lantern hangs over them.
  const L = move((x0 + x1) / 2, 3.3, 0); lantern(P, L, 1.5, high + 0.4 - 3.3);
}
/** The roof behind the gable: two slopes in lead, and a third at the back that falls to the foot of the balustrade, so that one looks over it from the terrace. */
function leads(P: Kit, x0: number, x1: number, y: number, w: number, up: number, r: () => number) {
  const I = new Matrix4(), L = P.lead, back = x1 - 3.3, foot = y + 0.1, high = foot + up, seed = r(), rise = (z: number) => foot + up * (1 - Math.abs(z) / w), roll = (a: V3, b: V3, k: number) => L.tube([a, b], k, 6, I, { seed: r() });
  for (const s of [-1, 1]) {
    L.poly([[x0, foot, s * w], [x1, foot, s * w], [back, high, 0], [x0, high, 0]], [0, w, s * up], I, { seed }); L.poly([[x0, y - 0.01, s * w], [x1, y - 0.01, s * w], [x1, foot, s * w], [x0, foot, s * w]], [0, 0, s], I, { seed });
    for (let x = x0 + 0.62; x < x1 - 0.2; x += 0.62) { const z = x > back ? w * ((x - back) / (x1 - back)) : 0; roll([x, foot, s * w], [x, rise(z), s * z], 0.034); }
    roll([x1, foot, s * w], [back, high, 0], 0.045); roll([x0, foot, s * w], [x1, foot, s * w], 0.03);
  }
  L.poly([[x1, foot, -w], [x1, foot, w], [back, high, 0]], [up, x1 - back, 0], I, { seed }); L.poly([[x1, y - 0.01, -w], [x1, y - 0.01, w], [x1, foot, w], [x1, foot, -w]], [1, 0, 0], I, { seed });
  for (let k = -9; k <= 9; k++) { const z = (k * w) / 10; roll([x1, foot, z], [x1 + (back - x1) * (1 - Math.abs(z) / w), rise(z), z], 0.034); }
  roll([x1, foot, -w], [x1, foot, w], 0.03); roll([x0, high, 0], [back, high, 0], 0.055);
}
/** A leaf of a door, hung at the origin and reaching along x to `side`. Its top is as round as the doorway it shuts: the whole arch, or half of it for one of two leaves. */
export function door(P: Kit, m: Matrix4, w: number, spring: number, side: number, r: () => number, pair = false) {
  const f = (more: Finish = {}): Finish => ({ seed: r(), grain: 1, ...more }), R = pair ? w : w / 2, thick = 0.055, n = 18;
  /** A board from one distance from the hinge to another, as high as `high` or as the arch lets it, `off` within the edge. It lies on both sides of the leaf, `z` from its middle. */
  const board = (x0: number, x1: number, y0: number, high: number, off: number, z: number, deep: number, faces: number[]) => {
    const top = (x: number) => Math.min(high, spring + Math.sqrt(Math.max(0, (R - off) ** 2 - (x - R) ** 2))), edge: V2[] = [[x0, y0], [x1, y0], ...Array.from({ length: n + 1 }, (_, k): V2 => { const x = x1 + ((x0 - x1) * k) / n; return [x, top(x)]; })], e = new Shape(); if (side > 0) edge.reverse(); edge.forEach(([x, y], k) => (k ? e.lineTo(-side * x, y) : e.moveTo(-side * x, y)));
    for (const s of faces) P.oak.add(new ExtrudeGeometry(e, { depth: deep, bevelEnabled: false }), m.clone().multiply(move(0, 0, s > 0 ? z : -z - deep)), f());
  };
  board(0, w, 0.02, 99, 0, -thick / 2, thick, [1]);
  // A strip on the inside covers the joint of two leaves.
  if (pair && side > 0) board(w - 0.024, w + 0.024, 0.02, 99, 0, thick / 2 - 0.002, 0.018, [-1]);
  const rows: V2[] = pair ? [[0.17, 0.72], [0.86, 1.46], [1.6, 99]] : [[0.17, 0.78], [0.92, 99]], stile = 0.1, mid = 0.035;
  for (const [y0, y1] of rows) for (const [x0, x1] of [[stile, w / 2 - mid], [w / 2 + mid, w - stile]]) for (const [inset, z] of [[0, 0], [0.055, 0.012]]) board(x0 + inset, x1 - inset, y0 + inset, y1 - inset, stile + inset, thick / 2 + z - 0.004, 0.016, [1, -1]);
  for (const z of [-1, 1]) P.brass.lathe([[0.012, 0], [0.012, 0.03], [0.03, 0.045], [0.032, 0.062], [0, 0.078]], 12, m.clone().multiply(move(-side * w * 0.95, 1.04, z * 0.03)).multiply(rotX((z * PI) / 2)), f());
}
/** A leaf of the front door, on the left (-1) or the right (1) as seen from outside, and where it hangs, from shut (0) to wide open (1). It hangs near the outer face of the wall and swings out, so that its round top keeps clear of the arch. */
export function frontLeaf(s: number) { const P = kit(); door(P, new Matrix4(), FRONT.w / 2 - 0.0005, FRONT.spring, s, dice(43 + s), true); return P; }
export const frontAt = (s: number, open: number) => outward(PI, OUT * Math.cos(9 * D)).multiply(move((s * FRONT.w) / 2, 0, 0.06)).multiply(rotY(s * open * 112 * D));
/** The outline of a leaf that lies along x. */
export const leaf = (l: number, w: number) => { const s = new Shape(); s.moveTo(0, 0); s.quadraticCurveTo(l * 0.35, w * 0.75, l, 0); s.quadraticCurveTo(l * 0.35, -w * 0.75, 0, 0); return s; };
/** `hue`: the colour of its light, as in TINTS in light.ts. */
export function lantern(P: Kit, m: Matrix4, k: number, chain: number, hue = 0) {
  if (chain > 0) P.iron.tube([[0, 0.3 * k, 0], [0, chain, 0]], 0.012, 6, m);
  P.brass.lathe(([[0, 0.34], [0.03, 0.32], [0.05, 0.28], [0.17, 0.2], [0.19, 0.17], [0.16, 0.165], [0.0, 0.2]] as V2[]).map(([a, b]): V2 => [a * k, b * k]).reverse(), 28, m); P.brass.lathe(([[0, -0.3], [0.03, -0.28], [0.03, -0.24], [0.12, -0.2], [0.13, -0.17], [0.0, -0.165]] as V2[]).map(([a, b]): V2 => [a * k, b * k]), 28, m);
  for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU; P.brass.tube([[Math.cos(a) * 0.12 * k, -0.17 * k, Math.sin(a) * 0.12 * k], [Math.cos(a) * 0.165 * k, 0.17 * k, Math.sin(a) * 0.165 * k]], 0.008 * k, 5, m); }
  P.glow.lathe(bulb(0.094 * k, -0.045 * k, 0.15 * k), 32, m, { extra: [0.26, hue] });
}

// ---- The turrets ----

/** Openings of a turret, by the side they are in: 0 looks outwards, and each step is an eighth of a turn. */
/** How far to the side of a turret's face a direction lies. */
const aside = (k: number, g: number) => new Vector3(Math.cos(g) * 4, 0, Math.sin(g) * 4).applyMatrix4(outward(0, 0).multiply(rotY(-(k * PI) / 4)).invert()).setY(0).multiplyScalar(TURRET.outer / (4 * Math.cos(g - (k * PI) / 4))).x;
export const TURRET_DOORS: Record<number, Hole[]> = { 0: [{ w: 1.0, sill: 0.02, spring: 1.75 }, { w: 0.62, sill: 6.9, spring: 8.2 }], 1: [{ w: 0.36, sill: 4.0, spring: 4.9 }, { w: 0.62, sill: 6.9, spring: 8.2 }], 2: [{ w: 0.62, sill: 6.9, spring: 8.2 }], 3: [{ w: 0.86, sill: 0.02, spring: 1.75, x: aside(3, TURRET.wing) }, { w: 0.62, sill: 6.9, spring: 8.2 }], 4: [{ w: 1.0, sill: DECK + 0.02, spring: DECK + 1.75 }], 5: [{ w: 0.62, sill: 6.9, spring: 8.2 }], 6: [{ w: 0.62, sill: 6.9, spring: 8.2 }], 7: [{ w: 0.36, sill: 2.64, spring: 3.3 }, { w: 0.62, sill: 6.9, spring: 8.2 }] };
export const turretSide = (a: number, k: number, d = TURRET.outer) => outward(a, TURRET.r).multiply(rotY(-(k * PI) / 4)).multiply(move(0, 0, d));
/** The roof of a turret: the great dome again, small, with its attic, ribs, stone lantern and gilt ball. */
function roof(P: Kit, c: Matrix4, oct: (p: V2[], q?: Part, more?: Finish) => void, r: () => number, f: () => Finish) {
  const S = P.dressed, at = (k: number, d: number, y: number) => c.clone().multiply(rotY(-(k * PI) / 4)).multiply(move(0, y, d)), ball = (y: number, s: number) => P.gilt.lathe(([[0.1, 0], [0.15, 0.05], [0.06, 0.12], [0.05, 0.2], [0.17, 0.32], [0.22, 0.46], [0.17, 0.6], [0.05, 0.7], [0.03, 1.1], [0, 1.55]] as V2[]).map(([d, h]): V2 => [d * s, y + h * s]), 18, c, {});
  /** A dome in lead with a rib over each corner, of the shape of the great one: how wide, how high, from where, and how far up. */
  const dome = (R: number, H: number, y: number, up: number, ribs = 8, thick = 0.055) => { const p = Array.from({ length: 21 }, (_, k): V2 => { const t = (k / 20) * up; return [Math.cos(t) * R, y + Math.sin(t) * H]; }); P.lead.lathe(p, 48, c, { seed: r() }); for (let k = 0; k < ribs; k++) { const g = ((k + 0.5) / ribs) * TAU; P.lead.tube(p.map(([d, h]): V3 => [Math.cos(g) * (d + 0.01), h, Math.sin(g) * (d + 0.01)]), thick, 7, c, { seed: r() }); } return p[20]; };
  oct([[2.2, 9.34], [2.06, 9.36], [2.06, 9.96], [2.2, 10.04], [2.26, 10.14], [2.24, 10.2], /* Its corners too end under the round dome. */ [1.84, 10.25]]); const [d, y] = dome(2.02, 2.7, 10.2, 1.32);
  S.lathe([[d + 0.1, y - 0.12], [d + 0.13, y], [d + 0.02, y + 0.06], [d + 0.02, y + 0.16], [0.3, y + 0.18], [0.3, y + 1.0], [0.46, y + 1.03], [0.52, y + 1.12], [0.42, y + 1.18]], 32, c, f()); for (let k = 0; k < 8; k++) { pane(P.lit, at(k, 0.305, 0), { w: 0.13, sill: y + 0.28, spring: y + 0.8 }, 0.004, 0); column(S, at(k + 0.5, 0.41, y + 0.17), 0.045, 0.86, r(), 8); }
  P.lead.lathe([[0.44, y + 1.17], [0.42, y + 1.3], [0.3, y + 1.52], [0.13, y + 1.68], [0.08, y + 1.78]], 24, c, { seed: r() }); ball(y + 1.76, 0.75);
}
/** The faces go round the same way as angles do. */
function turrets(P: Kit, r: () => number) {
  const S = P.dressed, f = () => cut({ seed: r() }), w = 2 * TURRET.outer * Math.tan(PI / 8);
  for (const t of TURRETS) {
    const c = outward(t.a, TURRET.r), oct = (profile: V2[], p = S, more: Finish = f()) => { const q = c.clone().multiply(rotY(PI / 8)); p.lathe(profile.map(([a, y]) => [a / Math.cos(PI / 8), y]), 8, q, more); };
    for (let k = 0; k < 8; k++) { const m = turretSide(t.a, k), H = TURRET_DOORS[k]; face(P.ashlar, m, w, FOOT, 9.0, H, { seed: r() }); for (const h of H) { if (k !== 3 || h.sill > 1) reveal(S, m, h, 0, -0.2, f()); if (h.sill > 1 && h.sill !== DECK + 0.02) { pane(P.lit, m, h, -0.2, 0); if (h.w > 0.5) { S.box(0, (h.sill + h.spring) / 2, -0.16, 0.05, h.spring - h.sill, 0.08, m, f()); dressing(S, m, h, r, 0.09, false); } } else if (k !== 3) dressing(S, m, h, r, 0.15); } /* The strips at the corners end just under the cornice. */ S.box(w / 2, 3.82, 0.0, 0.3, 9.94, 0.2, m, f()); }
    // The plinth and two bands, which stop at the doors.
    const o = TURRET.outer, bands: V2[][] = [[[o + 0.2, FOOT], [o + 0.2, -0.05], [o + 0.06, 0.1], [o + 0.06, 0.4], [o, 0.48]], ...[[5.6, 0.16], [6.45, 0.08]].map(([y, e]): V2[] => [[o, y - 0.1], [o + e, y], [o + e + 0.03, y + 0.14], [o, y + 0.24]])];
    for (let k = 0; k < 8; k++) for (const p of bands) { const h = TURRET_DOORS[k].find((v) => v.sill < 1 || Math.abs(v.sill - DECK) < 0.1), low = p[0][1], high = p[p.length - 1][1], meets = h && low < h.spring && high > h.sill + 0.01, x = h?.x ?? 0; course(S, turretSide(t.a, k, 0), p, Math.tan(PI / 8), o, meets ? [x - h.w / 2 - 0.16, x + h.w / 2 + 0.16] : null, f()); }
    oct([[TURRET.outer, 8.72], [TURRET.outer + 0.1, 8.8], [TURRET.outer + 0.1, 8.95], [TURRET.outer + 0.34, 9.12], [TURRET.outer + 0.36, 9.26], [TURRET.outer + 0.2, 9.34], /* In under the ring of stone that carries the dome, or lamplight comes out between them. */ [2.0, 9.4]]);
    roof(P, c, oct, r, f);
    // Steps down to the garden.
    for (let k = 0; k < 3; k++) S.box(0, FOOT / 2 - (k * 0.6) / 4, TURRET.outer + 0.2 + k * 0.36, 1.9 + k * 0.12, -FOOT - (k * 0.6) / 2, 0.42, c, f());
  }
}

// ---- The terrace, and the Rotunda above it ----

/** Between the turrets the balustrade runs from pedestal to pedestal. */
function terrace(P: Kit, r: () => number, where: number[]) {
  const S = P.dressed, f = () => cut({ seed: r() });
  const free: [number, number][] = WINGS.flatMap((w) => ROOFLIGHTS.angles.map((l): [number, number] => [w.angle + l, 0]));
  sector(P.paving, IN - 0.05, ROOFLIGHTS.r - ROOFLIGHTS.along, DECK, 0, TAU, true, { seed: 0.4 }); rim(P.paving, ROOFLIGHTS.r + ROOFLIGHTS.along - 0.05, OUT - 0.2, DECK, 0, TAU, true, { seed: 0.4 });
  // Round the rooflights the paving is cut.
  const half = Math.asin(ROOFLIGHTS.across / ROOFLIGHTS.r), stops = free.map(([a]) => a).sort((a, b) => a - b); stops.forEach((a, k) => { const next = k + 1 < stops.length ? stops[k + 1] : stops[0] + TAU; /* A little over its neighbours, or daylight shows between them. */ sector(P.paving, ROOFLIGHTS.r - ROOFLIGHTS.along - 0.05, ROOFLIGHTS.r + ROOFLIGHTS.along, DECK, a + half, next - half, true, { seed: 0.4 }); });
  for (const [a] of free) {
    const m = outward(a, ROOFLIGHTS.r, DECK), { along: L, across: W } = ROOFLIGHTS;
    for (const s of [-1, 1]) { S.box(s * (W + 0.1), 0.22, 0, 0.24, 0.46, 2 * L + 0.44, m, f()); S.box(0, 0.22, s * (L + 0.1), 2 * W, 0.46, 0.24, m, f()); S.box(s * (W + 0.1), 0.47, 0, 0.34, 0.07, 2 * L + 0.54, m, f()); S.box(0, 0.47, s * (L + 0.1), 2 * W, 0.07, 0.34, m, f()); }
    // A low glazed roof with its ridge along the middle.
    const top = 0.95, low = 0.5; for (const s of [-1, 1]) { P.clear.poly([[s * W, low, -L], [s * W, low, L], [0, top, L - 0.5], [0, top, -L + 0.5]], [s, 2, 0], m); P.clear.poly([[-W, low, s * L], [W, low, s * L], [0, top, s * (L - 0.5)]], [0, 1.4, s], m); }
    P.white.tube([[0, top, -L + 0.5], [0, top, L - 0.5]], 0.035, 6, m); for (const s of [-1, 1]) for (const z of [-1, 1]) P.white.tube([[s * W, low, z * L], [0, top, z * (L - 0.5)]], 0.028, 6, m); for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) P.white.tube([[s * W, low, k * 0.52], [0, top, k * 0.52]], 0.016, 5, m);
  }
  const pedestal = (a: number, ball: boolean) => { const m = outward(a, OUT - 0.02, DECK); S.box(0, 0.5, 0, 0.62, 1.0, 0.62, m, f()); S.box(0, 0.09, 0, 0.74, 0.18, 0.74, m, f()); S.box(0, 1.03, 0, 0.76, 0.1, 0.76, m, f()); if (ball) S.lathe([[0.2, 1.08], [0.12, 1.14], [0.1, 1.2], ...Array.from({ length: 15 }, (_, k): V2 => { const t = -1.2 + (k / 14) * (1.2 + PI / 2); return [Math.cos(t) * 0.29, 1.48 + Math.sin(t) * 0.3]; })], 32, m, f()); else urn(S, m.clone().multiply(move(0, 1.08, 0)), 0.86, r()); };
  for (const w of WINGS) { const c = [-39, -29, -19, -9, 9, 19, 29, 39]; c.forEach((v, k) => { pedestal(w.angle + v * D, k % 2 === 0); if (k) { const a = w.angle + c[k - 1] * D + 0.013, b = w.angle + v * D - 0.013; balusters(S, polar(b, OUT - 0.02), polar(a, OUT - 0.02), DECK, r, where); } }); for (const s of [-1, 1]) { const a = w.angle + s * 39.7 * D, b = w.angle + s * 41 * D; balusters(S, polar(s > 0 ? b : a, OUT - 0.02), polar(s > 0 ? a : b, OUT - 0.02), DECK, r, where); } }
  // Lamps that light the dome from below: a foot, a fork, and a drum of brass that looks up at it.
  for (let k = 0; k < FLOODS.n; k++) {
    const m = outward(((k + 0.5) * TAU) / FLOODS.n, FLOODS.r, DECK), tilt = m.clone().multiply(move(0, FLOODS.high, 0)).multiply(rotX(0.57)); P.iron.lathe([[0.17, 0], [0.17, 0.025], [0.05, 0.05], [0.03, 0.16], [0, 0.16]], 20, m, f());
    P.iron.tube([[-0.19, FLOODS.high, 0], [-0.19, 0.25, 0], [-0.12, 0.17, 0], [0.12, 0.17, 0], [0.19, 0.25, 0], [0.19, FLOODS.high, 0]], 0.014, 6, m);
    P.brass.lathe([[0, 0.17], [0.09, 0.16], [0.14, 0.1], [0.155, -0.1], [0.175, -0.14], [0.165, -0.145], [0.14, -0.11]], 28, tilt.clone().multiply(rotX(PI / 2)), f()); P.glow.lathe([[0.14, -0.1], [0, -0.1]], 28, tilt.clone().multiply(rotX(PI / 2)), { extra: [0.9, 0] });
  }
  // Beds in stone kerbs, along the glass and along the balustrade.
  for (const { r: at, from, to } of BEDS) {
    const n = Math.ceil((to - from) / (4 * D)); for (let q = 0; q < n; q++) { const u = from + ((to - from) * q) / n, v = from + ((to - from) * (q + 1)) / n; for (const e of [-0.4, 0.4]) { const { m, w } = between(polar(v, at + e), polar(u, at + e)); S.box(0, DECK + 0.16, 0, w + 0.01, 0.34, 0.09, m, f()); } }
    for (const g of [from, to]) S.box(0, DECK + 0.16, 0, 0.09, 0.34, 0.88, outward(g, at), f()); sector(P.soil, at - 0.38, at + 0.38, DECK + 0.27, from, to, true, {});
  }
}
function drum(P: Kit, r: () => number) {
  const A = P.ashlar, S = P.dressed, f = () => cut({ seed: r() }), w = 2 * DRUM * Math.tan(STEP / 2), H: Hole = { w: 1.24, sill: 6.5, spring: 9.0 }, high: Hole = { w: 0.95, sill: 11.75, spring: 13.25 };
  for (let k = 0; k < 24; k++) {
    const m = outward((k + 0.5) * STEP, DRUM), seed = r(), window_ = k % 2 === 0;
    face(A, m, w, DECK - 0.1, 15, [H, high], { seed }); archivolt(S, H.w, H.sill, H.spring, 0.12, 0.05, m, f()); S.box(0, H.sill - 0.05 + PROUD, 0.05, H.w + 0.36, 0.1, 0.16, m, f()); S.box(0, H.spring + H.w / 2 + 0.07, 0.05, 0.15, 0.26, 0.12, m, f());
    // Every second one is blind: its back is painted, and something stands in it (instruments.ts).
    if (!window_) reveal(S, m, { ...H, w: H.w - 0.004, sill: H.sill + PROUD / 2 }, 0, -0.07, cut({ ao: 0.8, seed: r() }));
    if (window_) { pane(P.veil, m, H, -0.62, 1); /* Just within the Rotunda's own opening (room.ts), whose stone would otherwise lie in the same plane. */ reveal(S, m, { ...H, w: H.w - 0.004, sill: H.sill + PROUD / 2 }, 0, -0.6, cut({ ao: 0.8, seed: r() })); }
    // The attic: small windows between columns.
    reveal(S, m, high, 0, -0.22, f()); if (window_) { pane(P.lit, m, high, -0.22, 0); S.box(0, (high.sill + high.spring) / 2, -0.17, 0.05, high.spring - high.sill, 0.08, m, f()); } else { S.poly([[-0.6, 11.6, -0.22], [0.6, 11.6, -0.22], [0.6, 13.9, -0.22], [-0.6, 13.9, -0.22]], [0, 0, 1], m, cut({ ao: 0.75, seed: r() })); urn(S, m.clone().multiply(move(0, high.sill, -0.02)), 1.15, r()); }
    archivolt(S, high.w, high.sill, high.spring, 0.1, 0.05, m, f()); S.box(0, high.sill - 0.05 + PROUD, 0.04, high.w + 0.3, 0.1, 0.14, m, f());
    const c = outward(k * STEP, DRUM / Math.cos(STEP / 2)); S.box(0, 8.1, 0.02, 0.34, 4.3, 0.16, c, f()); S.box(0, 6.05, 0.04, 0.44, 0.34, 0.24, c, f()); S.box(0, 10.18, 0.05, 0.44, 0.16, 0.26, c, f());
    S.box(0, 11.28, 0.42, 0.62, 0.5, 0.72, c, f()); column(S, c.clone().multiply(move(0, 11.53, 0.5)), 0.185, 2.72, r(), 12);
  }
  const corners = whole(24), k2 = 1 / Math.cos(STEP / 2);
  const band = (p: V2[], q = S, more = f()) => girdle(q, p.map(([d, y]) => [d * k2, y]), corners, more);
  band([[DRUM, EAVE - 0.02], [DRUM + 0.1, EAVE], [DRUM + 0.12, EAVE + 0.16], [DRUM + 0.3, EAVE + 0.3], [DRUM + 0.72, EAVE + 0.42], [DRUM + 0.86, EAVE + 0.6], [DRUM + 0.86, EAVE + 0.7], [DRUM + 0.7, EAVE + 0.74], [DRUM, EAVE + 0.76]]);
  band([[DRUM, 14.22], [DRUM + 0.78, 14.24], [DRUM + 0.78, 14.44], [DRUM + 0.72, 14.48], [DRUM + 0.72, 14.72], [DRUM + 0.84, 14.8], [DRUM + 1.05, 14.94], [DRUM + 1.12, 15.08], [DRUM + 1.1, 15.16], [DRUM + 0.3, 15.22], [DRUM + 0.3, 15.7], [DRUM + 0.38, 15.76], [DRUM + 0.36, 15.86], [DRUM + 0.1, 15.9]]);
  for (let k = 0; k < 24; k++) { const { m, w: l } = between(polar((k + 1) * STEP, (DRUM + 0.78) * k2), polar(k * STEP, (DRUM + 0.78) * k2)); for (let j = 0; j < 9; j++) S.box(-l / 2 + ((j + 0.5) * l) / 9, 14.86, 0.1, 0.14, 0.1, 0.2, m, f()); }
  // The outer dome, in lead, with a rib over each column, and the lantern on top.
  const R = DRUM + 0.12, prof = Array.from({ length: 29 }, (_, k): V2 => { const t = (k / 28) * 1.36; return [Math.cos(t) * R, 15.88 + Math.sin(t) * 11.3]; });
  P.lead.lathe(prof.map(([a, y]) => [a, y]), 96, I, { seed: 0.3 });
  for (let k = 0; k < 24; k++) P.lead.tube(new CatmullRomCurve3(prof.map(([a, y]) => new Vector3(Math.cos(k * STEP) * (a + 0.02), y, Math.sin(k * STEP) * (a + 0.02)))).getPoints(34).map((v): V3 => [v.x, v.y, v.z]), 0.11, 8, I, { seed: r() });
  // Small round windows low in the dome light the space between it and the painted one.
  for (let k = 0; k < 12; k++) { const m = outward((2 * k + 1) * STEP * 1 + STEP / 2, 7.72, 20.6).multiply(rotX(-0.52)); P.lead.lathe([[0.62, -0.5], [0.62, 0.3], [0.5, 0.36], [0.42, 0.3], [0.42, 0.05]], 22, m.clone().multiply(rotX(PI / 2)), { seed: r() }); P.gilt.lathe([[0.63, 0.27], [0.65, 0.31], [0.61, 0.35], [0.56, 0.34]], 22, m.clone().multiply(rotX(PI / 2)), {}); P.lit.lathe([[0.43, 0.12], [0, 0.12]], 22, m.clone().multiply(rotX(PI / 2)), { ao: 0 }); }
  const L = 26.85; S.lathe([[2.25, L - 0.35], [2.3, L - 0.1], [2.1, L], [2.1, L + 0.5], [2.24, L + 0.56], [2.24, L + 0.72], [1.2, L + 0.76]], 48, I, f());
  S.lathe([[1.12, L + 0.7], [1.12, L + 4.2]], 32, I, f()); for (let k = 0; k < 8; k++) { const a = (k * PI) / 4, m = outward(a, 1.13); pane(P.lit, m, { w: 0.5, sill: L + 1.1, spring: L + 3.2 }, 0.02, 0); archivolt(S, 0.5, L + 1.1, L + 3.2, 0.07, 0.04, m, f()); column(S, outward(a + PI / 8, 1.62, L + 0.74), 0.15, 3.1, r(), 10); }
  S.lathe([[1.1, L + 3.8], [1.82, L + 3.84], [1.82, L + 4.1], [1.98, L + 4.24], [2.02, L + 4.4], [1.7, L + 4.5]], 48, I, f());
  P.lead.lathe([[1.72, L + 4.46], [1.7, L + 4.7], [1.55, L + 5.2], [1.2, L + 5.75], [0.72, L + 6.2], [0.35, L + 6.5], [0.24, L + 6.9]], 40, I, { seed: 0.6 });
  P.gilt.lathe([[0.24, L + 6.86], [0.32, L + 6.95], [0.16, L + 7.05], [0.13, L + 7.2], [0.36, L + 7.42], [0.46, L + 7.7], [0.42, L + 7.95], [0.24, L + 8.16], [0.08, L + 8.26], [0.05, L + 9.0], [0.0, L + 10.1]], 28, I, {});
  for (const t of [0, 1, 2]) P.gilt.tube(Array.from({ length: 40 }, (_, k): V3 => { const a = (k / 40) * TAU, v = new Vector3(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0).applyMatrix4(rotY((t * PI) / 3).multiply(rotX(t ? 0.4 : 1.2))); return [v.x, v.y + L + 7.7, v.z]; }), 0.02, 6, I, {}, true);
}

// ---- The sun room ----

/** The curve of its glass, from the wall at the bottom to the Rotunda's cornice. */
export const VAULT: V2[] = [[IN, DECK + 0.42], [IN, GLASS], ...Array.from({ length: 12 }, (_, k): V2 => { const t = ((k + 1) / 12) * (PI / 2); return [DRUM + 0.1 + (IN - DRUM - 0.1) * Math.cos(t), GLASS + (EAVE - GLASS + 0.12) * Math.sin(t)]; })];
export const RIBS = 48;
/** A flat bar on edge along a curve in an upright plane through the middle, at angle `a`: narrow to whoever looks up at it, and deep across the glass. */
function flat(P: Part, line: V2[], a: number, wide: number, deep: number) {
  const c = Math.cos(a), s = Math.sin(a), at = ([r, y]: V2, side: number): V3 => [c * r - s * side, y, s * r + c * side];
  // Across the bar, at each point of its way.
  const over = line.map((_, k): V2 => { const p = line[Math.max(0, k - 1)], q = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l]; });
  const edge = (k: number, up: number): V2 => [line[k][0] + (over[k][0] * up * deep) / 2, line[k][1] + (over[k][1] * up * deep) / 2]; let run = 0;
  for (let k = 1; k < line.length; k++) {
    const was = run; run += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]);
    const face = (q: [V2, number][], n: [V3, V3], turn: boolean) => { const v = q.map(([e, side], i) => P.vertex(at(e, side), n[i > 1 ? 1 : 0], [i > 1 ? run : was, i % 3 ? deep : 0], { seed: 0.4 })); P.i.push(...(turn ? [v[0], v[2], v[1], v[0], v[3], v[2]] : [v[0], v[1], v[2], v[0], v[2], v[3]])); };
    for (const t of [1, -1]) {
      const side: V3 = [-s * t, 0, c * t], h = (t * wide) / 2, out = (j: number): V3 => [c * over[j][0] * t, over[j][1] * t, s * over[j][0] * t];
      face([[edge(k - 1, -1), h], [edge(k - 1, 1), h], [edge(k, 1), h], [edge(k, -1), h]], [side, side], t < 0);
      face([[edge(k - 1, t), -wide / 2], [edge(k - 1, t), wide / 2], [edge(k, t), wide / 2], [edge(k, t), -wide / 2]], [out(k - 1), out(k)], t > 0);
    }
  }
}
export function ribs(P: Part) {
  for (let k = 0; k < RIBS; k++) { const a = (k + 0.5) * (TAU / RIBS), main = k % 2 === 0, door = Math.abs(swing((a - PI / 4) * 4) / 4) < 2 * D, line = new CatmullRomCurve3((door ? VAULT.slice(1) : VAULT).map(([r, y]) => new Vector3(r, y, 0)), false, "centripetal").getPoints(26); if (main) flat(P, line.map((v): V2 => [v.x, v.y]), a, 0.024, 0.07); else P.tube(line.map((v): V3 => [Math.cos(a) * v.x, v.y, Math.sin(a) * v.x]), 0.014, 6, I, { seed: 0.4 }); }
  const hoop = (r: number, y: number, t: number) => P.tube(Array.from({ length: 144 }, (_, k): V3 => [Math.cos((k / 144) * TAU) * r, y, Math.sin((k / 144) * TAU) * r]), t, 6, I, { seed: 0.6 }, true);
  hoop(IN, GLASS, 0.05); for (const k of [4, 7, 10]) hoop(VAULT[k][0], VAULT[k][1], 0.015); hoop(DRUM + 0.12, EAVE + 0.1, 0.045);
}
function sunroom(P: Kit, r: () => number) {
  const W = P.white, S = P.dressed, f = () => cut({ seed: r() });
  ribs(W);
  // Glass, a sheet to each pair of ribs, and small bars between them. The doors to the terrace are at the diagonals.
  for (let k = 0; k < RIBS; k++) {
    const a0 = (k - 0.5) * (TAU / RIBS), a1 = a0 + TAU / RIBS, mid = (a0 + a1) / 2, door = Math.abs(swing((mid - PI / 4) * 4) / 4) < 2 * D, q = (g: number, [d, y]: V2): V3 => [Math.cos(g) * d, y, Math.sin(g) * d];
    for (let j = door ? 2 : 1; j < VAULT.length; j++) { const [p, o] = [VAULT[j - 1], VAULT[j]], l = Math.hypot(o[0] - p[0], o[1] - p[1]), n: V3 = [(Math.cos(mid) * (o[1] - p[1])) / l, (p[0] - o[0]) / l, (Math.sin(mid) * (o[1] - p[1])) / l]; const v = [q(a0, p), q(a1, p), q(a1, o), q(a0, o)].map((c, i) => P.clear.vertex(c, n, [i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0], { ao: 0.5, seed: r() })); P.clear.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); }
    if (door) continue;
    const { m, w } = between(polar(a1, IN), polar(a0, IN)); for (const y of [DECK + 0.95, DECK + 1.55]) W.box(0, y, 0, w, 0.028, 0.035, m, { bevel: 0.006 });
    S.box(0, DECK + 0.2, 0, w + 0.02, 0.4, 0.26, m, f()); S.box(0, DECK + 0.42, 0, w + 0.03, 0.06, 0.36, m, f());
    // Under the eaves a frieze of small circles.
    for (const x of [-0.6, -0.2, 0.2, 0.6]) W.tube(Array.from({ length: 14 }, (_, j): V3 => [(x * w) / 1.74 + Math.cos((j / 14) * TAU) * 0.13, GLASS - 0.2 + Math.sin((j / 14) * TAU) * 0.13, 0]), 0.012, 5, m, {}, true); W.box(0, GLASS - 0.37, 0, w, 0.03, 0.04, m, { bevel: 0.006 });
  }
  // Cresting along the edge of the roof.
  for (let k = 0; k < 288; k++) { const m = outward((k / 288) * TAU, IN + 0.06, GLASS + 0.06); W.add(new ExtrudeGeometry(leaf(0.2, 0.09), { depth: 0.014, bevelEnabled: false, curveSegments: 3 }), m.clone().multiply(rotZ(PI / 2)), {}); }
  girdle(W, [[IN + 0.02, GLASS - 0.07], [IN + 0.14, GLASS - 0.03], [IN + 0.16, GLASS + 0.04], [IN + 0.02, GLASS + 0.07]], whole(96), {});
  // The doors, folded back outside.
  for (let k = 0; k < 4; k++) { const a = PI / 4 + (k * PI) / 2, m = outward(a, IN); for (const s of [-1, 1]) { W.box(s * 0.84, DECK + 1.1, 0, 0.09, 2.2, 0.12, m, { bevel: 0.01 }); const q = m.clone().multiply(move(s * 0.84, DECK, 0.05)).multiply(rotY(-s * 0.35)); for (const [x, y, w, h] of [[0.04, 1.08, 0.06, 2.1], [0.74, 1.08, 0.06, 2.1], [0.39, 0.1, 0.74, 0.16], [0.39, 2.1, 0.74, 0.08], [0.39, 0.95, 0.74, 0.05]]) W.box(s * x, y, 0, w, h, 0.045, q, { bevel: 0.008 }); P.clear.poly([[s * 0.06, 0.18, 0], [s * 0.72, 0.18, 0], [s * 0.72, 2.06, 0], [s * 0.06, 2.06, 0]], [0, 0, 1], q); P.brass.lathe([[0.012, 0], [0.012, 0.03], [0.024, 0.045], [0, 0.06]], 12, q.clone().multiply(move(s * 0.7, 0.98, 0.02)).multiply(rotX(PI / 2))); } W.box(0, GLASS - 0.02 - 0.0, 0, 1.7, 0.1, 0.12, m, { bevel: 0.01 }); S.box(0, DECK + 0.006, 0, 1.6, 0.012, 0.3, m, f()); }
  // The floor, open over the stair that comes up from the gallery, and round the lift.
  const n = 96; for (let k = 0; k < n; k++) { const a0 = (k / n) * TAU, a1 = ((k + 1) / n) * TAU, mid = (a0 + a1) / 2; tileSector(P.tiles, a0, a1, mid); }
  {
    const m = outward(RISE.angle, 0), h = RISE.half + 0.1, z0 = RISE.open, z1 = RISE.to;
    // The well: its sides below the floor, and its railing.
    const post: V2[] = [[0.03, 0], [0.034, 0.04], [0.018, 0.08], [0.016, 0.8], [0.026, 0.84], [0.018, 0.88], [0.0, 0.98]];
    for (const s of [-1, 1]) { for (let j = 0; j <= 9; j++) W.lathe(j % 9 ? [[0.011, 0.02], [0.011, 0.82]] : post, 7, m.clone().multiply(move(s * h, DECK, z0 + (j * (z1 - z0)) / 9)), {}); P.brass.tube([[s * h, DECK + 0.86, z0], [s * h, DECK + 0.86, z1]], 0.022, 8, m); W.box(s * h, DECK + 0.1, (z0 + z1) / 2, 0.02, 0.025, z1 - z0, m, { bevel: 0.004 }); S.box(s * (h + 0.02), DECK - 0.01, (z0 + z1) / 2, 0.16, 0.06, z1 - z0 + 0.16, m, f()); }
    for (let j = 0; j <= 4; j++) W.lathe([[0.011, 0.02], [0.011, 0.82]], 7, m.clone().multiply(move(-h + (j * h) / 2, DECK, z0)), {}); P.brass.tube([[-h, DECK + 0.86, z0], [h, DECK + 0.86, z0]], 0.022, 8, m); W.box(0, DECK + 0.1, z0, 2 * h, 0.025, 0.02, m, { bevel: 0.004 }); S.box(0, DECK - 0.01, z0, 2 * h + 0.2, 0.06, 0.16, m, f());
  }
  DESKS.angles.forEach((a, k) => readingTable(P, outward(a, DESKS.r, DECK), r, k)); for (const a of PALMS) pot(P, move(...((q) => [q[0], DECK, q[1]] as V3)(polar(a, PALM))), 0.34, r());
  // Round globes hang under the ribs. They are the lamps of the place after sunset.
  for (let k = 0; k < 16; k++) { const a = ((k + 0.5) * TAU) / 16, m = outward(a, 10.9, 0); const y = 8.35; P.brass.tube([[0, y + 0.14, 0], [0, 9.95, 0]], 0.007, 5, m); P.brass.lathe([[0.03, y + 0.09], [0.05, y + 0.1], [0.045, y + 0.13], [0.012, y + 0.16]], 12, m); P.glow.lathe(bulb(0.13, y, y + 0.14), 36, m, { extra: [0.3, 0] }); }
  cage(P, r);
}
/** How far the sides of the lift's opening are from its middle. */
const WELL = 1.4;
/** Coloured tiles, laid clear of the stair's well and the lift. */
function tileSector(P: Part, a0: number, a1: number, mid: number) {
  const g = RISE.angle, well = Math.abs(swing(mid - g)) < 0.09, lift = Math.atan2(LIFT.z, LIFT.x);
  const h = RISE.half + 0.1, put = (r0: number, r1: number) => { if (r1 - r0 > 0.01) sector(P, r0, r1, DECK, a0, a1, true, { seed: 0.5 }, 1); };
  if (Math.abs(swing(mid - lift)) < 0.16) {
    // What is left of this piece outside the hexagon of the cage, cut off along one of its sides after another.
    let left: V2[] = [polar(a0, DRUM - 0.05), polar(a1, DRUM - 0.05), polar(a1, IN + 0.05), polar(a0, IN + 0.05)];
    for (let j = 0; j < 6 && left.length > 2; j++) {
      const c = Math.cos((j * PI) / 3), s = Math.sin((j * PI) / 3), off = ([x, z]: V2) => (x - LIFT.x) * c + (z - LIFT.z) * s - WELL, out: V2[] = [], within: V2[] = [];
      left.forEach((p, k) => { const q = left[(k + 1) % left.length], u = off(p), v = off(q); (u > 0 ? out : within).push(p); if (u * v < 0) { const t = u / (u - v), e: V2 = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; out.push(e); within.push(e); } });
      if (out.length > 2) P.poly(out.map(([x, z]): V3 => [x, DECK, z]), [0, 1, 0], I, { seed: 0.5 }); left = within;
    }
    return;
  }
  if (!well) return put(DRUM - 0.05, IN + 0.05);
  put(DRUM - 0.05, RISE.open); put(RISE.to, IN + 0.05);
  // Beside the well, up to its straight edge.
  const m = outward(g, 0), s = swing(mid - g) > 0 ? 1 : -1, off = Math.max(Math.abs(swing(a0 - g)), Math.abs(swing(a1 - g))), near = Math.min(Math.abs(swing(a0 - g)), Math.abs(swing(a1 - g))), at = (t: number, z: number): V3 => [-s * Math.max(h, z * Math.tan(t)), DECK, z];
  P.poly([at(near, RISE.open), at(off, RISE.open), at(off, RISE.to), at(near, RISE.to)], [0, 1, 0], m, { seed: 0.5 });
}
/** A desk that looks out over the garden, its chair, and its lamp. */
function readingTable(P: Kit, m: Matrix4, r: () => number, k: number) {
  const { w, d, high } = DESKS, f = (more: Finish = {}): Finish => ({ seed: r(), ...more }), O = P.oak;
  O.box(0, high - 0.02, 0, w, 0.04, d, m, f({ bevel: 0.012 })); O.box(0, high - 0.07, 0, w - 0.08, 0.07, d - 0.08, m, f({ bevel: 0.006 })); P.leather.poly([[-w / 2 + 0.1, high + 0.0008, -d / 2 + 0.07], [w / 2 - 0.1, high + 0.0008, -d / 2 + 0.07], [w / 2 - 0.1, high + 0.0008, d / 2 - 0.07], [-w / 2 + 0.1, high + 0.0008, d / 2 - 0.07]], [0, 1, 0], m, f());
  for (const x of [-1, 1]) for (const z of [-1, 1]) O.lathe([[0.022, 0], [0.028, 0.03], [0.018, 0.06], [0.03, 0.2], [0.034, 0.36], [0.022, 0.5], [0.03, 0.54], [0.03, high - 0.1]], 10, m.clone().multiply(move(x * (w / 2 - 0.08), 0, z * (d / 2 - 0.08))), f());
  // The chair, on the inner side, and the lamp.
  chair(P, m.clone().multiply(move((r() - 0.5) * 0.12, 0, -d / 2 - 0.2)).multiply(rotY((r() - 0.5) * 0.3)), r); deskLamp(P, m.clone().multiply(move(k % 2 ? 0.52 : -0.52, high, 0.1)));
}
/** A chair with a leather seat. Whoever sits on it looks along z. */
export function chair(P: Kit, c: Matrix4, r: () => number) {
  const O = P.oak, f = (more: Finish = {}): Finish => ({ seed: r(), ...more }); O.box(0, 0.44, 0, 0.46, 0.04, 0.44, c, f({ bevel: 0.014 })); P.leather.box(0, 0.468, 0, 0.42, 0.03, 0.4, c, { bevel: 0.014, seed: r() });
  for (const x of [-1, 1]) { O.box(x * 0.2, 0.21, 0.18, 0.036, 0.43, 0.036, c, f({ grain: 1 })); O.tube([[x * 0.2, 0, -0.22], [x * 0.2, 0.45, -0.2], [x * 0.205, 0.95, -0.29]], 0.018, 7, c, f()); O.box(x * 0.2, 0.16, 0, 0.02, 0.025, 0.38, c, f({ grain: 2 })); } O.box(0, 0.93, -0.285, 0.44, 0.09, 0.025, c, f({ bevel: 0.01 })); O.box(0, 0.68, -0.245, 0.4, 0.05, 0.02, c, f({ bevel: 0.008 })); for (let j = -2; j <= 2; j++) O.box(j * 0.075, 0.8, -0.265, 0.014, 0.2, 0.014, c, f({ grain: 1 }));
}
/** A lamp of the same family as those on the librarian's desk. */
export function deskLamp(P: Kit, l: Matrix4) {
  P.brass.lathe([[0.075, 0], [0.075, 0.008], [0.045, 0.018], [0.014, 0.026], [0.009, 0.05], [0.0075, 0.28], [0.014, 0.3]], 18, l); P.shade.lathe([[0.118, 0.27], [0.12, 0.278], [0.098, 0.335], [0.055, 0.38], [0.02, 0.394]], 36, l, { extra: [0, 0] }); P.shade.lathe([[0.018, 0.388], [0.053, 0.374], [0.095, 0.33], [0.116, 0.271]], 36, l, { extra: [1, 0] }); P.brass.lathe([[0.02, 0.39], [0.018, 0.405], [0.007, 0.412], [0.009, 0.43], [0, 0.436]], 10, l); P.glow.lathe([[0, 0.28], [0.017, 0.29], [0.022, 0.315], [0.013, 0.345], [0, 0.35]], 10, l, { extra: [0.8, 0] });
}
function pot(P: Kit, m: Matrix4, R: number, seed: number) { P.terra.lathe(([[0.68, 0], [0.7, 0.04], [0.8, 0.5], [0.92, 1.1], [1.0, 1.42], [1.06, 1.46], [1.06, 1.6], [0.98, 1.64], [0.92, 1.6], [0.9, 1.45]] as V2[]).map(([a, y]) => [a * R, y * R]), 26, m, { seed }); P.soil.lathe([[0.92 * R, 1.5 * R], [0, 1.54 * R]], 20, m, {}); }
/** Where the lift arrives: a cage of iron and glass with a small roof. Its gate looks west, over the lake. */
function cage(P: Kit, r: () => number) {
  const m = move(LIFT.x, DECK, LIFT.z), R = 1.42, hex = (j: number, q = R): V2 => { const a = (j - 0.5) * (PI / 3), d = q / Math.cos(PI / 6); return [Math.cos(a) * d, Math.sin(a) * d]; };
  // A kerb of stone round the opening, which goes down beside the car.
  for (let j = 0; j < 6; j++) { const [a, b, c, d] = [hex(j, 1.345), hex(j + 1, 1.345), hex(j + 1, WELL + 0.05), hex(j, WELL + 0.05)], g = (j * PI) / 3, up = 0.012, f = { seed: r(), extra: [1, 0] as V2 }; P.dressed.poly([[...a], [...b], [...c], [...d]].map(([x, z]): V3 => [x, up, z]), [0, 1, 0], m, f); P.dressed.poly([[a[0], -0.3, a[1]], [b[0], -0.3, b[1]], [b[0], up, b[1]], [a[0], up, a[1]]], [-Math.cos(g), 0, -Math.sin(g)], m, f); P.dressed.poly([[d[0], -0.01, d[1]], [c[0], -0.01, c[1]], [c[0], up, c[1]], [d[0], up, d[1]]], [Math.cos(g), 0, Math.sin(g)], m, f); }
  for (let j = 0; j < 6; j++) {
    const [x, z] = hex(j), [a, b] = hex(j + 1), way = j === 3; P.iron.box(0, 1.2, 0, 0.07, 2.4, 0.07, m.clone().multiply(move(x, 0, z)), { bevel: 0.01, seed: r() }); P.brass.lathe([[0.03, 2.4], [0.05, 2.44], [0.05, 2.5], [0.02, 2.56], [0, 2.62]], 10, m.clone().multiply(move(x, 0, z)));
    const { m: q, w } = between([a, b], [x, z]), n = m.clone().multiply(q);
    P.iron.box(0, 2.34, 0, w, 0.12, 0.05, n, { bevel: 0.008, seed: r() }); if (way) continue;
    P.iron.box(0, 0.06, 0, w, 0.12, 0.05, n, { bevel: 0.008, seed: r() }); P.brass.box(0, 0.98, 0, w - 0.06, 0.04, 0.045, n, { bevel: 0.01 }); P.clear.poly([[-w / 2, 0.12, 0], [w / 2, 0.12, 0], [w / 2, 2.28, 0], [-w / 2, 2.28, 0]], [0, 0, 1], n);
    for (let k = -5; k <= 5; k++) { P.iron.tube([[(k * w) / 11, 0.12, 0], [(k * w) / 11, 0.94, 0]], 0.008, 5, n); } for (const s of [-1, 1]) P.brass.tube(Array.from({ length: 12 }, (_, i): V3 => [s * (0.2 + 0.18 * Math.cos((i / 12) * TAU)), 1.75 + 0.18 * Math.sin((i / 12) * TAU), 0]), 0.008, 5, n, {}, true);
  }
  P.lead.lathe([[1.72, 2.4], [1.7, 2.48], [1.35, 2.72], [0.8, 2.95], [0.3, 3.1], [0.12, 3.2]], 6, m.clone().multiply(rotY(PI / 6)), { seed: r() }); P.gilt.lathe([[0.08, 3.16], [0.12, 3.22], [0.05, 3.28], [0.11, 3.4], [0.09, 3.5], [0, 3.6]], 14, m, {}); P.iron.lathe([[1.6, 2.4], [0, 2.4]].reverse() as V2[], 6, m.clone().multiply(rotY(PI / 6)), {});
}

/** `where`: a list of the places where the balusters of the terrace stand, for turned.ts. */
export function buildShell(where: number[] = []) {
  const facade = kit(), crown = kit(), r = dice(1851);
  ringWall(facade, r); portico(facade, r); turrets(facade, r); terrace(crown, r, where); drum(crown, r); sunroom(crown, r);
  return { facade, crown };
}
