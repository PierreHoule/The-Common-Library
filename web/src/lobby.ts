// What stands in the lobby, the vaulted hall in the west wing: piers, bookcases with an alcove between each two of them, seats,
// a blind arcade along the inner wall, carpets, lamps, the model of the library and two old instruments. Pure geometry; the walls
// are in wings.ts, the vaults in vault.ts, and the volumes on the shelves in catalogue.ts.

import { keep, NICHE } from "./keepsakes.ts";
import { ExtrudeGeometry, Matrix4, Path, Shape, ShapeGeometry, Vector3 } from "three";
import { dice, type Finish, type Part } from "./build.ts";
import { MODEL } from "./model.ts";
import { STEP } from "./plan.ts";
import { move } from "./room.ts";
import { BAYS, inLobby, LIGHTS, LOBBY, OUT, SHAFTS, THICK, TURRETS, WALLS, WINGS } from "./ring.ts";
import { chair, deskLamp, lantern, outward, rotX, rotY, rotZ, sector, type Kit, type V2, type V3 } from "./shell.ts";
import { sweep, vaults } from "./vault.ts";

const PI = Math.PI, TAU = PI * 2, D = PI / 180, INNER = WALLS.inner, RI = OUT - THICK - 0.003, PLANE = RI * Math.cos(5 * D), L_ = LOBBY;
/** A frame in the lobby whose z looks outwards. Its x runs towards the front door's right hand, where the angles grow less. */
export const hallAt = (t: number, r: number, y = 0) => outward(PI + t, r, y);
const f2 = (r: () => number) => (more: Finish = {}): Finish => ({ seed: r(), extra: [1, 0], bevel: 0.012, ...more });

// ---- Stone ----

/** The outline of a pier: a core with eight shafts round it. */
const CLUSTER = (() => { const n = 96, out: V2[] = []; for (let k = 0; k < n; k++) { const a = (k / n) * TAU, q = Math.abs(((a / (PI / 4) + 0.5) % 1) - 0.5) * (PI / 4), far = 0.74, own = 0.26, s = Math.sin(q) * far, r = s < own ? Math.cos(q) * far + Math.sqrt(own * own - s * s) : 0; const d = Math.max(0.8, r); out.push([Math.cos(a) * d, Math.sin(a) * d]); } return out; })();
function shaft(P: Part, m: Matrix4, R: number, y0: number, y1: number, seed: number) {
  const n = CLUSTER.length, first = P.p.length / 3, a = new Vector3(), v = new Vector3(); let run = 0;
  for (let k = 0; k <= n; k++) { const p = CLUSTER[k % n], b = CLUSTER[(k + n - 1) % n], c = CLUSTER[(k + 1) % n]; if (k) run += Math.hypot(p[0] - b[0], p[1] - b[1]) * R; v.set(c[1] - b[1], 0, b[0] - c[0]).transformDirection(m); const dark = 0.35 * (1 - Math.min(1, (Math.hypot(...p) - 0.8) / 0.12)); for (const y of [y0, y1]) { a.set(p[0] * R, y, p[1] * R).applyMatrix4(m); P.vertex([a.x, a.y, a.z], [v.x, v.y, v.z], [y, run], { seed }, [2, dark]); } }
  for (let k = 0; k < n; k++) { const o = first + k * 2; P.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
}
const BASE: V2[] = [[1.36, 0], [1.36, 0.13], [1.34, 0.15], [1.2, 0.165], [1.25, 0.18], [1.29, 0.205], [1.25, 0.235], [1.12, 0.25], [1.1, 0.262], [1.13, 0.275], [1.14, 0.295], [1.08, 0.315], [0.94, 0.325]];
const CAPITAL: V2[] = [[0.3, -0.42], [0.94, -0.42], [1.04, -0.415], [1.07, -0.395], [1.04, -0.375], [0.95, -0.365], [0.95, -0.33], [0.955, -0.27], [0.98, -0.2], [1.04, -0.15], [1.13, -0.116], [1.26, -0.1], [1.36, -0.07], [1.38, -0.045], [1.36, -0.015], [1.2, 0], [0, 0.004]];
/** The middle of a leaf cut in stone, from its foot to its tip: how far out it is for a pier of one, and how high, in metres. It lies against the bell, and its tip leans out under the edge. */
const SPINE: V2[] = [[0.96, -0.368], [0.968, -0.32], [0.985, -0.268], [1.015, -0.218], [1.065, -0.174], [1.14, -0.142], [1.235, -0.127], [1.325, -0.132], [1.39, -0.158], [1.395, -0.19]];
/** How wide it is there: a stalk, two pairs of lobes with deep cuts between them, and a tip of three points. */
const LOBES: V2[] = [[0, 0.07], [0.1, 0.06], [0.17, 0.12], [0.3, 0.33], [0.37, 0.35], [0.42, 0.19], [0.46, 0.13], [0.53, 0.27], [0.6, 0.32], [0.65, 0.17], [0.7, 0.11], [0.78, 0.19], [0.84, 0.18], [0.92, 0.09], [1, 0.012]];
const along = (line: V2[], t: number): V2 => { const u = Math.max(0, Math.min(1, t)) * (line.length - 1), k = Math.min(line.length - 2, Math.floor(u)), v = u - k, p = line[Math.max(0, k - 1)], a = line[k], b = line[k + 1], c = line[Math.min(line.length - 1, k + 2)], h = (i: 0 | 1) => 0.5 * (2 * a[i] + (b[i] - p[i]) * v + (2 * p[i] - 5 * a[i] + 4 * b[i] - c[i]) * v * v + (3 * a[i] - p[i] - 3 * b[i] + c[i]) * v ** 3); return [h(0), h(1)]; };
const wide = (t: number) => { let k = 1; while (k < LOBES.length - 1 && LOBES[k][0] < t) k++; const [a, p] = LOBES[k - 1], [b, q] = LOBES[k], u = Math.max(0, Math.min(1, (t - a) / (b - a))); return p + (q - p) * u; };
/** A leaf with its rib, its lobes and the hollows between its veins. `big`: a full one over a shaft; the others stand behind them, narrower and a little taller. */
function leaf(P: Part, m: Matrix4, R: number, c: number, big: boolean, seed: number, fine: boolean) {
  const rows = fine ? 26 : 14, cols = fine ? 8 : 4, slim = big ? 1 : 0.72, a = new Vector3(), n = new Vector3(), p0 = new Vector3(), p1 = new Vector3(), thick = big ? 0.075 : 0.045;
  // `u` runs from the foot to the tip, `v` from one edge to the other. The lobes reach up beyond where they spring from.
  const at = (u: number, v: number, back: number, out: Vector3) => {
    const e = Math.abs(v), t = Math.min(1, u + 0.075 * e * Math.sin(Math.min(1, u * 1.15) * PI)), [x, y] = along(SPINE, t), [x1, y1] = along(SPINE, Math.min(1, t + 0.03)), [x0, y0] = along(SPINE, Math.max(0, t - 0.03)), dx = (x1 - x0) * R, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, vein = Math.sin(u * 19 - e * 2.2);
    const high = back ? -0.15 : 0.55 + 0.45 * Math.exp(-((e / 0.16) ** 2)) + 0.28 * e * e + 0.16 * vein * e * (1 - e) * 4, h = thick * R * high * 1.25 * Math.min(1, 0.35 + u * 3);
    // It follows the round of the bell.
    const z = wide(u) * slim * v * R, r = (x - (big ? 0 : 0.03)) * R + (dy / l) * h; return out.set(r * Math.cos(z / R * 0.9), (y * c) - (dx / l) * h * c, r * Math.sin(z / R * 0.9) / 0.9);
  };
  const first = P.p.length / 3, w = cols + 1;
  for (const back of [0, 1]) for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const u = i / rows, v = (j / cols) * 2 - 1, e = Math.abs(v); at(u, v, back, a); const du = at(Math.min(1, u + 0.02), v, back, p0).clone().sub(at(Math.max(0, u - 0.02), v, back, p1)), dv = at(u, Math.min(1, v + 0.12), back, p0).clone().sub(at(u, Math.max(-1, v - 0.12), back, p1)); n.copy(du).cross(dv); if (n.lengthSq() < 1e-18) n.set(1, 0, 0); n.normalize(); if (back) n.negate();
    const dark = back ? 0.45 : 0.42 * (1 - Math.exp(-((e / 0.2) ** 2))) * (1 - e) + (u < 0.2 ? 0.25 * (1 - u * 5) : 0); a.applyMatrix4(m); n.transformDirection(m); P.vertex([a.x, a.y, a.z], [n.x, n.y, n.z], [u * 0.4, v * 0.1], { seed }, [1, dark]);
  }
  const B = (rows + 1) * w; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const o = first + i * w + j, d = o + w; P.i.push(o, d, o + 1, o + 1, d, d + 1); if (i > rows * 0.4) P.i.push(o + B, o + B + 1, d + B, o + B + 1, d + B + 1, d + B); }
  // Its edges.
  for (const s of [-1, 1]) { const g = P.p.length / 3; for (let i = 0; i <= rows; i++) for (const back of [0, 1]) { at(i / rows, s, back, a).applyMatrix4(m); n.set(0, 0.25, s).normalize().transformDirection(m); P.vertex([a.x, a.y, a.z], [n.x, n.y, n.z], [i * 0.02, back * 0.02], { seed }, [1, 0.3]); } for (let i = 0; i < rows; i++) { const o = g + i * 2; if (s > 0) P.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); else P.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
}
/** One of the piers, or, let into a wall, half of one. */
function pier(P: Part, x: number, z: number, R: number, r: () => number) {
  const m = move(x, 0, z).multiply(rotY(r() * 0)), high = L_.spring, seed = r(), f: Finish = { seed, extra: [1, 0] }, k = R / 0.3;
  shaft(P, m, R, 0.32 * Math.min(1, k), high - 0.4 * Math.min(1, k), seed); P.lathe(BASE.map(([a, y]): V2 => [a * R, y * Math.min(1, k)]), 40, m, f); P.lathe(CAPITAL.map(([a, y]): V2 => [a * R, high + y * Math.min(1, k)]), 40, m, f);
  // Leaves that grow up the bell and curl over under its edge: a large one over each shaft, and a small one between.
  const c = Math.min(1, k); for (let j = 0; j < 16; j++) leaf(P, m.clone().multiply(rotY(((j + 0.5) / 16) * TAU + PI / 16)).multiply(move(0, high, 0)), R, c, j % 2 === 1, seed, k > 0.9);
}
/** The points of a pointed opening, from its left foot over the top to the right one. */
const lancet = (x: number, w: number, sill: number, spring: number, n = 8): V2[] => { const out: V2[] = [[x - w / 2, sill]]; for (let k = 0; k <= n; k++) { const a = PI - (k / n) * (PI / 3); out.push([x + w / 2 + Math.cos(a) * w, spring + Math.sin(a) * w]); } for (let k = n - 1; k >= 0; k--) { const a = (k / n) * (PI / 3); out.push([x - w / 2 + Math.cos(a) * w, spring + Math.sin(a) * w]); } out.push([x + w / 2, sill]); return out; };
const shape = (p: V2[]) => { const s = new Shape(); p.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
/** Where the niches are in a wall: between two places along it, so many of them. */
type Span = [from: number, to: number, n: number]; const opens = (spans: Span[]) => spans.flatMap(([a, b, n]) => Array.from({ length: n }, (_, k) => ({ x: a + ((k + 0.5) * (b - a)) / n, w: (b - a) / n - 0.13 })));
/** The sides of the inner wall that have no door, from left to right for whoever stands in the hall, where x runs to the right. The shafts of the vault divide them. */
const ARCADES = (() => { const h = INNER * Math.tan(STEP / 2), X = (t: number, c: number) => -Math.tan((t - c) * D) * INNER, side = (s: number) => { const at = X(s * 29, s * 30), far = X(s * 39, s * 45), a: Span = s > 0 ? [-h, at - 0.26, 3] : [at + 0.26, h, 3], b: Span = s > 0 ? [at + 0.26, h, 2] : [-h, at - 0.26, 2]; return { broad: { m: hallAt(s * 30 * D, INNER), x0: -h, x1: h, spans: [a, b] }, last: { m: hallAt(s * 45 * D, INNER), x0: s > 0 ? 0.27 : -h, x1: s > 0 ? h : -0.27, spans: [s > 0 ? [0.34, far - 0.26, 1] : [far + 0.26, -0.34, 1]] as Span[] } }; }; return { left: side(1), right: side(-1) }; })();
/** The twelve niches, from left to right: the middle of each sill, and how wide it is. */
export const NICHES = [ARCADES.left.last, ARCADES.left.broad, ARCADES.right.broad, ARCADES.right.last].flatMap(({ m, spans }) => opens(spans).sort((a, b) => a.x - b.x).map(({ x, w }) => ({ m: m.clone().multiply(move(x, NICHE.sill, 0)), w })));
/** The inner wall where it has no door: a stone bench, and over it small pointed niches between slender shafts. */
function arcade(P: Part, m: Matrix4, x0: number, x1: number, high: number, spans: Span[], r: () => number) {
  const f = f2(r), { sill, spring, deep } = NICHE, s = shape([[x0, 0], [x1, 0], [x1, high], [x0, high]]), wide = opens(spans);
  for (const n of wide) s.holes.push(shape(lancet(n.x, n.w, sill, spring))); P.add(new ShapeGeometry(s), m, { seed: r(), extra: [0, 0] });
  const out = new Vector3(0, 0, 1).transformDirection(m);
  for (const n of wide) {
    const p = lancet(n.x, n.w, sill, spring), seed = r(); // Its back is painted: see keepsakes.ts.
    for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); P.poly([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -deep], [a[0], a[1], -deep]], [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0], m, { seed, extra: [1, 0.2] }); }
    // The moulding over it.
    const line = lancet(n.x, n.w + 0.03, spring, spring).slice(1, -1).map(([x, y]) => new Vector3(x, y, 0.004).applyMatrix4(m)); sweep(P, line, (k) => { const t = new Vector3().subVectors(line[Math.min(line.length - 1, k + 1)], line[Math.max(0, k - 1)]).normalize(); return new Vector3().crossVectors(t, out).normalize(); }, [[-0.055, -0.01], [-0.055, 0.03], [-0.03, 0.05], [0, 0.055], [0.022, 0.04], [0.03, 0.01], [0.03, -0.03]], { seed: r(), extra: [1, 0] }, () => 0, false, out);
  }
  for (const [a, b, n] of spans) for (let k = 0; k <= n; k++) { const q = m.clone().multiply(move(a + ((b - a) * k) / n, 0, 0.012)); P.lathe([[0.056, sill - 0.09], [0.056, sill - 0.04], [0.04, sill - 0.015], [0.03, sill], [0.028, sill + 0.02], [0.028, spring - 0.13], [0.038, spring - 0.115], [0.03, spring - 0.1], [0.034, spring - 0.06], [0.056, spring - 0.03], [0.058, spring], [0, spring + 0.004]], 12, q, f()); }
  // The bench.
  const h = L_.bench.high; bench(P, m, x0, x1, r); P.box((x0 + x1) / 2, h + 0.065, 0.03, x1 - x0, 0.13, 0.06, m, f({ bevel: 0.015 }));
}
/** A stone bench along a side of the inner wall. The wall turns away at the corners of its sides, so the bench grows wider outwards and meets the next one. */
function bench(P: Part, m: Matrix4, x0: number, x1: number, r: () => number) {
  const { deep, high } = L_.bench, h = INNER * Math.tan(STEP / 2), t = Math.tan(STEP / 2), a = (z: number) => (x0 < -h + 0.01 ? x0 - z * t : x0), b = (z: number) => (x1 > h - 0.01 ? x1 + z * t : x1), f: Finish = { seed: r(), extra: [1, 0] }, e = 0.02, low = high - 0.09, back: Finish = { seed: r(), extra: [0, 0.22] };
  P.poly([[a(0), high, 0], [b(0), high, 0], [b(deep - e), high, deep - e], [a(deep - e), high, deep - e]], [0, 1, 0], m, f); P.poly([[a(deep - e), high, deep - e], [b(deep - e), high, deep - e], [b(deep), high - e, deep], [a(deep), high - e, deep]], [0, 1, 1], m, f); P.poly([[a(deep), low, deep], [b(deep), low, deep], [b(deep), high - e, deep], [a(deep), high - e, deep]], [0, 0, 1], m, f); P.poly([[a(0), low, 0], [b(0), low, 0], [b(deep), low, deep], [a(deep), low, deep]], [0, -1, 0], m, f);
  const d = deep - 0.09; P.poly([[a(d), 0, d], [b(d), 0, d], [b(d), low, d], [a(d), low, d]], [0, 0, 1], m, back); for (const [x, s] of [[x0, -1], [x1, 1]]) if (Math.abs(Math.abs(x) - h) > 0.01) { P.poly([[x, low, 0], [x, low, deep], [x, high, deep], [x, high, 0]], [s, 0, 0], m, f); P.poly([[x, 0, 0], [x, 0, d], [x, low, d], [x, low, 0]], [s, 0, 0], m, back); }
}

// ---- Carpets ----

const THIN = 0.014;
/** A piece of carpet. Each corner has its place on the floor and, in metres from the middle of the carpet, where it is in the pattern. `data`: which carpet it is; `half`: half its length and breadth. */
function cloth(P: Part, corners: [V2, V2][], data: number, half: V2, edges: boolean[]) {
  const first = P.p.length / 3, f: Finish = { ao: data, seed: 0.5 }; for (const [[x, z], uv] of corners) P.vertex([x, THIN, z], [0, 1, 0], uv, f, half);
  const turn = (corners[1][0][0] - corners[0][0][0]) * (corners[2][0][1] - corners[0][0][1]) - (corners[1][0][1] - corners[0][0][1]) * (corners[2][0][0] - corners[0][0][0]) > 0; for (let k = 2; k < corners.length; k++) P.i.push(first, ...(turn ? [first + k, first + k - 1] : [first + k - 1, first + k]));
  corners.forEach(([p, uv], k) => { if (!edges[k]) return; const [q, uw] = corners[(k + 1) % corners.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), n: V3 = turn ? [dz / l, 0, -dx / l] : [-dz / l, 0, dx / l], o = P.p.length / 3; for (const [[x, z], u, y] of [[p, uv, 0], [q, uw, 0], [q, uw, THIN], [p, uv, THIN]] as [V2, V2, number][]) P.vertex([x, y, z], n, u, f, half); P.i.push(...(turn ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3])); });
}
export const CARPET = { runner: 0, round: 1, rug: 2 };
const flat = (m: Matrix4, x: number, z: number): V2 => { const v = new Vector3(x, 0, z).applyMatrix4(m); return [v.x, v.z]; };
/** A carpet with straight sides, as long as twice `a` along x or z of its frame. */
function strip(P: Part, m: Matrix4, a: number, b: number, along: "x" | "z", data: number) { const at = (s: number, t: number): [V2, V2] => [along === "x" ? flat(m, s * a, t * b) : flat(m, t * b, s * a), [s * a, t * b]]; cloth(P, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], data, [a, b], [true, true, true, true]); }
/** One that follows the curve of the hall. */
function bend(P: Part, t0: number, t1: number, r: number, b: number, data: number) { const n = Math.ceil((t1 - t0) / (1.5 * D)), a = ((t1 - t0) * r) / 2, at = (k: number, s: number): [V2, V2] => { const t = t0 + ((t1 - t0) * k) / n; return [inLobby(t, r + s * b), [(t - (t0 + t1) / 2) * r, s * b]]; }; for (let k = 0; k < n; k++) cloth(P, [at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1)], data, [a, b], [true, k === n - 1, true, k === 0]); }
function disc(P: Part, m: Matrix4, R: number, data: number) { const n = 64, at = (k: number): [V2, V2] => { const a = (k / n) * TAU, p: V2 = [Math.cos(a) * R, Math.sin(a) * R]; return [flat(m, ...p), p]; }; for (let k = 0; k < n; k++) cloth(P, [at(k), at(k + 1), [flat(m, 0, 0), [0, 0]]], data, [R, R], [true, false, false]); }
/** Where they lie: from the front door to the model, on to the passage, and along the middle aisle to the wings on either side. */
export const ROUND = 1.78;
function carpets(P: Part) {
  const m = L_.model.r, side = 2.62; strip(P, hallAt(0, m), side, side, "x", CARPET.runner);
  strip(P, hallAt(0, (m + side + 24.98) / 2 + 0.01), (24.98 - m - side) / 2 - 0.03, 0.98, "z", CARPET.runner); strip(P, hallAt(0, (13.72 + m - side) / 2), (m - side - 13.72) / 2 - 0.03, 0.98, "z", CARPET.runner);
  const turn = (ROUND + 0.09) / m; for (const s of [-1, 1]) { const mid = 24 * D, a = (side + 0.12) / m, piece = (p: number, q: number) => bend(P, s > 0 ? p : -q, s > 0 ? q : -p, m, 1.22, CARPET.runner); piece(a, mid - turn); piece(mid + turn, 43.4 * D); disc(P, hallAt(s * mid, m), ROUND, CARPET.round); }
  for (const t of LIGHTS) strip(P, hallAt(t, L_.table.r - 0.12), 1.42, 0.98, "x", CARPET.rug);
}

// ---- Seats ----

/** Where one can sit in the hall: what it is, where one stands before it, which way one looks, how far back and down one goes, and the box to point at. */
export interface Seat { says: string; at: [number, number, number]; look: number; deep: number; down: number; m: Matrix4; lo: [number, number, number]; hi: [number, number, number] }
export const SEATS: Seat[] = (() => {
  const out: Seat[] = [], { table, settle } = L_, put = (says: string, t: number, r: number, x: number, look: number, deep: number, down: number, box: number, lo: Seat["lo"], hi: Seat["hi"]) => { const at = new Vector3(x, 0, r).applyMatrix4(hallAt(t, 0)); out.push({ says, at: [at.x, 0, at.z], look, deep, down, m: hallAt(t, box), lo, hi }); };
  for (const t of LIGHTS) {
    put("A table in an alcove", t, 22.55, 0, PI + t, -0.45, 0.42, table.r, [-table.w / 2, 0, -0.75], [table.w / 2, 1.05, table.d / 2]);
    for (const x of [-1.15, 0, 1.15]) put("A window seat", t, 24.44, x, t, 0.6, 0.45, 25.08, [x - 0.57, 0, -0.22], [x + 0.57, 0.62, 0.22]);
  }
  for (const s of [-1, 1]) { const x = s * settle.x; put("A settle", 0, 24.22, x, 0, 0.5, 0.45, settle.r + 0.04, [x - settle.half, 0, -0.25], [x + settle.half, 1, 0.25]); for (const g of [24.6, 33.5]) put("A stone bench", s * g * D, 14.2, 0, PI + s * g * D, 0.52, 0.46, 13.56, [-0.5, 0, -0.2], [0.5, 0.6, 0.25]); }
  return out;
})();

// ---- Oak ----

/** Where the shelves of a bookcase are: the first stands on the ledge, and what a volume may measure there. */
export const SHELF = { base: 0.66, pitch: 0.415, rows: 4, board: 0.028, front: 0.285, half: 1.355 };
export interface Row { /** The frame of a side of a bookcase: x along the shelf, y up, z towards the reader. */ m: Matrix4; x: number; y: number; half: number; face: number; row: number }
/** Every length of shelf in the order in which the volumes stand: round the hall from the south to the north, and on each side of a bookcase from the top down. */
export function rows(): Row[] {
  const out: Row[] = []; let face = 0;
  for (const t of L_.cases) for (const s of [-1, 1]) {
    // Whoever looks at it from the side where the angles are less has the wall on the left.
    const mid = (L_.stall.from + L_.stall.to) / 2, m = hallAt(t, mid).multiply(rotY(s < 0 ? PI / 2 : -PI / 2)); for (let row = 0; row < SHELF.rows; row++) for (const x of [-1, 1]) out.push({ m, x: x * (SHELF.half / 2 + 0.018), y: SHELF.base + (SHELF.rows - 1 - row) * SHELF.pitch, half: SHELF.half / 2 - 0.012, face, row }); face++;
  }
  return out;
}
function stalls(P: Kit, r: () => number) {
  const f = (more: Finish = {}): Finish => ({ seed: r(), bevel: 0.006, ...more }), O = P.oak, { from, to, half } = L_.stall, long = to - from, top = SHELF.base + SHELF.rows * SHELF.pitch;
  for (const t of L_.cases) {
    const m = hallAt(t, (from + to) / 2); O.box(0, 0.05, 0, half * 2 + 0.03, 0.1, long, m, f({ grain: 2, bevel: 0.012 })); O.box(0, 0.35, 0, half * 2 - 0.03, 0.52, long - 0.02, m, f({ grain: 2 })); O.box(0, SHELF.base - 0.03, 0, half * 2 + 0.05, 0.045, long, m, f({ grain: 2, bevel: 0.014 }));
    O.box(0, (SHELF.base + top) / 2, 0, 0.03, top - SHELF.base, long - 0.04, m, f({ grain: 2, ao: 0.5 })); for (const z of [-long / 2 + 0.03, 0, long / 2 - 0.03]) O.box(0, (SHELF.base + top) / 2 - 0.01, z, half * 2 - 0.02, top - SHELF.base + 0.02, z ? 0.055 : 0.036, m, f({ grain: 1 }));
    for (let k = 1; k <= SHELF.rows; k++) O.box(0, SHELF.base + k * SHELF.pitch - SHELF.board / 2, 0, SHELF.front * 2, SHELF.board, long - 0.05, m, f({ grain: 2, ao: 0.9 }));
    for (const s of [-1, 1]) {
      // Panels below, with pointed heads; above, a cornice and a row of small pointed leaves.
      const q = m.clone().multiply(rotY((s * PI) / 2)), z = half - 0.015; for (let k = 0; k < 4; k++) { const x = (k - 1.5) * (long / 4), w = long / 4 - 0.1; O.box(x, 0.35, z + 0.004, w, 0.42, 0.022, q, f({ grain: 1, bevel: 0.016 })); O.box(x, 0.35, z + 0.014, w - 0.11, 0.31, 0.022, q, f({ grain: 1, bevel: 0.018 })); if (k % 2) P.brass.lathe([[0.007, 0], [0.007, 0.014], [0.015, 0.022], [0.014, 0.032], [0, 0.036]], 10, q.clone().multiply(move(x - w / 2 - 0.05, 0.38, z + 0.004)).multiply(rotX(PI / 2)), f()); }
      for (const [y, h, d] of [[top + 0.035, 0.08, 0.31], [top + 0.095, 0.045, 0.345], [top + 0.13, 0.03, 0.365]]) O.box(0, y, d / 2, long, h, d, q, f({ grain: 0, bevel: 0.012 }));
      { const n = 16, w = long / n; for (let k = 0; k < n; k++) O.add(CREST, q.clone().multiply(move((k - (n - 1) / 2) * w, top + 0.143, 0.318)).multiply(scaled(w / PITCH, 1, 1)), f({ grain: 1 })); }
      // Slender shafts at the ends and in the middle.
      for (const x of [-long / 2 + 0.03, 0, long / 2 - 0.03]) O.lathe([[0.03, SHELF.base], [0.03, SHELF.base + 0.05], [0.017, SHELF.base + 0.075], [0.015, SHELF.base + 0.1], [0.015, top - 0.12], [0.024, top - 0.1], [0.018, top - 0.08], [0.032, top - 0.03], [0.032, top]], 10, q.clone().multiply(move(x, 0, half - 0.022)), f());
    }
    O.box(0, top + 0.1, 0, half * 2 - 0.02, 0.09, long - 0.02, m, f({ grain: 2 }));
    gable(P, m.clone().multiply(move(0, 0, -long / 2)).multiply(rotY(PI)), half, top, r);
  }
}
/** One length of the pierced board that stands on the cornices: an opening with four lobes, and over it a point that ends in three leaves. */
const PITCH = 0.17, scaled = (x: number, y: number, z: number) => new Matrix4().makeScale(x, y, z);
const CREST = (() => {
  const s = new Shape(), w = PITCH / 2; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, 0.112); s.quadraticCurveTo(0.03, 0.12, 0.016, 0.15); s.lineTo(0.034, 0.157); s.quadraticCurveTo(0.036, 0.176, 0.016, 0.174); s.lineTo(0, 0.205); s.lineTo(-0.016, 0.174); s.quadraticCurveTo(-0.036, 0.176, -0.034, 0.157); s.lineTo(-0.016, 0.15); s.quadraticCurveTo(-0.03, 0.12, -w, 0.112); s.closePath();
  const h = new Path(), d = 0.0235, e = 0.0245; for (let k = 0; k < 4; k++) { const a = (k * PI) / 2, x = Math.cos(a) * d, y = 0.062 + Math.sin(a) * d; for (let j = 0; j <= 5; j++) { const g = a - 2.1 + (j / 5) * 4.2; if (!k && !j) h.moveTo(x + Math.cos(g) * e, y + Math.sin(g) * e); else h.lineTo(x + Math.cos(g) * e, y + Math.sin(g) * e); } } h.closePath(); s.holes.push(h);
  for (const q of [-1, 1]) { const t = new Path(), x = q * (w - 0.004); t.moveTo(x, 0.1); t.lineTo(x - q * 0.02, 0.1); t.lineTo(x, 0.072); t.closePath(); s.holes.push(t); }
  return new ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.0035, bevelThickness: 0.0035, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, -0.007);
})();
/** The top of the end of a bookcase towards the hall: its cornice, a row of openings and two pinnacles. A pier hides what is below. */
function gable(P: Kit, m: Matrix4, half: number, top: number, r: () => number) {
  const O = P.oak, f = (more: Finish = {}): Finish => ({ seed: r(), ...more });
  for (const [y, h, d] of [[top + 0.035, 0.08, 0.03], [top + 0.095, 0.045, 0.065], [top + 0.13, 0.03, 0.085]]) O.box(0, y, d / 2 - 0.01, 2 * (half - 0.01 + d * 0.5), h, d + 0.02, m, f({ grain: 0, bevel: 0.012 }));
  const n = 4, c = (2 * half - 0.05) / n; for (let k = 0; k < n; k++) O.add(CREST, m.clone().multiply(move((k - 1.5) * c, top + 0.143, 0.036)).multiply(scaled(c / PITCH, 1, 1)), f({ grain: 1 }));
  for (const s of [-1, 1]) { const q = m.clone().multiply(move(s * (half - 0.003), top + 0.14, 0.034)); O.box(0, 0.09, 0, 0.062, 0.19, 0.062, q, f({ grain: 1, bevel: 0.006 })); O.box(0, 0.187, 0, 0.078, 0.02, 0.078, q, f({ grain: 0, bevel: 0.006 })); O.lathe([[0.046, 0.195], [0.008, 0.335], [0.008, 0.335]], 4, q.clone().multiply(rotY(PI / 4)), f()); for (let k = 0; k < 4; k++) for (const [y, d] of [[0.23, 0.033], [0.275, 0.022]]) O.lathe([[0, -0.01], [0.01, 0], [0.006, 0.01], [0, 0.012]], 6, q.clone().multiply(rotY((k * PI) / 2 + PI / 4)).multiply(move(d + 0.005, y, 0)), f()); O.lathe([[0, 0.325], [0.016, 0.332], [0.019, 0.345], [0.01, 0.358], [0.014, 0.366], [0, 0.382]], 9, q, f()); }
}
/** What keeps light from going through a full shelf: never drawn. */
function filled(P: Part) {
  // Behind the inner wall lie the rooms of the androids. Without a second wall there the sun would find the shafts through the first.
  for (const s of [-1, 1]) sector(P, 13.02, 13.24, 5.62, PI + s * 25 * D - 20 * D, PI + s * 25 * D + 20 * D, true); for (let k = 0; k < 36; k++) { const a = (k - 18) * 2.5 * D, b = a + 2.5 * D; if (Math.abs(a + b) / 2 < 5.4 * D) continue; const [p, q] = [inLobby(a, 13.02), inLobby(b, 13.02)]; P.poly([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 5.62, q[1]], [p[0], 5.62, p[1]]], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], new Matrix4()); }
  for (const w of rows()) P.box(w.x, w.y + 0.17, SHELF.front - 0.17, w.half * 2 - 0.02, 0.33, 0.24, w.m, { bevel: 0.002 }); }

function alcoves(P: Kit, r: () => number) {
  const f = (more: Finish = {}): Finish => ({ seed: r(), bevel: 0.01, ...more }), O = P.oak, { w, d, high } = L_.table;
  LIGHTS.forEach((t, j) => {
    const m = hallAt(t, 0), far = Math.abs(t) > 30 * D, side = PLANE * Math.tan(5 * D) - 0.3, x0 = far && t > 0 ? -side + 0.06 : -side, x1 = far && t < 0 ? side - 0.06 : side, wide = x1 - x0, mid = (x0 + x1) / 2;
    // Panelling under the window, and the seat before it with a red cushion in three parts.
    O.box(mid, 0.5, PLANE - 0.02, wide, 1.0, 0.04, m, f({ grain: 0 })); const n = 6; for (let k = 0; k < n; k++) { const x = x0 + ((k + 0.5) * wide) / n; O.box(x, 0.77, PLANE - 0.044, wide / n - 0.07, 0.36, 0.02, m, f({ grain: 1, bevel: 0.014 })); O.box(x, 0.77, PLANE - 0.054, wide / n - 0.16, 0.26, 0.02, m, f({ grain: 1, bevel: 0.014 })); } O.box(mid, 0.985, PLANE - 0.045, wide, 0.04, 0.09, m, f({ grain: 0, bevel: 0.014 }));
    const s = L_.sill.from, h = L_.sill.high; O.box(mid, h - 0.095, (s + PLANE) / 2, wide, 0.04, PLANE - s, m, f({ grain: 0, bevel: 0.014 })); O.box(mid, (h - 0.11) / 2, s + 0.05, wide, h - 0.11, 0.03, m, f({ grain: 0 })); for (let k = 0; k < 5; k++) O.box(x0 + ((k + 0.5) * wide) / 5, (h - 0.11) / 2 + 0.015, s + 0.035, wide / 5 - 0.09, h - 0.24, 0.02, m, f({ grain: 1, bevel: 0.012 }));
    for (let k = 0; k < 3; k++) cushion(P.velvet, m.clone().multiply(move(x0 + ((k + 0.5) * wide) / 3, h - 0.076, (s + PLANE) / 2 - 0.03)), wide / 3 - 0.012, 0.085, PLANE - s - 0.075, r());
    // The table: two solid ends with a pointed opening, joined by a rail.
    const q = hallAt(t, L_.table.r); O.box(0, high - 0.02, 0, w, 0.042, d, q, f({ grain: 0, bevel: 0.014 })); O.box(0, high - 0.08, 0, w - 0.14, 0.08, d - 0.14, q, f({ grain: 0 })); P.leather.poly([[-w / 2 + 0.1, high + 0.0018, -d / 2 + 0.08], [w / 2 - 0.1, high + 0.0018, -d / 2 + 0.08], [w / 2 - 0.1, high + 0.0018, d / 2 - 0.08], [-w / 2 + 0.1, high + 0.0018, d / 2 - 0.08]], [0, 1, 0], q, { seed: r(), extra: [1, 0] });
    for (const e of [-1, 1]) { const g = q.clone().multiply(move(e * (w / 2 - 0.2), 0, 0)); O.box(0, 0.035, 0, 0.09, 0.07, d - 0.06, g, f({ grain: 2, bevel: 0.016 })); for (const z of [-1, 1]) { O.box(0, 0.38, z * 0.23, 0.055, 0.62, 0.1, g, f({ grain: 1, bevel: 0.012 })); O.box(0, 0.6, z * 0.12, 0.05, 0.16, 0.14, g.clone(), f({ grain: 2, bevel: 0.03 })); } O.box(0, 0.67, 0, 0.055, 0.06, 0.52, g, f({ grain: 2 })); } O.box(0, 0.2, 0, w - 0.46, 0.09, 0.04, q, f({ grain: 0 }));
    chair(P, q.clone().multiply(move((r() - 0.5) * 0.3, 0, -d / 2 - 0.16)).multiply(rotY((r() - 0.5) * 0.3)), r); deskLamp(P, q.clone().multiply(move(j % 2 ? 0.56 : -0.56, high, 0.12)));
  });
  // A settle on either side of the front door.
  for (const s of [-1, 1]) { const m = hallAt(0, L_.settle.r + 0.04).multiply(move(s * L_.settle.x, 0, 0)), g = L_.settle.half; O.box(0, 0.42, 0, g * 2, 0.045, 0.44, m, f({ grain: 0, bevel: 0.014 })); O.box(0, 0.21, -0.17, g * 2 - 0.06, 0.38, 0.03, m, f({ grain: 0 })); cushion(P.velvet, m.clone().multiply(move(0, 0.443, 0)), g * 2 - 0.12, 0.06, 0.4, r()); O.box(0, 0.68, 0.2, g * 2, 0.5, 0.035, m, f({ grain: 0 })); for (let k = 0; k < 4; k++) O.box((k - 1.5) * (g / 2), 0.7, 0.178, g / 2 - 0.05, 0.36, 0.02, m, f({ grain: 1, bevel: 0.014 })); O.box(0, 0.94, 0.2, g * 2 + 0.06, 0.05, 0.07, m, f({ grain: 0, bevel: 0.016 })); for (const e of [-1, 1]) { O.box(e * g, 0.33, 0, 0.05, 0.66, 0.46, m, f({ grain: 1, bevel: 0.016 })); O.lathe([[0.03, 0.66], [0.018, 0.69], [0.04, 0.73], [0.045, 0.77], [0.026, 0.81], [0, 0.825]], 12, m.clone().multiply(move(e * g, 0, -0.19)), f()); } }
}
/** A cushion: its corners are drawn in and its middle stands up a little. */
function cushion(P: Part, m: Matrix4, w: number, h: number, d: number, seed: number) {
  const n = 12, k = 6, a = new Vector3(), at = (i: number, j: number): V3 => { const u = (i / n) * 2 - 1, v = (j / k) * 2 - 1, q = (1 - u ** 8) * (1 - v ** 6), s = 0.985 + 0.015 * (1 - (u * v) ** 2); return [(u * w * s) / 2, h * (0.5 + 0.5 * Math.sqrt(Math.max(0, q)) + 0.12 * (1 - u * u) * (1 - v * v)), (v * d * s) / 2]; }, first = P.p.length / 3;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const p = at(i, j), l = at(Math.max(0, i - 1), j), g = at(Math.min(n, i + 1), j), b = at(i, Math.max(0, j - 1)), c = at(i, Math.min(k, j + 1)), N = new Vector3(c[0] - b[0], c[1] - b[1], c[2] - b[2]).cross(new Vector3(g[0] - l[0], g[1] - l[1], g[2] - l[2])).normalize().transformDirection(m); a.set(...p).applyMatrix4(m); P.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], [p[0], p[2]], { seed }); }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const o = first + i * (k + 1) + j; P.i.push(o, o + 1, o + k + 1, o + 1, o + k + 2, o + k + 1); }
  P.box(0, h * 0.27, 0, w, h * 0.54, d, m, { seed, bevel: h * 0.2 });
}

// ---- Lamps ----

const HANG = L_.hang;
function lamps(P: Kit, r: () => number) {
  for (const { t, R, n } of L_.crowns) {
    const m = hallAt(t, L_.model.r, HANG), f = (): Finish => ({ seed: r() }); hoop(P.iron, m, R, 0.075, 0.012, r()); hoop(P.brass, m.clone().multiply(move(0, 0.046, 0)), R, 0.012, 0.02, r()); hoop(P.brass, m.clone().multiply(move(0, -0.046, 0)), R, 0.012, 0.02, r()); hoop(P.iron, m.clone().multiply(move(0, 0.42, 0)), R * 0.42, 0.045, 0.01, r());
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU, q = m.clone().multiply(move(Math.cos(a) * R, 0, Math.sin(a) * R)); P.iron.lathe([[0.012, -0.05], [0.014, 0.04], [0.02, 0.05], [0.052, 0.062], [0.055, 0.075], [0.02, 0.07]], 12, q, f()); P.white.lathe([[0.0165, 0.066], [0.0165, 0.185], [0.01, 0.19]], 10, q, { seed: 0.4 }); P.glow.lathe([[0, 0.186], [0.011, 0.2], [0.014, 0.222], [0.008, 0.25], [0, 0.272]], 8, q, { extra: [1.3, 0] }); P.iron.lathe([[0.006, -0.1], [0.018, -0.085], [0.006, -0.06], [0.006, -0.04]], 8, q, f()); }
    // Six chains, as straight bars with a ring half way, to the hub, and one chain from there to the stone above.
    for (let k = 0; k < 6; k++) { const a = ((k + 0.5) / 6) * TAU, c = Math.cos(a), s = Math.sin(a); P.iron.tube([[c * R, 0.04, s * R], [c * R * 0.42, 0.42, s * R * 0.42], [c * 0.03, 0.82, s * 0.03]], 0.0075, 6, m, f()); } P.brass.lathe([[0, 0.74], [0.03, 0.76], [0.06, 0.82], [0.045, 0.87], [0.02, 0.9], [0.028, 0.93], [0, 0.96]], 16, m, f()); P.iron.tube([[0, 0.95, 0], [0, 5.27 - HANG, 0]], 0.01, 6, m, f());
  }
  for (const t of L_.arms) {
    const m = hallAt(t, INNER + 0.3, 2.02); P.iron.tube(Array.from({ length: 9 }, (_, k): V3 => { const a = (k / 8) * PI * 0.5; return [0, 0.3 * Math.sin(a) - 0.02, 0.34 * (1 - Math.cos(a))]; }), 0.012, 7, m, { seed: r() }); P.iron.tube([[0, 0.28, -0.03], [0, 0.28, 0.42]], 0.011, 7, m, { seed: r() }); P.iron.box(0, 0.14, -0.012, 0.05, 0.42, 0.016, m, { bevel: 0.004 }); lantern(P, m.clone().multiply(move(0, 0.04, 0.38)), 0.78, 0.22);
  }
}
/** A flat hoop round the y axis. */
function hoop(P: Part, m: Matrix4, R: number, h: number, thick: number, seed: number, n = 48) { const a = thick / 2, b = h / 2, f: Finish = { seed }; for (const [p, q] of [[[R + a, -b], [R + a, b]], [[R + a, b], [R - a, b]], [[R - a, b], [R - a, -b]], [[R - a, -b], [R + a, -b]]] as [V2, V2][]) P.lathe([p, q], n, m, f); }

// ---- The two instruments ----

const stand = (P: Kit, m: Matrix4, r: () => number, high: number) => {
  const f = (more: Finish = {}): Finish => ({ seed: r(), bevel: 0.01, ...more }); P.oak.lathe([[0.36, 0], [0.37, 0.05], [0.34, 0.08], [0.22, 0.11], [0.12, 0.14], [0.075, 0.2], [0.07, 0.3], [0.1, 0.4], [0.115, 0.48], [0.075, 0.58], [0.05, 0.64], [0.06, 0.68], [0.05, 0.72], [0.045, high - 0.12], [0.08, high - 0.06], [0.085, high - 0.02], [0, high]], 28, m, f());
  for (let k = 0; k < 4; k++) { const q = m.clone().multiply(rotY((k * PI) / 2 + PI / 4)); P.oak.box(0.36, 0.045, 0, 0.26, 0.09, 0.09, q, f({ bevel: 0.03 })); }
};
/** An armillary sphere: the circles of the sky in brass, with a small earth in the middle, for a latitude of 45 degrees. */
function armillary(P: Kit, m: Matrix4, r: () => number) {
  stand(P, m, r, 0.86); const y = 1.42, R = 0.43, o = m.clone().multiply(move(0, y, 0)), tilt = o.clone().multiply(rotZ(-45 * D)), f = (): Finish => ({ seed: r() });
  // The horizon, of oak, on four arms; the meridian, upright; and within them the sphere that turns about its axis.
  P.oak.lathe([[R + 0.035, -0.018], [R + 0.115, -0.018], [R + 0.115, 0.018], [R + 0.035, 0.018], [R + 0.035, -0.018]].map(([a, b]): V2 => [a, b]), 56, o, f()); hoop(P.brass, o.clone().multiply(move(0, 0.02, 0)), R + 0.075, 0.004, 0.05, r());
  for (let k = 0; k < 4; k++) { const a = (k * PI) / 2 + PI / 4; P.oak.tube(Array.from({ length: 10 }, (_, j): V3 => { const g = -PI / 2 + (j / 9) * (PI / 2 - 0.02), d = R + 0.085; return [Math.cos(a) * Math.cos(g) * d, Math.sin(g) * d, Math.sin(a) * Math.cos(g) * d]; }), 0.016, 8, o, f()); }
  hoop(P.brass, o.clone().multiply(rotX(PI / 2)), R + 0.012, 0.026, 0.014, r(), 64); hoop(P.brass, tilt, R - 0.03, 0.03, 0.009, r(), 64);
  for (const s of [-1, 1]) for (const [g, w] of [[23.4, 0.016], [66.6, 0.014]]) hoop(P.brass, tilt.clone().multiply(move(0, Math.sin(s * g * D) * (R - 0.03), 0)), Math.cos(g * D) * (R - 0.03), w, 0.008, r(), 56);
  for (const a of [0, 90]) hoop(P.brass, tilt.clone().multiply(rotY(a * D)).multiply(rotX(PI / 2)), R - 0.018, 0.018, 0.009, r(), 64); hoop(P.gilt, tilt.clone().multiply(rotX(23.4 * D)), R - 0.008, 0.075, 0.006, r(), 64);
  P.brass.tube([[0, -R - 0.03, 0], [0, R + 0.03, 0]], 0.006, 8, tilt, f()); P.brass.lathe(Array.from({ length: 13 }, (_, k): V2 => [Math.sin((k / 12) * PI) * 0.06, -Math.cos((k / 12) * PI) * 0.06]), 20, tilt, f()); for (const s of [-1, 1]) P.gilt.lathe(Array.from({ length: 9 }, (_, k): V2 => [Math.sin((k / 8) * PI) * 0.017, s * (R + 0.034) - Math.cos((k / 8) * PI) * 0.017]), 12, tilt, f());
}
/** An orrery: the sun in the middle and the eight planets on their arms, in their right order but not at their true distances. */
function orrery(P: Kit, m: Matrix4, r: () => number) {
  stand(P, m, r, 0.9); const o = m.clone().multiply(move(0, 0.9, 0)), f = (): Finish => ({ seed: r() }), ball = (Q: Part, x: number, y: number, z: number, d: number) => Q.lathe(Array.from({ length: 13 }, (_, k): V2 => [Math.sin((k / 12) * PI) * d, -Math.cos((k / 12) * PI) * d]), 18, o.clone().multiply(move(x, y, z)), f());
  P.oak.lathe([[0.2, 0], [0.21, 0.02], [0.2, 0.06], [0.17, 0.075], [0, 0.078]], 32, o, f()); hoop(P.brass, o.clone().multiply(move(0, 0.05, 0)), 0.207, 0.03, 0.006, r()); P.brass.lathe([[0.03, 0.075], [0.026, 0.1], [0.02, 0.36], [0.03, 0.38], [0.012, 0.4], [0.012, 0.46]], 16, o, f()); ball(P.gilt, 0, 0.54, 0, 0.085); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; P.gilt.tube([[Math.cos(a) * 0.08, 0.54 + Math.sin(a) * 0.08, 0], [Math.cos(a) * 0.115, 0.54 + Math.sin(a) * 0.115, 0]], 0.004, 5, o, f()); }
  ([[0.135, 0.011, 40], [0.175, 0.016, 165], [0.22, 0.0175, 290], [0.262, 0.013, 95], [0.33, 0.042, 215], [0.41, 0.036, 330], [0.47, 0.024, 130], [0.515, 0.023, 20]] as const).forEach(([d, q, a], k) => {
    const c = Math.cos(a * D), s = Math.sin(a * D), y = 0.33 - k * 0.026, up = 0.54 - k * 0.012; hoop(P.brass, o.clone().multiply(move(0, y, 0)), 0.027, 0.02, 0.012, r(), 20); P.brass.tube([[c * 0.028, y, s * 0.028], [c * (d - 0.02), y, s * (d - 0.02)], [c * d, y + 0.02, s * d], [c * d, up - q, s * d]], 0.0045, 6, o, f()); ball(k % 3 === 2 ? P.gilt : k % 3 ? P.brass : P.white, c * d, up, s * d, q);
    if (k === 2) { ball(P.white, c * d + 0.034, up + 0.006, s * d, 0.0055); P.brass.tube([[c * d, up - q, s * d], [c * d + 0.034, up - 0.01, s * d], [c * d + 0.034, up, s * d]], 0.0016, 5, o, f()); } if (k === 5) hoop(P.brass, o.clone().multiply(move(c * d, up, s * d)).multiply(rotX(0.42)), 0.064, 0.0022, 0.03, r(), 40);
  });
}

// ---- The model ----

/** The table and the glass case of the model. The model itself is the house once more: see model.ts. */
function model(P: Kit, m: Matrix4, half: number, r: () => number) {
  const y0 = MODEL.table, f = (more: Finish = {}): Finish => ({ seed: r(), bevel: 0.004, ...more });
  // Its table: a plinth of dark oak with pointed panels, and a moulded top.
  P.oak.box(0, y0 - 0.03, 0, half * 2, 0.06, half * 2, m, f({ grain: 0, bevel: 0.02 })); P.oak.box(0, y0 - 0.085, 0, half * 2 - 0.09, 0.05, half * 2 - 0.09, m, f({ grain: 0, bevel: 0.016 })); P.oak.box(0, 0.06, 0, half * 2 - 0.02, 0.12, half * 2 - 0.02, m, f({ grain: 0, bevel: 0.02 })); P.oak.box(0, y0 / 2 - 0.03, 0, half * 2 - 0.16, y0 - 0.1, half * 2 - 0.16, m, f({ grain: 0 }));
  for (let side = 0; side < 4; side++) { const q = m.clone().multiply(rotY((side * PI) / 2)).multiply(move(0, 0, half - 0.08)), n = 7, g = (half * 2 - 0.2) / n; for (let k = 0; k <= n; k++) P.oak.lathe([[0.03, 0.12], [0.03, 0.17], [0.018, 0.19], [0.016, 0.22], [0.016, 0.62], [0.026, 0.64], [0.018, 0.66], [0.032, 0.7], [0.032, 0.76]], 10, q.clone().multiply(move((k - n / 2) * g, 0, 0.004)), f());
    for (let k = 0; k < n; k++) { const x = (k - n / 2 + 0.5) * g, line = lancet(0, g - 0.09, 0.42, 0.42, 6).slice(1, -1); P.oak.tube([[x - g / 2 + 0.045, 0.2, 0.006], ...line.map(([a, b]): V3 => [x + a, b, 0.006]), [x + g / 2 - 0.045, 0.2, 0.006]], 0.011, 6, q, f()); P.oak.box(x, 0.17, 0.004, g - 0.06, 0.03, 0.02, q, f({ grain: 0 })); P.oak.lathe([[0.035, -0.006], [0.028, 0.008], [0.012, 0.014], [0, 0.015]], 10, q.clone().multiply(move(x, 0.45, 0)).multiply(rotX(PI / 2)), f()); } }
  P.leather.box(0, y0 + 0.008, 0, half * 2 - 0.12, 0.016, half * 2 - 0.12, m, f());
  // Its case.
  const g = half - 0.1, t = MODEL.glass; for (const s of [-1, 1]) { P.clear.poly([[s * g, y0, -g], [s * g, y0, g], [s * g, t, g], [s * g, t, -g]], [s, 0, 0], m); P.clear.poly([[-g, y0, s * g], [g, y0, s * g], [g, t, s * g], [-g, t, s * g]], [0, 0, s], m); for (const e of [-1, 1]) { P.brass.box(s * g, (y0 + t) / 2, e * g, 0.022, t - y0, 0.022, m, f()); P.brass.box(0, e > 0 ? t : y0 + 0.012, s * g, 2 * g + 0.022, 0.022, 0.022, m, f()); P.brass.box(s * g, e > 0 ? t : y0 + 0.012, 0, 0.022, 0.022, 2 * g + 0.022, m, f()); } } P.clear.poly([[-g, t, -g], [g, t, -g], [g, t, g], [-g, t, g]], [0, 1, 0], m);
}

/** Everything in the lobby. It gives the words that are engraved on its plates. */
export function furnish(P: Kit) {
  const r = dice(1602), G = P.grey; sector(P.flags, INNER - 0.06, RI + 0.02, 0, PI * 0.75, PI * 1.25, true, { seed: 0.5 }); vaults(P, r);
  for (const t of L_.spokes) for (const d of L_.rows) pier(G, ...inLobby(t, d), 0.3, r); for (const [x, z] of SHAFTS) pier(G, x, z, 0.2, r);
  // Over the bookcases the vaults rest on brackets.
  for (const t of L_.cases) G.lathe(CAPITAL.map(([a, y]): V2 => [a * 0.2, L_.spring + y * 0.6]), 28, hallAt(t, OUT - THICK - 0.07), { seed: r(), extra: [1, 0] });
  // The sides of the inner wall that have no door. Seen from the hall, x runs to the right.
  const wide = 2 * INNER * Math.tan(STEP / 2), h = wide / 2, X = (t: number, c: number) => -Math.tan((t - c) * D) * INNER, high = 5.64;
  for (const s of [-1, 1]) {
    const { broad, last } = s > 0 ? ARCADES.left : ARCADES.right; for (const a of [broad, last]) arcade(G, a.m, a.x0, a.x1, high, a.spans, r);
    // The bench goes on a little way beside the door.
    const c = hallAt(s * 15 * D, INNER), e = X(s * 20.7, s * 15); bench(G, c, Math.min(e, -s * h), Math.max(e, -s * h), r);
  }
  carpets(P.carpet); stalls(P, r); filled(P.books); alcoves(P, r); lamps(P, r); model(P, hallAt(0, L_.model.r), L_.model.half, r);
  armillary(P, hallAt(L_.stands[0], L_.model.r), r); orrery(P, hallAt(L_.stands[1], L_.model.r), r);
  return keep(P, NICHES, (w, high) => shape(lancet(0, w, 0, high)));
}
