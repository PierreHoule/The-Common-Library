// The stone overhead in the lobby: a vault for every bay between its piers, where two pointed tunnels cross, with ribs along the
// edges, the groins and the ridges. Pure geometry; it also says how high the vault is at a place.

import { Matrix4, Vector3 } from "three";
import { Part, type Finish } from "./build.ts";
import { inLobby, LOBBY, OUT, PARTY, ROOFLIGHTS, swing, THICK, TURRET, inTurret, wallsAt } from "./ring.ts";
import type { Kit, V2, V3 } from "./shell.ts";

const PI = Math.PI, D = PI / 180, I = new Matrix4(), { spring: LOW, crown: TOP, spokes, rows } = LOBBY;
/** The webs begin this far from the middle of a pier. The ribs along the edges of a bay cover what is left between. */
const GAP = 0.13;
/** How far round the eyes in the crown reach, as a part of their bay. */
const EYE = 0.52;
/** The curve of a pointed arch, from 1 in the middle to 0 where it springs. It is drawn out as wide as its bay. */
export const arc = (u: number) => Math.sqrt(Math.max(0, 4 - (1 + Math.min(1, Math.abs(u))) ** 2)) / Math.sqrt(3);
/** Places along such an arch that lie evenly on its curve, from -1 to 1. */
const even = (n: number) => Array.from({ length: 2 * n + 1 }, (_, k) => { const c = 2 * Math.cos(((k <= n ? k : 2 * n - k) / n) * (PI / 3)) - 1; return k < n ? -c : k > n ? c : 0; });

/** Where the walls of the wing stop the vaults on either side. */
const end = (r: number) => PI / 4 - Math.asin((PARTY.thick + 0.004) / r);
interface Bay { from: (r: number) => number; to: (r: number) => number; r0: number; r1: number; kind: "outer" | "nave" | "inner"; mid: number; eye: boolean; wide: boolean }
const edges = [-1, ...spokes, 1].map((t) => (Math.abs(t) === 1 ? (r: number) => t * end(r) : () => t));
export const BAYS_OVER: Bay[] = [[13.41, rows[0], "inner"], [rows[0], rows[1], "nave"], [rows[1], 25.37, "outer"]].flatMap(([r0, r1, kind]) => edges.slice(1).map((to, k): Bay => {
  const from = edges[k], mid = (from(19) + to(19)) / 2; return { from, to, r0: r0 as number, r1: r1 as number, kind: kind as Bay["kind"], mid, eye: kind === "nave" && ROOFLIGHTS.angles.some((a) => Math.abs(a - mid) < 0.01), wide: k === 4 };
}));
/** A place on the web of a bay: `u` round the house and `v` outwards, each from -1 to 1 between the ribs. */
function over(b: Bay, u: number, v: number, into = new Vector3()) {
  const half = (b.r1 - b.r0) / 2, r = (b.r0 + b.r1) / 2 + v * (half - GAP), a = b.from(r), c = b.to(r), [x, z] = inLobby((a + c) / 2 + u * ((c - a) / 2 - GAP / r), r);
  return into.set(x, LOW + (TOP - LOW) * Math.max(arc(u), arc(v)), z);
}
/** How high the vault is over a place in the lobby. */
export function vaultAt(x: number, z: number) {
  const r = Math.min(25.36, Math.max(13.42, Math.hypot(x, z))), t = swing(Math.atan2(z, x) - PI), b = BAYS_OVER.find((q) => r <= q.r1 && r >= q.r0 && t >= q.from(r) && t <= q.to(r)); if (!b) return LOW;
  const half = (b.r1 - b.r0) / 2, a = b.from(r), c = b.to(r), u = (t - (a + c) / 2) / Math.max(1e-3, (c - a) / 2 - GAP / r), v = (r - (b.r0 + b.r1) / 2) / (half - GAP);
  return LOW + (TOP - LOW) * Math.max(arc(u), arc(v));
}

/** A moulding carried along a line in space. Its profile is given as (to the side, into the room), from left to right; `side` is level and square to the line. Finish.extra[1], how dark it is, may differ along the line. */
export function sweep(P: Part, path: Vector3[], side: (k: number) => Vector3, profile: V2[], f: Finish, dark: (k: number) => number = () => 0, closed = false, down?: Vector3) {
  const n = path.length, T = path.map((_, k) => new Vector3().subVectors(path[closed ? (k + 1) % n : Math.min(n - 1, k + 1)], path[closed ? (k - 1 + n) % n : Math.max(0, k - 1)]).normalize()), S = path.map((_, k) => side(k).clone());
  let N = path.map((_, k) => new Vector3().crossVectors(T[k], S[k]).normalize()); const middle = N[n >> 1], wrong = down ? N[0].dot(down) < 0 : middle.y > 0; if (wrong) N = N.map((v) => v.negate());
  const seg = profile.slice(1).map((q, k): V2 => { const p = profile[k], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  const soft = (a: V2, b: V2 | undefined): V2 => { if (!b || a[0] * b[0] + a[1] * b[1] < 0.55) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  const at = new Vector3(), m = new Vector3(), e1 = new Vector3(), e2 = new Vector3(); let across = 0;
  seg.forEach((s, j) => {
    const p = profile[j], q = profile[j + 1], long = Math.hypot(q[0] - p[0], q[1] - p[1]), na = soft(s, seg[j - 1]), nb = soft(s, seg[j + 1]), first = P.p.length / 3; let run = 0;
    for (let k = 0; k < n + (closed ? 1 : 0); k++) {
      const i = k % n; if (k) run += path[i].distanceTo(path[k - 1]);
      for (const [c, w, v] of [[p, na, across], [q, nb, across + long]] as [V2, V2, number][]) { at.copy(path[i]).addScaledVector(S[i], c[0]).addScaledVector(N[i], c[1]); m.set(0, 0, 0).addScaledVector(S[i], w[0]).addScaledVector(N[i], w[1]).normalize(); P.vertex([at.x, at.y, at.z], [m.x, m.y, m.z], [run, v], f, [f.extra?.[0] ?? 0, dark(i)]); }
    }
    across += long;
    for (let k = 0; k < (closed ? n : n - 1); k++) { const o = first + k * 2, g = (i: number) => at.fromArray(P.p, i * 3); const a = g(o).clone(); e1.copy(g(o + 1)).sub(a); e2.copy(g(o + 3)).sub(a); if (e2.lengthSq() < 1e-10) continue; m.fromArray(P.n, o * 3); if (e1.cross(e2).dot(m) > 0) P.i.push(o, o + 1, o + 3, o, o + 3, o + 2); else P.i.push(o, o + 3, o + 1, o, o + 2, o + 3); }
  });
}
/** Half round, for the rolls of a moulding. */
const roll = (r: number, y: number, n = 6): V2[] => Array.from({ length: n + 1 }, (_, k) => { const a = PI - (k / n) * PI; return [Math.cos(a) * r, y + Math.sin(a) * r]; });
/** The ribs: the broad arches between the piers, those on the groins, and the slighter ones along the ridges and up to them. */
const BROAD: V2[] = [[-0.145, -0.05], [-0.145, 0.045], [-0.115, 0.075], [-0.098, 0.075], [-0.098, 0.1], ...roll(0.058, 0.142).map(([x, y]): V2 => [x, y]), [0.098, 0.1], [0.098, 0.075], [0.115, 0.075], [0.145, 0.045], [0.145, -0.05]];
const GROIN: V2[] = [[-0.075, -0.05], [-0.075, 0.03], [-0.052, 0.062], [-0.036, 0.07], ...roll(0.036, 0.098, 5), [0.036, 0.07], [0.052, 0.062], [0.075, 0.03], [0.075, -0.05]];
const SLIGHT: V2[] = [[-0.055, -0.04], [-0.055, 0.022], [-0.03, 0.05], ...roll(0.026, 0.066, 5), [0.03, 0.05], [0.055, 0.022], [0.055, -0.04]];

/** Level and square to a line, taken from where it goes as a whole, or from where it goes just here. */
const square = (path: Vector3[]) => { const all = new Vector3().subVectors(path[path.length - 1], path[0]).setY(0).normalize(), out = path.map((_, k) => { const d = new Vector3().subVectors(path[Math.min(path.length - 1, k + 1)], path[Math.max(0, k - 1)]).setY(0); if (d.length() < 0.004) d.copy(all); d.normalize(); if (d.dot(all) < 0.5) d.copy(all); return new Vector3(-d.z, 0, d.x); }); return (k: number) => out[k]; };
/** Low down, where the ribs of a pier part, it is darker. */
const gloom = (y: number) => 0.42 * (1 - Math.min(1, Math.max(0, (y - LOW - 0.1) / 1.5))) ** 1.5;
/** Nothing of the hall lies within a turret, whose walls are thinner than a rib is long. */
const inside = (p: Vector3) => inTurret(p.x, p.z).r < TURRET.outer + 0.03;

export function vaults(L: Kit, r: () => number) {
  const G = L.grey, rib = (path: Vector3[], profile: V2[], own?: Vector3) => { const cut = path.findIndex((p) => inside(p)), p = cut < 0 ? path : path.slice(0, cut); if (p.length < 2) return; const s = own ? () => own : square(p); sweep(G, p, s, profile, { seed: r(), extra: [2, 0] }, (k) => gloom(p[k].y)); };
  const boss = (x: number, y: number, z: number, k: number) => {
    const m = new Matrix4().makeTranslation(x, y, z), f: Finish = { seed: r(), extra: [1, 0.05] }; G.lathe(([[0, -0.235], [0.045, -0.232], [0.075, -0.2], [0.062, -0.182], [0.13, -0.176], [0.158, -0.15], [0.158, -0.115], [0.135, -0.1], [0.135, 0.02]] as V2[]).map(([a, b]): V2 => [a * k, b * k]), 24, m, f);
    // Eight leaves round it.
    for (let j = 0; j < 8; j++) { const a = (j / 8) * PI * 2, q = m.clone().multiply(new Matrix4().makeRotationY(a)).multiply(new Matrix4().makeTranslation(0.115 * k, -0.185 * k, 0)).multiply(new Matrix4().makeScale(1.35, 0.55, 0.85)); G.lathe(([[0, -0.04], [0.026, -0.03], [0.037, 0], [0.026, 0.03], [0, 0.04]] as V2[]).map(([c, d]): V2 => [c * k, d * k]), 8, q, f); }
  };
  for (const b of BAYS_OVER) web(L, b, r);
  // The broad arches: from pier to pier outwards, over every spoke, and round the house, along both rows.
  const U = even(12);
  for (const b of BAYS_OVER) {
    const half = (b.r1 - b.r0) / 2, mid = (b.r0 + b.r1) / 2, radial = (t: (d: number) => number, off = 0) => U.map((v) => { const d = mid + v * (half - GAP), [x, z] = inLobby(t(d) + off / d, d); return new Vector3(x, LOW + (TOP - LOW) * arc(v), z); });
    if (b.to(19) < 0.7) rib(radial(b.to), BROAD);
    for (const [edge, s] of [[b.from, 1], [b.to, -1]] as const) if (Math.abs(edge(19)) > 0.7) rib(radial(edge, s * 0.05), GROIN);
    const round = (d: number, line = (t: number) => d) => U.map((u) => { const a = b.from(d), c = b.to(d), t = (a + c) / 2 + u * ((c - a) / 2 - GAP / d), [x, z] = inLobby(t, line(t)); return new Vector3(x, LOW + (TOP - LOW) * arc(u), z); });
    if (b.kind !== "outer") rib(round(b.r1), BROAD);
    if (b.kind === "inner") rib(round(b.r0, (t) => wallsAt(t)[0] + 0.03), GROIN);
    if (b.kind === "outer" && Math.abs(b.mid) < 0.7) rib(round(b.r1, (t) => wallsAt(t)[1] - 0.03), GROIN);
  }
  for (const b of BAYS_OVER) {
    const P = (u: number, v: number) => over(b, u, v), nave = b.kind === "nave", star = nave && Math.abs(b.mid) < 0.7, from = b.eye ? EYE * 1.03 : 0, narrow = Math.abs(b.mid) > 0.7;
    // On the groins, from the piers to the crown or to the eye in it.
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const list = even(10).filter((v) => v <= 0).map((v) => -v).filter((v) => v > from / Math.SQRT2 + 0.02 || !b.eye); if (b.eye) list.push(from / Math.SQRT2); rib(list.map((v) => P(s * v, t * v)), GROIN); }
    // Along the ridges.
    const ridge = (g: (v: number) => Vector3) => { for (const s of [-1, 1]) rib(Array.from({ length: 7 }, (_, k) => g(s * (1 - ((1 - from) * k) / 6))), SLIGHT); };
    ridge((v) => P(0, v)); if (!narrow) ridge((v) => P(v, 0));
    // From the piers up to the ridges, so that a star stands over each bay of the middle aisle.
    if (star) {
      const reach = b.eye ? 0.72 : b.wide ? 0.5 : 0.46, up = (s: number, t: number, way: 0 | 1) => { const list = even(10).filter((v) => v <= 0).map((v) => -v); return list.map((v) => { const w = reach + (1 - reach) * v; return way ? P(s * v, t * w) : P(s * w, t * v); }); };
      for (const s of [-1, 1]) for (const t of [-1, 1]) for (const way of [0, 1] as const) rib(up(s, t, way), SLIGHT);
      for (const [u, v] of [[0, reach], [0, -reach], [reach, 0], [-reach, 0]]) { const q = P(u, v); boss(q.x, q.y, q.z, 0.72); }
      if (!b.eye) for (const s of [-1, 1]) for (const t of [-1, 1]) rib(Array.from({ length: 9 }, (_, k) => P((s * reach * k) / 8, (t * reach * (8 - k)) / 8)), SLIGHT);
    }
    if (b.eye) eye(L, b, r); else { const q = P(0, 0); if (!inside(q)) boss(q.x, q.y, q.z, b.wide && nave ? 1.6 : nave ? 1.25 : 0.95); }
  }
}
/** The four webs of a bay. Their courses run along the ridge, as they were laid. */
function web(L: Kit, b: Bay, r: () => number) {
  const n = b.wide ? 11 : 9, U = even(n), m = b.kind === "nave" ? 7 : 5, k0 = b.eye ? EYE : 0, G = L.grey, q = new Vector3(), a = new Vector3(), c = new Vector3(), up = new Vector3();
  for (const way of [0, 1] as const) for (const s of [-1, 1]) {
    // `u` crosses the tunnel and `v` runs along it, from the groin, or from the eye, to the edge.
    const at = (u: number, v: number, into: Vector3) => (way ? over(b, u, s * v, into) : over(b, s * v, u, into)), f: Finish = { seed: r(), extra: [3, 0] }, rowsOf: number[][] = []; let run = 0;
    const half = way ? (b.r1 - b.r0) / 2 : ((b.to(19) - b.from(19)) / 2) * ((b.r0 + b.r1) / 2);
    U.forEach((u, i) => {
      if (i) { at(u, 1, a); at(U[i - 1], 1, c); run += a.distanceTo(c); }
      const v0 = Math.max(Math.abs(u), Math.abs(u) < k0 ? Math.sqrt(k0 * k0 - u * u) : 0), row: number[] = [];
      for (let j = 0; j <= m; j++) {
        const v = v0 + ((1 - v0) * j) / m, e = 0.004, w = Math.min(0.9995, Math.max(-0.9995, u)); at(u, v, q); at(w + e, Math.max(v, Math.abs(w) + 2 * e), a); at(w - e, Math.max(v, Math.abs(w) + 2 * e), c); if (Math.abs(u) < 1e-9) { a.y = c.y = q.y; } a.sub(c); at(u, Math.max(v, 0.5) - 0.05, c); at(u, Math.max(v, 0.5) + 0.05, up); up.y = c.y; up.sub(c); up.cross(a).normalize(); if (up.y > 0) up.negate();
        const near = Math.min(1 - Math.abs(u), 1 - v + 0.02, (v - Math.abs(u)) * 1.2 + 0.05); row.push(G.vertex([q.x, q.y, q.z], [up.x, up.y, up.z], [v * half, run], f, [3, Math.min(0.6, gloom(q.y) + 0.22 * Math.max(0, 1 - near / 0.16))]));
      }
      rowsOf.push(row);
    });
    const face = (x: number, y: number, z: number) => { const [A, B, C] = [x, y, z].map((k) => new Vector3().fromArray(G.p, k * 3)); if ([A, B, C].every((p) => inside(p))) return; const g = B.sub(A).cross(C.sub(A)); if (g.lengthSq() < 1e-12) return; if (g.dot(new Vector3().fromArray(G.n, x * 3)) > 0) G.i.push(x, y, z); else G.i.push(x, z, y); };
    for (let i = 1; i < rowsOf.length; i++) for (let j = 1; j <= m; j++) { const [p, o] = [rowsOf[i - 1], rowsOf[i]]; face(p[j - 1], o[j - 1], o[j]); face(p[j - 1], o[j], p[j]); }
    // Beyond its edge the web goes on into the wall, or behind the rib as far as the next bay, or one would see through at the point of an arch.
    const wall: number = way ? (b.kind === "inner" && s < 0 ? 0 : b.kind === "outer" && s > 0 ? 1 : -1) : Math.abs((s < 0 ? b.from : b.to)(19)) > 0.7 ? 2 : -1;
    const rim = rowsOf.map((row) => row[m]), beyond = rim.map((i) => {
      q.fromArray(G.p, i * 3); const d = Math.hypot(q.x, q.z), t = swing(Math.atan2(q.z, q.x) - PI), [x, z] = wall < 0 ? (way ? inLobby(t, s < 0 ? b.r0 : b.r1) : inLobby((s < 0 ? b.from : b.to)(d), d)) : wall === 2 ? inLobby(Math.sign(t) * (PI / 4 - Math.asin((PARTY.thick - 0.05) / d)), d) : inLobby(t, wallsAt(t)[wall ? 1 : 0] + (wall ? 0.05 : -0.05)); return G.vertex([x, q.y, z], [G.n[i * 3], G.n[i * 3 + 1], G.n[i * 3 + 2]], [half + 0.15, 0], f, [3, 0.5]);
    });
    for (let i = 1; i < rim.length; i++) { face(rim[i - 1], rim[i], beyond[i]); face(rim[i - 1], beyond[i], beyond[i - 1]); }
  }
}
/** A ring of stone round the opening in the crown of a bay, and the shaft that widens from it to the glass in the roof. */
function eye(L: Kit, b: Bay, r: () => number) {
  const n = 56, low = LOW + (TOP - LOW) * arc(EYE / Math.SQRT2), at = (k: number, e: number) => { const g = (k / n) * PI * 2; return over(b, Math.cos(g) * e, Math.sin(g) * e); }, ring = Array.from({ length: n }, (_, k) => at(k, EYE).setY(low)), mid = over(b, 0, 0);
  const side = (k: number) => new Vector3().subVectors(ring[k], mid).setY(0).normalize();
  // From the inside of the ring, under it, and up its outside to where the web meets it.
  sweep(L.grey, ring, side, [[-0.12, -0.42], [-0.12, 0.0], [-0.1, 0.035], [-0.075, 0.04], ...roll(0.06, 0.055, 7).map(([x, y]): V2 => [x - 0.005, y]), [0.07, 0.04], [0.095, 0.02], [0.105, -0.02], [0.105, -0.62]], { seed: r(), extra: [2, 0] }, () => 0, true, new Vector3(0, -1, 0));
  // The shaft: round below, and as wide as the rooflight above.
  const m = b.mid, top = 6.36, { r: R, along: A, across: W } = ROOFLIGHTS, S = L.grey, rings = 4, rowsOf: number[][] = []; const box = (k: number): V3 => { const p = side(k), g = Math.atan2(p.x * -Math.sin(m) * -1 + p.z * -Math.cos(m), p.x * -Math.cos(m) + p.z * -Math.sin(m)), c = Math.cos(g), s = Math.sin(g), d = 1 / Math.max(Math.abs(c) / (A - 0.02), Math.abs(s) / (W - 0.02)), along = R + c * d, off = s * d; return [-Math.cos(m) * along + Math.sin(m) * off, top, -Math.sin(m) * along - Math.cos(m) * off]; };
  for (let j = 0; j <= rings; j++) { const t = j / rings, row: number[] = []; for (let k = 0; k <= n; k++) { const i = k % n, p = ring[i].clone().addScaledVector(side(i), -0.12).setY(low + 0.4), q = box(i), s = side(i); row.push(S.vertex([p.x + (q[0] - p.x) * t, p.y + (q[1] - p.y) * t, p.z + (q[2] - p.z) * t], [-s.x * 0.92, -0.4, -s.z * 0.92], [(k / n) * 6, t], { seed: 0.6 }, [1, 0])); } rowsOf.push(row); }
  const v = (i: number) => new Vector3().fromArray(S.p, i * 3), tri = (x: number, y: number, z: number) => { const a = v(x), g = v(y).sub(a).cross(v(z).sub(a)); if (g.dot(new Vector3().fromArray(S.n, x * 3)) > 0) S.i.push(x, y, z); else S.i.push(x, z, y); };
  for (let j = 1; j <= rings; j++) for (let k = 1; k <= n; k++) { const [p, o] = [rowsOf[j - 1], rowsOf[j]]; tri(p[k - 1], o[k - 1], o[k]); tri(p[k - 1], o[k], p[k]); }
}
void I; void OUT; void THICK; void swing;
