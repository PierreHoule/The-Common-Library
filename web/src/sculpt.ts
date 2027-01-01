// Sculpture from soft shapes, for the bronzes of the villa. A figure is a function that says how far a place lies outside it; where
// that is nothing, there is its skin. `bake/bronzes.ts` carves them once, and `villalife.ts` puts them in their places.

import { BufferAttribute, BufferGeometry, Matrix4 } from "three";

type V3 = [number, number, number];
type Shape = (p: V3) => number;
const L = Math.hypot, mn = Math.min, mx = Math.max;
/** The lesser of two, without a corner where they meet; and the first with the second cut out of it. */
export const soft = (a: number, b: number, k: number) => { const h = mx(k - Math.abs(a - b), 0) / k; return mn(a, b) - (h * h * k) / 4; }, cut = (a: number, b: number, k: number) => -soft(-a, b, k);
export const ell = (p: V3, c: V3, r: V3) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = L(x, y, z), q = L(x / r[0], y / r[1], z / r[2]); return q ? (k * (k - 1)) / q : -mn(...r); };
/** A limb between two places, as thick at each as it is told. */
export const cap = (p: V3, a: V3, b: V3, r: number, s = r) => { const x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2], u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], t = mx(0, mn(1, (x * u + y * v + z * w) / (u * u + v * v + w * w))); return L(x - u * t, y - v * t, z - w * t) - (r + (s - r) * t); };

export interface Figure { p: Float32Array; n: Float32Array; i: Uint32Array }
/** The skin of a figure, from small cubes. Blocks of them that lie well within or without it are passed over. */
export function carve(f: Shape, a: V3, b: V3, step: number): Figure {
  const [X, Y, Z] = [0, 1, 2].map((i) => Math.ceil((b[i] - a[i]) / step) + 1), V = new Float32Array(X * Y * Z).fill(9), id = (i: number, j: number, k: number) => i + X * (j + Y * k), B = 6, reach = step * B * 0.87 * 1.9 + step;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const mid = f([a[0] + (i + B / 2) * step, a[1] + (j + B / 2) * step, a[2] + (k + B / 2) * step]), far = Math.abs(mid) > reach;
    for (let w = k; w < mn(k + B, Z); w++) for (let v = j; v < mn(j + B, Y); v++) for (let u = i; u < mn(i + B, X); u++) V[id(u, v, w)] = far ? mid : f([a[0] + u * step, a[1] + v * step, a[2] + w * step]);
  }
  const at = new Int32Array(V.length).fill(-1), P: number[] = [], I: number[] = [], edges: [number, number][] = []; for (let c = 0; c < 8; c++) for (const q of [1, 2, 4]) if (!(c & q)) edges.push([c, c | q]);
  const v = new Float64Array(8);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = V[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m++; } if (!m || m === 8) continue;
    let x = 0, y = 0, z = 0, q = 0; for (const [s, e] of edges) if (v[s] < 0 !== v[e] < 0) { const t = v[s] / (v[s] - v[e]); x += (s & 1) + ((e & 1) - (s & 1)) * t; y += ((s >> 1) & 1) + (((e >> 1) & 1) - ((s >> 1) & 1)) * t; z += (s >> 2) + ((e >> 2) - (s >> 2)) * t; q++; }
    at[id(i, j, k)] = P.length / 3; P.push(a[0] + (i + x / q) * step, a[1] + (j + y / q) * step, a[2] + (k + z / q) * step);
  }
  const st = [1, X, X * Y]; for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const o = id(i, j, k), s = V[o] < 0; for (let d = 0; d < 3; d++) { if (V[o + st[d]] < 0 === s) continue; const u = st[(d + 1) % 3], w = st[(d + 2) % 3], q = [at[o], at[o - u], at[o - u - w], at[o - w]]; if (q.some((e) => e < 0)) continue; if (s) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  const N = new Float32Array(P.length), h = step * 0.6; for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]], g = [f([x + h, y, z]) - f([x - h, y, z]), f([x, y + h, z]) - f([x, y - h, z]), f([x, y, z + h]) - f([x, y, z - h])], l = L(...g) || 1; for (let c = 0; c < 3; c++) N[i + c] = g[c] / l; }
  return { p: Float32Array.from(P), n: N, i: Uint32Array.from(I) };
}
export function skin(f: Figure) { const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(f.p, 3)); g.setAttribute("normal", new BufferAttribute(f.n, 3)); g.setIndex(new BufferAttribute(f.i, 1)); return g; }

/** One philosopher: how wide, high and deep the head is, how it is turned and bowed, and what grows on it. */
interface Sage { size: V3; /** To the side, and down. */ turn: number; bow: number; /** Curls, straight strands, or cropped close. */ hair: "curls" | "strands" | "cropped"; /** How low the hair comes on the forehead: more is lower. */ fringe: number; bald?: boolean; /** Hair down to the neck. */ long?: boolean; /** A band round the hair. */ band?: boolean; beard: { long: number; wide: number; fork?: boolean; straight?: boolean }; /** How far the nose stands out, and how much it is hooked. */ nose: number; hook: number; /** Sunken cheeks, a lined forehead and a heavy brow, from 0 to 1. */ hollow: number; lines: number; brow: number; /** Half the height of the opening between the lids. */ open: number; /** Over which shoulder the cloak goes. */ cloak: 1 | -1; seed: number }
/** In the order of the herms in villaplan.ts. Epicurus, Plato and Zeno follow what their ancient portraits have in common; what the others looked like nobody knows. */
export const SAGES: Sage[] = [
  /* Epicurus */ { size: [0.94, 1.05, 1.02], turn: 0.1, bow: 0.04, hair: "strands", fringe: 0.55, beard: { long: 1.25, wide: 0.9 }, nose: 1.1, hook: 1, hollow: 0.7, lines: 0.8, brow: 1, open: 0.0046, cloak: 1, seed: 1 },
  /* Plato */ { size: [1.07, 0.99, 1.0], turn: -0.06, bow: 0.02, hair: "strands", fringe: 0.85, beard: { long: 1.0, wide: 1.25, straight: true }, nose: 0.7, hook: 0.1, hollow: 0.1, lines: 0.5, brow: 0.6, open: 0.0045, cloak: -1, seed: 4 },
  /* Zeno */ { size: [0.93, 1.0, 0.99], turn: 0.24, bow: 0.13, hair: "cropped", fringe: 0, bald: true, beard: { long: 0.95, wide: 0.7, straight: true }, nose: 1.0, hook: 0.5, hollow: 1, lines: 1, brow: 0.9, open: 0.0042, cloak: 1, seed: 2 },
  /* Thales */ { size: [1.03, 1.0, 1.02], turn: -0.2, bow: -0.08, hair: "curls", fringe: 0.5, band: true, beard: { long: 0.55, wide: 1.1 }, nose: 0.9, hook: 0.3, hollow: 0.2, lines: 0.3, brow: 0.5, open: 0.0052, cloak: 1, seed: 6 },
  /* Parmenides */ { size: [1.0, 1.03, 1.02], turn: -0.1, bow: 0.05, hair: "curls", fringe: 0.25, long: true, beard: { long: 1.35, wide: 1.1, fork: true }, nose: 1.0, hook: 0, hollow: 0.4, lines: 0.6, brow: 0.8, open: 0.0046, cloak: -1, seed: 9 },
  /* Epictetus */ { size: [0.97, 1.0, 0.99], turn: 0.16, bow: -0.03, hair: "cropped", fringe: 0.35, beard: { long: 0.12, wide: 0.9 }, nose: 0.8, hook: 0.2, hollow: 0.5, lines: 0.1, brow: 0.5, open: 0.0049, cloak: -1, seed: 12 },
];
const NECK: V3 = [0, -0.1, -0.02], EYE: V3 = [0.03, 0.004, 0.0745];
/** From the frame of a head, in which it looks straight on, to that of its herm. */
export function poised(k: number): Matrix4 { const { size, turn, bow } = SAGES[k], to = new Matrix4().makeTranslation(...NECK), back = new Matrix4().makeTranslation(-NECK[0], -NECK[1], -NECK[2]); return to.multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeRotationX(bow)).multiply(new Matrix4().makeScale(...size)).multiply(back); }
/** The edge of the opening between the lids, where the bronze holds the eye, and one place on it. */
export const rim = (k: number, side: number, a: number): V3 => { const x = Math.cos(a) * 0.0123, y = Math.sin(a) * SAGES[k].open * 0.97 - 0.0012, z = Math.sqrt(0.0169 ** 2 - x * x - y * y); return [side * (EYE[0] + x), EYE[1] + y, EYE[2] + z]; };

/** A philosopher, on the squared chest of a herm. The face looks to +z; the eyes are inlaid apart, between the lids. */
function philosopher(k: number, step: number) {
  const g = SAGES[k], { seed, beard: b } = g, inv = poised(k).invert().elements, least = mn(...g.size), into = ([x, y, z]: V3): V3 => [inv[0] * x + inv[4] * y + inv[8] * z + inv[12], inv[1] * x + inv[5] * y + inv[9] * z + inv[13], inv[2] * x + inv[6] * y + inv[10] * z + inv[14]];
  // Locks like commas, in rows that wander, so that no two stand in line; and strands that run side by side in waves.
  const curls = (a: number, y: number, w: number, h: number) => { const A = a + 0.004 * Math.sin(y * 52 + seed), Y = y + 0.006 * Math.sin(a * 46 + seed * 2), r = Math.round(Y / h), v = Y / h - r, u = A / w + (r % 2 ? 0.5 : 0) + 0.3 * Math.sin(r * 2.3 + seed), c = Math.round(u), f = u - c, t = Math.hypot(f, v * 0.9), s = (r * 3 + c * 5) % 2 ? 1 : -1; /* Each is a small coil: a ridge that winds into its middle. */ return 1.05 - 3.2 * t * t + 0.42 * Math.cos(t * 17 + s * Math.atan2(v, f) + seed) * mn(1, t * 5) * mx(0, 1 - t * 1.3); };
  const strands = (a: number, y: number, w: number) => { const A = a + 0.0045 * Math.sin(y * 85 + seed + a * 30) + 0.0025 * Math.sin(y * 170 + a * 60); return 0.75 * Math.cos((A / w) * 6.283) + 0.35 * Math.cos((A / w) * 14.1 + y * 50 + seed); };
  const round = (x: number, z: number) => Math.atan2(x, z + 0.03) * 0.085;
  return carve((o) => {
    const p = into(o), [x, y, z] = p, X = Math.abs(x), q: V3 = [X, y, z], a = round(x, z);
    let d = soft(ell(q, [0, 0.038, -0.018], [0.076, 0.087, 0.094]), ell(q, [0, -0.032, 0.022], [0.059, 0.08, 0.066]), 0.035);
    // Brow, sockets, cheekbones, and the hollows under them.
    d = soft(d, cap(q, [0.004, 0.0265, 0.0835], [0.043, 0.0235 + 0.003 * g.brow, 0.065], 0.0085 + 0.003 * g.brow, 0.0065 + 0.002 * g.brow), 0.014); d = cut(d, ell(q, [0.03, 0.004, 0.094], [0.02, 0.0125, 0.017]), 0.012);
    d = soft(d, ell(q, [0.041, -0.019, 0.055], [0.021, 0.013, 0.021]), 0.018); d = cut(d, ell(q, [0.058, -0.044, 0.07], [0.017, 0.021, 0.011 + 0.004 * g.hollow]), 0.026);
    // The nose: its bridge, the hook, the tip and the wings.
    { const t = 0.0095 * g.nose; d = soft(d, cap(p, [0, 0.022, 0.0845], [0, -0.004, 0.0925 + t * 0.55 + 0.0035 * g.hook], 0.0078, 0.0083), 0.011); d = soft(d, cap(p, [0, -0.004, 0.0925 + t * 0.55 + 0.0035 * g.hook], [0, -0.0205 - 0.003 * g.hook, 0.098 + t - 0.001 * g.hook], 0.0083, 0.0098), 0.006); d = soft(d, ell(q, [0.0112, -0.0215, 0.0915], [0.0072, 0.0074, 0.0105]), 0.005); d = cut(d, ell(q, [0.0062, -0.0305, 0.097], [0.0034, 0.004, 0.006]), 0.003); }
    // Lids round the eye, with an opening like an almond, and a fold above it.
    { const lid = L(X - EYE[0], y - EYE[1], z - EYE[2]) - 0.0168, open = ell(q, [0.03, 0.0028, 0.092], [0.0125, g.open, 0.03]); d = soft(d, mx(lid, -open), 0.003); d = cut(d, cap(q, [0.0195, 0.0128, 0.089], [0.0405, 0.0125, 0.0845], 0.0016), 0.004); }
    // Age: lines across the forehead, one between the brows, and from the nose past the mouth.
    { const on = mx(0, 1 - ((y - 0.062) / 0.026) ** 2) * mx(0, 1 - (X / 0.046) ** 2) * (z > 0.03 ? 1 : 0); d += 0.00062 * g.lines * on * Math.cos((y + X * X * 1.6 + 0.0022 * Math.sin(x * 62 + seed)) * 430) * (0.65 + 0.35 * Math.sin(x * 48 + y * 190 + seed)); d = cut(d, cap(q, [0.0045, 0.0235, 0.0965], [0.0055, 0.039, 0.0935], 0.0012 * g.lines), 0.005); d = cut(d, cap(q, [0.0185, -0.0215, 0.0905], [0.0335, -0.044, 0.0775], 0.0013 + 0.001 * g.lines), 0.007); }
    d = soft(d, ell(q, [0, -0.0468, 0.0835], [0.0185, 0.0046, 0.0115]), 0.003); d = soft(d, ell(q, [0, -0.0565, 0.0815], [0.0155, 0.0056, 0.0115]), 0.003);
    // The ear: a rim round a hollow.
    d = soft(d, ell(q, [0.0765, 0.0, -0.012], [0.0105, 0.028, 0.0175]), 0.006); d = cut(d, ell(q, [0.0885, 0.004, -0.009], [0.007, 0.016, 0.009]), 0.004);
    { const low = 0.03 + 0.062 * b.long, wide = 0.034 * b.wide, lock = b.straight ? strands(a * 1.1, y, 0.0125) : b.long < 0.3 ? curls(a, y, 0.0115, 0.0125) : curls(a * (1 + 0.5 * mx(0, -y - 0.06) * 8), y, 0.0185, 0.0235), deep = 0.0012 + 0.0046 * mn(1, b.long * 2), chin: V3 = [0, -0.078, 0.052];
      let body = soft(cap(q, chin, [0, -0.078 - low * 0.72, 0.052 + 0.006 * b.long], wide, wide * (b.fork ? 0.55 : 0.5)), ell(q, [0.05, -0.045, 0.022], [0.019 + 0.003 * mn(1, b.long * 3), 0.054, 0.036]), 0.032); if (b.fork) body = soft(body, cap(q, [0.016, -0.11, 0.056], [0.029, -0.078 - low * 0.95, 0.062], 0.024, 0.0095), 0.014);
      const mouth = ell(q, [0, -0.0505, 0.1], [0.023, 0.0112, 0.03]); d = soft(d, mx(body - deep * lock, -mouth), 0.004);
      // The moustache parts under the nose and hangs past the corners of the mouth.
      d = soft(d, cap(q, [0.003, -0.0375, 0.0925], [0.027, -0.0465, 0.083], 0.0058, 0.0056) - 0.0011 * Math.sin(X * 620 + y * 380), 0.003); if (b.long > 0.3) d = soft(d, cap(q, [0.027, -0.0465, 0.083], [0.037, -0.071, 0.071], 0.0056, 0.0035) - 0.001 * Math.sin(X * 620 + y * 380), 0.003); }
    { const fine = g.hair === "cropped", thick = g.long ? 0.006 : fine ? -0.0005 : 0.002, lock = g.hair === "curls" ? curls(a, y + 0.6 * z, 0.0205, 0.0265) : g.hair === "strands" ? strands(a + 0.25 * mx(0, y - 0.09), y + 0.5 * z, 0.0135) : curls(a, y + 0.6 * z, 0.0125, 0.0145);
      let top = ell(q, [0, 0.034, -0.026], [0.082 + thick, 0.095 + thick, 0.099 + thick]) - (fine ? 0.0028 : 0.0052) * lock; if (g.long) top = soft(top, ell(q, [0.03, -0.055, -0.062], [0.05, 0.085, 0.04]) - 0.0056 * lock, 0.02);
      // Where it ends on the forehead: a line from ear to ear, lower in the middle for whoever wears a fringe.
      const line = 0.098 - 0.03 * g.fringe + 0.004 * Math.sin(a * 210 + seed) * (fine ? 0.3 : 1) - 0.1 * mx(0, X - 0.05), front = g.bald ? z + 0.012 + 0.7 * mx(0, 0.085 - y) * 0.62 : mx(mn(z - 0.018, line - y), z - 0.018 - 1.5 * mx(0, y - line + 0.02)), edge = g.bald ? mx(front, y - 0.055) : front;
      d = soft(d, mx(top, edge), 0.004); if (g.band) d = soft(d, mx(ell(q, [0, 0.034, -0.026], [0.0925, 0.104, 0.1065]), Math.abs(y - 0.07 - 0.16 * z) - 0.006) - 0.0006, 0.002); }
    d *= least; d = soft(d, cap(o, [0, -0.08, -0.02], [0, -0.2, -0.028], 0.051, 0.06), 0.028);
    // The cords of the neck, the chest, and the cloak in folds.
    { const w = g.cloak * o[0], Q: V3 = [Math.abs(o[0]), o[1], o[2]]; d = soft(d, cap(Q, [0.048, -0.1, 0.0], [0.016, -0.212, 0.036], 0.009, 0.006), 0.026); const chest = soft(ell(Q, [0.075, -0.262, -0.02], [0.105, 0.07, 0.078]), ell(Q, [0, -0.33, -0.01], [0.17, 0.125, 0.086]), 0.05), t = w * (0.52 + 0.09 * g.fringe) + o[1], over = t + 0.232, cloth = over < 0 ? 0.0045 + 0.0062 * Math.sin(t * (138 + seed * 2.5) + 1.5 * Math.sin(w * 21 + seed) + 0.5 * Math.sin(o[1] * 60)) * mn(1, -over * 30) : 0; d = soft(d, chest - cloth, 0.03); }
    return mx(mx(d, Math.abs(o[0]) - 0.148), -0.385 - o[1]);
  }, [-0.165, -0.4, -0.145], [0.165, 0.185, 0.165], step);
}
/** One deer lifts its head, the other grazes. */
function deer(graze: boolean, step: number) {
  const H: V3 = graze ? [0.6, 0.5, 0] : [0.5, 1.12, 0], M: V3 = graze ? [0.72, 0.34, 0] : [0.66, 1.05, 0], K: V3 = graze ? [0.42, 0.72, 0] : [0.38, 0.92, 0];
  return carve((p) => {
    const q: V3 = [p[0], p[1], Math.abs(p[2])], z = 0.075; let d = soft(cap(p, [-0.26, 0.74, 0], [0.2, 0.73, 0], 0.135, 0.13), cap(p, [-0.02, 0.7, 0], [0.24, 0.7, 0], 0.13, 0.12), 0.06); d = soft(d, cap(p, [0.24, 0.77, 0], K, 0.105, 0.068), 0.07); d = soft(d, cap(p, K, H, 0.066, 0.048), 0.05); d = soft(d, cap(p, H, M, 0.055, 0.026), 0.03); d = soft(d, cap(q, [H[0] - 0.02, H[1] + 0.03, 0.045], [H[0] - 0.09, H[1] + 0.1, 0.13], 0.022, 0.008), 0.02);
    for (const [a, b, c, r] of [[[0.2, 0.68], [0.22, 0.36], [0.2, 0.02], 0.06], [[-0.29, 0.7], [-0.23, 0.42], [-0.34, 0.33], 0.095]] as [number[], number[], number[], number][]) { const w: V3 = [a[0], a[1], z], v: V3 = [b[0], b[1], z + 0.005], u: V3 = [c[0], c[1], z]; d = soft(d, cap(q, w, v, r, r * 0.45), 0.04); d = soft(d, cap(q, v, u, r * 0.45, r > 0.08 ? 0.03 : 0.018), 0.012); if (r > 0.08) d = soft(d, cap(q, u, [-0.32, 0.02, z], 0.027, 0.018), 0.012); }
    d = soft(d, cap(q, [0.2, 0.03, z], [0.225, 0.0, z], 0.024), 0.01); d = soft(d, cap(q, [-0.32, 0.03, z], [-0.295, 0.0, z], 0.024), 0.01); return soft(d, cap(p, [-0.38, 0.8, 0], [-0.45, 0.72, 0], 0.032, 0.015), 0.03);
  }, [-0.52, -0.05, -0.24], [0.82, 1.32, 0.24], step);
}
/** A flat fin between two places. `wide` is the direction of its width; it is swept that way towards its end. */
const fin = (p: V3, a: V3, b: V3, wide: V3, w: number, t: number, sweep: number) => {
  const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = L(...u), e = u.map((v) => v / l) as V3, k = wide[0] * e[0] + wide[1] * e[1] + wide[2] * e[2], v0 = wide.map((v, i) => v - k * e[i]) as V3, m = L(...v0), v = v0.map((c) => c / m) as V3, n: V3 = [e[1] * v[2] - e[2] * v[1], e[2] * v[0] - e[0] * v[2], e[0] * v[1] - e[1] * v[0]];
  const r: V3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], dot = (c: V3) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2], s = dot(e), q = mx(0, s / l); return ell([s, dot(v) - sweep * q * q, dot(n)], [l * 0.42, 0, 0], [l * 0.6, w, t]) * 0.8;
};
/** Its chin lies on a wave, and its tail is thrown up over its back, as on the fountains of the ancients. */
function dolphin(step: number) {
  const C: [number, number, number][] = [[-0.075, 0.108, 0.043], [-0.03, 0.127, 0.063], [0.035, 0.165, 0.083], [0.1, 0.235, 0.097], [0.135, 0.325, 0.1], [0.12, 0.43, 0.09], [0.06, 0.535, 0.07], [-0.03, 0.625, 0.048], [-0.12, 0.69, 0.03], [-0.195, 0.728, 0.019]], N = 170;
  // One smooth line through all of them, and how thick the body is along it.
  const S = Array.from({ length: N + 1 }, (_, i) => { const u = (i / N) * (C.length - 1), k = mn(C.length - 2, Math.floor(u)), t = u - k, at = (j: number) => C[mx(0, mn(C.length - 1, j))]; return [0, 1, 2].map((c) => { const [a, b, d, e] = [at(k - 1)[c], at(k)[c], at(k + 1)[c], at(k + 2)[c]]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }) as V3; });
  return carve((p) => {
    const q: V3 = [p[0], p[1], Math.abs(p[2])], b: V3 = [p[0], p[1], p[2] * 1.1]; let d = 9; for (let i = 0; i < N; i++) d = mn(d, cap(b, [S[i][0], S[i][1], 0], [S[i + 1][0], S[i + 1][1], 0], S[i][2], S[i + 1][2])); d /= 1.1;
    // The beak, set off from the round forehead, with the line of the mouth.
    d = soft(d, cap(b, [-0.085, 0.098, 0], [-0.168, 0.097, 0], 0.0235, 0.0125), 0.009); d = cut(d, cap(q, [-0.178, 0.0935, 0.009], [-0.085, 0.0895, 0.0245], 0.0016), 0.0035); d = cut(d, cap(q, [-0.085, 0.0895, 0.0245], [-0.048, 0.099, 0.0455], 0.0016, 0.001), 0.0035);
    d = cut(d, L(q[0] + 0.049, q[1] - 0.131, q[2] - 0.053) - 0.0105, 0.005); d = soft(d, L(q[0] + 0.049, q[1] - 0.131, q[2] - 0.0485) - 0.0082, 0.002);
    // On its back a fin like a sickle, two at its sides, and the flukes.
    d = soft(d, fin(q, [0.06, 0.375, 0], [-0.075, 0.395, 0], [0, 1, 0], 0.052, 0.0095, 0.062), 0.02);
    d = soft(d, fin(q, [0.045, 0.205, 0.07], [0.055, 0.285, 0.178], [0.35, 1, 0], 0.031, 0.0085, 0.045), 0.014); d = soft(d, fin(q, [-0.19, 0.726, 0.0], [-0.215, 0.738, 0.135], [-0.92, 0.38, 0], 0.036, 0.0075, 0.05), 0.014);
    // The wave, in rings that turn as they spread.
    const R = L(p[0], p[2]), a = Math.atan2(p[2], p[0]); return soft(d, ell(p, [0.0, 0.0, 0], [0.2, 0.085, 0.165]) - 0.0075 * Math.sin(R * 78 + 3 * a + 0.6 * Math.sin(a * 5)) * mn(1, R * 9), 0.022);
  }, [-0.34, 0, -0.23], [0.36, 0.84, 0.23], step);
}
const piglet = (step: number) => carve((p) => {
  const q: V3 = [p[0], p[1], Math.abs(p[2])]; let d = soft(ell(p, [-0.02, 0.24, 0], [0.19, 0.098, 0.085]), ell(p, [0.15, 0.285, 0], [0.09, 0.075, 0.07]), 0.05); d = soft(d, cap(p, [0.2, 0.28, 0], [0.275, 0.275, 0], 0.04, 0.03), 0.02); d = soft(d, cap(q, [0.13, 0.34, 0.04], [0.1, 0.39, 0.075], 0.022, 0.008), 0.015);
  for (const [a, b, c] of [[[0.12, 0.21], [0.212, 0.168], [0.188, 0.085]], [[-0.13, 0.2], [-0.19, 0.11], [-0.16, 0.02]]]) { d = soft(d, cap(q, [a[0], a[1], 0.05], [b[0], b[1], 0.05], 0.045, 0.024), 0.02); d = soft(d, cap(q, [b[0], b[1], 0.05], [c[0], c[1], 0.05], 0.022, 0.017), 0.01); } return soft(d, cap(p, [-0.2, 0.28, 0], [-0.26, 0.33, 0.02], 0.012, 0.008), 0.012);
}, [-0.32, 0, -0.14], [0.33, 0.44, 0.14], step);
/** What the volcano left of a scroll. */
const charred = (step: number) => carve((p) => { const [x, y, z] = p, a = Math.atan2(z, y), w = 0.004 * Math.sin(a * 9 + x * 14) + 0.003 * Math.sin(a * 23 + Math.sin(x * 40)) + 0.005 * Math.sin(x * 33 + a * 2), R = L(y / 0.82, z * 0.92); return mx((R - 0.052 - w - 0.004 * Math.sin(x * 21)) * 0.8, Math.abs(x) - 0.112 - 0.009 * Math.sin(a * 5 + R * 90)); }, [-0.14, -0.075, -0.085], [0.14, 0.075, 0.085], step);

/** Every bronze, in the order in which they are kept, and the scroll. The heads are there twice, the second time for whoever sees them from afar. `coarse` makes them quickly, for a test. */
export const FIGURES: Record<string, (coarse?: number) => Figure> = {
  ...Object.fromEntries([["head", 0.0034], ["far", 0.0085]].flatMap(([name, step]) => SAGES.map((_, k) => [`${name}${k}`, (c = 1) => philosopher(k, (step as number) * c)]))),
  deer0: (c = 1) => deer(false, 0.0105 * c), deer1: (c = 1) => deer(true, 0.0105 * c), dolphin: (c = 1) => dolphin(0.0058 * c), piglet: (c = 1) => piglet(0.0062 * c), charred: (c = 1) => charred(0.0028 * c),
};
/** All of them in one row of bytes: how many there are, how large each is and where it lies, then places in 16 bits, normals in 8, and corners in 16 where they can be counted so. */
export function pack(all: Figure[]): Uint8Array {
  const head = new Float32Array(1 + all.length * 8), parts: Uint8Array[] = []; head[0] = all.length;
  all.forEach(({ p, n, i }, k) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = 0; v < p.length; v++) { lo[v % 3] = mn(lo[v % 3], p[v]); hi[v % 3] = mx(hi[v % 3], p[v]); } head.set([p.length / 3, i.length, ...lo, ...hi.map((v, c) => v - lo[c])], 1 + k * 8); const q = new Uint16Array(p.length + (p.length & 1)), m = new Int8Array((p.length + 3) & ~3); for (let v = 0; v < p.length; v++) { q[v] = Math.round(((p[v] - lo[v % 3]) / (hi[v % 3] - lo[v % 3])) * 65535); m[v] = Math.round(n[v] * 127); } const c = p.length / 3 > 65535 ? i : new Uint16Array(i.length + (i.length & 1)); if (c !== i) c.set(i); parts.push(new Uint8Array(q.buffer), new Uint8Array(m.buffer), new Uint8Array(c.buffer, c.byteOffset, c.byteLength)); });
  const out = new Uint8Array(head.byteLength + parts.reduce((s, v) => s + v.length, 0)); out.set(new Uint8Array(head.buffer)); let at = head.byteLength; for (const v of parts) { out.set(v, at); at += v.length; } return out;
}
export function unpack(b: ArrayBuffer): Record<string, Figure> {
  const count = new Float32Array(b, 0, 1)[0], head = new Float32Array(b, 4, count * 8), names = Object.keys(FIGURES), out: Record<string, Figure> = {}; let at = 4 + count * 32;
  for (let k = 0; k < count; k++) { const [many, corners, x, y, z, w, h, d] = head.slice(k * 8, k * 8 + 8), lo = [x, y, z], size = [w, h, d], len = many * 3, q = new Uint16Array(b, at, len); at += (len + (len & 1)) * 2; const m = new Int8Array(b, at, len); at += (len + 3) & ~3; const small = many <= 65535, i = small ? Uint32Array.from(new Uint16Array(b, at, corners)) : new Uint32Array(b, at, corners); at += small ? (corners + (corners & 1)) * 2 : corners * 4; out[names[k]] = { p: Float32Array.from(q, (v, c) => lo[c % 3] + (v / 65535) * size[c % 3]), n: Float32Array.from(m, (v) => v / 127), i }; }
  return out;
}
