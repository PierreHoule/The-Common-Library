// How trees grow: branches towards points scattered through the masses of the crown (space colonisation), as thick as what they
// carry asks for, with sprays of leaves on everything thin. Plain arithmetic, so that it can be tried without a room.

import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { dice } from "./build.ts";
import type { Kind } from "./ring.ts";

type V3 = [number, number, number];
const TAU = Math.PI * 2, UPWARDS = new Vector3(0, 1, 0);

interface Lobe { x: number; y: number; z: number; a: number; b: number }
export interface Habit { h: number; base: number; lobes(r: () => number): Lobe[]; points: number; twig: number; card: number; dense: number; droop: number; stems: number; bark: number[]; leaf: number[]; through: number[]; gloss: number; lean: number; flat?: boolean; hang?: boolean; fine?: number }
const ball = (x: number, y: number, z: number, a: number, b = a): Lobe => ({ x, y, z, a, b });
/** Masses round an axis: how many, how far out, how high and how large, all as parts of the tree's height. */
const masses = (r: () => number, h: number, rows: [n: number, out: number, y: number, a: number, b?: number][]) => rows.flatMap(([n, out, y, a, b]) => { const t = r() * TAU; return Array.from({ length: n }, (_, k) => { const g = t + ((k + (r() - 0.5) * 0.6) / n) * TAU, d = out * (0.82 + 0.36 * r()), s = 0.84 + 0.32 * r(); return ball(Math.cos(g) * d * h, (y + (r() - 0.5) * 0.07) * h, Math.sin(g) * d * h, a * s * h, (b ?? a * 0.8) * s * h); }); });
export const HABITS: Record<Exclude<Kind, "copper">, Habit> = {
  oak: { h: 16, base: 0.2, points: 1500, twig: 0.0016, card: 0.088, dense: 1.35, droop: 0.05, stems: 1, lean: 0.06, gloss: 0.5, bark: [0.115, 0.095, 0.07], leaf: [0.052, 0.092, 0.03], through: [0.075, 0.14, 0.02], lobes: (r) => masses(r, 16, [[1, 0, 0.62, 0.2], [6, 0.31, 0.45, 0.15], [5, 0.24, 0.64, 0.16], [3, 0.1, 0.84, 0.15], [4, 0.36, 0.36, 0.1]]) },
  beech: { h: 18, base: 0.1, points: 1500, twig: 0.0014, card: 0.078, dense: 1.4, droop: 0.12, stems: 1, lean: 0.03, gloss: 0.8, bark: [0.2, 0.2, 0.18], leaf: [0.05, 0.1, 0.031], through: [0.075, 0.15, 0.022], lobes: (r) => masses(r, 18, [[1, 0, 0.55, 0.2, 0.25], [6, 0.23, 0.27, 0.14], [6, 0.24, 0.46, 0.15], [5, 0.17, 0.66, 0.14], [3, 0.07, 0.85, 0.13]]) },
  lime: { h: 19, base: 0.09, points: 1400, twig: 0.0014, card: 0.078, dense: 1.4, droop: 0.22, stems: 1, lean: 0.03, gloss: 0.4, bark: [0.13, 0.115, 0.09], leaf: [0.06, 0.11, 0.035], through: [0.085, 0.15, 0.026], lobes: (r) => masses(r, 19, [[1, 0, 0.5, 0.17, 0.3], [6, 0.19, 0.2, 0.12], [6, 0.21, 0.38, 0.13], [5, 0.17, 0.57, 0.125], [4, 0.1, 0.75, 0.11], [1, 0, 0.9, 0.1]]) },
  birch: { h: 12, fine: 2.75, base: 0.22, points: 700, twig: 0.0012, card: 0.105, dense: 1.1, droop: 0.55, stems: 1, lean: 0.08, gloss: 0.4, bark: [0.4, 0.385, 0.34], leaf: [0.078, 0.12, 0.028], through: [0.18, 0.23, 0.03], lobes: (r) => masses(r, 12, [[3, 0.12, 0.38, 0.11, 0.13], [3, 0.12, 0.56, 0.11, 0.13], [2, 0.07, 0.74, 0.1, 0.12], [1, 0, 0.88, 0.07, 0.1]]) },
  cedar: { h: 16, base: 0.13, points: 1500, twig: 0.0019, card: 0.115, dense: 1.7, droop: -0.02, stems: 3, lean: 0.12, gloss: 0.15, flat: true, bark: [0.12, 0.1, 0.08], leaf: [0.032, 0.052, 0.027], through: [0.02, 0.04, 0.02], lobes: (r) => Array.from({ length: 15 }, (_, k) => { const t = k / 14, a = k * 2.4 + r() * 0.7, d = (0.36 - 0.2 * t * t) * (0.7 + 0.5 * r()) * (k > 12 ? 0.25 : 1); return ball(Math.cos(a) * d * 16, (0.24 + 0.72 * t) * 16, Math.sin(a) * d * 16, (0.27 - 0.09 * t) * (0.8 + 0.4 * r()) * 16, 0.024 * 16); }) },
  willow: { h: 10.5, base: 0.2, points: 560, twig: 0.0026, card: 0.2, dense: 1, droop: 0, stems: 1, lean: 0.2, gloss: 0.2, hang: true, bark: [0.075, 0.062, 0.045], leaf: [0.082, 0.128, 0.046], through: [0.115, 0.175, 0.04], lobes: (r) => masses(r, 10.5, [[1, 0.05, 0.87, 0.11, 0.07], [3, 0.16, 0.76, 0.11, 0.07], [5, 0.26, 0.62, 0.115, 0.07], [6, 0.37, 0.47, 0.11, 0.065], [4, 0.44, 0.34, 0.09, 0.05], [3, 0.2, 0.42, 0.1, 0.07]]) },
  shrub: { h: 2.6, base: 0.02, points: 420, twig: 0.0034, card: 0.24, dense: 1.6, droop: 0, stems: 4, lean: 0.4, gloss: 1.2, bark: [0.09, 0.07, 0.05], leaf: [0.026, 0.055, 0.016], through: [0.04, 0.07, 0.01], lobes: (r) => masses(r, 2.6, [[1, 0, 0.42, 0.36, 0.34], [5, 0.4, 0.3, 0.27, 0.26], [3, 0.2, 0.62, 0.27, 0.25]]) },
};

export interface Grown { wood: Bark; cards: { at: Vector3; way: Vector3; centre: Vector3; ao: number; v: number; low: number }[] }
export interface Bark { chains: { p: Vector3[]; r: number[] }[] }
/** Grow one tree. */
export function grow(q: Habit, seed: number): Grown {
  const r = dice(seed), H = q.h, lobes = q.lobes(r), N = Math.round(q.points * 2.4), step = H * (q.h < 4 ? 0.042 : 0.0185), kill = step * 1.75, px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), of = new Int16Array(N), size = lobes.map((l) => l.a * l.a * l.b), total = size.reduce((a, b) => a + b, 0);
  for (let k = 0; k < N; k++) { let v = r() * total, j = 0; while (j < lobes.length - 1 && (v -= size[j]) > 0) j++; const l = lobes[j], c = 1 - 2 * r(), s = Math.sqrt(1 - c * c), g = r() * TAU, d = (0.35 + 0.65 * r()) ** 0.55; px[k] = l.x + Math.cos(g) * s * l.a * d; py[k] = Math.max(q.base * H * 0.9, l.y + c * l.b * d); pz[k] = l.z + Math.sin(g) * s * l.a * d; of[k] = j; }
  // The trunk, or several.
  const nodes: Vector3[] = [new Vector3()], parent = [-1], crownFoot = Math.min(...lobes.map((l) => l.y)) * 0.82; let ends: number[] = [];
  const reach = (from: number, to: Vector3) => { let at = from; const a = nodes[from], n = Math.max(2, Math.ceil(a.distanceTo(to) / step)), bend = new Vector3((r() - 0.5) * q.lean * H * 0.35, 0, (r() - 0.5) * q.lean * H * 0.35); for (let k = 1; k <= n; k++) { const t = k / n; nodes.push(a.clone().lerp(to, t).addScaledVector(bend, Math.sin(t * Math.PI))); parent.push(at); at = nodes.length - 1; } return at; };
  if (q.stems === 1) { const lead = new Vector3((r() - 0.5) * q.lean * H, H * 0.68, (r() - 0.5) * q.lean * H); ends.push(reach(reach(0, lead.clone().multiplyScalar(Math.max(0.2, crownFoot / lead.y))), lead)); }
  else { const fork = H < 4 ? 0 : reach(0, new Vector3((r() - 0.5) * 0.4, H * 0.11, (r() - 0.5) * 0.4)); for (let k = 0; k < q.stems; k++) { const a = (k / q.stems) * TAU + r(), d = q.lean * H * (k || H < 4 ? 1 : 0.2); ends.push(reach(fork, new Vector3(Math.cos(a) * d, H * (H < 4 ? 0.5 : 0.86 - k * 0.13), Math.sin(a) * d))); } }
  const near = new Int32Array(N).fill(0), far = new Float32Array(N).fill(1e9), alive = new Uint8Array(N).fill(1), meet = (n: number) => { const v = nodes[n]; for (let k = 0; k < N; k++) if (alive[k]) { const x = px[k] - v.x, y = py[k] - v.y, z = pz[k] - v.z, d = x * x + y * y + z * z; if (d < far[k]) { far[k] = d; near[k] = n; if (d < kill * kill) alive[k] = 0; } } };
  for (let n = 0; n < nodes.length; n++) if (nodes[n].y > crownFoot * 0.8) meet(n); const pull = new Map<number, Vector3>(), served = new Int16Array(9000).fill(-1);
  for (let round = 0; round < 160; round++) {
    pull.clear(); let any = false; for (let k = 0; k < N; k++) if (alive[k]) { any = true; const n = near[k], v = nodes[n], w = 1 / Math.sqrt(far[k]); let s = pull.get(n); if (!s) pull.set(n, (s = new Vector3())); s.x += (px[k] - v.x) * w; s.y += (py[k] - v.y) * w; s.z += (pz[k] - v.z) * w; }
    if (!any) break; const first = nodes.length;
    for (const [n, d] of pull) { const back = parent[n] >= 0 ? nodes[n].clone().sub(nodes[parent[n]]).normalize() : new Vector3(0, 1, 0); d.normalize().addScaledVector(back, 0.35); d.x += (r() - 0.5) * 0.3; d.y += (r() - 0.5) * 0.3; d.z += (r() - 0.5) * 0.3; d.normalize(); nodes.push(nodes[n].clone().addScaledVector(d, step)); parent.push(n); } for (let n = first; n < nodes.length; n++) meet(n); if (nodes.length > 8000) break;
  }
  // Every branch is as thick as what it carries asks for.
  const n = nodes.length, kids: number[][] = Array.from({ length: n }, () => []), thick = new Float32Array(n), e = q.fine ?? 2.35; for (let k = 1; k < n; k++) kids[parent[k]].push(k); for (let k = n - 1; k >= 0; k--) { const s = kids[k].reduce((a, c) => a + thick[c] ** e, 0); thick[k] = s ? s ** (1 / e) : q.twig * H; } void ends; ends = [];
  const chains: Bark["chains"] = [], start: number[] = [0]; while (start.length) { let k = start.pop()!; const p: Vector3[] = [], t: number[] = []; if (parent[k] >= 0) { p.push(nodes[parent[k]]); t.push(Math.min(thick[parent[k]], thick[k] * 1.25)); } for (;;) { p.push(nodes[k]); t.push(thick[k] * (nodes[k].y < 1.2 && H > 4 ? 1 + 0.75 * Math.exp(-nodes[k].y * 3.2) : 1)); const c = kids[k]; if (!c.length) break; c.sort((a, b) => thick[b] - thick[a]); for (let j = 1; j < c.length; j++) start.push(c[j]); k = c[0]; } chains.push({ p, r: t }); }
  // Leaves on everything thin.
  for (let k = 0; k < N; k++) served[near[k]] = of[k]; const cards: Grown["cards"] = [], middle = new Vector3(0, H * 0.45, 0), deep = (v: Vector3) => { let m = 9; for (const l of lobes) m = Math.min(m, Math.hypot((v.x - l.x) / l.a, (v.y - l.y) / l.b, (v.z - l.z) / l.a)); return m; };
  for (let k = 1; k < n; k++) if (thick[k] < q.twig * H * 2.1 && nodes[k].y > q.base * H * 0.8) { const v = nodes[k], at = Math.min(1.1, deep(v)), more = q.dense * (0.35 + 0.65 * at); for (let j = 0; j < more; j++) { if (j + 1 > more && r() > more - j) continue; let l = served[k]; if (l < 0) { let m = 1e9; lobes.forEach((c, i) => { const d = Math.hypot(v.x - c.x, v.y - c.y, v.z - c.z) / c.a; if (d < m) { m = d; l = i; } }); } const c = lobes[l], centre = new Vector3(c.x, c.y - (q.flat ? c.a * 0.8 : c.b * 0.35), c.z).lerp(middle, q.flat ? 0 : 0.25), way = nodes[k].clone().sub(nodes[parent[k]]).normalize(); cards.push({ at: v.clone(), way, centre, ao: Math.min(1, 0.2 + 0.85 * at ** 2.2) * (0.72 + 0.28 * Math.min(1, Math.max(0, (v.y - c.y) / c.b * 0.5 + 0.6))), v: r(), low: v.y / H }); } }
  return { wood: { chains }, cards };
}
/** Bark round the branches that are thick enough to be seen. */
export function wood(g: Grown, least: number, sides: number) {
  const p: number[] = [], nn: number[] = [], u: number[] = [], d: number[] = [], index: number[] = [], dir = new Vector3(), side = new Vector3(), up = new Vector3(), v = new Vector3();
  for (const c of g.wood.chains) {
    let last = c.p.length - 1; while (last > 0 && c.r[last] < least) last--; if (last < 1) continue; const m = Math.max(3, Math.min(sides, Math.round(3 + c.r[0] * 26))), first = p.length / 3; let run = 0; side.set(1, 0, 0);
    for (let k = 0; k <= last; k++) { dir.copy(c.p[Math.min(last, k + 1)]).sub(c.p[Math.max(0, k - 1)]).normalize(); side.addScaledVector(dir, -side.dot(dir)); if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(dir, -dir.z); side.normalize(); up.crossVectors(dir, side); if (k) run += c.p[k].distanceTo(c.p[k - 1]); const root = c === g.wood.chains[0] && c.p[k].y < 1 ? 1 : 0; for (let s = 0; s <= m; s++) { const a = (s / m) * TAU, R = c.r[k] * (1 + root * 0.16 * Math.sin(a * 5) * Math.exp(-c.p[k].y * 3)); v.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); p.push(c.p[k].x + v.x * R, c.p[k].y + v.y * R, c.p[k].z + v.z * R); nn.push(v.x, v.y, v.z); u.push(run, a * Math.max(0.03, c.r[0]) * 1.0); d.push(1, 0.5, Math.min(1, 0.02 / c.r[k]), 1); } }
    for (let k = 0; k < last; k++) for (let s = 0; s < m; s++) { const o = first + k * (m + 1) + s, w = o + m + 1; index.push(o, o + 1, w, o + 1, w + 1, w); }
  }
  return shape(p, nn, u, d, index);
}
export function shape(p: number[], n: number[], u: number[], d: number[], index: number[]) { const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(u), 2)); g.setAttribute("data", new BufferAttribute(new Float32Array(d), 4)); g.setIndex(index); return g; }
/** The sprays. `share`: how many of them, `big`: and how much larger they are for it. */
export function foliage(q: Habit, g: Grown, share: number, big: number, seed: number) {
  const r = dice(seed), p: number[] = [], nn: number[] = [], u: number[] = [], d: number[] = [], index: number[] = [], up = new Vector3(), side = new Vector3(), n = new Vector3(), out = new Vector3(), v = new Vector3(), H = q.h;
  const quad = (at: Vector3, along: Vector3, across: Vector3, l: number, w: number, normal: Vector3, ao: number, seed_: number, sway: number, uv: [number, number, number, number], hang = 0) => { const o = p.length / 3; for (const [a, b] of [[0, -0.5], [0, 0.5], [1, 0.5], [1, -0.5]]) { v.copy(at).addScaledVector(along, a * l).addScaledVector(across, b * w); p.push(v.x, v.y, v.z); nn.push(normal.x, normal.y, normal.z); u.push(uv[0] + (b + 0.5) * (uv[2] - uv[0]), uv[1] + a * (uv[3] - uv[1])); d.push(ao, seed_, sway * (hang ? 0.35 + a * 1.5 : 1), 0); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const c of g.cards) {
    if (r() > (q.h < 4 ? Math.min(1, share * 1.4) : q.hang ? 1 : share)) continue; out.copy(c.at).sub(c.centre).normalize(); const s = q.card * H * big * (0.8 + 0.45 * r());
    if (q.hang) { // Whips: thin and many. Each springs up and outwards, bends over, and hangs straight down, so that every bough is a fountain of them.
      const many = big > 1 ? 2 : 7, wide = big > 1 ? 0.4 : 0.19; out.y = 0; out.normalize();
      for (let e = 0; e < many; e++) {
        const y = c.at.y, low = y < H * 0.47, room = y - 0.12 - r() * r() * 2.1, l = Math.min(room, low ? H * (0.24 + 0.24 * r()) : H * (0.09 + 0.21 * r() * r() + 0.06 * r())); if (l < 0.45) continue;
        up.copy(out).applyAxisAngle(UPWARDS, (r() - 0.5) * 2.7); side.set(-up.z, 0, up.x).applyAxisAngle(UPWARDS, (r() - 0.5) * 2.2); const rise = 0.35 + 0.75 * r(), bend = 0.2 + 0.26 * r(), drift = (r() - 0.5) * 0.12, o = p.length / 3, first = big > 1 ? Math.floor(r() * 3) / 4 : Math.floor(r() * 4) / 4, across = big > 1 ? 0.5 : 0.25, flip = r() < 0.5, dim = 0.82 + 0.18 * r(), hue = r(), stops = big > 1 ? [0, 0.3, 0.75, 0.75 + (l - 0.75) * 0.5, l] : [0, 0.14, 0.32, 0.6, 1.0, 1.0 + (l - 1) * 0.5, l];
        v.copy(c.at); v.x += (r() - 0.5) * 0.3; v.y += (r() - 0.5) * 0.3; v.z += (r() - 0.5) * 0.3; let gone = 0, k = 0;
        for (const stop of stops) {
          const to = Math.min(l, Math.max(gone, stop)), n_ = Math.max(1, Math.ceil((to - gone) / 0.08)), d_ = (to - gone) / n_; if (to > gone) for (let i = 0; i < n_; i++) { const a = -1.55 + (rise + 1.55) * Math.exp(-(gone + d_ / 2) / bend); v.addScaledVector(up, Math.cos(a) * d_).addScaledVector(side, drift * d_); v.y += Math.sin(a) * d_; gone += d_; }
          const t = gone / l, w = wide * (0.55 + 0.45 * Math.min(1, gone / 0.5)), top = Math.min(1, l / 3.2) * (1 - t); n.copy(out).multiplyScalar(0.55).addScaledVector(up, 0.45); n.y = 0.15 + 1.1 * Math.exp(-gone / 0.55); n.normalize();
          for (const h of [-0.5, 0.5]) { p.push(v.x + side.x * h * w, v.y, v.z + side.z * h * w); nn.push(n.x, n.y, n.z); u.push(first + (flip ? 0.5 - h : h + 0.5) * across, top); d.push(Math.min(1, c.ao * dim * (1.12 - 0.42 * Math.min(1, gone / 1.8))), hue, 0.4 + 0.5 * Math.min(3, gone), 0); } if (k) index.push(o + k * 2 - 2, o + k * 2 - 1, o + k * 2 + 1, o + k * 2 - 2, o + k * 2 + 1, o + k * 2); k++;
        }
      }
      continue; }
    if (q.flat) { up.copy(out).setY(0.02 + (r() - 0.5) * 0.14).normalize(); side.set(-up.z, (r() - 0.5) * 0.3, up.x).normalize(); up.applyAxisAngle(new Vector3(0, 1, 0), (r() - 0.5) * 2.4); side.set(-up.z, (r() - 0.5) * 0.35, up.x).normalize(); n.set(out.x * 0.35, 1, out.z * 0.35).normalize(); quad(c.at.clone().addScaledVector(up, -s * 0.35), up.clone(), side.clone(), s * 1.15, s * 1.1, n.clone(), c.ao, c.v, 0.5, [0, 0, 1, 1]); continue; }
    up.copy(c.way).lerp(out, 0.55); up.y -= q.droop; up.x += (r() - 0.5) * 0.7; up.y += (r() - 0.5) * 0.6; up.z += (r() - 0.5) * 0.7; up.normalize(); side.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(up).normalize(); n.copy(out).lerp(new Vector3(0, 1, 0), 0.18).normalize(); const rose = q.h < 4, bloom = rose && c.ao > 0.72 && r() < 0.8;
    if (rose) { side.crossVectors(out, new Vector3(r() - 0.5, 1, r() - 0.5)).normalize(); up.crossVectors(side, out).normalize().addScaledVector(out, 0.25 * (r() - 0.3)).normalize(); v.copy(c.at).addScaledVector(out, 0.02).addScaledVector(up, -s / 2); quad(v.clone(), up.clone(), side.clone(), s, s, n.clone(), c.ao, c.v, 0.6, [0, 0, 0.5, 1]);
      // A head of flowers is a dome of them: one patch on top, and more leaning away all round.
      if (bloom) { const k = (s / big) * (0.17 + 0.09 * r()) * (big > 1 ? 1.15 : 1), many = big > 1 ? 3 : 5, mid = c.at.clone().addScaledVector(out, 0.13), first = d.length, turn = r() * 6.28;
        for (let j = 0; j <= many; j++) { const a = turn + (j / many) * 6.2832, lean = j < many ? 0.95 : 0, N = out.clone().multiplyScalar(Math.cos(lean)).addScaledVector(up, Math.sin(lean) * Math.sin(a)).addScaledVector(side, Math.sin(lean) * Math.cos(a)).normalize(), X = new Vector3().crossVectors(N, new Vector3(0.3, 0.9, 0.2)).normalize(), Y = new Vector3().crossVectors(X, N), w = k * (j < many ? 0.78 : 0.85); quad(mid.clone().addScaledVector(N, k * 0.34).addScaledVector(Y, -w / 2), Y, X, w, w, N.clone().lerp(n, 0.35).normalize(), c.ao * (j < many ? 0.86 : 1), c.v, 0.6, [0.5, 0, 1, 1]); }
        for (let e = first + 3; e < d.length; e += 4) d[e] = 1; }
      continue; }
    quad(c.at.clone().addScaledVector(up, -s * 0.12), up.clone(), side.clone(), s, s * 0.95, n.clone(), c.ao, c.v, 1, [0, 0, 1, 1]);
  }
  return shape(p, nn, u, d, index);
}
