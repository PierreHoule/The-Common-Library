// What stands in the Cabinet of the Ordinary Web, the winter garden in the east wing: slender ironwork that carries the ceiling, a
// path of flagstones over a tiled floor, beds, a lily pool, cases of butterflies, a seed cabinet, the slice of a great tree, benches,
// and the stand of the aquarium. Pure geometry. The measures are in cabinetplan.ts, the walls in wings.ts, what grows in greenery.ts,
// and what the pages of the library themselves give to look at in specimens.ts.

import { Matrix4, Shape, ShapeGeometry, ShapeUtils, Vector2, Vector3 } from "three";
import { dice, type Finish, type Part } from "./build.ts";
import { arch, bean, bedded, CABINET, EDGES, lay, PLOTS, spot, WALL } from "./cabinetplan.ts";
import { move } from "./room.ts";
import { CEILING, DECK, OUT, ROOFLIGHTS, THICK, WALLS } from "./ring.ts";
import { STEP } from "./plan.ts";
import { CRAWLS, RINGS } from "./crawls.ts";
import { chair, lantern, outward, polar, rim, rotX, rotY, rotZ, sector, type Kit, type V2, type V3 } from "./shell.ts";

const PI = Math.PI, TAU = PI * 2, D = PI / 180, C = CABINET, INNER = WALLS.inner, RI = OUT - THICK - 0.003, TOP = CEILING + 0.34;
/** A frame at a place in the wing whose z looks outwards, or turned so much further. Angles in degrees. */
export const site = (t: number, r: number, y = 0, turn = 0) => outward(t * D, r, y).multiply(rotY(turn));
/** Painted iron: green for what carries, pale for what adorns, dark for the benches. */
const GREEN = 0, PALE = 1, DARK = 2;
type F = (more?: Finish) => Finish;
const finish = (r: () => number): F => (more = {}) => ({ seed: r(), extra: [1, 0], bevel: 0.006, ...more });
const curve = (a: Vector3, b: Vector3, y0: number, y1: number, n = 12): Vector3[] => { const h = a.clone().lerp(b, 0.5), on = (e: Vector3, u: number) => e.clone().lerp(h, 1 - Math.cos(u)).setY(y0 + (y1 - y0) * Math.sin(u)); return [...Array.from({ length: n + 1 }, (_, k) => on(a, (k / n) * (PI / 2))), ...Array.from({ length: n }, (_, k) => on(b, ((n - 1 - k) / n) * (PI / 2)))]; };
/** A smooth line through some points. */
export function bend(p: V3[], n = 8): V3[] {
  const o: V3[] = [], q = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; o.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as V3); }
  o.push(p[p.length - 1]); return o;
}
const hoop = (P: Part, m: Matrix4, R: number, r: number, n: number, k: number, f: Finish) => P.tube(Array.from({ length: n }, (_, j): V3 => [Math.cos((j / n) * TAU) * R, Math.sin((j / n) * TAU) * R, 0]), r, k, m, f, true);

// ---- Iron ----

/** The arches: from where to where they go. The climbers follow some of them. */
export const ARCHES = (() => { const at = (t: number, r: number) => { const [x, z] = spot(t, r); return new Vector3(x, 0, z); }, [r0, r1] = C.rows, out: [Vector3, Vector3][] = []; for (const t of C.spokes) out.push([at(t, INNER + 0.05), at(t, r0)], [at(t, r0), at(t, r1)], [at(t, r1), at(t, RI * Math.cos(5 * D) / Math.cos((((Math.abs(t) + 1) % 10) - 5) * D) - 0.05)]); for (let k = 0; k + 1 < C.spokes.length; k++) for (const r of C.rows) out.push([at(C.spokes[k], r), at(C.spokes[k + 1], r)]); return out; })();
export const archLine = ([a, b]: [Vector3, Vector3]) => curve(a, b, C.spring, C.crown);
const SHAFT: V2[] = [[0.0, 0], [0.2, 0], [0.2, 0.09], [0.185, 0.105], [0.15, 0.16], [0.17, 0.2], [0.172, 0.24], [0.13, 0.285], [0.1, 0.32], [0.088, 0.6], [0.1, 0.62], [0.1, 0.65], [0.076, 0.7], [0.071, 1.4], [0.062, 3.2], [0.09, 3.225], [0.092, 3.255], [0.07, 3.29], [0.075, 3.37], [0.1, 3.46], [0.145, 3.52], [0.155, 3.56], [0.15, 3.59], [0.08, 3.62], [0.06, 3.7], [0.055, TOP]];
function iron(P: Kit, f: F) {
  const W = P.wrought, I = new Matrix4();
  for (const t of C.spokes) for (const r of C.rows) {
    const m = site(t, r); W.lathe(SHAFT, 18, m, f({ extra: [GREEN, 0] }));
    // A ring of leaves for a capital.
    for (let k = 0; k < 8; k++) { const q = m.clone().multiply(rotY((k * PI) / 4)); W.lathe([[0, -0.085], [0.022, -0.05], [0.03, 0], [0.02, 0.055], [0, 0.085]], 7, q.clone().multiply(move(0.105, 3.4, 0)).multiply(rotZ(-0.34)), f({ extra: [PALE, 0] })); }
  }
  for (const pair of ARCHES) {
    const [a, b] = pair, L = a.distanceTo(b), dir = b.clone().sub(a).normalize(), line = archLine(pair), m = new Matrix4().makeBasis(dir, new Vector3(0, 1, 0), new Vector3(-dir.z, 0, dir.x)), at = (o: Vector3) => m.clone().setPosition(o.x, 0, o.z); W.tube(line.map((p): V3 => [p.x, p.y, p.z]), 0.03, 6, I, f({ extra: [GREEN, 0] }));
    // Where an arch meets a wall it stands on a bracket.
    for (const e of [a, b]) { const far = Math.hypot(e.x, e.z); if (far > C.rows[0] - 1 && far < C.rows[1] + 1) continue; const g = m.clone().setPosition(e.x, C.spring, e.z).multiply(rotY(e === a ? 0 : PI)); W.box(0.0, -0.06, 0, 0.034, 0.34, 0.12, g, f({ extra: [GREEN, 0], bevel: 0.01 })); W.lathe([[0, -0.3], [0.018, -0.285], [0.03, -0.25], [0.02, -0.215], [0.045, -0.15], [0.05, -0.02], [0.058, 0], [0, 0.004]], 12, g.clone().multiply(move(0.03, 0, 0)), f({ extra: [PALE, 0] })); }
    W.box(L / 2, C.beam, 0, L + 0.13, 0.15, 0.06, at(a), f({ extra: [GREEN, 0] })); W.box(L / 2, C.beam - 0.09, 0, L + 0.12, 0.018, 0.1, at(a), f({ extra: [PALE, 0], bevel: 0.003 }));
    // Rings that grow smaller towards the middle, each as large as the corner between the arch and the beam allows.
    const low = C.beam - 0.1; for (const s of [1, -1]) { let from = 0.085; for (let n = 0; n < 4; n++) { let R = 0.62; for (; R > 0.06; R -= 0.01) { const x = from + R, y = low - R; if (x > L / 2) continue; let near = 9; for (const p of line) { const u = Math.hypot(p.x - (s > 0 ? a : b).x, p.z - (s > 0 ? a : b).z); near = Math.min(near, Math.hypot(u - x, p.y - y)); } const e = 1 - x / (L / 2); if (near > R + 0.04 && y > C.spring + (C.crown - C.spring) * Math.sqrt(Math.max(0, 1 - e * e))) break; } if (R < 0.075) break;
      const q = at(s > 0 ? a : b).multiply(move(s * (from + R), low - R, 0)); hoop(W, q, R, 0.013, R > 0.25 ? 26 : 16, 5, f({ extra: [GREEN, 0] })); if (R > 0.15) { hoop(W, q, R * 0.52, 0.008, 16, 4, f({ extra: [PALE, 0] })); for (let k = 0; k < 4; k++) { const g = (k * PI) / 2 + PI / 4; W.tube([[Math.cos(g) * R * 0.52, Math.sin(g) * R * 0.52, 0], [Math.cos(g) * R, Math.sin(g) * R, 0]], 0.007, 4, q, f({ extra: [PALE, 0] })); } } from += 2 * R + 0.02; } }
  }
  for (const [t, r] of C.lamps) lantern(P, site(t, r, C.hang), 0.85, C.crown - C.hang - 0.02);
}

// ---- Under foot and overhead ----

/** The tiled floor, with the bay, and the flagstones and pebbles laid on it. */
function floor(P: Kit, bay: V3[]) {
  const I = new Matrix4(), f: Finish = { seed: 0.5 }; sector(P.encaustic, INNER - 0.06, RI + 0.02, 0, -PI / 4, PI / 4, true, f); for (let j = 1; j + 1 < bay.length; j++) P.encaustic.poly([bay[0], bay[j], bay[j + 1]], [0, 1, 0], I, f);
  const { stones, pebbles } = lay(), v = new Vector3(), S = P.flagstone;
  // A stone: its top, a worn edge, and a side that goes down into the moss.
  for (const s of stones) {
    const h = 0.011 + 0.005 * s.tone, n = s.p.length, first = S.p.length / 3, c = s.middle, d: [number, number] = [s.tone, (s.tone * 7.31) % 1], put = (x: number, y: number, z: number, N: V3, ao: number) => S.vertex([x, y, z], N, [x, z], { ao, seed: d[0], extra: [d[1], 0] }); put(c[0], h, c[1], [0, 1, 0], 1);
    for (const [q, y, up, ao] of [[0.965, h, 1, 1], [0.988, h - 0.0025, 0.75, 0.9], [1, h - 0.008, 0.25, 0.6], [1, -0.004, 0, 0.35]] as const) for (const [x, z] of s.p) { const dx = x - c[0], dz = z - c[1], l = Math.hypot(dx, dz) || 1; v.set((dx / l) * (1 - up), up, (dz / l) * (1 - up)).normalize(); const w = q === 1 ? 1 : 1 - Math.min(0.5, ((1 - q) * 0.6) / l); put(c[0] + dx * w, y, c[1] + dz * w, [v.x, v.y, v.z], ao); }
    const turn = (() => { let a = 0; for (let k = 0; k < n; k++) { const [x, z] = s.p[k], [u, w] = s.p[(k + 1) % n]; a += x * w - u * z; } return a > 0; })(); for (let k = 0; k < n; k++) { const j = (k + 1) % n, one = (a: number, b: number, e: number) => (turn ? S.i.push(a, e, b) : S.i.push(a, b, e)); one(first, first + 1 + k, first + 1 + j); for (let q = 0; q < 3; q++) { const a = first + 1 + q * n + k, b = first + 1 + q * n + j; one(a, a + n, b); one(b, a + n, b + n); } }
  }
  for (const p of pebbles) { const m = move(p.x, 0.001, p.z).multiply(rotY(-p.turn)); m.scale(v.set(1.08, 0.62, 0.8)); P.pebble.lathe([[p.r, 0], [p.r * 0.97, p.r * 0.25], [p.r * 0.8, p.r * 0.62], [p.r * 0.45, p.r * 0.9], [0, p.r]], 9, m, { seed: p.tone, ao: 0.9 }); }
}
/** Pale boards on iron ribs, with the wells of the rooflights. The bay has a ceiling of its own. */
function overhead(P: Kit, bay: V3[], f: F) {
  const B = P.boards, { r: at, along: L, across: W } = ROOFLIGHTS, half = Math.asin(W / at), wells = ROOFLIGHTS.angles, E = PI / 4, I = new Matrix4(), g: Finish = { seed: 0.3, extra: [0, 0] };
  sector(B, INNER, at - L + 0.03, TOP, -E, E, false, g, 48); rim(B, at + L - 0.03, RI + 0.1, TOP, -E, E, false, g); [-E - half, ...wells].forEach((a, k) => sector(B, at - L, at + L, TOP, a + half, (wells[k] ?? E + half) - half, false, g));
  for (let j = 1; j + 1 < bay.length; j++) B.poly([bay[0], bay[j], bay[j + 1]].map(([x, , z]): V3 => [x, TOP - 0.02, z]), [0, -1, 0], I, g);
  // A lintel over the opening of the bay, behind which the cornice of the outside goes by.
  { const x0 = 25.2, x1 = 26.16, y = 4.93, m = outward(0, (x0 + x1) / 2), w = 6.44; B.box(0, (y + TOP) / 2, 0, w, TOP - y, x1 - x0, m, f({ extra: [1, 0], grain: 0 })); for (const s of [-1, 1]) for (const [h, d, u] of [[0.05, 0.05, 0.05], [0.09, 0.03, 0.12]]) B.box(0, y + u, s * ((x1 - x0) / 2 + d / 2), w, h, d, m, f({ extra: [1, 0], grain: 0 })); for (const s of [-1, 1]) B.box(0, y - 0.008, s * 0.38, w, 0.016, 0.1, m, f({ extra: [1, 0], grain: 0 })); }
  for (const a of wells) {
    const m = outward(a, at), y0 = TOP - 0.16, y1 = DECK + 0.46; for (const s of [-1, 1]) { B.poly([[s * W, y0, -L], [s * W, y0, L], [s * W, y1, L], [s * W, y1, -L]], [-s, 0, 0], m, f({ extra: [1, 0] })); B.poly([[-W, y0, s * L], [W, y0, s * L], [W, y1, s * L], [-W, y1, s * L]], [0, 0, -s], m, f({ extra: [1, 0] })); B.box(s * (W + 0.05), TOP - 0.07, 0, 0.1, 0.18, 2 * L + 0.2, m, f({ extra: [1, 0], grain: 2 })); B.box(0, TOP - 0.07, s * (L + 0.05), 2 * W, 0.18, 0.1, m, f({ extra: [1, 0], grain: 0 })); }
    for (let k = -3; k <= 3; k++) P.wrought.box(0, DECK + 0.32, k * 0.55, 2 * W, 0.06, 0.035, m, f({ extra: [PALE, 0] })); P.wrought.box(0, DECK + 0.33, 0, 0.045, 0.07, 2 * L, m, f({ extra: [PALE, 0] }));
  }
  // Ribs that run round, and a cove along the walls.
  for (const r of [14.2, 15.1, 16.5, 23.0, 24.0]) for (let k = -9; k < 9; k++) B.box(0, TOP - 0.025, 0, r * 5 * D + 0.004, 0.05, 0.06, outward((k + 0.5) * 5 * D, r), f({ extra: [1, 0], grain: 0 })); for (const r of [17.8, 19.2, 20.6]) for (const [a, b] of [[-45, -38], [-30, -18], [-10, 10], [18, 30], [38, 45]]) { const n = Math.round((b - a) / 4); for (let k = 0; k < n; k++) B.box(0, TOP - 0.025, 0, (r * (b - a) * D) / n + 0.004, 0.05, 0.06, outward((a + ((k + 0.5) * (b - a)) / n) * D, r), f({ extra: [1, 0], grain: 0 })); }
  for (let k = -3; k <= 3; k++) for (const [y, z, h, d] of [[TOP - 0.1, 0.03, 0.2, 0.06], [TOP - 0.04, 0.08, 0.08, 0.16]]) { const wide = 2 * (INNER + z) * Math.tan(STEP / 2) * (Math.abs(k) === 3 ? 1 : 1); B.box(0, y, z, wide, h, d, outward(k * STEP, INNER), f({ extra: [1, 0], grain: 0 })); }
}

// ---- What is planted in stone ----

function beds(P: Kit, f: F) {
  const { high, curb } = C.bed, I = new Matrix4(); EDGES.forEach((edge, k) => {
    P.dressed.tube(edge.map(([x, z]): V3 => [x, high - 0.09, z]), curb, 10, I, f({ extra: [1, 0] }));
    // What the curb stands on, set back under it.
    for (let k = 1; k < edge.length; k++) { const [a, b] = edge[k - 1], [p, q] = edge[k], [x, z] = [(a + p) / 2, (b + q) / 2], l = Math.hypot(p - a, q - b), n: V3 = [(q - b) / l, 0, -(p - a) / l], s = bedded(x + n[0] * 0.02, z + n[2] * 0.02) > 0 ? -1 : 1; P.dressed.poly([[a, 0, b], [p, 0, q], [p, high - 0.12, q], [a, high - 0.12, b]], [n[0] * s, 0, n[2] * s], I, f({ extra: [1, 0] })); }
    // The soil rises a little towards the walls.
    const plot = PLOTS[k], y = (n: number) => high + (n < edge.length ? -0.02 : 0.06); for (const t of ShapeUtils.triangulateShape(plot.map(([x, z]) => new Vector2(x, z)), [])) P.soil.poly(t.map((n): V3 => [plot[n][0], y(n), plot[n][1]]), [0, 1, 0], I, { seed: 0.4 });
  });
}
/** A shape in the plan of the pool, as wide as its edge moved outwards by so much. */
function sheet(P: Part, m: Matrix4, out: number, y: number, f: Finish) { const s = new Shape(); bean(out).forEach(([u, v], k) => (k ? s.lineTo(u, -v) : s.moveTo(u, -v))); P.add(new ShapeGeometry(s).rotateX(-PI / 2).translate(0, y, 0), m, f); }
export const pond = () => site(C.pool.t, C.pool.r);
function pool(P: Kit, f: F) {
  const m = pond(), S = P.dressed, n = 200, q0 = -0.03, rim: V2[] = [[0.03, 0], [0.03, 0.07], [0.026, 0.084], [0.012, 0.094], [0.012, 0.094], [0.012, 0.18], [0.012, 0.18], [q0, 0.18], [q0, 0.18], [q0, 0.4], [q0, 0.4], [0.012, 0.4], [0.012, 0.4], [0.012, 0.54], [0.006, 0.554], [-0.008, 0.56], [-0.058, 0.56], [-0.072, 0.554], [-WALL, 0.54], [-WALL, 0.08]], first = S.p.length / 3, v = new Vector3(), N = new Vector3(), seed = 0.37, loops = rim.map(([o]) => bean(o, n)); let run = 0;
  // The rim, as one stone after another round it. Its faces are turned by hand, for the outline bends both ways.
  rim.forEach(([o, y], j) => { const a = rim[Math.max(0, j - 1)], b = rim[Math.min(rim.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), no = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; if (j) run += Math.hypot(o - rim[j - 1][0], y - rim[j - 1][1]); let round = 0; for (let k = 0; k <= n; k++) { const p = loops[j][k % n], q = bean(o + 0.01, n)[k % n]; if (k) round += Math.hypot(p[0] - loops[j][k - 1][0], p[1] - loops[j][k - 1][1]); v.set(p[0], y, p[1]).applyMatrix4(m); N.set(((q[0] - p[0]) / 0.01) * no, ny, ((q[1] - p[1]) / 0.01) * no).transformDirection(m); S.vertex([v.x, v.y, v.z], [N.x, N.y, N.z], [round, run], { seed, extra: [1, 0] }); } });
  for (let j = 0; j + 1 < rim.length; j++) for (let k = 0; k < n; k++) { const a = first + j * (n + 1) + k, b = a + n + 1; S.i.push(a, b, a + 1, a + 1, b, b + 1); }
  // Tiles along its side, green and pale by turns, an inch deep in the stone. Where the outline has a corner in the profile above, the point stands twice, so that the edge is crisp.
  const l = bean(-0.028, 600), long = l.reduce((s, p, k) => s + Math.hypot(p[0] - l[(k + 1) % 600][0], p[1] - l[(k + 1) % 600][1]), 0), many = Math.round(long / 0.2), W = long / many; let d = 0, i = 0.5; for (let k = 0; k < 600; k++) { const a = l[k], b = l[(k + 1) % 600]; d += Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < W * i) continue; P.faience.box(0, 0, 0, W - 0.012, 0.19, 0.03, m.clone().multiply(move(a[0], 0.29, a[1])).multiply(rotY(-Math.atan2(b[1] - a[1], b[0] - a[0]))), f({ extra: [2 + (Math.floor(i) % 2), 0], bevel: 0.006 })); i++; }
  sheet(P.poolbed, m, 0.008 - WALL, 0.1, { seed: 0.5 });
}
/** The frame of the bridge: x along its railings' distance from one another, z over the water. */
export const span = () => pond().multiply(move(C.bridge.u, 0, C.bridge.v));
/** A bridge over the waist of the pool: two iron arches that spring from the rim, planks of oak, two steps of stone at either end, and railings of rings like those in the arches overhead. */
function bridge(P: Kit, f: F) {
  const m = span(), { half, foot, wide, rail } = C.bridge, W = P.wrought, g = (tone = GREEN, more: Finish = {}) => f({ extra: [tone, 0], bevel: 0.004, ...more }), X = wide / 2 - 0.03, lean = (z: number) => Math.atan2(arch(z - 0.01) - arch(z + 0.01), 0.02), tread = half - 0.11;
  for (const e of [-1, 1]) { P.dressed.box(0, 0.1, e * (foot + tread) / 2, wide + 0.12, 0.2, foot - tread, m, f({ extra: [1, 0], bevel: 0.014 })); P.dressed.box(0, 0.3, e * (foot - 0.25 + tread) / 2, wide + 0.12, 0.2, foot - 0.25 - tread, m, f({ extra: [1, 0], bevel: 0.014 })); P.oak.box(0, 0.487, e * (half - 0.0345), wide - 0.02, 0.17, 0.021, m, f({ grain: 0, bevel: 0.002 })); }
  const n = 17, step = (2 * half) / n; for (let k = 0; k < n; k++) { const z = -half + (k + 0.5) * step; P.oak.box(0, -0.0175, 0, wide + 0.04, 0.035, step - 0.007, m.clone().multiply(move(0, arch(z), z)).multiply(rotX(lean(z))), f({ grain: 0, bevel: 0.006 })); }
  // The two arches under it. Their lower edge rises from the rim.
  const top = (z: number) => arch(z) - 0.036, under = (z: number) => 0.561 + 0.15 * Math.max(0, 1 - (z / 0.82) ** 2), N = 28, R = 0.92; for (const s of [-1, 0, 1]) { const x = s * (X - 0.05), t = 0.022, seed = g(); for (let k = 0; k < N; k++) { const a = -R + (2 * R * k) / N, b = a + (2 * R) / N, q = (z: number, y: (z: number) => number, e: number): V3 => [x + e * t, y(z), z]; for (const e of [-1, 1]) W.poly([q(a, under, e), q(b, under, e), q(b, top, e), q(a, top, e)], [e, 0, 0], m, seed); W.poly([q(a, under, -1), q(b, under, -1), q(b, under, 1), q(a, under, 1)], [0, -1, 0], m, seed); } }
  // The railings: a line that follows the arch at some height, posts on it, and rings between them.
  const line = (h: number, to = half): V3[] => Array.from({ length: 21 }, (_, k) => { const z = -to + (k / 20) * 2 * to; return [0, arch(z) + h, z]; }), end = half + 0.052;
  for (const s of [-1, 1]) {
    const q = m.clone().multiply(move(s * X, 0, 0)); W.tube(line(rail, end), 0.021, 9, q, g()); for (const h of [rail - 0.2, 0.1]) W.tube(line(h, end), 0.01, 6, q, g());
    for (const e of [-1, 1]) W.lathe([[0, 0], [0.05, 0], [0.05, 0.02], [0.032, 0.045], [0.026, 0.09], [0.024, 0.9], [0.036, 0.92], [0.038, 0.95], [0.026, 0.975], [0.022, 1.06], [0.04, 1.075], [0.04, 1.09], [0.022, 1.105], [0.034, 1.125], [0.043, 1.155], [0.036, 1.187], [0.014, 1.207], [0, 1.212]], 14, q.clone().multiply(move(0, 0.4, e * end)), g());
    const bays = 4, long = (2 * end) / bays; for (let k = 1; k < bays; k++) { const z = -end + k * long; W.tube([[0, arch(z) - 0.03, z], [0, arch(z) + rail, z]], 0.012, 7, q, g()); }
    for (let k = 0; k < bays; k++) { const z = -end + (k + 0.5) * long, at = (y: number, dz: number) => q.clone().multiply(move(0, arch(z + dz) + y, z + dz)).multiply(rotX(lean(z + dz))).multiply(rotY(PI / 2)), mid = (rail - 0.1) / 2, r = (rail - 0.3) / 2 - 0.022; hoop(W, at(mid, 0), r, 0.009, 30, 6, g()); hoop(W, at(mid, 0), r * 0.5, 0.007, 20, 5, g(PALE)); for (let j = 0; j < 4; j++) { const a = (j * PI) / 2 + PI / 4; W.tube([[Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0], [Math.cos(a) * r, Math.sin(a) * r, 0]], 0.006, 4, at(mid, 0), g(PALE)); } for (const j of [-1, 0, 1]) hoop(W, at(rail - 0.106, j * 0.158), 0.071, 0.006, 18, 5, g(PALE)); }
  }
}
export const POT: V2[] = [[0, 0], [0.42, 0], [0.5, 0.42], [0.5, 0.44], [0.53, 0.45], [0.54, 0.5], [0.53, 0.55], [0.5, 0.56], [0.46, 0.555], [0.45, 0.5]], VASE: V2[] = [[0, 0], [0.17, 0], [0.222, 0.29], [0.245, 0.3], [0.25, 0.33], [0.242, 0.35], [0.21, 0.352], [0.2, 0.32]];
function pots(P: Kit, f: F) {
  for (const s of [-1, 1]) { const m = move(C.pots.x, 0, s * C.pots.z); P.terra.lathe(POT, 30, m, f()); P.soil.lathe([[0.47, 0.5], [0, 0.52]], 20, m, f()); }
  for (const [t, r] of C.ferns) { const m = site(t, r); P.terra.lathe(VASE, 24, m, f()); P.soil.lathe([[0.215, 0.32], [0, 0.33]], 16, m, f()); }
  const m = site(C.seeds.t, C.seeds.r, SEEDS.top); P.terra.lathe([[0, 0], [0.1, 0], [0.137, 0.19], [0.15, 0.2], [0.15, 0.225], [0.125, 0.225], [0.12, 0.19]], 20, m.clone().multiply(move(1.12, 0, 0)), f()); P.soil.lathe([[0.13, 0.195], [0, 0.2]], 12, m.clone().multiply(move(1.12, 0, 0)), f());
}

// ---- The aquarium's stand ----

function stand(P: Kit, f: F) {
  const { x, long, deep, top } = C.tank, m = outward(0, x), S = P.slate, O = P.ebony; S.box(0, 0.05, 0, long, 0.1, deep, m, f({ bevel: 0.01 })); O.box(0, 0.42, 0, long - 0.08, 0.64, deep - 0.08, m, f({ grain: 0 })); S.box(0, top - 0.025, 0, long, 0.05, deep, m, f({ bevel: 0.008 }));
  for (const u of [-0.42, 0, 0.42]) for (const s of [-1, 1]) { O.box(u, 0.42, s * (deep / 2 - 0.034), 0.41, 0.6, 0.014, m, f({ grain: 1, bevel: 0.004 })); P.brass.box(u, 0.67, s * (deep / 2 - 0.02), 0.1, 0.01, 0.014, m, f({ bevel: 0.003 })); }
}

// ---- Butterflies: the cases on the inner wall, and two tables ----

/** A case: its frame, looking at whoever stands before it, its size, and whether it lies on a table. How many butterflies it holds follows from how many pages there are: see specimens.ts. */
export interface Case { m: Matrix4; w: number; h: number; flat: boolean }
export const CASES: Case[] = (() => {
  const out: Case[] = [], w = 0.98, h = 0.76; for (let k = -3; k <= 3; k++) for (const [row, y] of [1.42, 2.32, 3.22, 4.12].entries()) {
    // The brackets of the arches come down between them, so that none hangs behind one.
    const top = row === 3, side = Math.abs(k), s = Math.sign(k), at = side === 3 ? [s * 0.82] : side === 1 ? [s * 0.76, s * -0.29, s * -1.37] : side === 2 && row > 1 ? [s * 0.84, s * -0.4, s * -1.3] : top ? [-1.12, 0, 1.12] : k ? [-1.18, 1.18] : [-1.44, 1.44]; if (k === 1 && row < 2) continue;                  // the seed cabinet stands there
    for (const x of at) { const small = (k === 0 && !top) || (side === 1 && Math.abs(x) > 1.3) || (side === 2 && row > 1 && Math.abs(x) > 1.2); out.push({ m: outward(k * STEP, INNER, y).multiply(move(x, 0, 0)), w: small ? 0.62 : w, h, flat: false }); }
  }
  for (const q of C.tables) out.push({ m: site(q.t, q.r, C.table.high, q.turn).multiply(rotY(PI)).multiply(rotX(-PI / 2)), w: C.table.w - 0.08, h: C.table.d - 0.08, flat: true });
  return out;
})();
/** How far the collection stays from the edge of a case. */
export const INSET = 0.064;
/** The paper in a case, which knows its case and how large it is. The margin along the frame stays empty. */
function collection(P: Part, m: Matrix4, w: number, h: number, z: number, k: number) {
  const a = new Vector3(), N = new Vector3(0, 0, 1).transformDirection(m), first = P.p.length / 3, W = w - 2 * INSET, H = h - 2 * INSET; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.set((x * w) / 2, (y * h) / 2, z).applyMatrix4(m); P.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], [(x * w) / 2 + W / 2, H / 2 - (y * h) / 2], { ao: k, seed: 0.12 }, [W, H]); } P.i.push(first, first + 1, first + 2, first, first + 2, first + 3);
}
function cases(P: Kit, f: F) {
  for (const c of CASES) {
    const { m, w, h } = c, b = c.flat ? 0 : 0.04, z = c.flat ? 0.002 : 0.024; collection(P.butterflies, m, w, h, z, CASES.indexOf(c)); P.clear.poly([[-w / 2 + b, -h / 2 + b, 0.066], [w / 2 - b, -h / 2 + b, 0.066], [w / 2 - b, h / 2 - b, 0.066], [-w / 2 + b, h / 2 - b, 0.066]], [0, 0, 1], m);
    if (c.flat) continue; for (const s of [-1, 1]) { P.oak.box(0, s * (h / 2 - 0.02), 0.038, w, 0.04, 0.076, m, f({ grain: 0 })); P.oak.box(s * (w / 2 - 0.02), 0, 0.038, 0.04, h - 0.08, 0.076, m, f({ grain: 1 })); }
  }
  for (const q of C.tables) {
    const m = site(q.t, q.r, 0, q.turn), { w, d, high } = C.table; P.oak.box(0, high - 0.055, 0, w, 0.1, d, m, f({ grain: 0 })); for (const s of [-1, 1]) { P.oak.box(0, high + 0.03, s * (d / 2 - 0.02), w, 0.09, 0.04, m, f({ grain: 0 })); P.oak.box(s * (w / 2 - 0.02), high + 0.03, 0, 0.04, 0.09, d - 0.08, m, f({ grain: 2 })); }
    for (const x of [-1, 1]) { for (const z of [-0.35, 0.35]) P.oak.lathe([[0, 0], [0.03, 0], [0.045, 0.03], [0.045, 0.06], [0.028, 0.09], [0.05, 0.3], [0.052, 0.34], [0.028, 0.44], [0.03, 0.47], [0.045, 0.5], [0.045, high - 0.1]], 14, m.clone().multiply(move(x * (w / 2 - 0.1), 0, z)), f()); P.oak.box(x * (w / 2 - 0.1), 0.22, 0, 0.04, 0.05, 0.7, m, f({ grain: 2 })); } P.oak.box(0, 0.22, 0, w - 0.24, 0.05, 0.05, m, f({ grain: 0 }));
  }
}

// ---- The seed cabinet ----

/** A drawer for every language, and what a drawer measures. */
export const SEEDS = { cols: 8, rows: 7, w: 0.333, h: 0.23, base: 0.28, top: 0.28 + 1.64 + 0.07, open: 26, ajar: 12 };
/** Where each label is on the picture that holds them all: so many across and one below another. */
export const LABELS = { cols: 6, rows: 14, wide: 340, high: 146, size: 2048, year: 56, plate: 66 };
/** A small rectangle with one of the labels, `n` of them side by side for a longer one. */
function label(P: Part, k: number, w: number, h: number, m: Matrix4, n = 1) {
  const i = k % LABELS.cols, j = Math.floor(k / LABELS.cols), u = (v: number) => (v * LABELS.wide) / LABELS.size, v = (y: number) => 1 - (y * LABELS.high) / LABELS.size, a = new Vector3(), N = new Vector3(0, 0, 1).transformDirection(m), first = P.p.length / 3;
  for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { a.set((x - 0.5) * w, (y - 0.5) * h, 0).applyMatrix4(m); P.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], [u(i + x * n), v(j + 1 - y)], { seed: 0.5 }); } P.i.push(first, first + 1, first + 2, first, first + 2, first + 3);
}
/** The frame of a drawer's front. */
export const drawerAt = (k: number) => { const S = SEEDS, open = k === S.open ? 0.26 : k === S.ajar ? 0.05 : 0; return site(C.seeds.t, C.seeds.r).multiply(move(-((k % S.cols) - (S.cols - 1) / 2) * S.w, S.base + 1.64 - 0.14 - Math.floor(k / S.cols) * S.h, 0.215 + open)); };
function seeds(P: Kit, f: F, r: () => number) {
  const m = site(C.seeds.t, C.seeds.r), S = SEEDS, w = 2.72, O = P.oak; O.box(0, 0.14, 0, w + 0.06, 0.28, 0.52, m, f({ grain: 0, bevel: 0.012 })); O.box(0, S.base + 0.82, -0.02, w, 1.64, 0.46, m, f({ grain: 0 })); O.box(0, S.top - 0.035, 0, w + 0.12, 0.07, 0.56, m, f({ grain: 0, bevel: 0.014 })); O.box(0, S.base + 0.015, 0.01, w + 0.1, 0.03, 0.54, m, f({ grain: 0, bevel: 0.01 }));
  for (let k = 0; k < S.cols * S.rows; k++) {
    // Whoever stands before it sees the first drawer on the left.
    const g = drawerAt(k), a = S.w - 0.014, b = S.h - 0.014; P.wax.box(0, 0, 0.008, a, b, 0.024, g, f({ grain: 0, bevel: 0.007 }));
    if (k === S.open) { for (const s of [-1, 1]) P.wax.box(s * (a / 2 - 0.01), -0.02, -0.135, 0.012, b - 0.05, 0.27, g, f({ grain: 2 })); P.wax.box(0, -b / 2 + 0.02, -0.135, a - 0.03, 0.01, 0.27, g, f({ grain: 0 })); for (let j = 0; j < 8; j++) P.card.box((r() - 0.5) * 0.012, 0.004 + 0.012 * r(), -0.03 - j * 0.029, a - 0.05, 0.15, 0.011, g.clone().multiply(rotX(0)), f({ seed: 0.2 + 0.7 * r(), extra: [1, 0], bevel: 0.002 })); }
    label(P.label, k, 0.212, 0.091, g.clone().multiply(move(0, 0.038, 0.0215))); P.brass.box(0, 0.038, 0.0195, 0.222, 0.101, 0.003, g, f({ bevel: 0.001 }));
    P.brass.tube(Array.from({ length: 9 }, (_, j): V3 => { const q = PI + (j / 8) * PI; return [Math.cos(q) * 0.028, -0.045 + Math.sin(q) * 0.026, 0.027 + 0.008 * Math.sin((j / 8) * PI)]; }), 0.0045, 6, g, f()); for (const s of [-1, 1]) P.brass.lathe([[0.009, 0], [0.009, 0.004], [0.004, 0.009], [0, 0.0095]], 8, g.clone().multiply(move(s * 0.028, -0.045, 0.02)).multiply(rotX(PI / 2)), f());
  }
  // Jars of seeds on top.
  for (let k = 0; k < 7; k++) { const x = 0.75 - k * 0.27 + 0.04 * (r() - 0.5), H = 0.2 + 0.12 * r(), q = m.clone().multiply(move(x, S.top, 0.05 * (r() - 0.5))), full = 0.35 + 0.4 * r(); P.clear.lathe([[0.07, 0], [0.076, 0.015], [0.076, H * 0.74], [0.052, H * 0.86], [0.052, H]], 20, q); P.grain.lathe([[0, 0.004], [0.069, 0.004], [0.07, H * full], [0.05, H * full + 0.006], [0, H * full + 0.012]], 16, q, f({ extra: [k % 5, 0] })); P.wax.lathe([[0.05, H - 0.02], [0.056, H], [0.056, H + 0.035], [0.05, H + 0.042], [0, H + 0.044]], 16, q, f()); }
}

// ---- The slice of a tree ----

export const sliceAt = () => site(C.slice.t, C.slice.r, C.slice.y, C.slice.turn);
/** Where the pins stand that mark a year: how far from the heart, as a part of the slice's radius, and in which direction. Set by specimens.ts. */
function slice(P: Kit, f: F) {
  const m = sliceAt(), { R, y } = C.slice, W = P.wrought; for (const s of [-1, 1]) { const q = m.clone().multiply(rotY(s < 0 ? PI : 0)).multiply(move(0, 0, 0.075)), a = new Vector3(), N = new Vector3(0, 0, 1).transformDirection(q), first = P.rings.p.length / 3; for (const [x, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.set(x * R, v * R, 0).applyMatrix4(q); P.rings.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], [x / 2 + 0.5, v / 2 + 0.5], { seed: 0.5, extra: [s, 0] }); } P.rings.i.push(first, first + 1, first + 2, first, first + 2, first + 3); }
  // Brass pins at the first crawl of some years, each with a slip that says which.
  for (const [k, a] of [3.5, 0.35, 0.9, 1.2, 1.5, 1.8].entries()) { const j = CRAWLS.findIndex((c) => c.year === [2008, 2013, 2016, 2019, 2022, 2026][k]), q = 0.012 + 0.988 * (j ? RINGS[j - 1] : 0.004), d = q * 0.972 * R, g = m.clone().multiply(move(Math.cos(a) * d, Math.sin(a) * d, 0.075)); P.brass.lathe([[0.002, 0], [0.002, 0.012], [0.0065, 0.014], [0.0065, 0.019], [0, 0.0215]], 10, g.clone().multiply(rotX(PI / 2)), f()); label(P.label, LABELS.year + k, 0.082, 0.0352, g.clone().multiply(move(k ? 0 : -0.052, 0.034, 0.004))); }
  P.bark.lathe([[R * 0.955, -0.073], [R * 0.985, -0.04], [R * 0.985, 0.04], [R * 0.955, 0.073]], 90, m.clone().multiply(rotX(PI / 2)), f()); hoop(W, m, R * 1.0, 0.024, 72, 7, f({ extra: [GREEN, 0] })); hoop(W, m, R * 1.045, 0.01, 72, 5, f({ extra: [PALE, 0] }));
  const g = m.clone().multiply(move(0, -y, 0)); for (const x of [-1, 1]) { for (const z of [-1, 1]) { W.tube(bend([[x * 0.95, 0.02, z * 0.35], [x * 0.8, 0.45, z * 0.06], [x * 0.96, 0.95, 0]], 9), 0.028, 7, g, f({ extra: [GREEN, 0] })); W.lathe([[0.05, 0], [0.05, 0.012], [0.03, 0.03], [0, 0.035]], 12, g.clone().multiply(move(x * 0.95, 0, z * 0.35)), f({ extra: [GREEN, 0] })); } W.tube(Array.from({ length: 26 }, (_, k): V3 => { const a = -0.6 + k * 0.36, q = 0.1 * (1 - k / 30); return [x * (0.72 - Math.cos(a) * q), 0.42 + Math.sin(a) * q, 0]; }), 0.011, 5, g, f({ extra: [PALE, 0] })); } W.box(0, 0.2, 0, 1.72, 0.04, 0.05, g, f({ extra: [GREEN, 0] }));
  label(P.label, LABELS.plate, 0.46, 0.0988, g.clone().multiply(move(0, 0.2, 0.034)), 2); P.brass.box(0, 0.2, 0.028, 0.475, 0.112, 0.008, g, f({ bevel: 0.002 }));
}

// ---- The naturalist's table, and glass cases with ferns ----

function desk(P: Kit, f: F, r: () => number) {
  const m = site(C.desk.t, C.desk.r, 0, C.desk.turn), { w, d } = C.desk, y = 0.776; P.oak.box(0, 0.75, 0, w, 0.05, d, m, f({ grain: 0, bevel: 0.01 })); P.oak.box(0, 0.68, 0, w - 0.14, 0.1, d - 0.12, m, f({ grain: 0 })); for (const x of [-0.76, 0.76]) for (const z of [-0.32, 0.32]) P.oak.lathe([[0, 0], [0.03, 0], [0.04, 0.03], [0.028, 0.07], [0.046, 0.3], [0.028, 0.42], [0.04, 0.5], [0.04, 0.73]], 14, m.clone().multiply(move(x, 0, z)), f());
  // A microscope in brass.
  const q = m.clone().multiply(move(0.42, y, 0.02)).multiply(rotY(0.5)), B = P.brass; for (const s of [-1, 1]) B.box(s * 0.04, 0.01, 0.0, 0.028, 0.02, 0.17, q, f({ bevel: 0.006 })); B.box(0, 0.012, -0.07, 0.11, 0.024, 0.04, q, f({ bevel: 0.006 })); B.tube(bend([[0, 0.02, -0.07], [0, 0.12, -0.085], [0, 0.24, -0.065], [0, 0.29, -0.01]], 6), 0.013, 10, q, f()); P.slate.box(0, 0.11, 0.012, 0.1, 0.007, 0.1, q, f({ bevel: 0.002 })); B.box(0, 0.105, -0.045, 0.03, 0.02, 0.05, q, f()); B.lathe([[0.022, 0], [0.026, 0.002], [0.026, 0.006], [0, 0.007]], 18, q.clone().multiply(move(0, 0.05, 0.01)).multiply(rotX(0.6)), f());
  B.lathe([[0, 0], [0.007, 0], [0.013, 0.012], [0.013, 0.045], [0.019, 0.05], [0.019, 0.07], [0.025, 0.075], [0.025, 0.2], [0.028, 0.205], [0.028, 0.215], [0.02, 0.22], [0.02, 0.27], [0.027, 0.275], [0.027, 0.29], [0.013, 0.292], [0, 0.288]], 22, q.clone().multiply(move(0, 0.128, 0.018)).multiply(rotX(-0.14)), f()); for (const s of [-1, 1]) B.lathe([[0, 0], [0.028, 0], [0.03, 0.003], [0.03, 0.011], [0.028, 0.014], [0, 0.014]], 22, q.clone().multiply(move(s * 0.02, 0.2, -0.075)).multiply(rotZ(-s * PI / 2)), f());
  // Pressed plants on sheets, a lens, and a pencil.
  for (const [k, [x, z, a]] of [[-0.12, 0.08, 0.12], [-0.36, 0.02, -0.2], [-0.6, 0.1, 0.1]].entries()) { const g = m.clone().multiply(move(x, y + 0.001 + k * 0.0015, z)).multiply(rotY(a)), v = new Vector3(), N = new Vector3(0, 1, 0).transformDirection(g), first = P.pressed.p.length / 3; for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.set((u - 0.5) * 0.3, 0, (0.5 - w) * 0.42).applyMatrix4(g); P.pressed.vertex([v.x, v.y, v.z], [N.x, N.y, N.z], [(k + u) / 3, w], { seed: r() }); } P.pressed.i.push(first, first + 1, first + 2, first, first + 2, first + 3); }
  const l = m.clone().multiply(move(0.14, y + 0.008, 0.2)).multiply(rotY(0.7)).multiply(rotX(PI / 2)); hoop(B, l, 0.042, 0.004, 24, 6, f()); P.clear.add(new ShapeGeometry(new Shape(Array.from({ length: 24 }, (_, k) => new Vector3(Math.cos((k / 24) * TAU) * 0.04, Math.sin((k / 24) * TAU) * 0.04) as never))), l); P.oak.tube([[0, -0.045, 0], [0, -0.14, 0]], 0.007, 8, l, f()); P.wax.tube([[0.18, y + 0.006, 0.28], [0.34, y + 0.006, 0.24]], 0.0035, 6, m, f());
  chair(P, site(C.chair.t, C.chair.r, 0, C.chair.turn), r);
}
export const wardAt = (k: number) => site(C.wards[k].t, C.wards[k].r, 0, 0.2);
function ward(P: Kit, k: number, f: F) {
  const m = wardAt(k), { w, h } = C.wards[k], y = 0.555, W = P.wrought, d = 0.26, g = (more: Finish = {}) => f({ extra: [GREEN, 0], bevel: 0.004, ...more }); P.oak.box(0, 0.4, 0, w + 0.1, 0.05, 0.62, m, f({ grain: 0 })); for (const x of [-1, 1]) for (const z of [-1, 1]) { P.oak.box(x * (w / 2), 0.19, z * 0.26, 0.05, 0.38, 0.05, m, f({ grain: 1 })); W.box(x * (w / 2), y + h / 2, z * d, 0.022, h, 0.022, m, g()); W.lathe([[0, 0], [0.012, 0], [0.018, 0.012], [0.01, 0.026], [0, 0.034]], 8, m.clone().multiply(move((x * w) / 2, y + h, z * d)), g({ extra: [PALE, 0] })); }
  W.box(0, 0.485, 0, w + 0.03, 0.14, 2 * d + 0.03, m, g()); for (const x of [-1, 1]) for (const z of [-1, 1]) hoop(W, m.clone().multiply(move(x * w * 0.25, 0.485, z * (d + 0.016))), 0.05, 0.006, 16, 4, g({ extra: [PALE, 0] })); for (const z of [-1, 1]) W.box(0, y + h, z * d, w, 0.022, 0.022, m, g()); for (const x of [-1, 1]) { W.box((x * w) / 2, y + h, 0, 0.022, 0.022, 2 * d, m, g()); for (const z of [-1, 1]) W.tube([[(x * w) / 2, y + h, z * d], [(x * w) / 2, y + h + 0.2, 0]], 0.011, 5, m, g()); } W.box(0, y + h + 0.205, 0, w + 0.03, 0.026, 0.026, m, g()); for (const x of [-1 / 6, 1 / 6]) for (const z of [-1, 1]) W.tube([[x * w, y + h, z * d], [x * w, y + h + 0.2, 0]], 0.006, 4, m, g());
  const G = P.clear, X = w / 2, pane = (p: V3[], n: V3) => G.poly(p, n, m); for (const z of [-1, 1]) { pane([[-X, y, z * d], [X, y, z * d], [X, y + h, z * d], [-X, y + h, z * d]], [0, 0, z]); pane([[-X, y + h, z * d], [X, y + h, z * d], [X, y + h + 0.2, 0], [-X, y + h + 0.2, 0]], [0, 0.8, z * 0.6]); } for (const x of [-1, 1]) pane([[x * X, y, -d], [x * X, y, d], [x * X, y + h, d], [x * X, y + h + 0.2, 0], [x * X, y + h, -d]], [x, 0, 0]);
  P.soil.poly([[-X + 0.01, 0.558, -d + 0.01], [X - 0.01, 0.558, -d + 0.01], [X - 0.01, 0.558, d - 0.01], [-X + 0.01, 0.558, d - 0.01]], [0, 1, 0], m, f());
}

// ---- Benches ----

/** A bench of wrought iron with fern leaves in its back. Whoever sits on it looks along z. */
function bench(P: Kit, m: Matrix4, f: F) {
  const W = 0.8, I = P.wrought, g = () => f({ extra: [DARK, 0], bevel: 0.003 }), top = (x: number) => 0.84 + 0.13 * Math.cos((x / W) * (PI / 2)), z = (y: number) => -0.21 - (y - 0.44) * 0.24, tube = (p: V3[], r: number, n = 6, k = 6) => I.tube(n ? bend(p, n) : p, r, k, m, g());
  for (let k = 0; k < 9; k++) { const u = k / 8; I.box(0, 0.44 + 0.012 * Math.cos(u * PI), 0.25 - u * 0.44, W * 2 - 0.04, 0.012, 0.036, m, g()); } tube([[-W, 0.43, 0.265], [0, 0.43, 0.275], [W, 0.43, 0.265]], 0.016); tube([[-W, 0.43, -0.2], [W, 0.43, -0.2]], 0.014, 0);
  for (const [d, r] of [[0, 0.018], [0.06, 0.008]]) tube(Array.from({ length: 25 }, (_, k): V3 => { const x = -W + (k / 24) * W * 2, y = top(x) - d; return [x, y, z(y)]; }), r, 0);
  // Nine leaves, cast whole: a rib with leaflets on either side, that lean outwards from the middle.
  for (let k = 0; k < 9; k++) {
    const x = -0.68 + k * 0.17, h = top(x * 1.12) - 0.09 - 0.45, q = m.clone().multiply(move(x * 0.94, 0.45, -0.212)).multiply(rotX(-0.235)).multiply(rotZ(-x * 0.42)); I.tube([[0, 0, 0], [0, h * 0.5, 0.003], [0, h, 0]], 0.0055, 5, q, g());
    for (let j = 0; j < 13; j++) { const u = 0.1 + (0.88 * j) / 13, y = u * h, l = 0.082 * Math.sin(PI * Math.min(1, 0.16 + u * 0.86)) ** 0.7; for (const s of [-1, 1]) { const p: V3[] = [[0, y - 0.009, 0], [s * l * 0.5, y + l * 0.12, 0.004], [s * l, y + l * 0.5, 0], [s * l * 0.45, y + l * 0.36, 0.004], [0, y + 0.009, 0]]; for (const e of [1, -1]) I.poly(p.map(([a, b, c]): V3 => [a, b, c + e * 0.0025]), [0, 0, e], q, g()); } }
  }
  for (let k = 0; k < 8; k++) hoop(I, m.clone().multiply(move(-0.595 + k * 0.17, 0.52, z(0.52))).multiply(rotX(-0.235)), 0.04, 0.007, 16, 5, g());
  for (const s of [-1, 1]) {
    tube([[s * W, top(W), z(top(W))], [s * W, 0.6, z(0.6)], [s * W, 0.42, -0.2], [s * (W + 0.01), 0.2, -0.23], [s * (W + 0.03), 0, -0.33]], 0.017); tube([[s * W, 0.43, 0.24], [s * (W + 0.012), 0.28, 0.29], [s * (W + 0.012), 0.12, 0.23], [s * (W + 0.03), 0, 0.3]], 0.017);
    tube([[s * W, 0.68, z(0.68)], [s * (W + 0.015), 0.7, 0], [s * (W + 0.02), 0.665, 0.19], ...Array.from({ length: 16 }, (_, k): V3 => { const a = 1.4 - k * 0.52, q = 0.068 * (1 - k / 19); return [s * (W + 0.02), 0.6 + Math.sin(a) * q, 0.21 + Math.cos(a) * q]; })], 0.013, 3); tube([[s * (W + 0.02), 0.55, 0.235], [s * W, 0.43, 0.2]], 0.012, 0);
    tube([[s * W, 0.41, 0.2], [s * W, 0.3, 0.06], [s * W, 0.27, 0], [s * W, 0.3, -0.06], [s * W, 0.41, -0.18]], 0.01, 5); hoop(I, m.clone().multiply(move(s * W, 0.35, 0)).multiply(rotY(PI / 2)), 0.055, 0.008, 18, 5, g());
  }
}

/** Where one can sit: as in the lobby. */
export interface Seat { says: string; at: V3; look: number; deep: number; down: number; m: Matrix4; lo: V3; hi: V3 }
export const BENCHES: Seat[] = [
  ...C.benches.map((b): Seat => ({ says: b.says, at: [b.x + Math.cos(b.look) * 0.72, 0, b.z + Math.sin(b.look) * 0.72], look: b.look, deep: 0.68, down: 0.45, m: outward(b.look, 0).setPosition(b.x, 0, b.z), lo: [-0.85, 0, -0.35], hi: [0.85, 1, 0.32] })),
];
/** Everything in the winter garden but its walls. `bay`: the corners of the bay's floor. */
export function plant(P: Kit, bay: V3[]) {
  const r = dice(1859), f = finish(r); floor(P, bay); overhead(P, bay, f); iron(P, f); beds(P, f); pool(P, f); bridge(P, f); pots(P, f); stand(P, f); cases(P, f); seeds(P, f, r); slice(P, f); desk(P, f, r); C.wards.forEach((_, k) => ward(P, k, f)); for (const b of C.benches) bench(P, outward(b.look, 0).setPosition(b.x, 0, b.z), f);
}
