// Sculpture from soft shapes, for the bronzes of the villa. A figure is a function that says how far a place lies outside it; where
// that is nothing, there is its skin. `bake/bronzes.ts` carves them once, and `villalife.ts` puts them in their places.

import { BufferAttribute, BufferGeometry } from "three";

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

/** A philosopher, on the squared chest of a herm. The face looks to +z; the eyes are inlaid apart, between the lids. */
function philosopher({ beard = 1, bald = 0, long = 0, seed = 0, nose = 1 }, step: number) {
  // Locks: rows of commas, each row set off against the last.
  const locks = (x: number, y: number, z: number, w: number, h: number) => { const a = Math.atan2(x, z + 0.03) * 0.085, r = Math.round(y / h + 0.35 * Math.sin(a * 60 + seed)), v = y / h + 0.35 * Math.sin(a * 60 + seed) - r, u = a / w + (r % 2 ? 0.5 : 0) + 0.45 * v + 0.2 * Math.sin(r * 2.3 + seed), f = u - Math.round(u); return 1 - 1.9 * f * f * 2 - 1.5 * v * v * 2 + 0.22 * Math.cos((f + v * 0.5) * 26); };
  return carve((p) => {
    const [x, y, z] = p, X = Math.abs(x), q: V3 = [X, y, z];
    let d = soft(ell(q, [0, 0.038, -0.018], [0.076, 0.094, 0.094]), ell(q, [0, -0.032, 0.022], [0.06, 0.08, 0.066]), 0.035);
    d = soft(d, cap(q, [0, 0.026, 0.083], [0.042, 0.024, 0.066], 0.012, 0.009), 0.014); d = cut(d, ell(q, [0.03, 0.004, 0.094], [0.02, 0.0125, 0.017]), 0.012);
    d = soft(d, cap(p, [0, 0.02, 0.085], [0, -0.02, 0.097 + 0.01 * nose], 0.0092, 0.012), 0.012); d = soft(d, ell(q, [0.0115, -0.023, 0.09], [0.0085, 0.0085, 0.011]), 0.006); d = soft(d, ell(q, [0.038, -0.022, 0.058], [0.022, 0.018, 0.02]), 0.02);
    // Lids round the eye, with an opening like an almond.
    { const lid = L(X - 0.03, y - 0.004, z - 0.0745) - 0.0162, open = ell(q, [0.03, 0.0035, 0.092], [0.0125, 0.0058, 0.03]); d = soft(d, mx(lid, -open), 0.003); }
    d = soft(d, ell(q, [0, -0.047, 0.083], [0.019, 0.0055, 0.0115]), 0.004); d = soft(d, ell(q, [0, -0.0565, 0.081], [0.016, 0.006, 0.0115]), 0.004); d = soft(d, ell(q, [0.077, 0.0, -0.012], [0.011, 0.027, 0.016]), 0.006);
    if (beard) { const low = 0.05 + 0.03 * beard, body = soft(ell(q, [0, -0.07 - low * 0.62, 0.052], [0.05, low, 0.04]), ell(q, [0.05, -0.045, 0.022], [0.02, 0.055, 0.036]), 0.03) - 0.0065 * locks(x, y, z, 0.0165, 0.0225), mouth = ell(q, [0, -0.051, 0.1], [0.024, 0.0125, 0.03]); d = soft(d, mx(body, -mouth), 0.004); d = soft(d, cap(q, [0.003, -0.0385, 0.092], [0.036, -0.056, 0.074], 0.0072, 0.005) - 0.0012 * Math.sin(X * 520 + y * 300), 0.003); }
    { const top = ell(q, [0, 0.038 - 0.028 * long, -0.026], [0.084, 0.1 + 0.028 * long, 0.1]) - 0.0065 * locks(x, y + 0.6 * z, z, 0.018, 0.025), front = z - (bald ? -0.012 : 0.03) + 1.1 * mx(0, 0.085 - y) * 0.62 - (bald ? 0 : 0.55 * mx(0, y - 0.085)); d = soft(d, bald ? mx(mx(top, front), y - 0.055) : mx(top, front), 0.004); }
    d = soft(d, cap(p, [0, -0.08, -0.02], [0, -0.2, -0.028], 0.053, 0.06), 0.03);
    const chest = soft(ell(q, [0.075, -0.262, -0.02], [0.105, 0.07, 0.078]), ell(q, [0, -0.33, -0.01], [0.17, 0.125, 0.086]), 0.05), over = x * 0.6 + y + 0.232, cloth = over < 0 ? 0.004 + 0.006 * Math.sin((x * 0.6 + y) * 150 + 1.2 * Math.sin(x * 22)) * mn(1, -over * 30) : 0; d = soft(d, chest - cloth, 0.03); return mx(mx(d, X - 0.148), -0.385 - y);
  }, [-0.165, -0.4, -0.14], [0.165, 0.17, 0.15], step);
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
function dolphin(step: number) {
  const c = [[-0.05, 0.12], [0.1, 0.2], [0.16, 0.36], [0.1, 0.54], [-0.04, 0.68], [-0.2, 0.74]], R = [0.05, 0.095, 0.105, 0.085, 0.052, 0.024];
  return carve((p) => {
    const q: V3 = [p[0], p[1], Math.abs(p[2])]; let d = 9; for (let i = 0; i < 5; i++) d = soft(d, cap(p, [c[i][0], c[i][1], 0], [c[i + 1][0], c[i + 1][1], 0], R[i], R[i + 1]), 0.03);
    d = soft(d, cap(p, [-0.05, 0.12, 0], [-0.17, 0.1, 0], 0.04, 0.02), 0.025); d = soft(d, ell(q, [-0.2 - 0.75 * q[2], 0.752 + 0.2 * q[2], 0.062], [0.042, 0.016, 0.105]), 0.02); d = soft(d, ell(q, [0.07, 0.2, 0.14], [0.045, 0.017, 0.07]), 0.02); d = soft(d, ell(p, [0.26, 0.44, 0], [0.075, 0.05, 0.014]), 0.025); d = soft(d, L(q[0] + 0.01, q[1] - 0.18, q[2] - 0.065) - 0.013, 0.008);
    return soft(d, ell(p, [0.0, 0.0, 0], [0.2, 0.09, 0.16]) + 0.012 * Math.sin(p[0] * 45) * Math.cos(p[2] * 40), 0.03);
  }, [-0.42, 0, -0.24], [0.38, 0.9, 0.24], step);
}
const piglet = (step: number) => carve((p) => {
  const q: V3 = [p[0], p[1], Math.abs(p[2])]; let d = soft(ell(p, [-0.02, 0.24, 0], [0.19, 0.098, 0.085]), ell(p, [0.15, 0.285, 0], [0.09, 0.075, 0.07]), 0.05); d = soft(d, cap(p, [0.2, 0.28, 0], [0.275, 0.275, 0], 0.04, 0.03), 0.02); d = soft(d, cap(q, [0.13, 0.34, 0.04], [0.1, 0.39, 0.075], 0.022, 0.008), 0.015);
  for (const [a, b, c] of [[[0.12, 0.21], [0.212, 0.168], [0.188, 0.085]], [[-0.13, 0.2], [-0.19, 0.11], [-0.16, 0.02]]]) { d = soft(d, cap(q, [a[0], a[1], 0.05], [b[0], b[1], 0.05], 0.045, 0.024), 0.02); d = soft(d, cap(q, [b[0], b[1], 0.05], [c[0], c[1], 0.05], 0.022, 0.017), 0.01); } return soft(d, cap(p, [-0.2, 0.28, 0], [-0.26, 0.33, 0.02], 0.012, 0.008), 0.012);
}, [-0.32, 0, -0.14], [0.33, 0.44, 0.14], step);
/** What the volcano left of a scroll. */
const charred = (step: number) => carve((p) => { const [x, y, z] = p, a = Math.atan2(z, y), w = 0.004 * Math.sin(a * 9 + x * 14) + 0.003 * Math.sin(a * 23 + Math.sin(x * 40)) + 0.005 * Math.sin(x * 33 + a * 2), R = L(y / 0.82, z * 0.92); return mx((R - 0.052 - w - 0.004 * Math.sin(x * 21)) * 0.8, Math.abs(x) - 0.112 - 0.009 * Math.sin(a * 5 + R * 90)); }, [-0.14, -0.075, -0.085], [0.14, 0.075, 0.085], step);

const HEADS = [{ beard: 1.3, long: 0.6, seed: 1 }, { beard: 0.8, bald: 1, seed: 2, nose: 0.6 }, { beard: 1.6, long: 1, seed: 4, nose: 1.2 }, { beard: 0.6, seed: 6 }];
/** Every bronze, in the order in which they are kept, and the scroll. The heads are there twice, the second time for whoever sees them from afar. `coarse` makes them quickly, for a test. */
export const FIGURES: Record<string, (coarse?: number) => Figure> = {
  ...Object.fromEntries([["head", 0.0042], ["far", 0.0085]].flatMap(([name, step]) => HEADS.map((h, k) => [`${name}${k}`, (c = 1) => philosopher(h, (step as number) * c)]))),
  deer0: (c = 1) => deer(false, 0.0105 * c), deer1: (c = 1) => deer(true, 0.0105 * c), dolphin: (c = 1) => dolphin(0.008 * c), piglet: (c = 1) => piglet(0.0062 * c), charred: (c = 1) => charred(0.0028 * c),
};
/** All of them in one row of bytes: how many there are, how large each is and where it lies, then places in 16 bits, normals in 8 and corners. */
export function pack(all: Figure[]): Uint8Array {
  const head = new Float32Array(1 + all.length * 8), parts: Uint8Array[] = []; head[0] = all.length;
  all.forEach(({ p, n, i }, k) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = 0; v < p.length; v++) { lo[v % 3] = mn(lo[v % 3], p[v]); hi[v % 3] = mx(hi[v % 3], p[v]); } head.set([p.length / 3, i.length, ...lo, ...hi.map((v, c) => v - lo[c])], 1 + k * 8); const q = new Uint16Array(p.length + (p.length & 1)), m = new Int8Array((p.length + 3) & ~3); for (let v = 0; v < p.length; v++) { q[v] = Math.round(((p[v] - lo[v % 3]) / (hi[v % 3] - lo[v % 3])) * 65535); m[v] = Math.round(n[v] * 127); } parts.push(new Uint8Array(q.buffer), new Uint8Array(m.buffer), new Uint8Array(i.buffer, i.byteOffset, i.byteLength)); });
  const out = new Uint8Array(head.byteLength + parts.reduce((s, v) => s + v.length, 0)); out.set(new Uint8Array(head.buffer)); let at = head.byteLength; for (const v of parts) { out.set(v, at); at += v.length; } return out;
}
export function unpack(b: ArrayBuffer): Record<string, Figure> {
  const count = new Float32Array(b, 0, 1)[0], head = new Float32Array(b, 4, count * 8), names = Object.keys(FIGURES), out: Record<string, Figure> = {}; let at = 4 + count * 32;
  for (let k = 0; k < count; k++) { const [many, corners, x, y, z, w, h, d] = head.slice(k * 8, k * 8 + 8), lo = [x, y, z], size = [w, h, d], len = many * 3, q = new Uint16Array(b, at, len); at += (len + (len & 1)) * 2; const m = new Int8Array(b, at, len); at += (len + 3) & ~3; const i = new Uint32Array(b, at, corners); at += corners * 4; out[names[k]] = { p: Float32Array.from(q, (v, c) => lo[c % 3] + (v / 65535) * size[c % 3]), n: Float32Array.from(m, (v) => v / 127), i }; }
  return out;
}
