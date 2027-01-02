// The observatory on its hill: a round hall with a terrace on it, and on that the dome with the telescope. Built round the middle of its
// floor, in its own measure (see observatoryplan.ts), where x is u and z is v. Pure geometry, so that the light can be worked out offline.

import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Matrix4, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { dice, frame, Part, type Finish } from "./build.ts";
import { NORTON, PROFILE } from "./foretell.ts";
import { brass, dark, glow, iron, joiner, Labels, oak, pale, pack, std, steel, stone, type Stuff } from "./joiner.ts";
import { HUNG, OBSERVATORY as O, PILLARS, round, DOME_LIGHTS } from "./observatoryplan.ts";
import { archivolt, move } from "./room.ts";
import { between, column, face, girdle, kit, lantern, outward, pane, polar, reveal, rotX, rotY, rotZ, whole, type Hole, type Kit, type V2, type V3 } from "./shell.ts";
import { PLATE } from "./starpaint.ts";
import { named } from "./words.ts";

const PI = Math.PI, TAU = PI * 2, D = PI / 180, I = new Matrix4();
/** From its own measure to the garden's: the porch looks to the south-west, at the house. */
export const SITE = new Matrix4().makeTranslation(O.x, O.floor, O.z).multiply(rotY(-135 * D));
/** Parts that were made in its own measure, added to others where they stand. */
export function seat(own: Kit, into: Kit) {
  const e = SITE.elements; for (const name of Object.keys(own)) { const a = own[name], b = into[name], first = b.p.length / 3; for (let k = 0; k < a.p.length; k += 3) { const [x, y, z] = [a.p[k], a.p[k + 1], a.p[k + 2]], [i, j, l] = [a.n[k], a.n[k + 1], a.n[k + 2]]; b.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); b.n.push(e[0] * i + e[4] * j + e[8] * l, e[1] * i + e[5] * j + e[9] * l, e[2] * i + e[6] * j + e[10] * l); } for (const v of a.u) b.u.push(v); for (const v of a.d) b.d.push(v); for (const v of a.i) b.i.push(v + first); } return into;
}
const DOOR: Hole = { w: 2 * O.door.half, sill: 0, spring: O.door.spring }, ARCH: Hole = { w: 2 * O.arch.half, sill: 0, spring: O.arch.spring }, UPPER: Hole = { ...ARCH, sill: O.deck, spring: O.deck + O.arch.spring }, HATCH: Hole = { w: 2 * O.hatch.half, sill: O.deck, spring: O.deck + O.hatch.spring };
/** How far from the middle of their rooms the two doors above hang. */
const LEAF = { upper: O.tower.outer * Math.cos(18 * D) - 0.06, hatch: O.room * Math.cos(7.8 * D) - 0.04 };
/** Part of a round wall: from one angle to another, in degrees. */
const arc = (P: Part, p: V2[], from: number, to: number, m: Matrix4, f: Finish, per = 4) => P.lathe(p, Math.max(2, Math.ceil((to - from) / per)), m.clone().multiply(rotY(-from * D)), f, (to - from) * D);

/** What a door closes against: a narrow frame round its opening, threshold included, from one depth to another. Nothing shows between it and the leaf. */
function stop(P: Part, m: Matrix4, h: Hole, z0: number, z1: number, f: Finish, t = 0.028) {
  const r = h.w / 2, way = (R: number, y: number): V2[] => [[-R, y], [R, y], ...Array.from({ length: 21 }, (_, k): V2 => [Math.cos((k / 20) * PI) * R, h.spring + Math.sin((k / 20) * PI) * R]), [-R, y]], a = way(r + 0.004, h.sill), b = way(r - t, h.sill + 0.022);
  for (let k = 1; k < a.length; k++) { const [p, q, u, v] = [a[k - 1], a[k], b[k], b[k - 1]], l = Math.hypot(u[0] - v[0], u[1] - v[1]); for (const [z, n] of [[z0, -1], [z1, 1]]) if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-4) P.poly([[...p, z], [...q, z], [...u, z], [...v, z]], [0, 0, n], m, f); if (l > 1e-4) P.poly([[...v, z0], [...u, z0], [...u, z1], [...v, z1]], [-(u[1] - v[1]) / l, (u[0] - v[0]) / l, 0], m, f); }
}
/** The same for its three doors: once for whoever sees it from the garden and once from within, for the two are never drawn apart from their own side. */
function stops(P: Part, f: Finish) {
  stop(P, outward(0, 0), { ...DOOR, w: DOOR.w - 0.002 }, 8.037, 8.08, f); stop(P, move(O.tower.u, 0, 0).multiply(outward(0, 0)), { ...UPPER, w: UPPER.w - 0.002 }, LEAF.upper - 0.08, LEAF.upper - 0.037, f); stop(P, outward(PI, 0), { ...HATCH, w: HATCH.w - 0.002 }, LEAF.hatch + 0.037, LEAF.hatch + 0.116, f);
}
/** A round window: its picture goes from edge to edge, as in `pane`. */
function round0(P: Part, m: Matrix4, r: number, z: number, design: number) {
  const n = new Vector3(0, 0, 1).transformDirection(m), v = new Vector3(), at = (x: number, y: number) => { v.set(x * r, EYE_HIGH + y * r, z).applyMatrix4(m); return P.vertex([v.x, v.y, v.z], [n.x, n.y, n.z], [x / 2 + 0.5, y / 2 + 0.5], { ao: design, seed: 0.5 }, [2 * r, 2 * r]); };
  const o = P.p.length / 3; at(0, 0); for (let k = 0; k <= 32; k++) at(Math.cos((k / 32) * TAU), Math.sin((k / 32) * TAU)); for (let k = 1; k <= 32; k++) P.i.push(o, o + k, o + k + 1);
}

// ---- Outside ----

/** The porch: four columns under a gable with a gold star, and six steps between two low walls with lamps on them. */
function porch(P: Kit, r: () => number) {
  const S = P.dressed, f = (more: Finish = {}): Finish => ({ seed: r(), extra: [1, 0], bevel: 0.02, ...more }), { u: end, half, steps, deep } = O.porch, x = 11.25, w = 2.15, h = 3.3, back = 8.4, rise = O.plinth / steps, tread = deep / steps;
  P.paving.poly([[back - 0.44, 0, -half - 0.02], [end, 0, -half - 0.02], [end, 0, half + 0.02], [back - 0.44, 0, half + 0.02]], [0, 1, 0], I, { seed: 0.4 });
  S.box((back + end) / 2, -0.75, 0, end - back - 0.02, 1.49, 2 * half + 0.3, I, f()); S.box((back + end) / 2 + 0.03, -0.055, 0, end - back + 0.06, 0.1, 2 * half + 0.42, I, f());
  for (let k = 1; k < steps; k++) S.box(end + (k - 0.5) * tread + 0.012, -k * rise - 0.3, 0, tread + 0.025, 0.6, 2 * half + 0.02, I, f({ bevel: 0.012 }));
  // The walls at the sides of the steps, with a block at their lower end that carries a lamp.
  for (const s of [-1, 1]) { const z = s * (half + 0.18); S.box(end + deep / 2, -0.62, z, deep + 0.1, 1.3, 0.34, I, f()); S.box(end + deep / 2, 0.07, z, deep + 0.18, 0.1, 0.44, I, f()); const q = move(end + deep - 0.12, 0, z); S.box(0, -0.42, 0, 0.52, 1.5, 0.52, q, f()); S.box(0, 0.37, 0, 0.62, 0.1, 0.62, q, f()); P.iron.lathe([[0.15, 0.42], [0.16, 0.46], [0.05, 0.52], [0.035, 0.6], [0.035, 0.96], [0.07, 1.0]] as V2[], 16, q, f()); lantern(P, q.clone().multiply(move(0, 1.22, 0)), 0.95, 0, 1); }
  for (const z of [-1.8, -0.78, 0.78, 1.8]) column(S, move(x, 0, z).multiply(rotY(PI / 2)), 0.19, h, r());
  for (const z of [-1.8, 1.8]) { S.box(8.75, h / 2, z, 0.3, h, 0.36, I, f()); S.box(8.8, h - 0.1, z, 0.42, 0.2, 0.46, I, f()); }
  S.box((back + x + 0.22) / 2, h + 0.17, 0, x + 0.22 - back, 0.34, 2 * 2.02, I, f()); S.box((back + x + 0.2) / 2, h + 0.47, 0, x + 0.2 - back, 0.3, 2 * 2.0, I, f()); S.box((back + x + 0.42) / 2, h + 0.68, 0, x + 0.42 - back, 0.13, 2 * 2.24, I, f());
  named(P.written, "OBSERVATORY", move(x + 0.204, h + 0.47, 0).multiply(rotY(PI / 2)), 3.7);
  for (let k = 0; k < 22; k++) S.box(x + 0.27, h + 0.59, -2.0 + (k * 4.0) / 21, 0.13, 0.06, 0.09, I, f({ bevel: 0.006 }));
  const y = h + 0.745, top = y + 0.92, far = 2.24, tri = (at: number, n: number): void => S.poly([[at, y, -far], [at, y, far], [at, y + 0.92, 0]], [n, 0, 0], I, f()); tri(x + 0.2, 1);
  for (const s of [-1, 1]) { P.lead.poly([[back, y, s * far], [x + 0.46, y, s * far], [x + 0.46, top, 0], [back, top, 0]], [0, far, s * 0.92], I, { seed: 0.3 }); const len = Math.hypot(far, 0.92), q = move(x + 0.3, (y + top) / 2, (s * far) / 2).multiply(rotX(s * Math.atan2(0.92, far))); S.box(0, 0.03, 0, 0.36, 0.13, len + 0.1, q, f()); }
  for (let k = 0; k < 8; k++) { const q = move(x + 0.22, y + 0.38, 0).multiply(rotX((k / 8) * TAU)), l = k % 2 ? 0.2 : 0.4; for (const s of [-1, 1]) P.gilt.poly([[0.06, 0, 0], [0, 0.075, s * 0.075], [0, l, 0]], [1, 0, s * 0.5], q, { seed: 0.4 }); }
  lantern(P, move(9.95, 2.62, 0), 1.15, 0.72, 1);
}

/** The stair tower at the back, with a comet for a weathercock. */
function tower(P: Kit, r: () => number) {
  const T = O.tower, R = T.outer, m = move(T.u, 0, 0), S = P.dressed, f = (): Finish => ({ seed: r(), extra: [1, 0] });
  P.ashlar.lathe([[R, -1.3], [R, O.deck - 0.1]] as V2[], 48, m, f()); arc(P.ashlar, [[R, O.deck - 0.1], [R, 7.3]], 18, 342, m, { seed: 0.5 }, 7); S.lathe([[R + 0.24, -1.4], [R + 0.24, -0.1], [R + 0.18, 0.06], [R + 0.16, 0.2], [R, 0.3]] as V2[], 48, m, f()); arc(S, [[R, 4.05], [R + 0.11, 4.1], [R + 0.11, 4.3], [R, 4.36]], 40, 320, m, f(), 7);
  { const q = outward(0, R * Math.cos(18 * D)).premultiply(m), wide = 2 * R * Math.sin(18 * D); face(P.ashlar, q, wide, O.deck - 0.1, 7.3, [UPPER], { seed: 0.5 }); reveal(S, q, UPPER, -0.048, 0, f()); archivolt(S, UPPER.w, O.deck, UPPER.spring, 0.1, 0.06, q, f()); }
  S.lathe([[R, 7.0], [R + 0.09, 7.05], [R + 0.09, 7.25], [R + 0.25, 7.36], [R + 0.27, 7.48], [R + 0.05, 7.54]] as V2[], 48, m, f()); P.patina.lathe([[R + 0.09, 7.5], ...Array.from({ length: 13 }, (_, k): V2 => [Math.cos((k / 12) * (PI / 2)) * (R + 0.03), 7.55 + Math.sin((k / 12) * (PI / 2)) * 1.35])] as V2[], 48, m, { seed: 0.3 });
  const up = 0.12; P.gilt.lathe([[0.07, 8.75 + up], [0.1, 8.84 + up], [0.03, 8.9 + up], [0.016, 9.0 + up], [0.016, 9.6 + up], [0, 9.6 + up]] as V2[], 12, m, { seed: 0.2 }); const q = m.clone().multiply(move(0, 9.5 + up, 0)).multiply(rotY(0.5)); P.gilt.lathe([[0, -0.11], [0.08, -0.08], [0.11, 0], [0.08, 0.08], [0, 0.11]] as V2[], 14, q, { seed: 0.2 });
  for (const [a, l] of [[0.1, 0.75], [0, 0.95], [-0.12, 0.7]]) for (const s of [1, -1]) P.gilt.poly([[0.05, a * 0.4 + 0.045, 0.01 * s], [0.05, a * 0.4 - 0.045, 0.01 * s], [l, a * 1.6, 0.01 * s]], [0, 0, s], q, { seed: 0.3 });
  for (const { a, hole: h } of SLITS) { const n = outward(a, R - 0.03).premultiply(m); pane(P.night, n.clone(), h, 0.045, 41 + SLITS.findIndex((s) => s.a === a)); archivolt(S, h.w, h.sill, h.spring, 0.1, 0.07, n, f()); S.box(0, h.sill - 0.05, 0.05, 0.62, 0.1, 0.16, n, f()); }
}
/** A moulding round a round window. It is laid out flat and then stood up, for a tube that runs upright somewhere turns over there and shows a step. */
const round_ = (P: Part, R: number, r: number, z: number, n: number, m: Matrix4, f: Finish) => P.tube(Array.from({ length: n }, (_, j): V3 => [Math.cos((j / n) * TAU) * R, z, -Math.sin((j / n) * TAU) * R]), r, 7, m.clone().multiply(move(0, EYE_HIGH, 0)).multiply(rotX(PI / 2)), f, true);
/** The small windows that climb with the stair, by the angle round the tower: three along its first turn and two along the second. Each stands free between the steps below it and those above. */
const SLITS = ([[109, 1.35], [180, 1.9], [251, 2.44], [145, 4.5], [215, 4.95]] as const).map(([a, sill]) => ({ a: a * D, hole: { w: 0.34, sill, spring: sill + 0.85 } as Hole }));

/** Everything that stands still and that one sees from the garden. */
export function outsideObservatory(): Kit {
  const P = kit(), r = dice(1675), S = P.dressed, f = (more: Finish = {}): Finish => ({ seed: r(), extra: [1, 0], bevel: 0.02, ...more }), W = O.wall, corners = whole(16, -PI / 16), at = (k: number) => corners[((k % 16) + 16) % 16];
  // The plinth, as high as the steps, with a moulded foot and top.
  girdle(S, [[W + 0.52, -1.4], [W + 0.52, -0.78], [W + 0.44, -0.7], [W + 0.38, -0.66], [W + 0.38, -0.16], [W + 0.46, -0.1], [W + 0.46, 0.06], [W + 0.32, 0.14], [W + 0.14, 0.18], [W, 0.24]], corners, f());
  for (let k = 0; k < 16; k++) {
    const { m, w } = between(polar(at(k) + PI / 8, W), polar(at(k), W)), entry = k === 0, blind: Hole = entry ? DOOR : { w: 1.5, sill: 1.0, spring: 2.72 }; if (k === 8) continue;
    face(P.ashlar, m, w, entry ? 0 : 0.2, 4.1, [blind], { seed: 0.5 }); reveal(S, m, blind, entry ? -0.56 : -0.34, 0, f()); archivolt(S, blind.w, blind.sill, blind.spring, 0.17, 0.07, m, f()); S.box(0, blind.spring + blind.w / 2 + 0.12, 0.08, 0.22, 0.34, 0.2, m, f());
    if (!entry) { pane(P.night, m, blind, -0.3, k); S.box(0, blind.sill - 0.07, 0.08, blind.w + 0.5, 0.14, 0.26, m, f()); }
  }
  for (let k = 0; k < 16; k++) { const m = outward(at(k), W); S.box(0, 2.2, 0.03, 0.52, 3.9, 0.3, m, f()); S.box(0, 0.38, 0.05, 0.64, 0.3, 0.36, m, f()); S.box(0, 3.98, 0.05, 0.64, 0.12, 0.36, m, f()); S.box(0, 3.84, 0.04, 0.58, 0.06, 0.33, m, f()); }
  // The beam, the terrace, and its railing.
  girdle(S, [[W, 4.04], [W + 0.2, 4.04], [W + 0.2, 4.18], [W + 0.23, 4.2], [W + 0.23, 4.56], [W + 0.34, 4.64], [W + 0.56, 4.72], [W + 0.6, 4.87], [W + 0.5, 4.96], [W - 0.2, 5.0]], corners, f());
  P.paving.lathe([[W - 0.1, O.deck], [O.drum - 0.1, O.deck]] as V2[], 96, I, { seed: 0.4 });
  for (let k = 0; k < 16; k++) { const m = outward(at(k), W + 0.1); S.box(0, O.deck + 0.5, 0, 0.4, 1.0, 0.4, m, f()); S.box(0, O.deck + 1.03, 0, 0.5, 0.1, 0.5, m, f());
    const a = polar(at(k), W + 0.1), b = polar(at(k) + PI / 8, W + 0.1), g = between(b, a); if (k === 8) continue; S.box(0, O.deck + 0.93, 0, g.w - 0.4, 0.12, 0.26, g.m, f()); S.box(0, O.deck + 0.07, 0, g.w - 0.4, 0.14, 0.26, g.m, f());
    for (let j = 0; j < 9; j++) S.lathe([[0.055, 0.13], [0.055, 0.2], [0.043, 0.212], [0.035, 0.24], [0.045, 0.285], [0.061, 0.34], [0.07, 0.4], [0.071, 0.44], [0.065, 0.49], [0.05, 0.565], [0.038, 0.635], [0.032, 0.7], [0.038, 0.74], [0.05, 0.78], [0.055, 0.8], [0.055, 0.87]].map(([a, b]): V2 => [a, b + O.deck]), 18, g.m.clone().multiply(move(((j - 4) * (g.w - 0.6)) / 9, 0, 0)), f()); }
  // The drum under the dome, with round windows, and the door to the terrace, which faces the stair.
  const R = O.drum, gap = 7.18, high = O.spring - 0.55, wall = (p: V2[], g: Finish) => arc(P.ashlar, p, 180 + gap, 540 - gap, I, g), trim = (p: V2[], g = gap) => arc(S, p, 180 + g, 540 - g, I, f()); wall([[R, O.deck], [R, high]], { seed: 0.5 }); trim([[R + 0.14, O.deck], [R + 0.14, O.deck + 0.3], [R, O.deck + 0.36]], 8.6); S.lathe([[R - 0.06, high], [R + 0.1, high + 0.05], [R + 0.1, high + 0.23], [R + 0.3, high + 0.35], [R + 0.32, high + 0.47], [R + 0.1, high + 0.55], [R - 0.1, high + 0.55]] as V2[], 96, I, f());
  { const m = outward(PI, R * Math.cos(gap * D)); face(P.ashlar, m, 2 * R * Math.sin(gap * D), O.deck, high, [HATCH], { seed: 0.5 }); reveal(S, m, HATCH, -0.28, 0, f()); archivolt(S, HATCH.w, O.deck, HATCH.spring, 0.1, 0.06, m, f());
    // The moulding along the foot of the wall ends on either side against a block, and the floor goes on to the door.
    for (const s of [-1, 1]) { S.box(s * 0.655, O.deck + 0.2, 0.06, 0.15, 0.42, 0.28, m, f({ bevel: 0.012 })); S.box(s * 0.655, O.deck + 0.425, 0.05, 0.17, 0.05, 0.28, m, f({ bevel: 0.01 })); } S.poly([[-4.76, O.deck + 0.0015, -0.48], [-4.36, O.deck + 0.0015, -0.48], [-4.36, O.deck + 0.0015, 0.48], [-4.76, O.deck + 0.0015, 0.48]], [0, 1, 0], I, f()); stops(S, f()); }
  for (let k = 0; k < 12; k++) { const m = outward(EYES[k], R - 0.03); round_(S, 0.3, 0.065, 0.06, 24, m, f()); round0(P.night, m, 0.3, 0.05, 21 + k); if (k !== 6) S.box(0, O.deck + 1.0, 0, 0.3, 2.0, 0.16, outward((k / 12) * TAU, R), f()); }
  P.iron.lathe([[O.dome + 0.02, -0.16], [O.dome + 0.16, -0.16], [O.dome + 0.16, 0.02], [O.dome + 0.04, 0.06]] as V2[], 96, move(0, O.spring, 0), { seed: 0.3 });
  porch(P, r); tower(P, r); return P;
}
/** Round windows under the dome: by their angle, and how high. */
const EYES = Array.from({ length: 12 }, (_, k) => ((k + 0.5) / 12) * TAU), EYE_HIGH = O.deck + 1.2;
/** The same where it stands. */
export const placeObservatory = (into: Kit) => void seat(outsideObservatory(), into);

/** A shell of the dome, with the slit along x. `out`: seen from without, or from within. */
function bowl(part: Part, R: number, out: 1 | -1, f: Finish) {
  const rows = 30, cols = 96, p: number[] = [], n: number[] = [], u: number[] = [], ix: number[] = [];
  for (let j = 0; j <= rows; j++) { const e = (j / rows) * (PI / 2), q = Math.cos(e) * R, g0 = Math.asin(Math.min(1, O.slit / Math.max(q, O.slit))); for (let k = 0; k <= cols; k++) { const g = g0 + (TAU - 2 * g0) * (k / cols), v: V3 = [Math.cos(e) * Math.cos(g), Math.sin(e), Math.cos(e) * Math.sin(g)]; p.push(v[0] * R, v[1] * R, v[2] * R); n.push(v[0] * out, v[1] * out, v[2] * out); u.push(e * R, g * R); } }
  for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) { const o = j * (cols + 1) + k, t = o + cols + 1; ix.push(...(out > 0 ? [o, t, o + 1, o + 1, t, t + 1] : [o, o + 1, t, o + 1, t + 1, t])); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(u), 2)); g.setIndex(ix); part.bring(g, I, f);
}
/** The dome of copper gone green as one sees it from without, round its own middle, with the slit along x. */
export function copper(): Kit {
  const P = kit(), R = O.dome, r = dice(1610); bowl(P.patina, R, 1, { seed: 0.4 });
  for (let k = 0; k < 24; k++) { const g = ((k + 0.5) / 24) * TAU, line: V3[] = []; for (let j = 0; j <= 22; j++) { const e = (j / 22) * 86 * D, x = Math.cos(e) * Math.cos(g), z = Math.cos(e) * Math.sin(g); if (x > 0 && Math.abs(z * R) < O.slit + 0.1) break; line.push([x * (R + 0.012), Math.sin(e) * (R + 0.012), z * (R + 0.012)]); } if (line.length > 2) P.patina.tube(line, 0.03, 5, I, { seed: r() }); }
  // The frame of the slit, and the two shutters, drawn aside.
  const bow = (d: number, w: number, a = 0, b = 90): V3[] => Array.from({ length: 33 }, (_, k) => { const e = (a + ((b - a) * k) / 32) * D, q = Math.sqrt(R * R - w * w) + d; return [Math.cos(e) * q, Math.sin(e) * q, w]; });
  for (const s of [-1, 1]) {
    const w = s * (O.slit + 0.04), a = bow(-0.14, w), b = bow(0.16, w);
    for (let k = 1; k < a.length; k++) for (const [z, n] of [[-0.05, -1], [0.05, 1]]) P.patina.poly([a[k - 1], a[k], b[k], b[k - 1]].map(([x, y]): V3 => [x, y, w + z]), [0, 0, n], I, { seed: 0.3 });
    for (let k = 1; k < b.length; k++) P.patina.poly([b[k - 1], b[k], b[k], b[k - 1]].map(([x, y], i): V3 => [x, y, w + (i < 2 ? -0.05 : 0.05)]), [(b[k][1] - b[k - 1][1]), -(b[k][0] - b[k - 1][0]), 0], I, { seed: 0.3 });
    const c = s * (O.slit + 0.14), e = s * (2 * O.slit + 0.2), lines = [0, 0.33, 0.67, 1].map((t) => bow(0.2, c + (e - c) * t, 2, 91));
    for (let j = 1; j < lines.length; j++) for (let k = 1; k < 33; k++) { const q = [lines[j - 1][k - 1], lines[j][k - 1], lines[j][k], lines[j - 1][k]]; P.patina.poly(q, [q[0][0], q[0][1], q[0][2] * 0.6], I, { seed: 0.6 }); }
    for (const l of [lines[0], lines[3], ...[0, 11, 21, 32].map((k) => lines.map((l) => l[k]))]) P.patina.tube(l, 0.035, 5, I, { seed: r() });
  }
  return P;
}

// ---- Within ----

const ink = std("#0d1730", 0.6), cream = std("#e9e3d2", 0.38), black = std("#07080a", 0.1), walnut = dark, plush = std("#571824", 0.9), ivory = std("#f1ead8", 0.12), umber = std("#c3b595", 0.88);
/** The same in a part that is not made by the joiner. */
const own = (s: Stuff, seed = 0.5): Finish => ({ seed, extra: [s[1] ?? 0, s[2] ?? 0] });
/** Let a shape show a picture of the observatory's own sheet: see starpaint.ts. */
function show<G extends BufferGeometry>(g: G, [x, y, w, h]: readonly number[], size = 2048) { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (x + 1 + u.getX(k) * (w - 2)) / size, 1 - (y + 1 + (1 - u.getY(k)) * (h - 2)) / size); return g; }
/** A frame that stands at an angle and a distance and whose z looks at another place. */
const facing = (a: number, r: number, b: number, q: number) => { const [x, z] = round(a, r), [s, t] = round(b, q); return move(x, 0, z).multiply(rotY(Math.atan2(s - x, t - z))); };
/** The frames of the exhibits, whose z looks at whoever stands before them. */
export const AT = { norton: facing(O.norton.a, O.norton.r, 27 * D, 5.9), eclipse: facing(O.eclipse.a, O.eclipse.r, -25 * D, 5.9), hole: move(...((([x, z]) => [x, O.hole.high, z]) as (p: number[]) => [number, number, number])(round(O.hole.a, O.hole.r))), ends: facing(O.ends.a, O.ends.r, 0, 0), desk: facing(O.desk.a, O.desk.r, 0, 0).setPosition(round(O.desk.a, O.desk.r)[0], O.deck, round(O.desk.a, O.desk.r)[1]) };
/** The small boards that one works two of them with: in the frame of the exhibit, tilted towards whoever stands there. */
export const BOARD = move(0, 0.95, 1.04).multiply(rotX(0.62)), LIST = move(-0.16, 1.0, 0.02).multiply(rotX(-0.5));
/** Where the book lies open, and the two halves of the glass. */
export const LECTERN = move(0, 1.03, 0.95).multiply(rotX(0.5)), GLASS = { w: 2.3, h: 1.235, y: 1.85 };

/** What stands still within: the hall, the stair, and the room under the dome. */
export function insideObservatory(): Kit {
  const K = kit(), r = dice(1687), J = joiner(1687, new Labels()), { add, box, group, lathe, rod, tube } = J, V = (x: number, y: number, z: number) => new Vector3(x, y, z), R = O.hall, H = O.high, E = O.deck;
  const hoop = (rad: number, t: number, y: number, s: Stuff, from = 0, to = 360, parent = J.scene) => { const g = new TorusGeometry(rad, t, 7, Math.max(6, Math.ceil((to - from) / 3)), (to - from) * D).rotateX(PI / 2), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * rad * (to - from) * D, u.getY(k) * 0.1); const o = add(g, s, V(0, y, 0), parent); o.rotation.y = -from * D; return o; };
  const plaque = (g: ReturnType<typeof group>, at: readonly number[], x: number, y: number, z: number, w: number, h: number, style = 1) => add(show(new PlaneGeometry(w, h), at), ["inked", style], V(x, y, z), g);
  // ---- The hall: its floor, the oldest light round it, and a roof with gold stars.
  K.starfloor.lathe([[R + 0.1, 0], [O.pier + 0.1, 0]], 96, I);
  for (const [a, b] of [[7.2, 172.8], [187.2, 352.8]]) { arc(K.oldest, [[R, 3.75], [R, 0.55]], a, b, I, {}, 2.5); arc(K.timber, [[R - 0.03, 0.55], [R - 0.03, 0]], a, b, I, own(walnut), 2.5); arc(K.timber, [[R, 0.58], [R - 0.05, 0.58], [R - 0.05, 0.5]], a, b, I, own(walnut), 2.5); arc(K.hue, [[R, H], [R, 3.75]], a, b, I, own(ink), 2.5); for (const [y, t] of [[0.6, 0.022], [3.75, 0.035], [4.2, 0.03]]) hoop(R - 0.02, t, y, brass, a, b); }
  K.starroof.lathe([[O.pier + 0.14, H], [R + 0.1, H]], 96, I); K.hue.lathe([[O.pier + 0.12, E], [O.pier + 0.14, H]], 40, I, own(std("#050505", 0.9)));
  for (const a of PILLARS) { const g = J.place(a / D, R - 0.06, 0, true); box(g, 0, H / 2, 0, 0.17, H, 0.24, walnut); box(g, 0, 2.15, 0.125, 0.045, 3.1, 0.012, brass); box(g, 0, 0.3, 0.02, 0.25, 0.6, 0.26, walnut); const m = J.place(a / D, 4.48, H - 0.1); box(m, 0, 0, 0, 0.19, 0.2, 6.95, walnut); box(m, 0, -0.106, 0, 0.05, 0.012, 6.9, brass); }
  PILLARS.forEach((a, k) => { if (k % 2 === 0) return; const g = J.place(a / D, R - 0.18, 3.02, true); lathe([[0, 0], [0.05, 0], [0.05, 0.012], [0.02, 0.03], [0, 0.03]], brass, V(0, -0.1, 0), g, 16).rotation.x = PI / 2; tube([V(0, -0.1, 0.02), V(0, -0.14, 0.12), V(0, -0.1, 0.2), V(0, -0.05, 0.2)], 0.011, brass, g, 14); lathe([[0.016, -0.07], [0.05, -0.06], [0.055, -0.045], [0.03, -0.04]], brass, V(0, 0, 0.2), g, 16); add(new SphereGeometry(0.068, 20, 14), glow("#ffc98a", 0.3), V(0, 0.02, 0.2), g); });
  // The way in, and the way to the stair.
  for (const [a, h] of [[0, DOOR], [PI, ARCH]] as const) { const m = frame(a, R * Math.cos(7.2 * D)); face(K.hue, m, 2 * R * Math.sin(7.2 * D), 0, H, [h], own(ink)); archivolt(K.corbel, h.w, 0, h.spring, 0.14, 0.06, m, own(stone)); K.corbel.box(0, h.spring + h.w / 2 + 0.1, 0.05, 0.18, 0.28, 0.14, m, { ...own(stone), bevel: 0.01 }); }
  reveal(K.corbel, frame(PI, R * Math.cos(7.2 * D)), ARCH, -0.92, 0, own(stone)); K.corbel.poly([[-8.92, 0.003, -0.52], [-7.9, 0.003, -0.52], [-7.9, 0.003, 0.52], [-8.92, 0.003, 0.52]], [0, 1, 0], I, own(stone)); K.corbel.poly([[7.9, 0.003, -0.82], [8.06, 0.003, -0.82], [8.06, 0.003, 0.82], [7.9, 0.003, 0.82]], [0, 1, 0], I, own(stone));
  stops(K.corbel, own(stone)); reveal(K.corbel, frame(0, R * Math.cos(7.2 * D)), DOOR, -0.055, 0, own(stone));
  // The pier, which goes up through the room to the telescope and touches nothing. On this floor it is the earth.
  K.corbel.lathe([[O.pier + 0.22, 0], [O.pier + 0.22, 0.2], [O.pier + 0.14, 0.28], [O.pier + 0.05, 0.34], [O.pier, 0.48], [O.pier - 0.02, E + 0.02]], 64, I, own(stone)); hoop(1.06, 0.02, 0.012, brass); for (const y of [0.9, 3.6]) hoop(O.pier + 0.005, 0.018, y, brass);
  { const g = J.place(0, O.pier + 0.02, 0); box(g, 0, 1.5, 0.006, 0.66, 0.5, 0.02, brass); plaque(g, PLATE.pier, 0, 1.5, 0.018, 0.64, 0.48); }
  for (const a of [45, 135, 225, 315]) { const g = J.place(a, 1.9, H); lathe([[0.075, -0.2], [0.085, -0.2], [0.085, 0], [0.0, 0]], brass, V(0, 0, 0), g, 20); add(new CylinderGeometry(0.07, 0.07, 0.01, 18), glow("#ffdca8", 0.5), V(0, -0.17, 0), g); }
  for (const [x, z, y] of HUNG) { const g = group(V(x, y, z)); rod(V(0, 0.16, 0), V(0, H - y - 0.1, 0), 0.007, brass, g); lathe([[0.17, -0.02], [0.175, -0.015], [0.1, 0.08], [0.035, 0.13], [0.025, 0.18], [0, 0.18]], std("#12331f", 0.35), V(0, 0, 0), g, 30); lathe([[0.03, 0.12], [0.095, 0.072], [0.168, -0.018]], cream, V(0, 0, 0), g, 30); add(new SphereGeometry(0.042, 16, 12), glow("#ffdca8", 0.6), V(0, 0.045, 0), g); }
  for (const c of O.benches) { const g = J.place(c / D, O.bench.r, 0, true); box(g, 0, 0.44, 0, 1.9, 0.1, 0.5, plush); box(g, 0, 0.37, 0, 1.96, 0.06, 0.54, walnut); for (const s of [-1, 1]) { box(g, s * 0.84, 0.17, 0, 0.09, 0.34, 0.46, walnut); box(g, s * 0.84, 0.02, 0, 0.13, 0.04, 0.52, walnut); } box(g, 0, 0.16, 0, 1.6, 0.05, 0.06, walnut); }
  const framed = (m: Matrix4) => { const g = group(V(0, 0, 0)); g.applyMatrix4(m); g.updateMatrixWorld(true); return g; }, on = (g: ReturnType<typeof group>, m: Matrix4) => { const o = group(V(0, 0, 0), 0, g); o.applyMatrix4(m); return o; }, board = (g: ReturnType<typeof group>, w: number) => { rod(V(0, 0.02, 1.04), V(0, 0.93, 1.04), 0.018, brass, g, 14); lathe([[0, 0], [0.16, 0], [0.16, 0.02], [0.04, 0.05], [0.02, 0.07]], brass, V(0, 0, 1.04), g, 24); const b = on(g, BOARD); box(b, 0, -0.016, 0, w, 0.03, 0.26, walnut); return b; };
  // Norton's dome on its table: so far down as the way along it to the power of three halves.
  { const g = framed(AT.norton), T = O.norton.top; lathe([[0, 0], [0.5, 0], [0.5, 0.1], [0.34, 0.16], [0.26, 0.3], [0.24, 0.62], [0.34, 0.72], [0.78, 0.78], [0.82, 0.8], [0.82, 0.86], [0.8, 0.88], [0.4, 0.88]], walnut, V(0, 0, 0), g, 64); lathe([[0.79, 0.88], [0.79, 0.905], [0.812, 0.91], [0.826, 0.9], [0.826, 0.86]], brass, V(0, 0, 0), g, 64);
    lathe([...PROFILE].reverse().map(([a, b]) => [Math.max(a, 1e-4), T - b]), black, V(0, 0, 0), g, 72); const edge = PROFILE.at(-1)!; hoop(edge[0], 0.01, T - edge[1], brass, 0, 360, g as never); const d = new CylinderGeometry(0.79, 0.79, 0.001, 72).translate(0, 0, 0), u = d.attributes.uv, p = d.attributes.position; for (let k = 0; k < u.count; k++) u.setXY(k, 0.5 + p.getX(k) / 1.58, 0.5 - p.getZ(k) / 1.58); add(show(d, PLATE.dial), ["inked", 3], V(0, 0.8835, 0), g);
    const b = board(g, 0.68); plaque(b, PLATE.times, 0, 0.001, 0, 0.66, 0.24).rotation.x = -PI / 2; }
  // The eclipse machine: what stands still of it.
  { const g = framed(AT.eclipse); lathe([[0, 0], [0.45, 0], [0.45, 0.08], [0.12, 0.16], [0.09, 0.78], [0.2, 0.86], [0.22, 0.9], [0, 0.9]], walnut, V(0, 0, 0), g, 48); hoop(0.76, 0.012, 0.9, brass, 0, 360, g as never); hoop(0.71, 0.007, 0.9, brass, 0, 360, g as never); for (let k = 0; k < 12; k++) { const a = k * 30 * D, c = Math.cos(a), s = Math.sin(a); rod(V(c * 0.71, 0.9, s * 0.71), V(c * 0.76, 0.9, s * 0.76), 0.006, brass, g); rod(V(c * 0.76, 0.88, s * 0.76), V(c * 0.76, 0.96, s * 0.76), 0.006, brass, g); } for (const a of [45, 135, 225, 315]) { const c = Math.cos(a * D), s = Math.sin(a * D); tube([V(c * 0.1, 0.55, s * 0.1), V(c * 0.35, 0.62, s * 0.35), V(c * 0.7, 0.89, s * 0.7)], 0.012, brass, g, 16); }
    add(new SphereGeometry(0.1, 32, 22), glow("#ffc061", 0.42), V(0, 1.16, 0), g); rod(V(0, 0.9, 0), V(0, 1.07, 0), 0.012, brass, g); board(g, 0.68); }
  // What carries the black hole, and the glass with the two ends of a star.
  { const g = group(V(...(round(O.hole.a, O.hole.r).flatMap((v, k) => (k ? [0, v] : [v])) as V3))); lathe([[0, 0], [0.6, 0], [0.6, 0.1], [0.42, 0.18], [0.34, 0.3], [0.3, 0.62], [0.4, 0.74], [0.46, 0.8], [0.4, 0.86], [0, 0.86]], black, V(0, 0, 0), g, 60); hoop(0.45, 0.016, 0.82, brass, 0, 360, g as never); const q = group(V(0, 0, 0), Math.atan2(-Math.cos(O.hole.a), -Math.sin(O.hole.a)), g); rod(V(0.0, 0.02, 0.84), V(0, 0.84, 0.84), 0.016, brass, q, 12); lathe([[0, 0], [0.13, 0], [0.13, 0.018], [0.03, 0.045], [0.018, 0.06]], brass, V(0, 0, 0.84), q, 22); const b = on(q, move(0, 0.86, 0.84).multiply(rotX(0.62))); box(b, 0, -0.012, 0, 0.5, 0.022, 0.17, walnut); plaque(b, PLATE.hole, 0, 0.001, 0, 0.48, 0.15).rotation.x = -PI / 2; }
  { const g = framed(AT.ends); for (const s of [-1, 1]) { box(g, s * 1.2, 1.27, -0.02, 0.05, 2.55, 0.05, brass); box(g, s * 1.2, 0.03, 0, 0.1, 0.06, 0.6, brass); add(new SphereGeometry(0.04, 16, 12), brass, V(s * 1.2, 2.58, -0.02), g); } for (const y of [1.2, 2.5]) box(g, 0, y, -0.02, 2.4, 0.045, 0.05, brass); plaque(g, PLATE.ends, 0, 1.08, -0.01, 1.05, 0.13); box(g, 0, 1.08, -0.02, 1.07, 0.15, 0.015, brass);
    lathe([[0, 0], [0.3, 0], [0.3, 0.07], [0.08, 0.14], [0.06, 0.9], [0.1, 0.96], [0, 0.97]], walnut, V(0, 0, 0.95), g, 36); const b = on(g, LECTERN); box(b, 0, -0.022, 0, 0.8, 0.03, 0.54, walnut); box(b, 0, 0.005, 0.262, 0.8, 0.03, 0.016, walnut); for (const s of [-1, 1]) { box(b, s * 0.184, 0.008, 0, 0.362, 0.028, 0.485, std("#e4d8b6", 0.9)); plaque(b, s < 0 ? PLATE.left : PLATE.right, s * 0.184, 0.0235, 0, 0.35, 0.475, 0).rotation.x = -PI / 2; } }
  // ---- The stair: round steps about a pole, a rail on the wall, and small windows that climb with them.
  { const T = O.tower, m = move(T.u, 0, 0), q = T.inner; arc(K.stairtile, [[q, T.high], [q, 0]], 24, 336, m, {}, 6); { const n = frame(0, q * Math.cos(24 * D)).premultiply(m); /* In two pieces: with both openings in one, nothing was left of the wall. */ face(K.stairtile, n, 2 * q * Math.sin(24 * D), 0, 3.4, [ARCH]); face(K.stairtile, n, 2 * q * Math.sin(24 * D), 3.4, T.high, [UPPER]); for (const h of [ARCH, UPPER]) archivolt(K.corbel, h.w - 0.004, h.sill, h.spring, 0.09, 0.03, n, own(stone)); /* As far as the door. From there on the stone without takes over. */ reveal(K.corbel, n, UPPER, -0.345, 0, own(stone)); K.corbel.poly([[-8.9, E + 0.004, -0.52], [-8.46, E + 0.004, -0.52], [-8.46, E + 0.004, 0.52], [-8.9, E + 0.004, 0.52]], [0, 1, 0], I, own(stone)); }
    K.stairtile.lathe([[q + 0.05, 0.002], [0.001, 0.002]], 40, m, {}); K.starroof.lathe([[0.001, T.high], [q + 0.05, T.high]], 40, m, {});
    const g = group(V(T.u, 0, 0)), turn = T.climb / T.steps / D, rise = E / T.steps, a0 = T.foot / D; for (let k = 0; k < T.steps; k++) { const a = a0 + k * turn, last = k === T.steps - 1; J.sect(0.1, q + 0.02, a, a + turn + (last ? 42 : 0), (k + 1) * rise - 0.075, (k + 1) * rise, ["corbel"], g); J.sect(0.1, q + 0.02, a, a + 2.2, k * rise - 0.04, (k + 1) * rise - 0.075, ["corbel"], g); }
    lathe([[0.17, 0], [0.17, 0.06], [T.pole, 0.1], [T.pole, E + 1.0], [0.17, E + 1.04], [0.1, E + 1.12], [0, E + 1.14]], ["corbel"], V(0, 0, 0), g, 24);
    const rail: Vector3[] = []; for (let k = 0; k <= 88; k++) { const a = T.foot + (T.climb * k) / 88; if (Math.cos(a) > 0.9) continue; rail.push(V(Math.cos(a) * (q - 0.09), 0.94 + (E * k) / 88, Math.sin(a) * (q - 0.09))); } const gap = rail.findIndex((p, k) => k > 0 && p.distanceTo(rail[k - 1]) > 0.5); for (const part of gap > 0 ? [rail.slice(0, gap), rail.slice(gap)] : [rail]) tube(part, 0.021, brass, g, part.length * 2);
    // A rail where the last step ends over the way in.
    const end = (T.foot + T.climb) / D + 40, e = [0.2, 0.9, q - 0.04].map((d) => V(Math.cos(end * D) * d, E, Math.sin(end * D) * d)); for (const p of e) rod(p, p.clone().setY(E + 0.95), 0.013, iron, g); for (const y of [0.5, 0.95]) rod(e[0].clone().setY(E + y), e[2].clone().setY(E + y), 0.016, brass, g);
    for (const { a, hole: h } of SLITS) { const n = frame(a, q - 0.006).premultiply(m); pane(K.night, n, h, 0.01, 41 + SLITS.findIndex((s) => s.a === a)); archivolt(K.corbel, h.w, h.sill, h.spring, 0.07, 0.04, n, own(stone)); K.corbel.box(0, h.sill - 0.03, 0.05, h.w + 0.18, 0.06, 0.12, n, { ...own(stone), bevel: 0.006 }); }
    for (const [x, z, y] of [[0.9, -1.1, 2.3], [-0.9, 1.05, 6.9]]) { const a = Math.atan2(z, x), h = J.place(a / D, q, y, true, g); lathe([[0, 0], [0.05, 0], [0.05, 0.012], [0, 0.03]], brass, V(0, -0.1, 0), h, 14).rotation.x = PI / 2; tube([V(0, -0.1, 0.01), V(0, -0.13, 0.09), V(0, -0.06, 0.15)], 0.01, brass, h, 10); add(new SphereGeometry(0.06, 18, 12), glow("#ffc98a", 0.3), V(0, 0.0, 0.15), h); } }
  // ---- Under the dome: a floor of boards, a dark wall with panels below, and red lamps.
  { const q = O.room, B = 0.155, n = Math.ceil(q / B); for (let k = -n; k < n; k++) { const z = (k + 0.5) * B, half = Math.sqrt(Math.max(0, (q + 0.05) ** 2 - z * z)); if (half < 0.2) continue; const hole = Math.abs(z) < O.stand + 0.1 ? Math.sqrt((O.stand + 0.1) ** 2 - z * z) : 0; let cut = -half + 0.7 + 1.9 * r(); const ends = [-half]; for (; cut < half - 0.4; cut += 1.7 + 1.3 * r()) ends.push(cut); ends.push(half); for (let j = 1; j < ends.length; j++) { const f = { seed: r(), extra: [r() < 0.3 ? 1 : 0, 0] as [number, number], bevel: 0.0015, grain: 0 as const }, lay = (a: number, b: number) => { if (b - a > 0.02) K.timber.box((a + b) / 2, E - 0.015, z, b - a - 0.002, 0.03, B - 0.003, I, f); }; if (hole && ends[j - 1] < hole && ends[j] > -hole) { lay(ends[j - 1], Math.min(ends[j], -hole)); lay(Math.max(ends[j - 1], hole), ends[j]); } else lay(ends[j - 1], ends[j]); } }
    K.hue.lathe([[q + 0.1, E - 0.032], [O.stand + 0.06, E - 0.032]], 48, I, own(std("#060505", 0.9))); hoop(O.stand + 0.11, 0.016, E + 0.008, brass);
    const gap = 7.8; arc(K.hue, [[q, O.spring + 0.05], [q, E]], 180 + gap, 540 - gap, I, own(umber)); { const m = frame(PI, q * Math.cos(gap * D)); face(K.hue, m, 2 * q * Math.sin(gap * D), E, O.spring + 0.05, [HATCH], own(umber)); reveal(K.corbel, m, HATCH, -0.072, 0, own(stone)); archivolt(K.timber, HATCH.w, E, HATCH.spring, 0.07, 0.035, m, own(walnut)); K.corbel.poly([[-4.71, E + 0.003, -0.48], [-4.36, E + 0.003, -0.48], [-4.36, E + 0.003, 0.48], [-4.71, E + 0.003, 0.48]], [0, 1, 0], I, own(stone)); }
    for (let k = 0; k < 40; k++) { const a = 180 + gap + 1.4 + ((360 - 2 * gap - 2.8) * (k + 0.5)) / 40, g = J.place(a, q - 0.02, E, true); box(g, 0, 0.45, 0, 0.62, 0.84, 0.02, oak); box(g, 0, 0.46, 0.012, 0.44, 0.62, 0.016, walnut); } arc(K.timber, [[q - 0.0, 0.95 + E], [q - 0.08, 0.95 + E], [q - 0.08, 0.89 + E], [q - 0.04, 0.87 + E]], 180 + gap + 1, 540 - gap - 1, I, own(walnut)); arc(K.timber, [[q - 0.045, 0.1 + E], [q - 0.045, E]], 180 + gap + 1, 540 - gap - 1, I, own(walnut));
    hoop(q - 0.03, 0.05, O.spring - 0.03, iron); K.hue.lathe([[q, O.spring + 0.05], [O.dome + 0.05, O.spring + 0.05]].reverse() as V2[], 80, I, own(umber));
    EYES.forEach((a, k) => { const m = frame(a, q - 0.02); round_(K.timber, 0.29, 0.032, 0, 24, m, own(walnut)); round0(K.night, m, 0.29, 0.006, 21 + k); });
    for (const l of DOME_LIGHTS.slice(0, 4)) { const a = Math.atan2(l.v, l.u), g = J.place(a / D, q, l.h, true); lathe([[0, 0], [0.05, 0], [0.05, 0.012], [0, 0.03]], brass, V(0, -0.12, 0), g, 14).rotation.x = PI / 2; tube([V(0, -0.12, 0.01), V(0, -0.15, 0.15), V(0, -0.07, 0.26)], 0.011, brass, g, 12); add(new SphereGeometry(0.058, 20, 14), glow("#ff2408", 0.42), V(0, 0, 0.26), g); }
    // The top of the pier. What turns on it is made below.
    lathe([[0.62, E - 0.2], [0.6, E + 0.18], [0.5, E + 0.26], [0.42, E + 0.36], [0.35, E + 1.2], [0.38, E + 1.3], [0.46, E + 1.38], [0.46, E + 1.5], [0, E + 1.5]], iron, V(0, 0, 0), J.scene, 48); hoop(0.47, 0.014, E + 1.44, brass);
    // The desk with the list of what can be seen, a red lamp, and a notebook.
    const d = framed(AT.desk), w = O.desk.half; box(d, 0, 0.76, 0, 2 * w, 0.045, 0.6, walnut); for (const a of [-1, 1]) for (const b of [-1, 1]) box(d, a * (w - 0.06), 0.37, b * 0.24, 0.06, 0.74, 0.06, walnut); box(d, 0, 0.68, 0, 2 * w - 0.12, 0.11, 0.5, walnut); for (const s of [-1, 1]) { box(d, s * 0.3, 0.68, 0.252, 0.5, 0.085, 0.012, oak); add(new SphereGeometry(0.013, 10, 8), brass, V(s * 0.3, 0.68, 0.265), d); }
    { const l = on(d, LIST); box(l, 0, 0, -0.012, 0.78, 0.5, 0.02, walnut); box(d, -0.16, 0.86, -0.13, 0.5, 0.16, 0.02, walnut); }
    lathe([[0, 0], [0.07, 0], [0.07, 0.015], [0.016, 0.035], [0.01, 0.06], [0.01, 0.36]], brass, V(0.47, 0.783, -0.1), d, 20); lathe([[0.085, 0.3], [0.09, 0.3], [0.045, 0.4], [0.0, 0.41]], brass, V(0.47, 0.783, -0.1), d, 24); add(new SphereGeometry(0.03, 14, 10), glow("#ff2a0c", 0.5), V(0.47, 1.1, -0.1), d); box(d, 0.44, 0.79, 0.13, 0.26, 0.016, 0.19, std("#5c1d22", 0.7)); box(d, 0.44, 0.8, 0.13, 0.25, 0.006, 0.18, std("#e4d8b6", 0.9)); rod(V(0.36, 0.81, 0.19), V(0.5, 0.81, 0.1), 0.004, std("#c89a2e", 0.5), d); }
  J.finish(K, I); return K;
}

/** Something that moves: its parts in a frame of their own, and where that stands in the observatory when nothing has moved. */
export interface Mover { name: string; kit: Kit; at: Matrix4 }
/** The telescope: what turns with the dome, and the tube that tips up and down in it. Its tube runs along x. */
function telescope(): [Kit, Kit, Kit] {
  const made = (seed: number, fill: (J: ReturnType<typeof joiner>) => void) => { const J = joiner(seed, new Labels()), K = kit(); fill(J); J.finish(K, I); return K; }, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const fork = made(1609, ({ lathe, box, add, rod, scene }) => {
    const top = O.pivot - 1.5; lathe([[0.44, 0.01], [0.44, 0.09], [0.36, 0.13], [0, 0.13]], iron, V(0, 0, 0), scene, 40); for (const s of [-1, 1]) { box(scene, 0, 0.13 + (top - 0.1) / 2, s * 0.36, 0.3, top - 0.1, 0.09, iron); add(new CylinderGeometry(0.17, 0.17, 0.1, 28).rotateX(PI / 2), iron, V(0, top, s * 0.36)); add(new CylinderGeometry(0.07, 0.07, 0.14, 20).rotateX(PI / 2), brass, V(0, top, s * 0.38)); } box(scene, 0, 0.2, 0, 0.34, 0.14, 0.72, iron);
    // A wheel to set the height by, as on the great telescopes of a hundred years ago.
    add(new TorusGeometry(0.3, 0.014, 8, 56), brass, V(0, top, 0.5)); for (let k = 0; k < 6; k++) { const a = k * 60 * D; rod(V(0, top, 0.5), V(Math.cos(a) * 0.3, top + Math.sin(a) * 0.3, 0.5), 0.007, brass); } add(new CylinderGeometry(0.035, 0.035, 0.2, 16).rotateX(PI / 2), brass, V(0, top, 0.46));
  });
  const tube = made(1611, ({ lathe, add, scene, rod, box, group }) => {
    const T = group(V(0, 0, 0)); T.rotation.z = -PI / 2; const band = (y: number, a: number) => lathe([[a - 0.03, y - 0.05], [a, y - 0.04], [a, y + 0.04], [a - 0.03, y + 0.05]], brass, V(0, 0, 0), T, 40), F = O.front, B = -O.tail;
    lathe([[0, B + 0.62], [0.13, B + 0.62], [0.15, B + 0.9], [0.215, F - 0.85], [0.215, F - 0.6], [0.27, F - 0.58], [0.27, F], [0.245, F], [0.235, F - 0.5]], cream, V(0, 0, 0), T, 48); add(new CylinderGeometry(0.235, 0.235, 0.01, 40), std("#0b1420", 0.06), V(0, F - 0.5, 0), T); for (const [y, a] of [[B + 0.68, 0.15], [-0.9, 0.185], [-0.24, 0.198], [0.24, 0.205], [1.4, 0.216], [F - 0.6, 0.285], [F - 0.03, 0.283]]) band(y, a);
    // The end one looks into: a drawtube with a wheel to make the picture sharp, and a prism that turns the light aside.
    lathe([[0, B + 0.24], [0.05, B + 0.24], [0.05, B + 0.62], [0.085, B + 0.63], [0.1, B + 0.66]], brass, V(0, 0, 0), T, 30); rod(V(0, B + 0.46, -0.11), V(0, B + 0.46, 0.11), 0.007, brass, T); for (const s of [-1, 1]) add(new CylinderGeometry(0.028, 0.028, 0.016, 20).rotateX(PI / 2), brass, V(0, B + 0.46, s * 0.11), T); box(T, 0, B + 0.18, 0, 0.085, 0.11, 0.085, brass); lathe([[0, 0], [0.034, 0], [0.034, 0.12], [0.044, 0.125], [0.044, 0.16], [0.026, 0.17], [0, 0.166]], brass, V(0, 0, 0), group(V(-0.03, B + 0.18, 0), 0, T), 26).rotation.z = PI / 2;
    // The small telescope one finds things with, and weights that balance the glass in front.
    lathe([[0, -1.7], [0.032, -1.7], [0.032, -0.25], [0.045, -0.2], [0.045, 0.2], [0, 0.2]], brass, V(-0.27, 0, 0), T, 22); for (const y of [-1.3, -0.1]) box(T, -0.22, y, 0, 0.09, 0.03, 0.03, iron); for (const a of [0.9, 2.2, 4.1, 5.4]) add(new CylinderGeometry(0.05, 0.05, 0.3, 16), iron, V(Math.cos(a) * 0.19, B + 0.98, Math.sin(a) * 0.19), T); add(new CylinderGeometry(0.2, 0.2, 0.55, 24).rotateX(PI / 2), iron, V(0, 0, 0), T); void steel; void scene;
  });
  /** The card on which the sun is thrown, behind the eyepiece. */
  const card = made(1613, ({ box, rod, scene, add }) => { const x = -O.tail - 0.2; for (const s of [-1, 1]) rod(V(-O.tail + 0.3, 0.0, s * 0.045), V(x, 0, s * 0.12), 0.005, brass); box(scene, x, 0, 0, 0.008, 0.36, 0.36, cream); add(new CylinderGeometry(0.11, 0.11, 0.002, 40).rotateZ(PI / 2), glow("#ffe9b0", 0.28), V(x + 0.006, 0, 0)); });
  return [fork, tube, card];
}
/** A leaf of a door, from its hinge along x: boards with iron straps. `half`: one of a pair under one arch. */
function leaf(w: number, spring: number, side: 1 | -1, half: boolean, flap = 0): Kit {
  const K = kit(), r = dice(51 + w * 10 + side), n = Math.round(w / 0.15), R = half ? w : w / 2, top = (x: number) => spring + Math.sqrt(Math.max(0, R * R - (x - R) ** 2)) - 0.012;
  for (let k = 0; k < n; k++) { const a = (k / n) * w + 0.002, b = ((k + 1) / n) * w - 0.002, m = 5, rim = (z: number): V3[] => [[a * side, 0.012, z], [b * side, 0.012, z], ...Array.from({ length: m + 1 }, (_, j): V3 => { const x = b + ((a - b) * j) / m; return [x * side, top(x), z]; })], f: Finish = { seed: r(), grain: 1, extra: [1, 0] }, p = rim(0.025), q = rim(-0.025); K.timber.poly(p, [0, 0, 1], I, f); K.timber.poly(q, [0, 0, -1], I, f); for (let j = 1; j < p.length; j++) { const s = p[j - 1], t = p[j], l = Math.hypot(t[0] - s[0], t[1] - s[1]); if (l > 1e-4) K.timber.poly([s, t, q[j], q[j - 1]], [(t[1] - s[1]) * side, -(t[0] - s[0]) * side, 0], I, f); } }
  // Between the boards one sees wood and not through them. The boards stand a little proud of it. And a flap covers where the two leaves of a pair meet.
  { const f: Finish = { seed: 0.37, grain: 1, extra: [1, 0], ao: 0.5 }, m = 28, pts: V3[] = [[0.003 * side, 0.008, 0], [(w - 0.003) * side, 0.008, 0], ...Array.from({ length: m + 1 }, (_, j): V3 => { const x = w - 0.003 - ((w - 0.006) * j) / m; return [x * side, top(x) - 0.003, 0]; })]; for (const s of [1, -1]) K.timber.poly(pts.map(([x, y]): V3 => [x, y, s * 0.016]), [0, 0, s], I, f); if (flap) K.timber.box(side * w, (spring + R - 0.03) / 2, flap * 0.032, 0.05, spring + R - 0.05, 0.014, I, { seed: 0.6, grain: 1, extra: [1, 0], bevel: 0.003 }); }
  const g = { seed: 0.3, extra: [pack("#23252a"), 0.45] as [number, number], bevel: 0.002 }, b = { seed: 0.3, extra: [pack("#c89640"), 0.27] as [number, number], bevel: 0.002 }; for (const s of [1, -1]) { for (const y of [0.34, spring - 0.1]) K.metal.box((side * (w - 0.08)) / 2, y, s * 0.031, w - 0.1, 0.06, 0.008, I, g); K.metal.box(side * (w - 0.09), 1.05, s * 0.031, 0.05, 0.17, 0.008, I, b); K.metal.lathe([[0.022, 0], [0.022, 0.006], [0.01, 0.012], [0.01, 0.04], [0.026, 0.055], [0.022, 0.072], [0, 0.076]], 16, move(side * (w - 0.09), 1.07, s * 0.034).multiply(rotX((s * PI) / 2)), b); } return K;
}
/** Where the doors hang, which way their leaves reach from the hinge, and how far they swing. */
export const LEAVES: { name: string; at: Matrix4; open: number; near: [number, number, number, number] }[] = [
  ...([1, -1] as const).map((s) => ({ name: s > 0 ? "door0" : "door1", at: frame(0, 8.0).multiply(move(s * O.door.half, 0, 0.0)), open: s * 96 * D, near: [8.1, 0, 0, 4.1] as [number, number, number, number] })),
  { name: "upper", at: outward(0, LEAF.upper).premultiply(move(O.tower.u, 0, 0)).multiply(move(O.arch.half, O.deck, 0)), open: 109 * D, near: [-8.4, 0, O.deck, 2.3] }, { name: "hatch", at: frame(PI, LEAF.hatch).multiply(move(O.hatch.half, O.deck, 0)), open: 114 * D, near: [-4.5, 0, O.deck, 2.0] }];
/** Everything that moves. */
export function movers(): Mover[] {
  const made = (seed: number, fill: (J: ReturnType<typeof joiner>) => void) => { const J = joiner(seed, new Labels()), K = kit(); fill(J); J.finish(K, I); return K; }, V = (x: number, y: number, z: number) => new Vector3(x, y, z), up = move(0, O.spring, 0);
  const inner = made(1612, ({ tube }) => { const R = O.dome - 0.12; for (let k = 0; k < 24; k++) { const a = (k + 0.5) * 15 * D, l: Vector3[] = []; for (let j = 0; j <= 20; j++) { const e = (j / 20) * 84 * D, x = Math.cos(e) * Math.cos(a), z = Math.cos(e) * Math.sin(a); if (x > 0 && Math.abs(z * R) < O.slit + 0.08) break; l.push(V(x * (R - 0.03), Math.sin(e) * (R - 0.03), z * (R - 0.03))); } if (l.length > 2) tube(l, 0.032, iron, undefined, 26, 6); } for (const s of [-1, 1]) { const w = s * (O.slit + 0.03), q = Math.sqrt(R * R - w * w) - 0.02; tube(Array.from({ length: 24 }, (_, k) => V(Math.cos(((k / 23) * PI) / 2) * q, Math.sin(((k / 23) * PI) / 2) * q, w)), 0.055, iron, undefined, 50, 8); } }); bowl(inner.hue, O.dome - 0.12, -1, own(std("#c6b898", 0.9)));
  const [fork, tube, card] = telescope(), N = AT.norton, E = AT.eclipse;
  const pair = ([1, -1] as const).map((s, k) => ({ name: `door${k}`, kit: leaf(O.door.half - 0.004, O.door.spring, (-s) as 1 | -1, true, k ? 0 : -1), at: LEAVES[k].at }));
  return [{ name: "inner", kit: inner, at: up }, { name: "fork", kit: fork, at: move(0, O.deck + 1.5, 0) }, { name: "tube", kit: tube, at: move(0, O.deck + O.pivot, 0) }, { name: "card", kit: card, at: move(0, O.deck + O.pivot, 0) }, ...pair, { name: "upper", kit: leaf(2 * O.arch.half - 0.01, O.arch.spring, -1, false), at: LEAVES[2].at }, { name: "hatch", kit: leaf(2 * O.hatch.half - 0.01, O.hatch.spring, -1, false), at: LEAVES[3].at },
    { name: "ball", kit: made(3, ({ add }) => { add(new SphereGeometry(NORTON.ball, 32, 22), ivory); }), at: N }, { name: "arrow", kit: made(4, ({ add, box, scene }) => { add(new ConeGeometry(0.028, 0.1, 4).rotateZ(-PI / 2), brass, V(0.735, 0, 0)); box(scene, 0.655, 0, 0, 0.08, 0.01, 0.014, brass); }), at: N.clone().multiply(move(0, 0.9, 0)) },
    { name: "hand", kit: made(5, ({ box, add, scene }) => { box(scene, 0, 0.007, -0.034, 0.007, 0.004, 0.07, std("#101010", 0.4)); add(new CylinderGeometry(0.008, 0.008, 0.012, 14), brass, V(0, 0.006, 0)); }), at: N.clone().multiply(BOARD).multiply(move(-0.235, 0.002, -0.01)) },
    { name: "arm", kit: made(6, ({ box, rod, scene }) => { box(scene, 0.28, 0.93, 0, 0.56, 0.014, 0.024, brass); rod(V(0.56, 0.93, 0), V(0.56, 1.13, 0), 0.007, brass); box(scene, -0.1, 0.93, 0, 0.2, 0.014, 0.04, brass); }), at: E }, { name: "earth", kit: made(7, ({ add }) => { add(show(new SphereGeometry(0.032, 36, 24), PLATE.earth), ["inked", 0]); }), at: E }, { name: "path", kit: made(8, ({ add }) => { add(new TorusGeometry(0.2, 0.0025, 6, 72).rotateX(PI / 2), brass); }), at: E },
    { name: "moon", kit: made(9, ({ add }) => { add(new SphereGeometry(0.012, 20, 14), std("#cfcabb", 0.7)); add(new ConeGeometry(0.0045, 0.19, 10).rotateZ(-PI / 2), std("#050505", 0.5), V(0.105, 0, 0)); }), at: E }, { name: "blank", kit: made(10, ({ add }) => { const g = show(new PlaneGeometry(0.35, 0.475), PLATE.empty); add(g, ["inked", 0], V(0.184, 0.0245, 0)).rotation.x = -PI / 2; }), at: AT.ends.clone().multiply(LECTERN) }];
}
/** What has a picture of its own, because it changes: the date of the eclipse machine and the list on the desk. And the glass with the two ends, and the ball with the black hole. */
export function panels(): Mover[] {
  const sheet = (kind: string, g: BufferGeometry, x = 0) => { const K = kit(); K[kind].bring(g, I, { extra: [x, 0] }); return K; };
  return [{ name: "date", kit: sheet("inked", new PlaneGeometry(0.66, 0.24).rotateX(-PI / 2), 1), at: AT.eclipse.clone().multiply(BOARD).multiply(move(0, 0.001, 0)) }, { name: "list", kit: sheet("inked", new PlaneGeometry(0.74, 0.46), 0), at: AT.desk.clone().multiply(LIST) },
    { name: "glass", kit: sheet("starglass", new PlaneGeometry(GLASS.w, GLASS.h)), at: AT.ends.clone().multiply(move(0, GLASS.y, 0)) }, { name: "hole", kit: sheet("hole", new SphereGeometry(O.hole.R, 72, 52)), at: AT.hole }];
}
void polar; void pale; void rotZ;
