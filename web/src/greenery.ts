// What grows in the winter garden: ferns, broad leaves and swords in the beds, bananas, palms and tree ferns above them, climbers on
// the ironwork, moss and orchids behind glass. Every leaf is a bent, folded blade of its own. Each plant exists three times, whole,
// plainer and plainest, and one gives way to the next with distance.

import { BufferAttribute, BufferGeometry, DoubleSide, GLSL3, Matrix4, ShaderMaterial, Vector3, type Scene } from "three";
import { dice } from "./build.ts";
import { ARCHES, archLine, POT, SEEDS, site, wardAt } from "./cabinet.ts";
import { bedded, bedEdge, beside, CABINET as C, CUT, spot, uncut } from "./cabinetplan.ts";
import { LEAF_LIGHT, PLANT_VERTEX, span, Stand } from "./flora.ts";
import { AIR, SUNLIGHT, WINTER_LIGHT } from "./outshade.ts";
import { OUT } from "./ring.ts";
import { type Growth, ivy, schedule, type Stretch } from "./ivy.ts";
import { NOISE } from "./shaders.ts";
import { Herbarium } from "./species.ts";
import { tex, U, WITHIN } from "./stage.ts";
import { kept } from "./shapes.ts";

type V3 = [number, number, number];
const TAU = Math.PI * 2, D = Math.PI / 180, v3 = (x: number, y: number, z: number) => new Vector3(x, y, z), mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], shade = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
/** What a piece is, for the shader: a leaf with ribs, a leaflet, a petal, wood, moss, the pad of a water lily. */
export const LEAF = 0, LEAFLET = 1, PETAL = 2, WOOD = 3, MOSS = 4, PAD = 5;
const G = { deep: [0.022, 0.07, 0.02], mid: [0.05, 0.135, 0.03], fresh: [0.105, 0.225, 0.045], lime: [0.19, 0.3, 0.06], blue: [0.035, 0.105, 0.06], stalk: [0.11, 0.16, 0.05], wine: [0.13, 0.03, 0.045], silver: [0.2, 0.27, 0.19] } satisfies Record<string, V3>;

interface Leaf { yaw: number; lean: number; long: number; wide: number; bend: number; form: (u: number) => number; root: V3; tip: V3; n?: number; across?: number; fold?: number; wave?: number; kind?: number; sway?: number; ao?: [number, number]; roll?: number }
/** A plant in the making. `fine`: 0 whole, 1 plainer, 2 plainest. */
export class Grower {
  p: number[] = []; n: number[] = []; c: number[] = []; d: number[] = []; u: number[] = []; i: number[] = []; r: () => number; fine: number;
  constructor(seed: number, fine: number) { this.r = dice(seed * 17 + 3); this.fine = fine; }
  at(p: Vector3, n: Vector3, c: V3, u: number, v: number, ao: number, seed: number, sway: number, kind: number) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(...c); this.u.push(u, v); this.d.push(ao, seed, sway, kind); return this.p.length / 3 - 1; }
  /** A blade that rises from a point and bends over, folded along its middle. Gives back its tip. */
  leaf(at: Vector3, o: Leaf) {
    const { yaw, lean, long, bend, form, root, tip, fold = 0.18, wave = 0, kind = LEAF, sway = 1, ao = [0.55, 1], roll = 0 } = o, n = Math.max(2, Math.round((o.n ?? 12) * [1, 0.55, 0.34][this.fine])), across = this.fine ? 2 : o.across ?? 2, wide = o.wide * [1, 1.04, 1.12][this.fine], out = v3(Math.cos(yaw), 0, Math.sin(yaw)), side0 = v3(-out.z, 0, out.x), p = at.clone(), seed = this.r(), dir = v3(0, 0, 0), up = v3(0, 0, 0), side = v3(0, 0, 0), q = v3(0, 0, 0), N = v3(0, 0, 0), w0 = this.p.length / 3;
    for (let k = 0; k <= n; k++) {
      const t = k / n, a = lean + bend * t; dir.copy(out).multiplyScalar(Math.sin(a)).setY(Math.cos(a)); up.copy(out).multiplyScalar(-Math.cos(a)).setY(Math.sin(a)); side.copy(side0).multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll)); N.crossVectors(dir, side).normalize(); if (N.dot(up) < 0) N.negate(); const h = (wide / 2) * form(t), c = mix(root, tip, t);
      for (let j = 0; j <= across; j++) { const s = (j / across) * 2 - 1, e = Math.abs(s); q.copy(p).addScaledVector(side, s * h * Math.cos(fold * e)).addScaledVector(N, e * h * Math.sin(fold) + wave * h * e * Math.sin(t * 17 + s * 2 + seed * 9)); this.at(q, N.clone().addScaledVector(side, -s * (fold * 0.9)).normalize(), c, s, t, ao[0] + (ao[1] - ao[0]) * t, seed, sway * (0.3 + 0.7 * t), kind); }
      if (k) for (let j = 0; j < across; j++) { const b = w0 + (k - 1) * (across + 1) + j; this.i.push(b, b + 1, b + across + 1, b + 1, b + across + 2, b + across + 1); }
      p.addScaledVector(dir, long / n);
    }
    return p;
  }
  /** A bent rib with leaflets on either side. */
  frond(at: Vector3, o: { yaw: number; lean: number; long: number; wide: number; bend: number; pairs: number; droop: number; thick: number; root: V3; tip: V3; sway?: number; bare?: number; twist?: number; /** Its stalk: how thick below and above, how far up it goes, and of what colours. */ stalk?: [number, number, number, V3, V3] }) {
    const { yaw, lean, long, bend, droop, root, tip, sway = 1, bare = 0.08, twist = 0 } = o, few = [1, 0.5, 0.24][this.fine], pairs = Math.max(5, Math.round(o.pairs * few)), thick = o.thick * [1, 1.08, 1.25][this.fine], out = v3(Math.cos(yaw), 0, Math.sin(yaw)), side = v3(-out.z, 0, out.x).applyAxisAngle(out, twist), seed = this.r(), N = 24, line: Vector3[] = [at.clone()], ways: Vector3[] = [];
    for (let k = 0; k <= N; k++) { const a = lean + (bend * k) / N, dir = out.clone().multiplyScalar(Math.sin(a)).setY(Math.cos(a)); ways.push(dir); if (k < N) line.push(line[k].clone().addScaledVector(dir, long / N)); }
    const on = (t: number) => { const x = Math.min(N - 1e-4, t * N), k = Math.floor(x); return [line[k].clone().lerp(line[k + 1], x - k), ways[k], ways[k].clone().cross(side).normalize()] as const; };
    if (o.stalk) { const [r0, r1, upto, c0, c1] = o.stalk; this.stem(Array.from({ length: 7 }, (_, k) => { const [q, , m] = on((k / 6) * upto); return q.addScaledVector(m, (m.y < 0 ? 1 : -1) * r1 * 0.6); }), r0, r1, c0, c1, 7, 0, LEAFLET, sway * upto); }
    const rib = this.fine === 2 ? 5 : 10, first = this.p.length / 3; for (let k = 0; k <= rib; k++) { const t = k / rib, [q, , m] = on(t), w = 0.0068 * long * (1 - t * 0.85) + 0.0012, face = m.y < 0 ? m.clone().negate() : m; for (const s of [-1, 1]) this.at(q.clone().addScaledVector(side, s * w), face, mix(shade(root, 0.9), G.stalk, 0.6), s, t, 0.5 + 0.5 * t, seed, sway * t, LEAFLET); if (k) { const b = first + k * 2 - 2; this.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    for (let k = 0; k < pairs; k++) { const t = bare + (1 - bare) * ((k + 0.35) / pairs), [q, dir, m0] = on(t), m = m0.y < 0 ? m0.clone().negate() : m0, l = o.wide * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.7, w = ((long * (1 - bare)) / pairs) * thick, c = mix(root, tip, t), ao = 0.45 + 0.55 * t;
      for (const s of [-1, 1]) { const e = q.clone().addScaledVector(side, s * l * 0.92).addScaledVector(dir, l * 0.42).addScaledVector(m, -l * droop), h = q.clone().lerp(e, 0.45).addScaledVector(m, l * droop * 0.35), z = m.clone().addScaledVector(side, s * droop * 0.6).normalize(), y = seed + k * 0.013 + s * 0.2, a = this.at(q.clone().addScaledVector(dir, -w * 0.32), z, shade(c, 0.8), -1, 0, ao, y, sway * t, LEAFLET), b = this.at(q.clone().addScaledVector(dir, w * 0.32), z, shade(c, 0.8), 1, 0, ao, y, sway * t, LEAFLET), f = this.at(h.clone().addScaledVector(dir, w * 0.52), z, c, 1, 0.5, ao, y, sway * t, LEAFLET), g = this.at(h.clone().addScaledVector(dir, -w * 0.42), z, c, -1, 0.5, ao, y, sway * t, LEAFLET), tip_ = this.at(e, z, mix(c, tip, 0.4), 0, 1, ao, y, sway * t, LEAFLET); this.i.push(a, b, f, a, f, g, g, f, tip_); } }
    return line[N];
  }
  /** Something round and long: a stem, a trunk. `scars`: rings that stand out, so many to the metre. */
  stem(line: Vector3[], r0: number, r1: number, c0: V3, c1: V3, sides = 8, scars = 0, kind = WOOD, sway = 0) {
    const m = Math.max(3, Math.round(sides * [1, 0.7, 0.5][this.fine])), first = this.p.length / 3, seed = this.r(), dir = v3(0, 0, 0), x = v3(0, 0, 0), z = v3(0, 0, 0), n = line.length - 1; let run = 0;
    line.forEach((q, k) => { dir.copy(line[Math.min(n, k + 1)]).sub(line[Math.max(0, k - 1)]).normalize(); x.set(1, 0, 0); if (Math.abs(dir.x) > 0.8) x.set(0, 0, 1); z.crossVectors(x, dir).normalize(); x.crossVectors(dir, z); if (k) run += q.distanceTo(line[k - 1]); const t = k / n, bulge = scars && !this.fine ? 1 + 0.07 * (k % 2) : 1, r = (r0 + (r1 - r0) * t) * bulge; for (let j = 0; j <= m; j++) { const a = (j / m) * TAU, w = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)); this.at(q.clone().addScaledVector(w, r), w.addScaledVector(dir, scars ? (k % 2 ? 0.25 : -0.25) : 0).normalize(), mix(c0, c1, t), j / m, run, 0.55 + 0.45 * t, seed, sway * t, kind); } if (k) for (let j = 0; j < m; j++) { const b = first + (k - 1) * (m + 1) + j; this.i.push(b, b + m + 1, b + 1, b + 1, b + m + 1, b + m + 2); } });
  }
  /** Petals round a middle that looks somewhere. */
  bloom(at: Vector3, face: Vector3, size: number, petals: number, heart: V3, rim: V3, open = 0.95, wide = 0.62, eye?: V3) {
    const f = face.clone().normalize(), x = v3(0, 1, 0); if (Math.abs(f.y) > 0.9) x.set(1, 0, 0); x.cross(f).normalize(); const y = f.clone().cross(x), t = this.r() * TAU, n = this.fine === 2 ? Math.min(3, petals) : petals, steps = this.fine ? 1 : 3, seed = this.r();
    for (let k = 0; k < n; k++) { const a = t + (k / n) * TAU, w = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), s = f.clone().cross(w), h = size * wide * (this.fine === 2 ? 1.5 : 1) * 0.5; let last = -1; for (let j = 0; j <= steps; j++) { const u = j / steps, b = open * (0.45 + 0.75 * u), d = w.clone().multiplyScalar(Math.sin(b)).addScaledVector(f, Math.cos(b)), q = at.clone().addScaledVector(d, size * u), N = f.clone().multiplyScalar(Math.sin(b)).addScaledVector(w, -Math.cos(b)).normalize(), b_ = steps === 1 ? [0.35, 0.8][j] : Math.sin(Math.PI * (0.12 + 0.8 * u) ** 0.85) + (j === steps ? -0.05 : 0), c = mix(heart, rim, u), one = this.at(q.clone().addScaledVector(s, -h * b_), N, c, -1, u, 0.8 + 0.2 * u, seed, 1, PETAL), two = this.at(q.clone().addScaledVector(s, h * b_), N, c, 1, u, 0.8 + 0.2 * u, seed, 1, PETAL); if (last >= 0) this.i.push(last, last + 1, one, last + 1, two, one); last = one; } }
    if (eye && this.fine < 2) this.ball(at.clone().addScaledVector(f, size * 0.12), size * 0.17, eye, PETAL);
  }
  ball(at: Vector3, r: number, c: V3, kind = PETAL, flat = 1, rough = 0) {
    const m = this.fine ? 5 : 9, n = this.fine ? 3 : 5, first = this.p.length / 3, seed = this.r(); for (let j = 0; j <= n; j++) for (let k = 0; k <= m; k++) { const a = (k / m) * TAU, e = (j / n) * Math.PI, w = v3(Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)), b = 1 + rough * Math.sin(a * 3 + seed * 20) * Math.sin(e * 2 + seed * 9); this.at(v3(at.x + w.x * r * b, at.y + w.y * r * flat * b, at.z + w.z * r * b), w.clone().setY(w.y / flat).normalize(), c, k / m, j / n, 0.55 + 0.45 * Math.cos(e / 2), seed, 0, kind); if (j && k) { const b_ = this.p.length / 3 - 1; this.i.push(b_, b_ - 1, b_ - m - 1, b_ - 1, b_ - m - 2, b_ - m - 1); } } void first;
  }
  done() { const g = new BufferGeometry(), a = (d: number[], n: number) => new BufferAttribute(new Float32Array(d), n); g.setAttribute("position", a(this.p, 3)); g.setAttribute("normal", a(this.n, 3)); g.setAttribute("colour", a(this.c, 3)); g.setAttribute("data", a(this.d, 4)); g.setAttribute("uv", a(this.u, 2)); g.setIndex(this.i); return g; }
}

// ---- The forms of leaves ----
const OVAL = (u: number) => (u < 0.34 ? 0.07 : Math.sin(Math.PI * Math.min(1, (u - 0.34) / 0.66) ** 0.62) + 0.02), SWORD = (u: number) => Math.min(1, 0.55 + u * 2) * (1 - u ** 3), HEART = (u: number) => Math.sin(Math.PI * Math.min(1, u) ** 0.52) + 0.01, STRAP = (u: number) => Math.min(1, 0.7 + u) * (1 - u ** 6) ** 0.7;
const GOLDEN = 2.39996;
/** The leaves of a fern, a palm, a banana: round and round, the innermost upright. */
const round = (n: number, g: Grower, each: (yaw: number, t: number, k: number) => void) => { const o = g.r() * TAU; for (let k = 0; k < n; k++) each(o + k * GOLDEN + (g.r() - 0.5) * 0.3, k / (n - 1), k); };
const O = v3(0, 0, 0);
function trunk(g: Grower, h: number, lean: number, r0: number, r1: number, c0: V3, c1: V3, scars: number) { const a = g.r() * TAU, n = Math.max(4, Math.round(h * (scars || 4) * (g.fine ? 0.4 : 1))), top = v3(Math.cos(a) * lean * h, h, Math.sin(a) * lean * h); g.stem(Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return v3(top.x * t * t, h * t, top.z * t * t); }), r0, r1, c0, c1, 14, scars); return top; }

export type Growing = "fern" | "maiden" | "broad" | "rex" | "sword" | "clivia" | "agapanthus" | "bluelily" | "eucharis" | "amazonlily" | "strelitzia" | "banana" | "palm" | "treefern" | "sprig" | "bougain" | "jasmine" | "orchid" | "white" | "moss" | "creeper";
const MAKE: Record<Growing, (g: Grower) => void> = {
  /** A shuttlecock of arching fronds. */
  fern: (g) => round(13, g, (yaw, t) => g.frond(v3(Math.cos(yaw) * 0.03, 0, Math.sin(yaw) * 0.03), { yaw, lean: 0.12 + 0.62 * t + (g.r() - 0.5) * 0.12, long: 0.88 * (0.8 + 0.3 * g.r()), wide: 0.15, bend: 1.15 + 0.5 * g.r(), pairs: 26, droop: 0.12, thick: 0.98, root: G.mid, tip: G.fresh, twist: (g.r() - 0.5) * 0.4 })),
  /** Low and dark, with many short fronds. */
  maiden: (g) => round(17, g, (yaw, t) => g.frond(O, { yaw, lean: 0.2 + 0.85 * t, long: 0.5 * (0.7 + 0.5 * g.r()), wide: 0.1, bend: 0.9 + 0.5 * g.r(), pairs: 17, droop: 0.2, thick: 0.85, root: G.blue, tip: G.mid })),
  broad: (g) => round(9, g, (yaw, t) => g.leaf(v3(Math.cos(yaw) * 0.03, 0, Math.sin(yaw) * 0.03), { yaw, lean: 0.08 + 0.5 * t, long: 0.78 * (0.75 + 0.4 * g.r()), wide: 0.27, bend: 0.95 + 0.5 * g.r(), form: OVAL, root: G.stalk, tip: mix(G.mid, G.deep, g.r() * 0.7), n: 16, across: 4, fold: 0.34, wave: 0.05, roll: (g.r() - 0.5) * 0.3 })),
  /** Painted leaves: silver and wine. */
  rex: (g) => round(13, g, (yaw, t) => g.leaf(O, { yaw, lean: 0.25 + 0.7 * t, long: 0.42 * (0.7 + 0.5 * g.r()), wide: 0.2, bend: 1.0 + 0.4 * g.r(), form: OVAL, root: G.wine, tip: mix(G.silver, G.wine, g.r() * 0.55), n: 14, across: 4, fold: 0.28, wave: 0.09, roll: (g.r() - 0.5) * 0.4 })),
  sword: (g) => round(20, g, (yaw, t) => g.leaf(v3(Math.cos(yaw) * 0.04 * t, 0, Math.sin(yaw) * 0.04 * t), { yaw, lean: 0.04 + 0.5 * t, long: 0.8 * (0.7 + 0.45 * g.r()), wide: 0.042, bend: 0.5 + 0.8 * g.r(), form: SWORD, root: G.stalk, tip: G.mid, n: 9, fold: 0.5 })),
  /** Dark straps, and heads of orange trumpets among them. */
  clivia: (g) => { round(13, g, (yaw, t) => g.leaf(O, { yaw, lean: 0.12 + 0.6 * t, long: 0.6 * (0.8 + 0.3 * g.r()), wide: 0.062, bend: 1.0 + 0.4 * g.r(), form: STRAP, root: G.stalk, tip: G.deep, n: 10, fold: 0.3 })); for (let s = 0; s < 2; s++) { const a = g.r() * TAU, top = v3(Math.cos(a) * 0.09, 0.5 + 0.1 * g.r(), Math.sin(a) * 0.09); g.stem([v3(0, 0.02, 0), top.clone().multiplyScalar(0.5), top], 0.011, 0.009, G.stalk, G.fresh, 6, 0, LEAFLET, 0.6); const n = g.fine === 2 ? 6 : 13; for (let k = 0; k < n; k++) { const e = Math.acos(1 - (1.35 * (k + 0.5)) / n), w = k * GOLDEN, f = v3(Math.sin(e) * Math.cos(w), Math.cos(e), Math.sin(e) * Math.sin(w)), q = top.clone().addScaledVector(f, 0.05); if (!g.fine) g.stem([top, q], 0.003, 0.003, G.stalk, G.stalk, 4, 0, LEAFLET, 0.6); g.bloom(q, f, 0.062, 6, [0.8, 0.42, 0.06], [0.82, 0.2, 0.025], 0.55, 0.55, [0.8, 0.6, 0.15]); } } },
  // Two of each of these, so that they do not look alike.
  agapanthus: (g) => agapanthus(g, 3), bluelily: (g) => agapanthus(g, 2), eucharis: (g) => eucharis(g, 3), amazonlily: (g) => eucharis(g, 4),
  /** Bird of paradise. */
  strelitzia: (g) => { round(9, g, (yaw, t) => g.leaf(v3(Math.cos(yaw) * 0.05, 0, Math.sin(yaw) * 0.05), { yaw, lean: 0.04 + 0.32 * t, long: 1.25 * (0.75 + 0.35 * g.r()), wide: 0.2, bend: 0.35 + 0.4 * g.r(), form: (u) => (u < 0.5 ? 0.075 : Math.sin(Math.PI * Math.min(1, (u - 0.5) / 0.5) ** 0.66) + 0.02), root: G.stalk, tip: G.blue, n: 18, across: 4, fold: 0.45 }));
    for (let s = 0; s < 3; s++) { const a = g.r() * TAU, w = v3(Math.cos(a), 0, Math.sin(a)), top = w.clone().multiplyScalar(0.16 + 0.1 * g.r()).setY(1.02 + 0.2 * g.r()); g.stem([v3(0, 0, 0), top.clone().multiplyScalar(0.55).setY(top.y * 0.6), top], 0.011, 0.01, G.stalk, G.fresh, 6, 0, LEAFLET, 0.5); g.leaf(top, { yaw: a, lean: 1.35, long: 0.21, wide: 0.045, bend: 0.2, form: SWORD, root: [0.16, 0.13, 0.06], tip: [0.35, 0.05, 0.05], n: 6, fold: 0.9, sway: 0.5, kind: PETAL }); for (let k = 0; k < 5; k++) g.leaf(top.clone().addScaledVector(w, 0.02 + k * 0.012), { yaw: a + (k - 2) * 0.12, lean: 0.12 + k * 0.22, long: 0.17, wide: 0.036, bend: 0.25, form: SWORD, root: [0.85, 0.42, 0.03], tip: [0.85, 0.27, 0.015], n: 5, fold: 0.5, kind: PETAL, sway: 0.5 }); g.leaf(top.clone().addScaledVector(w, 0.04), { yaw: a, lean: 0.95, long: 0.14, wide: 0.024, bend: 0.1, form: SWORD, root: [0.03, 0.06, 0.4], tip: [0.02, 0.05, 0.5], n: 4, fold: 0.5, kind: PETAL, sway: 0.5 }); } },
  banana,
  palm: (g) => {
    const h = 1.5, r0 = 0.085, r1 = 0.06, top = trunk(g, h, 0.09, r0, r1, [0.1, 0.07, 0.045], [0.13, 0.1, 0.06], 14); g.ball(v3(top.x, h - 0.01, top.z), 0.062, [0.13, 0.09, 0.05], WOOD, 0.8, 0.06);
    round(17, g, (yaw, t) => g.frond(v3(top.x + Math.cos(yaw) * (0.01 + 0.042 * t), h + 0.035 - 0.12 * t, top.z + Math.sin(yaw) * (0.01 + 0.042 * t)), { yaw, lean: 0.05 + 1.0 * t, long: 1.75 * (0.85 + 0.25 * g.r()), wide: 0.42, bend: 1.0 + 0.45 * g.r(), pairs: 40, droop: 0.34, thick: 0.62, root: G.mid, tip: G.fresh, bare: 0.17, sway: 0.8, twist: (g.r() - 0.5) * 0.7, stalk: [0.021, 0.006, 0.4, [0.2, 0.16, 0.075], G.mid] }));
    // What is left of older leaves, all the way up.
    boots(g, h, top, r0, r1, 0.1, 0.0165, (u) => [0.066, 0.1 + 0.03 * u, 0.014 + 0.016 * u * u], [0.13, 0.095, 0.055], [0.25, 0.195, 0.115]);
  },
  treefern: (g) => {
    const h = 1.4, top = trunk(g, h, 0.04, 0.1, 0.085, [0.05, 0.03, 0.02], [0.075, 0.045, 0.026], 12); g.ball(v3(top.x, h - 0.015, top.z), 0.092, [0.1, 0.06, 0.03], MOSS, 0.75, 0.1);
    round(18, g, (yaw, t) => g.frond(v3(top.x + Math.cos(yaw) * (0.03 + 0.045 * t), h + 0.03 - 0.075 * t, top.z + Math.sin(yaw) * (0.03 + 0.045 * t)), { yaw, lean: 0.16 + 0.7 * t, long: 1.35 * (0.85 + 0.25 * g.r()), wide: 0.34, bend: 1.05 + 0.35 * g.r(), pairs: 42, droop: 0.12, thick: 0.92, root: G.mid, tip: G.lime, bare: 0.12, sway: 0.7, stalk: [0.0145, 0.005, 0.42, [0.1, 0.055, 0.026], G.mid] }));
    boots(g, h, top, 0.1, 0.085, 0.2, 0.0088, (u) => [0.03, 0.095 + 0.035 * u, 0.012 + 0.014 * u], [0.075, 0.045, 0.026], [0.13, 0.085, 0.048]);
    for (let k = 0; k < 3; k++) { const a = g.r() * TAU, n = 12; if (g.fine) continue; g.stem(Array.from({ length: n + 9 }, (_, j) => { if (j <= n) return v3(top.x + Math.cos(a) * 0.03, top.y + 0.26 * (j / n), top.z + Math.sin(a) * 0.03); const q = (j - n) * 0.75, w = 0.04 * (1 - (j - n) / 11); return v3(top.x + Math.cos(a) * (0.03 + 0.04 - Math.cos(q) * w), top.y + 0.26 + Math.sin(q) * w, top.z + Math.sin(a) * (0.03 + 0.04 - Math.cos(q) * w)); }), 0.012, 0.006, [0.12, 0.08, 0.03], [0.17, 0.2, 0.06], 6, 0, LEAFLET, 0); }
  },
  // Climbers: short shoots with leaves on both sides, some with flowers.
  sprig: (g) => shoot(g, 9, null), bougain: (g) => shoot(g, 7, "paper"), jasmine: (g) => shoot(g, 7, "star"),
  creeper: (g) => { for (let k = 0; k < (g.fine ? 7 : 16); k++) { const a = k * GOLDEN, q = 0.05 + 0.2 * Math.sqrt(k / 16); g.leaf(v3(Math.cos(a) * q, 0.01 + 0.05 * g.r(), Math.sin(a) * q), { yaw: a + g.r() - 0.5, lean: 0.9 + 0.5 * g.r(), long: 0.075 * [1, 1.5, 2][g.fine], wide: 0.05 * [1, 1.5, 2][g.fine], bend: 0.5, form: HEART, root: G.mid, tip: mix(G.fresh, G.lime, g.r()), n: 5, fold: 0.3 }); } },
  // An orchid leans out of its leaves: an arching stalk hung with flowers in two rows.
  orchid: (g) => orchid(g, [0.62, 0.1, 0.36], [0.72, 0.26, 0.5]), white: (g) => orchid(g, [0.75, 0.68, 0.3], [0.8, 0.78, 0.72]),
  moss: (g) => { for (let k = 0; k < 9; k++) { const a = g.r() * TAU, q = Math.sqrt(g.r()) * 0.16; g.ball(v3(Math.cos(a) * q, 0, Math.sin(a) * q), 0.045 + 0.05 * g.r(), mix(G.mid, G.lime, g.r() * 0.6), MOSS, 0.55, 0.05); } },
};
function shoot(g: Grower, n: number, bloom: "paper" | "star" | null) {
  const hang = 0.24, line = Array.from({ length: 6 }, (_, k) => v3(0.05 * Math.sin(k * 0.8), -hang * (k / 5) ** 1.2, 0.09 * Math.sin((k / 5) * 1.7))); if (g.fine < 2) g.stem(line, 0.0028, 0.0016, G.stalk, G.stalk, 4, 0, LEAFLET, 1);
  const some = Math.max(4, Math.round(n * [1, 0.75, 0.5][g.fine])), big = [1, 1.18, 1.5][g.fine]; for (let k = 0; k < some; k++) { const t = (k + 0.4) / some, q = line[Math.floor(t * 5)].clone().lerp(line[Math.min(5, Math.floor(t * 5) + 1)], (t * 5) % 1), yaw = (k % 2 ? 0 : Math.PI) + (g.r() - 0.5) * 2.2; g.leaf(q, { yaw, lean: 0.95 + 0.8 * g.r(), long: 0.115 * big * (0.75 + 0.5 * g.r()), wide: 0.078 * big, bend: 0.7, form: HEART, root: G.mid, tip: mix(G.fresh, G.mid, g.r()), n: 6, fold: 0.32, roll: (g.r() - 0.5) * 0.7, ao: [0.7, 1] }); }
  if (bloom) for (let k = 0; k < (g.fine === 2 ? 2 : 5); k++) { const q = line[k % 6].clone().add(v3((g.r() - 0.5) * 0.12, 0.02 + (g.r() - 0.3) * 0.06, 0.03 + 0.06 * g.r())), f = v3((g.r() - 0.5) * 1.4, 0.4 + g.r() * 0.5, 0.6); if (bloom === "paper") g.bloom(q, f, 0.047 * big, 3, [0.62, 0.12, 0.34], [0.7, 0.13, 0.42], 0.75, 0.95, [0.8, 0.75, 0.6]); else g.bloom(q, f, 0.03 * big, 5, [0.8, 0.77, 0.6], [0.84, 0.83, 0.76], 1.25, 0.55); }
}
function orchid(g: Grower, heart: V3, rim: V3) {
  round(5, g, (yaw, t) => g.leaf(O, { yaw, lean: 0.5 + 0.5 * t, long: 0.24, wide: 0.075, bend: 0.8, form: STRAP, root: G.stalk, tip: G.deep, n: 8, fold: 0.3, sway: 0 })); const a = 0.4, w = v3(Math.cos(a), 0, Math.sin(a)), line = Array.from({ length: 13 }, (_, k) => { const t = k / 12; return w.clone().multiplyScalar(0.02 + 0.3 * t * t * t + 0.03 * t).setY(0.5 * Math.sin(t * 1.9) / 0.95); }); g.stem(line, 0.0042, 0.0022, [0.09, 0.1, 0.04], [0.12, 0.16, 0.06], 5, 0, LEAFLET, 0);
  const s = v3(-w.z, 0, w.x); for (let k = 0; k < 9; k++) { const t = 0.46 + (0.54 * k) / 9, q = line[Math.floor(t * 12)].clone().lerp(line[Math.min(12, Math.floor(t * 12) + 1)], (t * 12) % 1), e = k % 2 ? 1 : -1, f = s.clone().multiplyScalar(e * 0.8).add(v3(0, 0.1, 0)).addScaledVector(w, 0.5), o = q.clone().addScaledVector(s, e * 0.028); g.bloom(o, f, 0.043 * (1.12 - 0.35 * t), 5, heart, rim, 1.32, 0.95); if (g.fine < 2) g.bloom(o.clone().addScaledVector(f, 0.012), f, 0.016, 3, [0.5, 0.04, 0.16], [0.75, 0.4, 0.08], 0.7, 0.8); }
}
/** The stubs of old leaves on a trunk, round and round, each a wedge that points up and out and ends in a cut. `form`: how wide, how high and how far out they are, from the foot (0) to the top (1). */
function boots(g: Grower, h: number, top: Vector3, r0: number, r1: number, from: number, rise: number, form: (u: number) => V3, bark: V3, cut: V3) {
  if (g.fine === 2) return; const c = dice(23); let k = 0;
  for (let y = h * from; y < h - 0.02; y += rise, k++) {
    const u = (y / h - from) / (1 - from), [w, high, out] = form(u).map((v) => v * (0.8 + 0.4 * c())) as V3, a = k * GOLDEN + (c() - 0.5) * 0.25, axis = (e: number) => v3(top.x * (e / h) ** 2, e, top.z * (e / h) ** 2), R = (e: number) => r0 + (r1 - r0) * Math.min(1, e / h) - 0.004, o = v3(Math.cos(a), 0, Math.sin(a)), s = v3(-o.z, 0, o.x), on = (e: number, far: number, side: number) => axis(e).addScaledVector(o, R(e) + far).addScaledVector(s, side), seed = c(), tone = 0.7 + 0.6 * c();
    const [a0, b0, a1, b1, a2, b2] = [on(y, 0, -w * 0.55), on(y, 0, w * 0.55), on(y + high * 0.8, out, -w * 0.36), on(y + high * 0.8, out, w * 0.36), on(y + high, 0, -w * 0.4), on(y + high, 0, w * 0.4)];
    const side = (p: Vector3[], n: Vector3, col: V3, ao: number) => { const f = p.map((q, i) => g.at(q, n, shade(col, tone), (i % 2) * w * 8, q.y * 6, ao, seed, 0, WOOD)); g.i.push(f[0], f[1], f[2]); if (f.length > 3) g.i.push(f[0], f[2], f[3]); };
    side([a0, b0, b1, a1], o.clone().setY(-0.35).normalize(), bark, 0.75); side([a1, b1, b2, a2], v3(o.x * 0.35, 1, o.z * 0.35).normalize(), cut, 0.8); side([a0, a1, a2], s.clone().negate(), bark, 0.6); side([b0, b2, b1], s, bark, 0.6);
  }
}
/** A banana has no wood: its trunk is the feet of its leaves, wrapped round one another. Each lets go in its turn and becomes the stalk of a leaf. In the middle the next leaf comes up, still rolled. */
function banana(g: Grower) {
  const h = 1.25, r0 = 0.092, r1 = 0.056, top = trunk(g, h, 0.05, r0, r1, [0.1, 0.085, 0.045], [0.17, 0.2, 0.08], 5), axis = (y: number) => v3(top.x * (y / h) ** 2, y, top.z * (y / h) ** 2), R = (y: number) => (y < h ? r0 + ((r1 - r0) * y) / h : Math.max(0.012, r1 - (y - h) * 0.22));
  g.stem(Array.from({ length: 7 }, (_, k) => v3(top.x * (1 + 0.1 * k), h - 0.06 + 0.13 * k, top.z * (1 + 0.1 * k) + 0.004 * k * k)), 0.05, 0.004, [0.2, 0.26, 0.09], [0.22, 0.33, 0.08], 9, 0, PETAL, 0.4);
  round(10, g, (yaw, t, k) => {
    const o = v3(Math.cos(yaw), 0, Math.sin(yaw)), s = v3(-o.z, 0, o.x), y1 = h + 0.1 - 0.4 * t, y0 = Math.max(0.02, y1 - 0.95), layer = 0.003 + 0.0021 * k, rows = [11, 6, 3][g.fine], cols = [8, 6, 4][g.fine], first = g.p.length / 3, seed = g.r(), foot = R(y1) + layer;
    // The sheath: it goes round most of the trunk below and narrows upwards.
    for (let j = 0; j <= rows; j++) { const u = j / rows, y = y0 + (y1 - y0) * u, wide = 0.3 + 2.1 * (1 - u) ** 0.62, c = axis(y), far = R(y) + layer; for (let i = 0; i <= cols; i++) { const e = (i / cols) * 2 - 1, a = e * wide, n = o.clone().multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)), edge = Math.abs(e) ** 5; g.at(c.clone().addScaledVector(n, far - 0.0035 * edge), n, mix(mix([0.13, 0.11, 0.05], [0.17, 0.225, 0.075], u), [0.11, 0.06, 0.035], 0.75 * edge), e, u, 0.7 + 0.3 * u, seed, 0, PETAL); if (j && i) { const b = first + j * (cols + 1) + i; g.i.push(b, b - 1, b - cols - 2, b, b - cols - 2, b - cols - 1); } } }
    // The stalk, and the leaf with its thick rib.
    const lean = 0.08 + 0.62 * t, bend = 0.9 + 0.55 * g.r(), long = 1.5 * (0.8 + 0.25 * g.r()), line: Vector3[] = [axis(y1 - 0.03).addScaledVector(o, foot - 0.01)], n = 7, stalk = 0.3; for (let j = 0; j < n; j++) { const a = lean * Math.min(1, (j + 0.3) / (n - 1.5)); line.push(line[j].clone().addScaledVector(o, (Math.sin(a) * stalk) / n).setY(line[j].y + (Math.cos(a) * stalk) / n)); }
    g.stem([axis(y1 - 0.2).addScaledVector(o, foot - 0.036), axis(y1 - 0.11).addScaledVector(o, foot - 0.021), ...line], 0.019, 0.0115, [0.17, 0.225, 0.075], [0.18, 0.26, 0.08], 8, 0, PETAL, 0.1); const start = line[n]; const rib: Vector3[] = [start.clone()]; for (let j = 0; j < 14; j++) { const a = lean + bend * ((j + 0.5) / 14); rib.push(rib[j].clone().addScaledVector(o, (Math.sin(a) * long) / 14).setY(rib[j].y + (Math.cos(a) * long) / 14)); }
    g.stem(rib.slice(0, 12).map((q, j) => { const a = lean + (bend * j) / 14; return q.clone().addScaledVector(o, Math.cos(a) * 0.004).setY(q.y - Math.sin(a) * 0.004); }), 0.0115, 0.003, [0.18, 0.26, 0.08], [0.17, 0.27, 0.07], 6, 0, PETAL, 0.1);
    g.leaf(start, { yaw, lean, long, wide: 0.46, bend, form: (u) => Math.min(1, 0.05 + 2.6 * Math.sqrt(u)) * Math.sqrt(Math.max(0, 1 - u ** 5)), root: mix(G.fresh, G.mid, 0.5), tip: mix(G.fresh, G.mid, g.r()), n: 22, across: 4, fold: 0.28, wave: 0.07, roll: (g.r() - 0.5) * 0.35, sway: 0.12 });
  });
}
/** The blue lily of the Nile: arching straps, and on tall bare stalks airy globes of small trumpets, with a few buds at the top. */
function agapanthus(g: Grower, heads: number) {
  round(17, g, (yaw, t) => g.leaf(v3(Math.cos(yaw) * 0.03 * t, 0, Math.sin(yaw) * 0.03 * t), { yaw, lean: 0.1 + 0.6 * t, long: 0.56 * (0.75 + 0.4 * g.r()), wide: 0.036, bend: 1.0 + 0.6 * g.r(), form: STRAP, root: G.stalk, tip: mix(G.mid, G.deep, g.r() * 0.6), n: 10, fold: 0.35 })); const turn = g.r() * TAU, most = 38;
  for (let s = 0; s < heads; s++) {
    const a = turn + (s / heads) * TAU + (g.r() - 0.5) * 0.8, tall = 0.68 + 0.2 * g.r(), out = 0.1 + 0.09 * g.r(), top = v3(Math.cos(a) * out, tall, Math.sin(a) * out), full = 0.85 + 0.3 * g.r(), spin = g.r() * TAU, step = [1, 2, 4][g.fine], big = [1, 1.2, 1.75][g.fine]; g.stem([v3(0, 0.02, 0), v3(top.x * 0.45, tall * 0.5, top.z * 0.45), top], 0.0075, 0.0055, G.stalk, G.mid, 6, 0, LEAFLET, 0.6);
    for (let k = 0; k < most; k += step) {
      const u = (k + 0.5) / most, e = Math.acos(1 - 1.62 * u), w = spin + k * GOLDEN, f = v3(Math.sin(e) * Math.cos(w), Math.cos(e), Math.sin(e) * Math.sin(w)), far = (0.05 + 0.016 * ((k * 7) % 5) / 4) * full, q = top.clone().addScaledVector(f, far), tone = ((k * 5) % 7) / 7, look = f.clone().add(v3(0, -0.28 * u, 0)).normalize(); if (g.fine < 2) g.stem([top, q], 0.0014, 0.0014, G.stalk, [0.1, 0.13, 0.2], 3, 0, LEAFLET, 0.6);
      if (k < 5 && !g.fine) g.leaf(q, { yaw: w, lean: e, long: 0.026, wide: 0.009, bend: 0.1, form: SWORD, root: [0.09, 0.1, 0.34], tip: [0.07, 0.07, 0.42], n: 3, fold: 0.8, kind: PETAL, sway: 0.6 });
      else g.bloom(q, look, 0.041 * full * big, 6, mix([0.3, 0.35, 0.7], [0.4, 0.44, 0.76], tone), mix([0.13, 0.155, 0.5], [0.23, 0.235, 0.6], tone), 0.62, 0.42);
    }
  }
}
/** The Amazon lily: broad glossy leaves on stalks, and white stars that nod, each with a greenish cup in its middle. */
function eucharis(g: Grower, stalks: number) {
  round(10, g, (yaw, t) => g.leaf(v3(Math.cos(yaw) * 0.03, 0, Math.sin(yaw) * 0.03), { yaw, lean: 0.12 + 0.5 * t, long: 0.6 * (0.78 + 0.34 * g.r()), wide: 0.185, bend: 0.95 + 0.5 * g.r(), form: OVAL, root: G.stalk, tip: mix(G.deep, G.mid, g.r() * 0.45), n: 15, across: 4, fold: 0.3, wave: 0.05, roll: (g.r() - 0.5) * 0.3 })); const turn = g.r() * TAU;
  for (let s = 0; s < stalks; s++) {
    const a = turn + (s / stalks) * TAU + (g.r() - 0.5) * 0.7, tall = 0.56 + 0.16 * g.r(), out = 0.07 + 0.1 * g.r(), top = v3(Math.cos(a) * out, tall, Math.sin(a) * out), n = 4 + Math.floor(g.r() * 3), spin = g.r() * TAU, big = [1, 1.05, 1.3][g.fine]; g.stem([v3(0, 0.02, 0), v3(top.x * 0.4, tall * 0.5, top.z * 0.4), top], 0.0065, 0.005, G.stalk, G.fresh, 6, 0, LEAFLET, 0.6);
    for (let k = 0; k < n; k++) {
      const w = spin + (k / n) * TAU + (g.r() - 0.5) * 0.4, o = v3(Math.cos(w), 0, Math.sin(w)), far = 0.055 + 0.02 * g.r(), lift = 0.03 + 0.03 * g.r(), q = top.clone().addScaledVector(o, far).add(v3(0, lift * 0.75, 0)), f = o.clone().setY(-0.05 - 0.3 * g.r()).normalize(); if (g.fine < 2) g.stem([top, top.clone().addScaledVector(o, far * 0.4).add(v3(0, lift, 0)), q], 0.0021, 0.0026, G.fresh, [0.5, 0.58, 0.32], 4, 0, LEAFLET, 0.6);
      g.bloom(q, f, 0.05 * big, 6, [0.62, 0.7, 0.42], [0.8, 0.8, 0.74], 1.22, 0.78); if (g.fine < 2) g.bloom(q.clone().addScaledVector(f, 0.003), f, 0.021, 6, [0.3, 0.46, 0.12], [0.66, 0.74, 0.42], 0.42, 1.0, [0.66, 0.6, 0.2]);
    }
    if (!g.fine) g.leaf(top, { yaw: spin, lean: 0.35, long: 0.034, wide: 0.012, bend: 0.2, form: SWORD, root: G.fresh, tip: [0.6, 0.66, 0.42], n: 3, fold: 0.8, kind: PETAL, sway: 0.6 });
  }
}
const made = new Map<Growing, BufferGeometry[]>();
/** A plant in its three forms. */
export function growing(kind: Growing) { let g = made.get(kind); if (!g) made.set(kind, (g = [0, 1, 2].map((fine) => { const h = new Grower(kind.length * 31 + kind.charCodeAt(0), fine); MAKE[kind](h); return h.done(); }))); return g; }

// ---- Where they grow ----

export interface Grown { x: number; y: number; z: number; size: number; yaw: number; tint: number }
export function sown(): Record<Growing, Grown[]> {
  const out = Object.fromEntries(Object.keys(MAKE).map((k) => [k, []])) as unknown as Record<Growing, Grown[]>, r = dice(41), rr = (a: number, b: number) => a + (b - a) * r(), put = (k: Growing, x: number, y: number, z: number, size: number, yaw = r() * TAU) => out[k].push({ x, y, z, size, yaw, tint: r() }), { from, to, high } = C.bed;
  for (const s of [-1, 1]) {
    // Tall ones first, and the others where there is room, lower towards the path.
    const tall: [number, Growing, number, number][] = [[11.4, "banana", 1.02, 24.72], [14.9, "treefern", 0.66, 24.55], [19, "palm", s > 0 ? 1.0 : 1.34, 24.7], [24.2, "strelitzia", 1.05, 24.6], [29, "treefern", 1.3, 24.72], [33.6, "strelitzia", 1.15, 24.6], [37.7, "banana", 1.25, 24.7]]; for (const [t, k, size, q] of tall) { const [x, z] = s < 0 && t === 37.7 ? spot(-36.35, 24.95) : spot(s * t, q); put(k, x, high - 0.02, z, size); }
    const taken: [number, number, number][] = tall.map(([t, , , q]) => [t, q, 0.2]); let tries = 0, n = 0;
    while (n < 104 && tries++ < 2600) {
      const t = rr(from + 0.5, to - 0.5), edge = bedEdge(t), q = rr(edge + 0.26, OUT - 0.92), deep = (q - edge) / (OUT - 0.9 - edge), room = deep < 0.35 ? 0.25 : 0.31; if (taken.some(([a, b, c]) => Math.hypot((a - t) * D * 24.4, b - q) < Math.min(room, room * 0.5 + c))) continue; taken.push([t, q, room]); n++; const [x, z] = spot(s * t, q), w = r();
      if (deep < 0.35) { if (w < 0.3) put("maiden", x, high, z, rr(0.75, 1.05)); else if (w < 0.55) put("rex", x, high, z, rr(0.8, 1.05)); else if (w < 0.8) put("clivia", x, high, z, rr(0.75, 0.95)); else put("fern", x, high, z, rr(0.5, 0.65)); }
      else if (w < 0.42) put("fern", x, high, z, rr(0.85, 1.25)); else if (w < 0.72) put("broad", x, high, z, rr(0.95, 1.35)); else if (w < 0.86) put("sword", x, high, z, rr(0.9, 1.3)); else put("clivia", x, high, z, rr(1.0, 1.25));
    }
    // Ivy that creeps over the edge of the bed.
    for (let t = from + 0.8; t < to; t += 0.62) { const [x, z] = spot(s * t, bedEdge(t) + rr(0.12, 0.2)); put("creeper", x, high + 0.02, z, rr(0.8, 1.2)); if (r() < 0.55) { const [a, b] = spot(s * (t + 0.3), bedEdge(t) - 0.14); put("sprig", a, high + 0.03, b, rr(0.75, 1.05), Math.atan2(-a, -b)); } }
  }
  // At the cut before the door of the turret the bed is replanted: what stood there goes, the banana moves in beside it, and small ones and ivy follow the new edge.
  for (const k of Object.keys(out) as Growing[]) out[k] = out[k].filter((p) => uncut(p.x, p.z) > (k === "creeper" || k === "sprig" || k === "banana" ? 0.06 : k === "maiden" || k === "rex" ? 0.24 : 0.36));
  { const c = dice(53), at = (u: number, into: number): [number, number] => { const [x, z] = [CUT.from[0] + (CUT.to[0] - CUT.from[0]) * u, CUT.from[1] + (CUT.to[1] - CUT.from[1]) * u], l = Math.hypot(CUT.to[0] - CUT.from[0], CUT.to[1] - CUT.from[1]); return [x - ((CUT.to[1] - CUT.from[1]) / l) * into, z + ((CUT.to[0] - CUT.from[0]) / l) * into]; }, add = (k: Growing, u: number, into: number, up: number, size: number, yaw = c() * TAU) => { const [x, z] = at(u, into); out[k].push({ x, y: high + up, z, size, yaw, tint: c() }); };
    for (let k = 0; k < 7; k++) add((["maiden", "rex", "clivia", "maiden", "rex", "maiden", "clivia"] as const)[k], 0.07 + k * 0.135, 0.27 + 0.05 * c(), 0, 0.75 + 0.2 * c()); for (let k = 0; k < 5; k++) { add("creeper", 0.06 + k * 0.21, 0.13 + 0.07 * c(), 0.02, 0.8 + 0.4 * c()); if (k % 2) add("sprig", 0.12 + k * 0.2, -0.13, 0.03, 0.75 + 0.3 * c(), Math.PI); } }
  // Where the beds were made longer, beside the bay and round the corner to the Sorting Hall. The ivy on the rims is in ivy.ts. What grew over their old ends goes, and the new ground is planted as the old: one tree fern in the corner, leaves and ferns before the walls, small ones towards the edge and the arch.
  { const c = dice(67), cc = (a: number, b: number) => a + (b - a) * c(), turned = (z: number, x: number) => Math.abs(Math.atan2(z, x)) / D, fresh = (x: number, z: number) => { const t = turned(z, x); return t < 11.4 || (z > 0 && t > 36.6); }, add = (k: Growing, x: number, z: number, up: number, size: number, yaw = c() * TAU) => out[k].push({ x, y: high + up, z, size, yaw, tint: c() });
    for (const k of ["creeper", "sprig"] as const) out[k] = out[k].filter((p) => p.y > 0.5 || Math.hypot(p.x, p.z) < 23); const low = (k: Growing) => k === "maiden" || k === "rex" || k === "clivia";
    for (const k of Object.keys(out) as Growing[]) out[k] = out[k].filter((p) => Math.abs(p.y - high) > 0.05 || Math.hypot(p.x, p.z) < 23 || !fresh(p.x, p.z) || bedded(p.x, p.z) > (k === "creeper" || k === "sprig" ? -0.2 : low(k) ? 0.24 : 0.36));
    { const [x, z] = beside(23.5, 0.72); add("treefern", x, z, -0.02, 1.05); }
    const there = (Object.keys(out) as Growing[]).filter((k) => k !== "creeper" && k !== "sprig").flatMap((k) => out[k].filter((p) => Math.abs(p.y - high) < 0.05).map((p) => [p.x, p.z, k === "treefern" ? 0.3 : low(k) ? 0.25 : 0.31]));
    for (let tries = 0; tries < 9000; tries++) {
      const s = tries % 4 ? 1 : -1, [x, z] = tries % 4 < 2 ? spot(s * cc(7.8, 11.6), cc(23.4, 25.1)) : beside(cc(20.5, 24.9), cc(0.2, 2.6)), in_ = bedded(x, z); if (in_ < 0.25 || !fresh(x, z)) continue;
      // How far it is to the walls: those between the windows, the turret, and the one to the Sorting Hall.
      const along_ = (x + z) * Math.SQRT1_2, off = (x - z) * Math.SQRT1_2 - 0.3, a = Math.abs(along_ - 26.3), b = Math.abs(off + 0.3), back = Math.min(z > 0 ? off : 9, Math.max(a, b, (a + b) * Math.SQRT1_2) - 2.12, 25.2 - Math.hypot(x, z), Math.abs(z) < 4 ? (25.09 - x) : 9); if (back < 0.16) continue;
      const near = z > 0 && along_ < 21.5 && off < 1.5, small = near || in_ < 0.42 || back < 0.3, room = small ? 0.25 : 0.31; if (there.some(([p, q, r]) => Math.hypot(p - x, q - z) < (r + room) / 2 + (r > 0.29 && !small ? 0.02 : 0))) continue; there.push([x, z, room]); const w = c();
      if (small) { if (w < 0.32) add("maiden", x, z, 0, cc(0.75, 1.0)); else if (w < 0.58) add("rex", x, z, 0, cc(0.8, 1.0)); else if (w < 0.85) add("clivia", x, z, 0, cc(0.72, 0.92)); else add("fern", x, z, 0, cc(0.48, 0.6)); }
      else if (w < 0.38) add("fern", x, z, 0, cc(0.75, 1.05)); else if (w < 0.68) add("broad", x, z, 0, cc(0.85, 1.15)); else if (w < 0.85) add("sword", x, z, 0, cc(0.8, 1.1)); else add("clivia", x, z, 0, cc(0.95, 1.15));
    } }
  // The southern bed has flowers of its own instead of the clivias: blue lilies of the Nile before the first two windows, and Amazon lilies before the third and along the wall to the Sorting Hall. Where they meet, a few of each stand among the others.
  { const c = dice(71), other = out.clivia.filter((p) => p.z > 0); out.clivia = out.clivia.filter((p) => p.z <= 0); for (const p of other) { const blue = Math.atan2(p.z, p.x) / D + (c() - 0.5) * 5 < 29; out[blue ? (c() < 0.5 ? "agapanthus" : "bluelily") : c() < 0.5 ? "eucharis" : "amazonlily"].push({ ...p, size: p.size * (blue ? 1.0 : 1.08) }); }
    // A few more blue ones before the second window, in the place of others with narrow leaves.
    const some = [...out.sword, ...out.broad].filter((p) => { const t = Math.atan2(p.z, p.x) / D; return p.z > 0 && t > 19.5 && t < 28.5 && Math.abs(p.y - high) < 0.05; }).filter((_, k) => k % 2 === 0).slice(0, 5); for (const [n, p] of some.entries()) { for (const k of ["sword", "broad"] as const) out[k] = out[k].filter((q) => q !== p); out[n % 2 ? "agapanthus" : "bluelily"].push({ ...p, size: 0.85 + 0.2 * c() }); } }
  // No leaf goes through the rim. A plant that would reach into it is turned, and if that is not enough, made a little smaller.
  for (const k of Object.keys(out) as Growing[]) if (k !== "creeper" && k !== "sprig") for (const g of out[k]) {
    if (Math.abs(g.y - high) > 0.05 || Math.hypot(g.x, g.z) < 20 || bedded(g.x, g.z) > 0.75) continue; const v = growing(k)[1].attributes.position, by = Math.max(1, Math.floor(v.count / 500)), mid = high - 0.09, R = C.bed.curb - 0.012;
    const through = (yaw: number, size: number) => { let n = 0; const c = Math.cos(yaw), q = Math.sin(yaw); for (let i = 0; i < v.count; i += by) { const y = g.y + v.getY(i) * size - mid; if (y > R || y < -R) continue; const x = v.getX(i) * size, z = v.getZ(i) * size; if (Math.hypot(bedded(g.x + c * x + q * z, g.z - q * x + c * z), y) < R) n++; } return n; };
    let best = through(g.yaw, g.size); const { yaw: yaw0, size: size0 } = g;
    for (const less of [1, 0.9, 0.8, 0.7]) for (let i = 0; i < 12 && best; i++) { const yaw = yaw0 + (i * TAU) / 12, n = through(yaw, size0 * less); if (n < best) { best = n; g.yaw = yaw; g.size = size0 * less; } }
  }
  // The pots in the bay, and those beside the benches.
  put("treefern", C.pots.x, POT[4][1] - 0.12, C.pots.z, 0.62); put("palm", C.pots.x, POT[4][1] - 0.1, -C.pots.z, 0.72); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; put(k % 2 ? "maiden" : "creeper", C.pots.x + Math.cos(a) * 0.3, 0.52, s * C.pots.z + Math.sin(a) * 0.3, k % 2 ? 0.6 : 1.1); }
  for (const [t, q] of C.ferns) { const [x, z] = spot(t, q); put("fern", x, 0.33, z, 0.95); put("maiden", x, 0.33, z, 0.8); }
  { const p = v3(1.12, 0.2, 0).applyMatrix4(site(C.seeds.t, C.seeds.r, SEEDS.top)); put("fern", p.x, p.y, p.z, 0.5); put("creeper", p.x, p.y, p.z, 0.45); }
  // Climbers wind up some of the columns and run along some of the arches.
  const climb = (p: Vector3, near: number, bloom: Growing, share: number, down = 0) => put(r() < share ? bloom : "sprig", p.x + rr(-near, near), p.y + rr(-near, near) + down, p.z + rr(-near, near), rr(0.8, 1.35));
  const columns = C.spokes.flatMap((t) => C.rows.map((q) => [t, q] as const)), wound = [1, 2, 4, 7, 8, 9, 10, 13, 14]; columns.forEach(([t, q], k) => { if (!wound.includes(k)) return; const [x, z] = spot(t, q), bloom: Growing = k % 2 ? "bougain" : "jasmine", o = r() * TAU; for (let i = 0; i < 40; i++) { const u = i / 40, a = o + i * 0.62; put(r() < 0.12 + 0.35 * u ? bloom : "sprig", x + Math.cos(a) * 0.1, 0.34 + 3.35 * u, z + Math.sin(a) * 0.1, rr(0.72, 1.15), Math.PI / 2 - a); } });
  ARCHES.forEach((pair, k) => { if (k % 3) return; const line = archLine(pair), bloom: Growing = k % 2 ? "bougain" : "jasmine"; for (let i = 0; i < line.length * 1.5; i++) { const x = r() * (line.length - 1.01), j = Math.floor(x); climb(line[j].clone().lerp(line[j + 1], x - j), 0.05, bloom, 0.36, 0.04); } });
  // Behind the glass of the little cases.
  C.wards.forEach(({ w }, k) => { const m = wardAt(k), at = (x: number, z: number) => v3(x, 0.556, z).applyMatrix4(m); for (let i = 0; i < 6; i++) { const p = at((i / 5 - 0.5) * w * 0.74, (i % 2 ? 1 : -1) * 0.085); put("moss", p.x, p.y, p.z, rr(0.5, 0.68)); } for (let i = 0; i < 7; i++) { const p = at((i / 6 - 0.5) * w * 0.72, (i % 2 ? 1 : -1) * rr(0.05, 0.13)); if (i === 1 || i === 4) put(i === 1 ? "orchid" : "white", p.x, p.y, p.z, rr(0.95, 1.1), i === 1 ? 0.6 : 2.4); else put(i % 2 ? "maiden" : "fern", p.x, p.y, p.z, i % 2 ? 0.36 : 0.3); } });
  return out;
}

// ---- Their surface ----

/** The sides of the bay: which way each looks, and how far it is from the middle. First the walls between the windows, then the three windows, a little before their glass. */
const BAY_SIDES = [[80, 3.06], [-80, 3.06], [24, 3.12], [-24, 3.12], [48, 2.92], [-48, 2.92], [0, 2.92]].map(([a, d]) => `vec3(${Math.cos(a * D).toFixed(4)},${Math.sin(a * D).toFixed(4)},${d.toFixed(2)})`).join(",");
/** Nothing may reach through a wall. */
const INDOORS = `{ vec3 w_ = q+iPlace.xyz; if(abs(iPlace.z) > 3.2 && abs(w_.z) < 4.) w_.x = min(w_.x, 25.06); { float s_ = iPlace.z < 0. ? -1. : 1.; vec2 U_ = vec2(.70711,.70711*s_), N_ = vec2(.70711,-.70711*s_); float a_ = dot(w_.xz,U_)-26.3, b_ = dot(w_.xz,N_); if(dot(iPlace.xz,N_) > .3 && b_ < .33){ b_ = .33-(b_-.33)*.04; } vec2 c_ = abs(vec2(a_,b_)); float e_ = max(max(c_.x,c_.y),(c_.x+c_.y)*.70711); if(e_ < 2.15 && e_ > .01){ a_ *= 2.15/e_; b_ *= 2.15/e_; } w_.xz = U_*(a_+26.3)+N_*b_; } if(iPlace.x > 25. && abs(iPlace.z) < 3.2 && w_.x > 24.8) w_.z = clamp(w_.z, -3.02, 3.02); float r_ = length(w_.xz), lim = ${(OUT - 0.8).toFixed(2)}; vec2 b_ = w_.xz-vec2(${(OUT - 0.6).toFixed(2)},0.); if(w_.x > ${(OUT - 0.75).toFixed(2)} && abs(w_.z) < 3.5){ const vec3 F_[7] = vec3[](${BAY_SIDES}); for(int k = 0; k < 7; k++){ float d_ = dot(b_,F_[k].xy)-F_[k].z; if(d_ > 0.) b_ -= F_[k].xy*d_*.97; } w_.xz = vec2(${(OUT - 0.6).toFixed(2)},0.)+b_; } else if(r_ > lim) w_.xz *= (lim+(r_-lim)*.06)/r_; w_.y = min(w_.y, 5.26); q = w_-iPlace.xyz; }`;
export const GROWN_HEAD = (taps: number) => /* glsl */ `precision highp float; precision highp int;
#define SUN_TAPS ${taps}
out vec4 o; ${NOISE} ${AIR} ${SUNLIGHT} ${WINTER_LIGHT}
${LEAF_LIGHT.replace("c = uSunColour*s*(", "c = uSunColour*tinted(p)*s*(")}
/** What a smooth leaf mirrors of the room. */
vec3 waxy(vec3 p, vec3 n, float rough, float ao){ vec4 r,g,b; probes(p+n*.3, r,g,b); vec3 R = reflect(-V,n); vec4 w = vec4(1.,2.6*R); vec3 a = max(vec3(dot(r,w),dot(g,w),dot(b,w)), .1*vec3(r.x,g.x,b.x)); return a*(.04+.96*pow(1.-max(dot(n,V),0.),5.)*(1.-rough))*ao*(1.-rough*.6); }`;
export const GROWN = /* glsl */ `
in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vD; flat in vec4 vI; in vec2 vShare; in float vAo; in vec3 vC; uniform sampler2D uTex;
void main(){ float k = ign(gl_FragCoord.xy); if(k > vShare.x || k < vShare.y) discard; V = normalize(uEye-vP); vec3 n = normalize(vN); float back = dot(n,V) < 0. ? 1. : 0.; if(back > .5) n = -n; int kind = int(vD.w+.5);
  float tint = vI.z, h = fract(vD.y*13.7+tint*5.); vec3 c = clamp(vC,0.,1.)*(.78+.44*tint)*(.88+.24*h), through = c*.8; float gloss = .35, rough = .55; vec2 q = vU; float px = max(fwidth(vU.x),1e-4), ao = vAo;
  float pale = kind == 2 ? smoothstep(.3,.45,min(vC.r,vC.g)) : 0.; c = mix(c, c*vec3(1.45,1.12,.7), smoothstep(.86,1.,h)*.7*(1.-pale)); c = mix(c, vC*(.92+.12*h), pale);
  if(kind == 0){ float e = abs(q.x), rib = 1.-smoothstep(.035,.035+px*1.5+.03,e), fine_ = 1.-smoothstep(.25,.9,px*5.); float s = q.y*34.-e*5.; float vein = pow(abs(sin(s*3.1416)),14.)*fine_; vec3 X = normalize(dFdx(vP)); c *= 1.-.17*cos(s*6.2832)*fine_*.6; c = mix(c, c*1.5+vec3(.012,.016,.004), max(rib*.75,vein*.35)); c *= mix(.9,1.06,smoothstep(1.,.75,e)); c = mix(c, vec3(.13,.1,.03), smoothstep(.985,1.,q.y)*.6); n = normalize(n+X*(cos(s*6.2832)*.05*fine_)); through = c*1.1; gloss = 1.1; rough = .3; if(back > .5){ c = mix(c, vec3(dot(c,vec3(.4)))*vec3(.9,1.1,.7), .3); rough = .7; gloss = .3; } }
  else if(kind == 1){ float rib = 1.-smoothstep(.06,.12+px*1.5,abs(q.x)); c = mix(c, c*1.35, rib*.5); through = c*1.05; rough = .5; }
  else if(kind == 2){ float s = pow(abs(sin(q.x*9.)),6.)*(1.-smoothstep(.2,.8,px*4.)); c *= 1.-mix(.16,.05,pale)*s; c *= .9+.2*q.y; through = c*.7; gloss = .5; rough = .6; }
  else if(kind == 3){ vec4 t = texture(uTex, vec2(q.x*.8+vD.y, q.y*.7)), f = texture(uTex, vec2(q.x*2.4, q.y*2.6)+vD.y); c *= .45+.75*t.z+.45*f.z; through = vec3(0.); gloss = 0.; rough = 1.; n = normalize(n+vec3(t.x-.5,t.y-.5,f.x-.5)*.7); }
  else if(kind == 4){ float f = noise(vP.xz*260.,vec2(4096.))*.6+noise(vP.xy*430.,vec2(4096.))*.4; c *= .5+1.0*f; n = normalize(n+vec3(f-.5,0.,noise(vP.zy*300.,vec2(4096.))-.5)*.9); through = c*.25; gloss = 0.; rough = 1.; }
  else if(kind == 5){ float r = length(q), a = atan(q.y,q.x), w = fwidth(r)*1.2+.004; float f = abs(fract(a/6.2832*16.)-.5)*r*.39, net = 1.-smoothstep(.006,.006+w,f), half_ = abs(fract(a/6.2832*32.+.25*sin(r*9.))-.5)*r*.195; net = max(net,(1.-smoothstep(.003,.003+w,half_))*step(.42,r)*.7); float ring = abs(fract(r*11.+.35*sin(a*16.))-.5)/11.; net = max(net,(1.-smoothstep(.002,.002+w,ring))*.4*step(.12,r)); c = mix(c*(.85+.3*noise(q*9.,vec2(4096.))), c*1.7+vec3(.02,.03,.0), net*.6); c = mix(c, vec3(.2,.07,.04), smoothstep(.93,1.,r)*.5); through = c*.5; rough = .28; gloss = 1.; n = normalize(n+vec3(noise(q*6.,vec2(4096.))-.5,0.,noise(q*6.+7.,vec2(4096.))-.5)*.16); }
  else if(kind >= 6){ float r = length(q), a = abs(atan(q.x,q.y)), w = fwidth(vU.x)+fwidth(vU.y), v = min(min(a, abs(a-.92)), abs(a-1.85))*r, vein = (1.-smoothstep(.012,.03+w,v))*smoothstep(1.,.7,r)*(1.-smoothstep(.15,.6,w)), m = noise(q*7.+vD.y*40.,vec2(4096.)); c *= .78+.4*m; c = mix(c, c*1.7+vec3(.035,.05,.02), vein*.75);
    if(kind == 7) c = mix(c, vec3(.4,.42,.23)*(.8+.3*m), smoothstep(-.09,.09,r+.5*(m-.5)-.74-.12*fract(vD.y*7.))); through = c*.75; gloss = .8; rough = .4; }
  vec3 l = leafLit(vP, n, c, through, ao, gloss); if(gloss > 0.) l += waxy(vP, n, rough, ao); o = vec4(min(l,vec3(14.)),1.); }`;
/** How far each reaches before it gives way to a plainer one. */
const REACH: Partial<Record<Growing, [number, number]>> = { agapanthus: [4, 10], bluelily: [4, 10], eucharis: [4, 10], amazonlily: [4, 10], banana: [6, 16], palm: [6, 15], treefern: [6, 15], sprig: [2.6, 7], bougain: [3, 8], jasmine: [3, 8], creeper: [2.4, 6], moss: [3, 8], orchid: [4, 10], white: [4, 10] };

/** Every plant, and where each stands. */
const grown = kept("greenery", () => ({ where: sown(), forms: (Object.keys(MAKE) as Growing[]).map((kind) => [kind, growing(kind)] as const) }));

export class Greenery {
  private stands: Stand[] = [];
  /** What stands where, for whoever points at it. */
  readonly herbs: Herbarium;
  private rims: Stretch[];
  /** For the film: the ivy as it stood at a moment of its growing. */
  growing(how: Growth) { const at = schedule(this.rims, how); return (t: number) => { const upto = at(t); for (const r of this.rims) r.regrow(upto); }; }
  constructor(taps: number, casters: { near: Scene }, dark: () => ShaderMaterial, grade = 1) {
    const { where: all, forms } = grown(), rims = ivy(); for (const [kind, g] of forms) made.set(kind, g); this.rims = rims; this.herbs = new Herbarium(all, rims);
    const wind = { value: 0.16 }, vertexShader = `in vec3 colour; out vec3 vC;${PLANT_VERTEX(`vC = colour; ${INDOORS}`)}`, fragmentShader = `${GROWN_HEAD(Math.min(taps, 4))} ${GROWN}`, m = (s: { value: number[] }) => new ShaderMaterial({ name: "greenery", glslVersion: GLSL3, side: DoubleSide, vertexShader, fragmentShader, uniforms: { ...U, uSpan: s, uWind: wind, uTex: { value: tex.oak } } });
    for (const [kind, list] of Object.entries(all) as [Growing, Grown[]][]) {
      if (!list.length) continue; const g = growing(kind), [a, b] = (REACH[kind] ?? [3.4, 9]).map((v) => v * grade), data = new Float32Array(list.length * 8); list.forEach((p, k) => data.set([p.x, p.y, p.z, p.size, Math.cos(p.yaw), Math.sin(p.yaw), p.tint, (k * 0.618034) % 1], k * 8));
      this.stands.push(new Stand(data, [{ from: 0, to: a, parts: [{ geometry: g[0], material: m(span(0, a, 0.03)) }] }, { from: a, to: b, parts: [{ geometry: g[1], material: m(span(a, b, 0.03)) }] }, { from: b, to: 90, parts: [{ geometry: g[2], material: m(span(b, 90, 0.03)) }] }], WITHIN)); if (kind !== "moss") new Stand(data, [{ from: 0, to: 1e4, parts: [{ geometry: g[1], material: dark() }] }], 0, casters.near).update(0, 0);
    }
    for (const { x, z, forms: g } of rims) {
      const [a, b] = [3.2, 8].map((v) => v * grade), data = new Float32Array([x, 0, z, 1, 1, 0, 0.5, 0.5]);
      this.stands.push(new Stand(data, [[0, a], [a, b], [b, 90]].map(([from, to], k) => ({ from, to, parts: [{ geometry: g[k], material: m(span(from, to, 0.03)) }] })), WITHIN)); new Stand(data, [{ from: 0, to: 1e4, parts: [{ geometry: g[1], material: dark() }] }], 0, casters.near).update(0, 0);
    }
  }
  update(x: number, z: number) { for (const s of this.stands) s.update(x, z, 0.5); }
  private shown = true;
  /** Whether anyone could see them from where the visitor is. */
  show(on: boolean) { if (on === this.shown) return; this.shown = on; for (const s of this.stands) { if (!on) for (const m of s.meshes) m.visible = false; else s.again(); } }
}
void Matrix4;
