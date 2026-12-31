// The Cabinet of the Ordinary Web, the winter garden in the east wing: its measures, the path that winds through it, and where one
// can stand. Plain arithmetic, tested without a browser. Angles are counted from the middle of the wing, which lies to the east:
// more than nothing towards the south wing. Distances are from the middle of the house.

const PI = Math.PI, TAU = PI * 2, D = PI / 180;
export type P2 = [number, number];
/** A place in the wing, on the floor. `t` in degrees. */
export const spot = (t: number, r: number): P2 => [Math.cos(t * D) * r, Math.sin(t * D) * r];
/** How much room whoever walks takes up: as in ring.ts. */
const BODY = 0.24;
function dice(seed: number) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const CABINET = {
  /** Slender iron columns in two rows, and how high their arches spring and close. */
  spokes: [-39, -29, -19, -9, 9, 19, 29, 39], rows: [16.5, 21.9], spring: 3.6, crown: 5.26, beam: 5.42,
  /** The aquarium: the middle of its stand, which is as long as `long` across the bay, and how high it stands. */
  tank: { x: 27.1, z: 0, long: 1.36, deep: 0.62, top: 0.8 }, pots: { x: 26.55, z: 2.42, r: 0.53 },
  /** The lily pool, its rim and its water. Its outline is `SHORE`, and a bridge crosses its waist. */
  pool: { t: 12.9, r: 18, rim: 0.56, water: 0.47 },
  /** A bed under the windows, on either side of the bay. */
  bed: { from: 9.8, to: 40, r: 23.75, high: 0.3, curb: 0.16, /** Where the northern one ends, by the door of the turret. Its corner there is cut off. */ north: 39.3 },
  seeds: { t: 15, r: 13.64, w: 2.78, d: 0.56 }, slice: { t: -14.2, r: 17.15, turn: -1.0, R: 1.12, y: 1.42 },
  /** Two tables of butterflies: where, and how far each is turned. */
  tables: [{ t: -25.5, r: 17.35, turn: -0.06 }, { t: 34.3, r: 17.35, turn: -0.1 }], table: { w: 2.2, d: 0.86, high: 0.85 },
  /** The table with pressed plants, before the bed. Whoever sits on its chair faces the windows. */
  desk: { t: 34.2, r: 22.6, turn: -0.05, w: 1.7, d: 0.8 }, chair: { t: 33.45, r: 21.87, turn: 0.28 },
  /** The bridge over the pool, in the pool's own measure: its middle, half the length of its planks, how far its steps reach, how wide it is, how high it is at its ends, how much it rises, and its railing. */
  bridge: { u: -0.4, v: 0.205, half: 0.97, foot: 1.47, wide: 1.1, low: 0.6, rise: 0.22, rail: 0.82 },
  /** Small glass cases with ferns and orchids: where, how long and how high their glass is. */
  wards: [{ t: -35, r: 16.95, w: 0.9, h: 0.75 }, { t: 23.2, r: 14.75, w: 0.8, h: 0.7 }, { t: -8.5, r: 14.65, w: 0.8, h: 0.75 }],
  /** Pots with ferns beside the benches. */
  ferns: [[17.45, 22.45], [-27.0, 22.4]] as P2[],
  /** Benches of wrought iron: where, and which way whoever sits there looks. */
  benches: [{ x: 25.0, z: 0, look: 0, says: "A bench before the aquarium" }, (() => { const [x, z] = spot(13.8, 22.36); return { x, z, look: 13.8 * D + PI, says: "A bench by the lily pool" }; })(), (() => { const [x, z] = spot(-23.6, 22.36); return { x, z, look: -23.6 * D + PI + 0.16, says: "A bench across from the tree" }; })()],
  /** Hanging lamps, between the arches. */
  lamps: [[0, 16.5], [-24, 16.5], [24, 16.5], [-14, 21.9], [14, 21.9], [-34, 21.9], [34, 21.9]] as P2[], hang: 3.35,
};

// ---- The path ----

function spline(p: P2[], n = 14): P2[] {
  const o: P2[] = [], q = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)], at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([at(0), at(1)]); }
  o.push(p[p.length - 1]); return o;
}
/** From arch to arch. It swings out round the pool, comes in past the tree, and goes out again. */
export const WAY = spline(([[46.5, 18.6], [41, 18.85], [33, 19.75], [24, 20.5], [14, 20.62], [5, 20.3], [-4, 19.75], [-12, 19.25], [-20, 19.35], [-28, 19.95], [-35, 19.75], [-41, 18.95], [-46.5, 18.6]] as P2[]).map(([t, r]) => spot(t, r)));
/** From the Rotunda to the round place before the aquarium. */
export const BRANCH = spline([[13.3, 0], [15.4, 0.12], [17.6, -0.1], [20, 0.1], [23, 0.04], [24.25, 0]]);
/** How far a place is from a line. Pieces of it that lie farther off than the best so far are passed over. */
const along = (l: P2[]) => {
  const N = 8, runs = Array.from({ length: Math.ceil((l.length - 1) / N) }, (_, k) => { const from = k * N, to = Math.min(l.length - 1, from + N), [x, z] = l[(from + to) >> 1]; return { from, to, x, z, r: Math.max(...l.slice(from, to + 1).map((p) => Math.hypot(p[0] - x, p[1] - z))) }; });
  return (x: number, z: number) => { let m = 1e9; for (const q of runs) if (Math.hypot(x - q.x, z - q.z) - q.r < m) for (let i = q.from; i < q.to; i++) { const a = l[i], b = l[i + 1], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); m = Math.min(m, Math.hypot(x - a[0] - u * t, z - a[1] - v * t)); } return m; };
}, toWay = along(WAY), toBranch = along(BRANCH);
/** The lesser of two, without a corner where they meet. */
const soft = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * k) / 4; };
/** How far a place lies outside the path; less than nothing on it. */
export const offWay = (x: number, z: number) => soft(soft(toWay(x, z) - 0.95, toBranch(x, z) - 0.88, 1.3), Math.hypot((x - 25.15) / 0.95, z / 1.15) - 1.75, 1.5) + 0.04 * Math.sin(x * 1.9 + z * 0.8) + 0.032 * Math.sin(z * 2.7 - x);
const slope = (x: number, z: number): P2 => { const e = 0.02, a = offWay(x + e, z) - offWay(x - e, z), b = offWay(x, z + e) - offWay(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
export interface Stone { p: P2[]; middle: P2; tone: number }
export interface Pebble { x: number; z: number; turn: number; r: number; tone: number }
/** The ground on which the path is measured out: from where, how large, and how many points to the metre. */
export const LAID = { x: 13, z: -14, w: 15.5, h: 28, fine: 8 };
/** How far each of those points lies outside the path, row by row. */
let measured: Float32Array | null = null;
export function field() { const { x, z, w, h, fine } = LAID, n = w * fine, m = h * fine; if (!measured) { measured = new Float32Array(n * m); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) measured[j * n + i] = offWay(x + (i + 0.5) / fine, z + (j + 0.5) / fine); } return measured; }
/** The flagstones, each cut to fit its neighbours, and the two lines of pebbles. */
export function lay(): { stones: Stone[]; pebbles: Pebble[] } {
  const r = dice(5), S = 0.56, seeds: { p: P2; off: number }[] = []; for (let i = 0, x = 12.6; x < 29; x += S * 0.87, i++) for (let z = -18; z < 18; z += S) { const p: P2 = [x + (r() - 0.5) * S * 0.72, z + (i % 2 ? S / 2 : 0) + (r() - 0.5) * S * 0.72], off = offWay(...p); if (off < 0.3) seeds.push({ p, off }); }
  const inwards = (x: number, z: number): P2 => { for (let k = 0; k < 4; k++) { const o = offWay(x, z) + 0.15; if (o <= 0) break; const [a, b] = slope(x, z); x -= a * o; z -= b * o; } return [x, z]; }, stones: Stone[] = [], inside = (x: number, z: number) => Math.abs(Math.atan2(z, x)) < 44.6 * D;
  for (const { p, off } of seeds) {
    if (off > -0.1 || !inside(...p)) continue; let q: P2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p[0] + a, p[1] + b]);
    for (const { p: s } of seeds) { const dx = s[0] - p[0], dz = s[1] - p[1], l = dx * dx + dz * dz; if (s === p || l > 3) continue; const f = (v: P2) => (v[0] - p[0]) * dx + (v[1] - p[1]) * dz - l / 2, n: P2[] = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length], u = f(a), w = f(b); if (u <= 0) n.push(a); if (u * w < 0) n.push([a[0] + ((b[0] - a[0]) * u) / (u - w), a[1] + ((b[1] - a[1]) * u) / (u - w)]); }); q = n; }
    const m: P2[] = []; q.forEach((a, i) => { const b = q[(i + 1) % q.length], n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.14)); for (let k = 0; k < n; k++) m.push(inwards(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)); });
    // Corners worn round, and a joint between each stone and the next.
    const c = m.reduce((s, v): P2 => [s[0] + v[0] / m.length, s[1] + v[1] / m.length], [0, 0]), worn = m.map((_, i): P2 => { const [a, b, d] = [m[(i + m.length - 1) % m.length], m[i], m[(i + 1) % m.length]]; return [(a[0] + 2 * b[0] + d[0]) / 4, (a[1] + 2 * b[1] + d[1]) / 4]; }), wide = Math.max(...worn.map(([x, z]) => Math.hypot(x - c[0], z - c[1]))); if (wide < 0.09) continue;
    stones.push({ middle: c, tone: r(), p: worn.map(([x, z]) => { const dx = c[0] - x, dz = c[1] - z, l = Math.hypot(dx, dz) || 1; return [x + (dx / l) * 0.017, z + (dz / l) * 0.017]; }) });
  }
  const line: P2[] = [], G = 0.05; const f = field(), n = LAID.w * LAID.fine; for (let x = 13.2; x < 28.4; x += G) for (let z = -13.6; z < 13.6; z += G) { if (Math.abs(f[Math.floor((z - LAID.z) * LAID.fine) * n + Math.floor((x - LAID.x) * LAID.fine)]) > 0.25) continue; const o = offWay(x, z) + 0.06; if (Math.abs(o) < G) { const [a, b] = slope(x, z); line.push([x - a * o, z - b * o]); } }
  const pebbles: Pebble[] = [], cell = new Map<string, P2[]>(), at = (v: number) => Math.floor(v / 0.15);
  for (const p of line) { if (!inside(...p) || Math.hypot(...p) < 13.45) continue; let ok = true; const i = at(p[0]), j = at(p[1]); for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) for (const q of cell.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.118) ok = false; if (!ok) continue; const k = `${i},${j}`; cell.set(k, [...(cell.get(k) ?? []), p]); const [a, b] = slope(...p); pebbles.push({ x: p[0], z: p[1], turn: Math.atan2(a, -b), r: 0.052 + 0.014 * r(), tone: r() }); }
  return { stones, pebbles };
}

// ---- The pool ----

/** Points on the edge of the pool, after a drawing: along it towards the north, and across it away from the Rotunda. It follows the path, bends in round two columns, and has a waist where the bridge is. There it is straight, so that the planks of the bridge meet it squarely. */
const SHORE: P2[] = [[3.02, -0.61], [3.07, -0.12], [2.93, 0.42], [2.55, 0.88], [2.0, 1.18], [1.35, 1.38], [0.75, 1.38], [0.3, 1.13], [0.05, 1.105], [-0.4, 1.105], [-0.85, 1.105], [-1.1, 1.13], [-1.6, 1.4], [-2.2, 1.39], [-2.9, 1.22], [-3.5, 0.88], [-3.83, 0.34], [-3.88, -0.34], [-3.62, -0.98], [-3.2, -1.36], [-2.7, -1.45], [-2.11, -1.25], [-1.6, -0.94], [-1.1, -0.72], [-0.85, -0.695], [-0.4, -0.695], [0.05, -0.695], [0.35, -0.75], [1.1, -1.08], [2.0, -1.13], [2.66, -0.99]];
/** The same as a smooth line of many short pieces, and how long it is up to each of them. */
const LINE = (() => { const n = SHORE.length, l = spline([SHORE[n - 2], SHORE[n - 1], ...SHORE, SHORE[0], SHORE[1]], 24).slice(48, 48 + n * 24), far = [0]; l.forEach((p, k) => { const q = l[(k + 1) % l.length]; far.push(far[k] + Math.hypot(q[0] - p[0], q[1] - p[1])); }); return { l, far, long: far[l.length] }; })();
/** A place on the edge, so many metres along it. */
export function shore(s: number): P2 { const { l, far, long } = LINE, d = ((s % long) + long) % long; let a = 0, b = l.length; while (b - a > 1) { const m = (a + b) >> 1; if (far[m] <= d) a = m; else b = m; } const t = (d - far[a]) / (far[a + 1] - far[a]), p = l[a], q = l[(a + 1) % l.length]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
export const SHORELINE = LINE.long;
const edges = new Map<number, [P2, P2][]>();
/** The edge of the pool in so many equal steps, moved outwards by so much. */
export function bean(out: number, n = 200): P2[] {
  let e = edges.get(n); if (!e) edges.set(n, e = Array.from({ length: n }, (_, k) => { const s = (k / n) * SHORELINE, p = shore(s), a = shore(s - 0.06), b = shore(s + 0.06), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p, [(b[1] - a[1]) / l, (a[0] - b[0]) / l]]; }));
  return e.map(([p, o]) => [p[0] + o[0] * out, p[1] + o[1] * out]);
}
const POOL = { c: Math.cos(CABINET.pool.t * D), s: Math.sin(CABINET.pool.t * D) };
/** How high the planks of the bridge are, so far from its middle. */
export const arch = (d: number) => { const { half, low, rise } = CABINET.bridge; return low + rise * (1 - (d / half) ** 2); };
/** The bridge: how high whoever walks over it stands, null beside its railing, and undefined where it is not. */
export function crossing(x: number, z: number): number | null | undefined {
  const { u, v, half, foot, wide, low } = CABINET.bridge, d = Math.abs(x * POOL.c + z * POOL.s - CABINET.pool.r - v), w = Math.abs(x * POOL.s - z * POOL.c - u), end = foot + 0.1;
  if (x < 0 || d > end || w > wide / 2 + BODY) return undefined; if (w > wide / 2 - 0.05 - BODY) return d > foot ? undefined : null;
  return d < half ? arch(d) : (low * (end - d)) / (end - half);
}
/** How thick the wall of the pool is, from its outline inwards. */
export const WALL = 0.078;
/** The middle of the bridge, on its planks. */
export const MIDSPAN = (() => { const { u, v } = CABINET.bridge, r = CABINET.pool.r + v; return [POOL.c * r + POOL.s * u, arch(0), POOL.s * r - POOL.c * u] as [number, number, number]; })();
/** Whether a place lies within an outline. */
const within = (x: number, y: number, p: P2[]) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; };
/** The inner edge of a bed, at so many degrees from the middle of the wing. */
export const bedEdge = (t: number) => { const { from, to, r } = CABINET.bed; return r + 0.25 * Math.sin(((Math.abs(t) - from) / (to - from)) * 24 * 0.9); };

/** The cut: an isosceles triangle is taken out of the northern bed, so that one walks straight out of the turret beside it. From its inner edge, at so many degrees, to the wall, which stands at 25.4 as in ring.ts. */
export const CUT = (() => { const { north } = CABINET.bed, wall = 25.45, r = bedEdge(north), t = north - (wall - r) / r / D; return { t, from: spot(-t, bedEdge(t)), to: spot(-north, wall) }; })();
/** How far a place lies on the bed's side of the cut. Less than nothing is before the door. */
export const uncut = (x: number, z: number) => { if (z > 0) return 99; const [a, b] = CUT.from, u = CUT.to[0] - a, v = CUT.to[1] - b; return ((x - a) * -v + (z - b) * u) / Math.hypot(u, v); };

/** A place at the wall between this wing and the Sorting Hall: how far along it, and how far before its face. That wall is .6 thick. */
export const beside = (r: number, off: number): P2 => [(r + 0.3 + off) * Math.SQRT1_2, (r - 0.3 - off) * Math.SQRT1_2];
/** The middle of the curb of each bed, from wall to wall: the northern one, and the southern one. Beside the bay they end with a round corner, a tile's width from it. The northern one goes on to the cut before the door of the turret. The southern one turns the corner of the room and runs along the wall to the Sorting Hall, almost to the foot of the arch. */
export const EDGES: [P2[], P2[]] = (() => {
  const by: P2[] = [[25.3, 3.46], [24.65, 3.46], [24.12, 3.49], [23.76, 3.63], [23.55, 3.93], [23.48, 4.3]], bay = (s: number) => by.map(([x, z]): P2 => [x, s * z]), some = (a: number, b: number, n: number, s: number) => Array.from({ length: n + 1 }, (_, k) => { const t = a + ((b - a) * k) / n; return spot(s * t, bedEdge(t)); });
  const cut = Array.from({ length: 4 }, (_, k): P2 => [CUT.from[0] + ((CUT.to[0] - CUT.from[0]) * (k + 1)) / 4, CUT.from[1] + ((CUT.to[1] - CUT.from[1]) * (k + 1)) / 4]);
  const north = [...spline([...bay(-1), ...some(11.2, 13, 2, -1)], 6), ...some(13, CUT.t, 36, -1).slice(1), ...cut];
  const south = [...spline([...bay(1), ...some(11.2, 13, 2, 1)], 6), ...some(13, 36, 34, 1).slice(1, -1), ...spline([spot(36, bedEdge(36)), spot(37.4, 23.8), ...([[23.55, 1.62], [22.95, 1.2], [22.25, 1.08], [21.55, 1.12], [21.05, 1.06], [20.7, 0.84], [20.52, 0.46], [20.47, 0]] as P2[]).map(([r, off]) => beside(r, off))], 6)];
  return [north, south];
})();
/** Each bed as a whole: that line, and back within the walls, round the turret in the corner. */
export const PLOTS: [P2[], P2[]] = (() => {
  const wall = (a: number, b: number, n: number, s: number) => Array.from({ length: n + 1 }, (_, k) => spot(s * (a + ((b - a) * k) / n), 25.45));
  return [[...EDGES[0], ...wall(39, 8, 24, -1)], [...EDGES[1], beside(20.47, -0.15), beside(24.3, -0.15), beside(24.35, 0.5), beside(25.1, 1.28), ...wall(41, 8, 24, 1)]];
})();
const toEdge = EDGES.map(along);
/** How far within a bed a place lies, from the middle of its curb. Less than nothing is outside. */
export function bedded(x: number, z: number) { const k = z < 0 ? 0 : 1, d = toEdge[k](x, z); return within(x, z, PLOTS[k]) ? d : -d; }

// ---- Where one can stand ----

interface Thing { x: number; z: number; /** Outwards from its own middle. */ c: number; s: number; w: number; d: number }
const thing = (t: number, r: number, turn: number, w: number, d: number): Thing => { const [x, z] = spot(t, r), a = t * D - turn; return { x, z, c: Math.cos(a), s: Math.sin(a), w: w / 2, d: d / 2 }; };
const C = CABINET, THINGS: Thing[] = [
  { x: C.tank.x, z: C.tank.z, c: 1, s: 0, w: C.tank.long / 2 + 0.04, d: C.tank.deep / 2 + 0.04 }, thing(C.seeds.t, C.seeds.r, 0, C.seeds.w, C.seeds.d + 0.14), thing(C.slice.t, C.slice.r, C.slice.turn, 2.16, 0.78),
  ...C.tables.map((q) => thing(q.t, q.r, q.turn, C.table.w, C.table.d)), thing(C.desk.t, C.desk.r, C.desk.turn, C.desk.w, C.desk.d), ...C.wards.map((q) => thing(q.t, q.r, 0.2, q.w + 0.1, 0.62)),
  ...C.benches.map((b): Thing => ({ x: b.x - Math.cos(b.look) * 0.02, z: b.z - Math.sin(b.look) * 0.02, c: Math.cos(b.look), s: Math.sin(b.look), w: 0.86, d: 0.3 })),
];
const ROUND: [number, number, number][] = [...C.spokes.flatMap((t) => C.rows.map((r): [number, number, number] => [...spot(t, r), 0.19])), ...C.ferns.map(([t, r]): [number, number, number] => [...spot(t, r), 0.26]), ...[-1, 1].map((s): [number, number, number] => [C.pots.x, s * C.pots.z, C.pots.r]), [...spot(C.chair.t, C.chair.r), 0.24]];
const RIM = bean(BODY + 0.01, 90);
/** Whether something of the winter garden stands where somebody would be. */
export function grown(x: number, z: number, body = BODY) {
  const over = crossing(x, z); if (over !== undefined) return over === null;
  if (ROUND.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + body)) return true;
  if (THINGS.some((q) => { const dx = x - q.x, dz = z - q.z; return Math.abs(dx * q.c + dz * q.s) < q.d + body && Math.abs(dx * q.s - dz * q.c) < q.w + body; })) return true;
  const out = x * POOL.c + z * POOL.s - C.pool.r, side = x * POOL.s - z * POOL.c; if (Math.abs(out) < 1.9 && Math.abs(side) < 4.3 && within(side, out, RIM)) return true;
  return x > 13 && x * x + z * z > 400 && Math.abs(z) > 3 && bedded(x, z) > -C.bed.curb - body;
}
