/**
 * Looks for surfaces that would flicker: two that lie in one plane, face the same way, overlap, and can be seen, where the numbers that set
 * one before the other (TIE in shaders.ts, `rank` in stage.ts) are nearly alike. It knows the fixed parts of the building, not what moves or
 * grows, and the Closed Stacks one piece at a time. Takes a quarter of a minute.
 *
 *   node bake/flicker.ts [how many to list] [how far apart the numbers must be]
 *
 * Most of what it lists is harmless: undersides, tops of tall furniture, and pieces of one colour that look the same whichever is in front.
 */
import { plant } from "../src/cabinet.ts"; import * as deep from "../src/deepbuild.ts"; import { buildGrounds } from "../src/grounds.ts"; import { placePortals } from "../src/portals.ts"; import { instruments } from "../src/instruments.ts"; import { furnish } from "../src/lobby.ts"; import { assemble } from "../src/machine.ts"; import { buildRoom } from "../src/room.ts"; import { buildShell, kit } from "../src/shell.ts"; import { sort } from "../src/sorting.ts"; import { insideObservatory } from "../src/observatory.ts"; import { rank } from "../src/rank.ts"; import { dwell } from "../src/villa.ts"; import { buildWings } from "../src/wings.ts";

type Kind = { p: number[]; i: number[]; d: number[] };
const list = Number(process.argv[2] ?? 40), need = Number(process.argv[3] ?? 0.05), PLANE = 0.0012, REACH = 1.2, CELL = 0.5;
const { wings, hall, winter, villa, sorting, bay, north, panels } = buildWings(), den = kit(); sort(sorting, den); furnish(hall); plant(winter, bay); dwell(villa, north, panels);
const crowned = () => { const s = buildShell(); instruments(s.crown); return s; };
const grounds_ = buildGrounds(); placePortals(grounds_);
const places: [string, object, number][] = Object.entries({ rotunda: buildRoom(), ...crowned(), grounds: grounds_, stars: insideObservatory(), wings, hall, winter, villa, sorting, den, works: assemble().still }).map(([n, k]) => [n, k, n === "stars" ? 200 : 0]);
Object.entries({ bay: deep.bay(), bridge: deep.bridge(true), ending: deep.ending(), side: deep.side(true, false), turret: deep.turret(true), tower: deep.tower(true), crossing: deep.crossing(true), car: deep.car(), vault: deep.vault(), arch: deep.arch(), pit: deep.pit() }).forEach(([n, k], i) => places.push([`stacks ${n}`, k, 300 + i * 60]));

// Every triangle, with its plane, whose it is and the number that lifts it. Glass and what shines through is left out.
const CLEAR = ["clear", "glass", "glow", "shade", "veil", "lit", "stained", "outlook", "northlook", "southlook", "still", "jet", "books", "leads", "lattice"], P: number[] = [], owner: string[] = [], lift: number[] = [];
for (const [place, k, away] of places) for (const [kind, p] of Object.entries(k) as [string, Kind][]) { if (!p.p?.length || CLEAR.includes(kind)) continue; const first = Number(rank(kind)); p.i.forEach((v, j) => { P.push(p.p[v * 3] + away, p.p[v * 3 + 1], p.p[v * 3 + 2]); if (j % 3 === 0) { const s = p.d[v * 4 + 1] * 61.7; owner.push(`${place}.${kind}`); lift.push(first + 0.8 * (s - Math.floor(s))); } }); }
const T = owner.length, N = new Float64Array(T * 3), D = new Float64Array(T), area = new Float64Array(T);
for (let t = 0; t < T; t++) { const o = t * 9, u = [0, 1, 2].map((a) => P[o + 3 + a] - P[o + a]), v = [0, 1, 2].map((a) => P[o + 6 + a] - P[o + a]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 2e-5) continue; area[t] = l / 2; n.forEach((x, a) => (N[t * 3 + a] = x / l)); D[t] = (n[0] * P[o] + n[1] * P[o + 1] + n[2] * P[o + 2]) / l; }

// Whether something stands in the way within arm's length.
const grid = new Map<string, number[]>(), at = (x: number) => Math.floor(x / CELL), key = (a: number, b: number, c: number) => `${a},${b},${c}`;
for (let t = 0; t < T; t++) { if (!area[t]) continue; const [lo, hi] = [Math.min, Math.max].map((f) => [0, 1, 2].map((a) => at(f(P[t * 9 + a], P[t * 9 + 3 + a], P[t * 9 + 6 + a])))); for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const q = key(a, b, c), l = grid.get(q); if (l) l.push(t); else grid.set(q, [t]); } }
const within = (t: number, x: number, y: number, z: number) => { for (let k = 0; k < 3; k++) { const a = t * 9 + k * 3, b = t * 9 + ((k + 1) % 3) * 3, ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], px = x - P[a], py = y - P[a + 1], pz = z - P[a + 2]; if ((ey * pz - ez * py) * N[t * 3] + (ez * px - ex * pz) * N[t * 3 + 1] + (ex * py - ey * px) * N[t * 3 + 2] < -1e-9) return false; } return true; };
function open(o: number[], d: number[]) {
  const seen = new Set<number>();
  for (let s = 0; s < REACH; s += CELL * 0.4) for (const t of grid.get(key(at(o[0] + d[0] * s), at(o[1] + d[1] * s), at(o[2] + d[2] * s))) ?? []) { if (seen.has(t)) continue; seen.add(t); const n = d[0] * N[t * 3] + d[1] * N[t * 3 + 1] + d[2] * N[t * 3 + 2]; if (Math.abs(n) < 1e-6) continue; const h = (D[t] - o[0] * N[t * 3] - o[1] * N[t * 3 + 1] - o[2] * N[t * 3 + 2]) / n; if (h > 1e-4 && h < REACH && within(t, o[0] + d[0] * h, o[1] + d[1] * h, o[2] + d[2] * h)) return false; }
  return true;
}

const planes = new Map<string, number[]>(); for (let t = 0; t < T; t++) if (area[t] > 1.5e-4) { const q = [N[t * 3] / 0.004, N[t * 3 + 1] / 0.004, N[t * 3 + 2] / 0.004, D[t] / 0.003].map(Math.round).join(","), l = planes.get(q); if (l) l.push(t); else planes.set(q, [t]); }
type V2 = number[]; const cut = (poly: V2[], a: V2, b: V2) => { const out: V2[] = [], side = (p: V2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); poly.forEach((p, i) => { const n = poly[(i + 1) % poly.length], u = side(p), v = side(n); if (u >= 0) out.push(p); if (u * v < 0) out.push([0, 1].map((k) => p[k] + ((n[k] - p[k]) * u) / (u - v))); }); return out; };
const WAYS = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]], found = new Map<string, { area: number; n: number; at: string }>(); let tied = 0;
for (const [q, own] of planes) {
  const [a, b, c, d] = q.split(",").map(Number), next = new Set(planes.get(`${a},${b},${c},${d + 1}`) ?? []), n = [0, 1, 2].map((k) => N[own[0] * 3 + k]), x = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0], k0 = x[0] * n[0] + x[1] * n[1] + x[2] * n[2], ul = Math.hypot(...x.map((v, k) => v - n[k] * k0)), u = x.map((v, k) => (v - n[k] * k0) / ul), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const flat = [...own, ...next].map((t) => { const p = [0, 3, 6].map((e) => [u, w].map((s) => P[t * 9 + e] * s[0] + P[t * 9 + e + 1] * s[1] + P[t * 9 + e + 2] * s[2])), xs = p.map((v) => v[0]), ys = p.map((v) => v[1]); return { t, p, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }).sort((e, f) => e.x0 - f.x0);
  for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length && flat[j].x0 < flat[i].x1 - 0.004; j++) {
    const e = flat[i], f = flat[j]; if (f.y0 > e.y1 - 0.004 || f.y1 < e.y0 + 0.004 || Math.abs(lift[e.t] - lift[f.t]) >= need || Math.abs(D[e.t] - D[f.t]) > PLANE || (next.has(e.t) && next.has(f.t)) || N[e.t * 3] * N[f.t * 3] + N[e.t * 3 + 1] * N[f.t * 3 + 1] + N[e.t * 3 + 2] * N[f.t * 3 + 2] < 0.99999) continue;
    let poly = e.p; for (let k = 0; k < 3 && poly.length > 2; k++) poly = cut(poly, f.p[k], f.p[(k + 1) % 3]); if (poly.length < 3) continue; let size = 0; poly.forEach((p, k) => { const v = poly[(k + 1) % poly.length]; size += (p[0] * v[1] - v[0] * p[1]) / 2; }); if (size < 4e-4 || (lift[e.t] === lift[f.t] && owner[e.t] === owner[f.t])) continue;
    const [cx, cy] = [0, 1].map((k) => poly.reduce((s, p) => s + p[k], 0) / poly.length), h = Math.max(D[e.t], D[f.t]) + 0.004, o = [0, 1, 2].map((k) => u[k] * cx + w[k] * cy + n[k] * h); if (WAYS.filter(([s, r]) => { const v = [0, 1, 2].map((k) => n[k] + u[k] * s + w[k] * r), l = Math.hypot(...v); return open(o, v.map((m) => m / l)); }).length < 2) continue;
    tied++; const id = `${[owner[e.t], owner[f.t]].sort().join(" + ")}, ${n[1] > 0.9 ? "up" : n[1] < -0.9 ? "down" : "sideways"}, at height ${o[1].toFixed(1)}`, g = found.get(id); if (g) { g.area += size; g.n++; } else found.set(id, { area: size, n: 1, at: o.map((v) => v.toFixed(2)).join(" ") });
  }
}
console.log(`${T} triangles; ${tied} overlaps to look at, of ${found.size} kinds`); for (const [id, g] of [...found].sort((a, b) => b[1].area - a[1].area).slice(0, list)) console.log(`${(g.area * 1e4).toFixed(0).padStart(7)} cm2 in ${g.n}: ${id}, e.g. ${g.at}`);
