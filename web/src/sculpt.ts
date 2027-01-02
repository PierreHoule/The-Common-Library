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

/** Every bronze that is carved here, in the order in which they are kept, and the scroll. `coarse` makes them quickly, for a test. */
export const FIGURES: Record<string, (coarse?: number) => Figure> = {
  deer0: (c = 1) => deer(false, 0.0105 * c), deer1: (c = 1) => deer(true, 0.0105 * c), dolphin: (c = 1) => dolphin(0.0058 * c), piglet: (c = 1) => piglet(0.0062 * c), charred: (c = 1) => charred(0.0028 * c),
};
/** All of them in one row of bytes: how many there are, how large each is and where it lies, then places in 16 bits, normals in 8, and corners in 16 where they can be counted so. */
export function pack(all: Figure[]): Uint8Array {
  const head = new Float32Array(1 + all.length * 8), parts: Uint8Array[] = []; head[0] = all.length;
  all.forEach(({ p, n, i }, k) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let v = 0; v < p.length; v++) { lo[v % 3] = mn(lo[v % 3], p[v]); hi[v % 3] = mx(hi[v % 3], p[v]); } head.set([p.length / 3, i.length, ...lo, ...hi.map((v, c) => v - lo[c])], 1 + k * 8); const q = new Uint16Array(p.length + (p.length & 1)), m = new Int8Array((p.length + 3) & ~3); for (let v = 0; v < p.length; v++) { q[v] = Math.round(((p[v] - lo[v % 3]) / (hi[v % 3] - lo[v % 3])) * 65535); m[v] = Math.round(n[v] * 127); } const c = p.length / 3 > 65535 ? i : new Uint16Array(i.length + (i.length & 1)); if (c !== i) c.set(i); parts.push(new Uint8Array(q.buffer), new Uint8Array(m.buffer), new Uint8Array(c.buffer, c.byteOffset, c.byteLength)); });
  const out = new Uint8Array(head.byteLength + parts.reduce((s, v) => s + v.length, 0)); out.set(new Uint8Array(head.buffer)); let at = head.byteLength; for (const v of parts) { out.set(v, at); at += v.length; } return out;
}
/** The portraits in `casts.bin`, in the order in which they are kept: scans of plaster casts, see CREDITS.md. Each is there twice, the second time for whoever sees it from afar. */
export const CASTS = ["head", "far"].flatMap((n) => [0, 1, 2, 3, 4, 5].map((k) => `${n}${k}`));
export function unpack(b: ArrayBuffer, names = Object.keys(FIGURES)): Record<string, Figure> {
  const count = new Float32Array(b, 0, 1)[0], head = new Float32Array(b, 4, count * 8), out: Record<string, Figure> = {}; let at = 4 + count * 32;
  for (let k = 0; k < count; k++) { const [many, corners, x, y, z, w, h, d] = head.slice(k * 8, k * 8 + 8), lo = [x, y, z], size = [w, h, d], len = many * 3, q = new Uint16Array(b, at, len); at += (len + (len & 1)) * 2; const m = new Int8Array(b, at, len); at += (len + 3) & ~3; const small = many <= 65535, i = small ? Uint32Array.from(new Uint16Array(b, at, corners)) : new Uint32Array(b, at, corners); at += small ? (corners + (corners & 1)) * 2 : corners * 4; out[names[k]] = { p: Float32Array.from(q, (v, c) => lo[c % 3] + (v / 65535) * size[c % 3]), n: Float32Array.from(m, (v) => v / 127), i }; }
  return out;
}
