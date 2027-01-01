// The insides of the wings: their walls, with the windows and doors in them, and the stairs in the turrets. The walls of the lobby are
// of grey stone; what stands in it is in lobby.ts. Those of the winter garden in the east are painted, over a dado of green tiles;
// the rest of it is in cabinet.ts. Those of the Sorting Hall in the south are of honey-coloured brick; see sorting.ts. Those of the
// villa in the north are red, and carry the paintings; the rest of it is in villa.ts. Pure geometry.

import { frieze } from "./frieze.ts";
import { filing, maze } from "./filing.ts";
import { grove } from "./grove.ts";
import { metro, opal } from "./metro.ts";
import { pack } from "./joiner.ts";
import { Matrix4, Path, Vector3 } from "three";
import { dice, Part, type Finish } from "./build.ts";
import { STEP, WING } from "./plan.ts";
import { archPath, archivolt, move } from "./room.ts";
import { BAYS, CEILING, DECK, GARDENED, LETTERED, OUT, PARTY, STORIED, swing, THICK, THREADED, TURRET, TURRETS, WALLS, WINGS } from "./ring.ts";
import { SORTING } from "./sortingplan.ts";
import type { Panel } from "./villa.ts";
import { bars, between, door, face, FRONT, kit, lantern, lights, outward, polar, PROUD, reveal, rotX, rotY, saddle, tracery, TURRET_DOORS, turretSide, WEST, type Hole, type Kit, type V2, type V3 } from "./shell.ts";

const PI = Math.PI, D = PI / 180;
const DEEP = -0.34, TOP = CEILING + 0.34, RI = OUT - THICK - 0.003, RB = BAYS.r - 0.447, INNER = WALLS.inner;
/** How high the walls of the wings are, up to the boards. */
export const WALLS_HIGH = TOP;
const back = (m: Matrix4, z: number) => m.clone().multiply(move(0, 0, z)).multiply(rotY(PI));
/** The rooms for the androids and their machines, behind doors in the inner wall: where each is, seen from the middle. The androids' own room is entered from the Sorting Hall. */
export const ROOMS: [number, string][] = [[-30, "Stores"], [30, "Androids"], [165, "Lift maintenance"], [195, "Lamp room"], [240, "Lamp room"], [300, "Post room"]];
/** The names of the four wings, as they are written on the signs in the arches between them. */
export const SIGNS = ["Winter Garden", "SORTING HALL", "LOBBY", "SELECTED COLLECTION"];
/** What is written on the plates beside those doors, and on those signs. */
export const WORDS = [...ROOMS.map(([, name]) => name), ...SIGNS];
/** A rectangle that shows one of those words. */
function word(P: Part, k: number, corners: V3[], n: V3, m: Matrix4, tone = 1) { const f: Finish = { seed: 0.5, extra: [tone, 0] }, a = new Vector3(), first = P.p.length / 3, N = new Vector3(...n).transformDirection(m), row = 1 - k / WORDS.length, low = row - 1 / WORDS.length; ([[0, low], [1, low], [1, row], [0, row]] as V2[]).forEach((uv, j) => { a.set(...corners[j]).applyMatrix4(m); P.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], uv, f); }); P.i.push(first, first + 1, first + 2, first, first + 2, first + 3); }

type Fin = (more?: Finish) => Finish;
const SIGN = ROOMS.length, plate = (w: number, z: number, y = 0): V3[] => [[-w, y - w / 8, z], [w, y - w / 8, z], [w, y + w / 8, z], [-w, y + w / 8, z]];
/** Two brass rods that hold a sign: from so high on it, at so far from its middle, up to the arch. The frame of a sign has its middle 2.8 m above the floor. */
function rods(P: Kit, m: Matrix4, at: number, from: number, f: Fin) { const top = PARTY.spring - 2.8 + Math.sqrt(PARTY.half ** 2 - at ** 2); for (const s of [-1, 1]) { P.brass.tube([[s * at, from - 0.01, 0], [s * at, top + 0.01, 0]], 0.008, 8, m, f()); P.brass.lathe([[0.024, 0], [0.024, 0.006], [0.012, 0.02], [0, 0.022]], 14, m.clone().multiply(move(s * at, from, 0)), f()); P.brass.lathe([[0, -0.022], [0.014, -0.02], [0.03, -0.006], [0.03, 0.02]], 14, m.clone().multiply(move(s * at, top - 0.002, 0)), f()); } }
/** A board of oak. */
function board(P: Kit, m: Matrix4, f: Fin) { const W = 0.95, H = 0.15; P.oak.box(0, 0, 0, 2 * W, 2 * H, 0.044, m, f({ grain: 0, bevel: 0.006 })); for (const s of [-1, 1]) { P.oak.box(0, s * H, 0, 2 * W + 0.06, 0.036, 0.075, m, f({ grain: 0, bevel: 0.01 })); P.oak.box(s * W, 0, 0, 0.036, 2 * H, 0.07, m, f({ grain: 1, bevel: 0.01 })); } rods(P, m, 0.72, H + 0.017, f); }
/** A Roman tablet of white marble with a handle like a dovetail at either end, a raised border, and letters in red as they were painted then. */
function tablet(V: Kit, P: Kit, m: Matrix4, f: Fin) {
  const W = 0.82, H = 0.15, t = 0.022, M = V.marble, g = () => f({ extra: [0, 0], bevel: 0.006 }); M.box(0, 0, 0, 2 * W, 2 * H, 2 * t, m, g());
  for (const s of [-1, 1]) { M.box(0, s * (H - 0.013), t + 0.004, 2 * W, 0.026, 0.016, m, g()); M.box(s * (W - 0.013), 0, t + 0.004, 0.026, 2 * H - 0.052, 0.016, m, g()); const a: V2 = [s * (W - 0.004), 0.05], e: V2 = [s * 0.965, 0.125], c = g(); for (const z of [-1, 1]) M.poly([[a[0], -a[1], z * t], [e[0], -e[1], z * t], [e[0], e[1], z * t], [a[0], a[1], z * t]], [0, 0, z], m, c); M.poly([[e[0], -e[1], -t], [e[0], -e[1], t], [e[0], e[1], t], [e[0], e[1], -t]], [s, 0, 0], m, c); for (const y of [-1, 1]) M.poly([[a[0], y * a[1], -t], [a[0], y * a[1], t], [e[0], y * e[1], t], [e[0], y * e[1], -t]], [-s * 0.45, y * 0.9, 0], m, c); P.brass.lathe([[0.017, 0], [0.017, 0.004], [0.009, 0.01], [0, 0.011]], 12, m.clone().multiply(move(s * 0.905, 0, t)).multiply(rotX(PI / 2)), f()); }
  rods(P, m, 0.7, H, f); word(V.written, SIGN + VILLA, plate(0.77, t + 0.0015), [0, 0, 1], m, 4);
}
/** A light sign for the garden: a pale panel in an iron frame, and over it an arch with rings that grow smaller towards its ends, like those that carry the ceiling there. */
function trellis(G: Kit, P: Kit, m: Matrix4, f: Fin) {
  const W = 0.93, H = 0.135, I = G.wrought, g = (tone: number) => f({ extra: [tone, 0], bevel: 0.004 }), rise = 0.24, top = (x: number) => H + rise * (1 - (x / W) ** 2), tube = (p: V3[], r: number, tone: number, closed = false) => I.tube(p, r, 7, m, g(tone), closed); I.box(0, 0, 0, 2 * W, 2 * H, 0.02, m, g(1));
  tube([[-W, -H, 0], [W, -H, 0]], 0.014, 0); tube([[-W, H, 0], [W, H, 0]], 0.014, 0); for (const s of [-1, 1]) { tube([[s * W, -H - 0.02, 0], [s * W, H + 0.03, 0]], 0.016, 0); for (const [y, e] of [[H + 0.03, 1], [-H - 0.02, -1]]) I.lathe([[0, -0.024], [0.017, -0.017], [0.024, 0], [0.017, 0.017], [0, 0.024]], 12, m.clone().multiply(move(s * W, y + e * 0.02, 0)), g(1)); }
  tube(Array.from({ length: 33 }, (_, k): V3 => { const x = -W + (k / 32) * 2 * W; return [x, top(x), 0]; }), 0.013, 0);
  const ring = (x: number, y: number, r: number, thick: number, tone: number) => tube(Array.from({ length: 24 }, (_, k): V3 => [x + Math.cos((k / 24) * 2 * PI) * r, y + Math.sin((k / 24) * 2 * PI) * r, 0]), thick, tone, true);
  for (let x = 0, r = (rise - 0.026) / 2; r > 0.022; ) { for (const s of x ? [-1, 1] : [1]) { ring(s * x, H + 0.012 + r, r, 0.007, 0); if (r > 0.045) ring(s * x, H + 0.012 + r, r * 0.55, 0.0055, 1); } let n = r; for (let k = 0; k < 40; k++) { const c = x + r + 0.012 + n, room = Math.min(...[-1, -0.5, 0, 0.5, 1].map((u) => { const a = c + u * n; return a > W ? -1 : (top(a) - 0.014 - H - 0.012 - n) - Math.sqrt(1 - u * u) * n; })); if (room >= 0) break; n -= 0.003; } x += r + 0.012 + n; r = n; }
  rods(P, m, 0.7, top(0.7) + 0.012, f); word(G.written, SIGN + WINTER, plate(0.9, 0.0115), [0, 0, 1], m, 3);
}

/** The lobby is the third of the wings. What belongs to it goes to a set of its own, because other lamps shine there. */
const HALL = 2, hall = (a: number) => Math.abs(swing(a - WINGS[HALL].angle)) < PI / 4;
/** So is the winter garden, the first of them. */
const WINTER = 0, wingAt = (a: number) => (Math.round(swing(a) / (PI / 2)) + 4) % 4;
/** The Sorting Hall, and the villa, the last. */
const SORT = 1, VILLA = 3;
/** The rail on top of the tiles, along a piece of wall and up to the openings in it. */
function rail(G: Kit, m: Matrix4, w: number, y: number, holes: Hole[], f: () => Finish) {
  const cuts = holes.filter((h) => h.sill < y).map((h) => [(h.x ?? 0) - h.w / 2 - 0.13, (h.x ?? 0) + h.w / 2 + 0.13]).sort((a, b) => a[0] - b[0]); let x = -w / 2; const add = (a: number, b: number) => { if (b - a > 0.02) { G.faience.box((a + b) / 2, y, 0.01, b - a, 0.05, 0.036, m, { ...f(), extra: [3, 0], bevel: 0.012 }); G.faience.box((a + b) / 2, 0.07, 0.008, b - a, 0.14, 0.024, m, { ...f(), extra: [4, 0], bevel: 0.006 }); } }; for (const [a, b] of cuts) { add(x, a); x = b; } add(x, w / 2);
}
/** How high the tiles reach on the walls, and in the bay, where the windows come lower. */
const TILED = 0.87, TILED_BAY = 0.7;
function walls(P: Kit, L: Kit, G: Kit, V: Kit, Q: Kit, r: () => number) {
  const f = (more: Finish = {}): Finish => ({ seed: r(), extra: [1, 0], bevel: 0.015, ...more }), stuff = (wing: number) => (wing === HALL ? L.grey : wing === WINTER ? G.painted : wing === VILLA ? V.rouge : Q.honey), cut = (wing: number) => (wing === HALL ? L.grey : wing === WINTER ? G.dressed : wing === VILLA ? V.marble : Q.corbel), S = P.dressed, own = [G, Q, L, V];
  /** The painted walls of the villa, piece by piece, for what hangs on them. */
  const panels: Panel[] = [];
  // In the north a 1 says that the wall is painted in bands.
  const plaster = [0, 0, 0, 1], skin = (wing: number): Finish => ({ seed: r(), extra: [plaster[wing], wing === WINTER ? TILED : 0] });
  for (const l of lights()) {
    const across = l.kind === "wall" ? 2 * RI * Math.sin(5 * D) : l.kind === "bay" ? 2 * RB * Math.sin(20 * D) : 0, z = l.kind === "bay" ? -0.42 : -THICK, q = back(l.m, z);
    if (l.wing === WINTER) {
      const y = l.kind === "bay" ? TILED_BAY : TILED, g = f({ extra: [1, 0] }); face(G.painted, q, across + 0.008, 0, TOP, [l.h], { seed: r(), extra: [0, y] }); rail(G, q, across + 0.02, y, [], f); reveal(G.painted, l.m, l.h, DEEP, z, g); bars(G.wrought, l.m, l.h, DEEP - 0.05, l.kind === "bay", 1, r); archivolt(G.wrought, l.h.w, l.h.sill, l.h.spring, 0.05, 0.02, q, f({ extra: [1, 0] })); G.dressed.box(0, l.h.sill - 0.03 + PROUD, z + 0.03, l.h.w + 0.16, 0.06, 0.34, l.m, f({ bevel: 0.02 })); continue;
    }
    if (l.wing === VILLA) { panels.push({ m: q, w: across, holes: [l.h], what: l.kind === "bay" ? "bay" : "window", k: panels.length }); face(V.rouge, q, across + 0.008, 0, TOP, [l.h], skin(VILLA)); reveal(V.stucco, l.m, l.h, DEEP, z, f({ extra: [0, 0] })); continue; }
    if (l.wing === SORT) { face(Q.honey, q, across + 0.008, 0, TOP, [l.h], skin(SORT)); reveal(Q.honey, l.m, l.h, DEEP, z, f({ extra: [0, 0] })); continue; }
    if (across) face(stuff(l.wing), q, across + 0.008, 0, TOP, [{ ...l.h, x: -(l.h.x ?? 0) }], skin(l.wing)); reveal(L.grey, l.m, l.h, DEEP, z, f()); if (l.design >= WEST[5]) saddle(cut(l.wing), P.iron, l.m, l.h, DEEP - 0.04, r); else tracery(cut(l.wing), l.m, l.h, DEEP - 0.08, r);
    // A board of stone to stand things on.
    const c = l.m.clone().multiply(move(l.h.x ?? 0, 0, 0)); L.grey.box(0, l.h.sill - 0.05 + PROUD, z + 0.06, l.h.w + 0.2, 0.1, 0.4, c, f({ bevel: 0.03 }));
  }
  const bay: V3[] = [], north: V3[] = []; WINGS.forEach((w, k) => {
    const piece = (a: V2, b: V2) => { const q = between(a, b), e = q.m.elements, [x, z] = polar(w.angle, 22); if (e[8] * (x - e[12]) + e[10] * (z - e[14]) < 0) q.m.multiply(rotY(PI)); face(stuff(k), q.m, q.w, 0, TOP, [], skin(k)); if (k === VILLA) panels.push({ m: q.m, w: q.w, holes: [], what: q.w > 1 ? "pier" : "slip", k: 0 }); if (k === WINTER) rail(G, q.m, q.w + 0.012, TILED, [], f); };
    if (w.name === "west") { const m = outward(w.angle, OUT * Math.cos(9 * D)), holes = [FRONT, ...lights().filter((l) => l.kind === "door").map((l) => l.h)]; face(L.grey, back(m, -THICK), 2 * RI * Math.sin(9 * D), 0, TOP, holes, skin(k)); reveal(L.grey, m, FRONT, -THICK * 0.6, -THICK, f()); archivolt(L.grey, FRONT.w, 0, FRONT.spring, 0.2, 0.07, back(m, -THICK), f()); }
    else {
      const c = outward(w.angle, BAYS.at), at = (t: number): V2 => { const v = new Vector3(Math.sin(t * D) * RB, 0, Math.cos(t * D) * RB).applyMatrix4(c); return [v.x, v.z]; };
      for (const [a, b] of [[-92, -68], [-28, -20], [20, 28], [68, 92]]) piece(at(a), at(b)); piece(polar(w.angle + 9 * D, RI), at(-92)); piece(at(92), polar(w.angle - 9 * D, RI));
      // The corners of the bay's floor. They reach a little way into the hall, so that no gap is left there.
      const edge = [polar(w.angle + 9 * D, RI - 0.45), polar(w.angle + 9 * D, RI + 0.03), ...[-92, -68, -28, -20, 20, 28, 68, 92].map(at), polar(w.angle - 9 * D, RI + 0.03), polar(w.angle - 9 * D, RI - 0.45)].map(([x, z]): V3 => [x, 0, z]); if (k === WINTER) { bay.push(...edge); const { m, w: wide } = between(at(-92), at(92)); G.boards.box(0, TOP - 0.17, 0.1, wide + 0.7, 0.3, 0.22, m, f({ grain: 0 })); } else if (k === VILLA) north.push(...edge);
    }
    for (const s of [-1, 1]) { const a = polar(w.angle + s * 39 * D, RI), b = polar(w.angle + s * 39.85 * D, RI); piece(s > 0 ? b : a, s > 0 ? a : b); }
  });
  // The inner wall, with the doors of the passages, and the closed doors of the facility rooms.
  for (let k = 0; k < 24; k++) {
    const g = k * STEP, m = outward(g, INNER), wide = 2 * INNER * Math.tan(STEP / 2), axis = k % 6 === 0, room = ROOMS.findIndex(([a]) => Math.abs(swing(a * D - g)) < 0.02), side = Math.round(((k + 3) % 24) / 6 - 0.5) % 4, west = hall(g), S = cut(side), B = stuff(side), K = own[side];
    // Where a side of it runs from one wing into the next, each has its half. The lobby's own sides without a door are in lobby.ts.
    if (k % 6 === 3) { for (const s of [-1, 1]) { const at = wingAt(g - s * 0.05), q = m.clone().multiply(move((s * wide) / 4, 0, 0)); if (at === HALL) continue; face(stuff(at), q, wide / 2, 0, TOP, [], skin(at)); if (at === VILLA) panels.push({ m: m.clone().multiply(move(s * (wide / 4 + 0.15), 0, 0)), w: wide / 2 - 0.3, holes: [], what: "half", k: s * -3 }); if (at === WINTER) rail(G, q, wide / 2, TILED, [], f); } continue; }
    if (west && !axis && room < 0) continue;
    const south = side === SORT ? OPENINGS[k - 6] : undefined, hole: Hole | null = south ?? (axis ? { w: WING.door.w + 0.24, sill: 0, spring: WING.door.spring } : room >= 0 ? { w: 1.0, sill: 0, spring: 1.85 } : null); face(B, m, wide, 0, TOP, hole ? [hole] : [], skin(side)); if (side === VILLA) panels.push({ m, w: wide, holes: hole ? [hole] : [], what: "inner", k: k - 18 }); if (side === WINTER) rail(G, m, wide + 0.01, TILED, hole ? [{ ...hole, w: hole.w + 0.14 }] : [], f);
    if (!hole) continue; if (side === SORT) {
      // The gate of the goods lift folds away into a slot in the sides of its arch.
      if (k - 6 === 1) { const { back, front, deep } = SORTING.hatch.slot, F = f({ extra: [0, 0] }), dark = { ...F, ao: 0.3 }, [p, q] = [0, deep * 2].map((e) => archPath(hole.w + e, -0.004, hole.spring, new Path()).getPoints(16)); reveal(Q.honey, m, hole, -0.3, back, F); reveal(Q.honey, m, hole, front, 0, F); reveal(Q.honey, m, { ...hole, w: hole.w + deep * 2 }, back, front, dark);
        for (const [z, n] of [[back, 1], [front, -1]]) for (let j = 1; j < p.length; j++) if (Math.max(p[j - 1].y, p[j].y) > 0.01) Q.honey.poly([[p[j - 1].x, p[j - 1].y, z], [p[j].x, p[j].y, z], [q[j].x, q[j].y, z], [q[j - 1].x, q[j - 1].y, z]], [0, 0, n], m, dark); continue; }
      reveal(Q.honey, m, hole, axis ? -0.36 : -0.3, 0, f({ extra: [0, 0] })); if (axis) archivolt(Q.timber, WING.door.w, 0, WING.door.spring, 0.15, 0.06, m.clone().multiply(move(0, 0, -0.1)), { seed: 0.4, grain: 1, extra: [0, 0] }); continue; }
    reveal(S, m, hole, axis ? -0.36 : -0.16, 0, f()); archivolt(S, hole.w, 0, hole.spring, axis ? 0.2 : 0.14, 0.06, m, f()); S.box(0, hole.spring + hole.w / 2 + 0.16, 0.05, 0.2, 0.3, 0.14, m, f());
    if (axis) archivolt(K.oak, WING.door.w, 0, WING.door.spring, 0.15, 0.06, m.clone().multiply(move(0, 0, -0.1)), { seed: 0.4, grain: 1 });          // the frame the leaves shut against
    if (room >= 0) { S.box(0, 0.004, -0.07, 0.994, 0.034, 0.2, m, f({ bevel: 0.007 })); /* a threshold */ const v = m.clone().multiply(move(0, 0, -0.14)); const P = K; P.oak.box(0, 1.2, -0.03, 1.0, 2.4, 0.05, v, f({ grain: 1 })); for (const [y, h] of [[0.45, 0.62], [1.32, 0.86]]) for (const s of [-1, 1]) { P.oak.box(s * 0.235, y, 0.0, 0.36, h, 0.025, v, f({ grain: 1 })); P.oak.box(s * 0.235, y, 0.014, 0.27, h - 0.09, 0.02, v, f({ grain: 1 })); } P.brass.lathe([[0.012, 0], [0.012, 0.03], [0.028, 0.045], [0.03, 0.06], [0, 0.075]], 12, v.clone().multiply(move(0.41, 1.02, 0)).multiply(rotX(PI / 2)), f());
      const p = m.clone().multiply(move(0.86, 1.52, 0)); P.brass.box(0, 0, 0.012, 0.36, 0.12, 0.014, p, { bevel: 0.004, seed: r() }); word(P.written, room, [[-0.165, -0.0462, 0.0205], [0.165, -0.0462, 0.0205], [0.165, 0.0462, 0.0205], [-0.165, 0.0462, 0.0205]], [0, 0, 1], p); }
  }
  // Walls between the wings, each with a wide way through.
  for (const t of TURRETS) {
    const a = t.a, r0 = INNER, r1 = TURRET.r - TURRET.outer + 0.06, { m, w } = between(polar(a, r1), polar(a, r0)), x = (r0 + r1) / 2 - PARTY.r, k = Math.round((a - PI / 4) / (PI / 2)), h = { w: PARTY.half * 2, sill: 0, spring: PARTY.spring };
    for (const s of [0, 1]) { const q = s ? m.clone().multiply(rotY(PI)) : m, n = q.clone().multiply(move(0, 0, PARTY.thick)), hx = s ? -x : x; const front = new Vector3(0, 0, 1).transformDirection(q), next = front.x * Math.cos(a + 0.1) + front.z * Math.sin(a + 0.1) > front.x * Math.cos(a) + front.z * Math.sin(a) ? (k + 1) % 4 : k; const S = cut(next); face(stuff(next), n, w, 0, TOP, [{ ...h, x: hx }], skin(next)); if (next === VILLA) panels.push({ m: n, w, holes: [{ ...h, x: hx }], what: "end", k: swing(a + PI / 2) > 0 ? 1 : -1 }); if (next === WINTER) rail(G, n, w, TILED, [{ ...h, x: hx, w: h.w + 0.26 }], f); if (next === SORT) continue; const c = n.clone().multiply(move(hx, 0, 0)); archivolt(S, h.w, 0, h.spring, 0.26, 0.06, c, f()); S.box(0, h.spring + h.w / 2 + 0.2, 0.06, 0.26, 0.38, 0.16, c, f()); for (const e of [-1, 1]) { S.box(e * (h.w / 2 + 0.13), h.spring, 0.05, 0.34, 0.12, 0.14, c, f()); S.box(e * (h.w / 2 + 0.13), 0.16, 0.05, 0.36, 0.32, 0.14, c, f()); } }
    reveal(S, m, { ...h, x }, -PARTY.thick, PARTY.thick, f());
    // Signs hang in the arch. Whoever comes towards them reads the name of the room behind. The villa and the winter garden have signs of their own kind, back to back with those of their neighbours.
    const b = m.clone().multiply(move(x, 2.8, 0)), sides = [0, 1].map((s) => { const q = s ? b.clone().multiply(rotY(PI)) : b, e = q.elements, facing = wingAt(Math.atan2(e[14] + e[10], e[12] + e[8])); return { q, behind: [k, k + 1].map((v) => (v + 4) % 4).find((v) => v !== facing)! }; }), oak = (v: number) => v === HALL || v === SORT, both = sides.every((v) => oak(v.behind));
    for (const [n, { q, behind }] of sides.entries()) { const g = both ? q : q.clone().multiply(move(0, 0, 0.042)); if (behind === VILLA) tablet(V, P, g, f); else if (behind === WINTER) trellis(G, P, g, f); else { if (!both || !n) board(P, g, f); word(P.written, SIGN + behind, plate(0.88, 0.0235), [0, 0, 1], g, 2); } }
    if (k === VILLA || (k + 1) % 4 === VILLA) V.marble.box(x, 0.0085, 0, h.w + 0.02, 0.031, 2 * PARTY.thick + 0.03, m, f({ bevel: 0.007 }));  // a threshold, over the edges of the two floors
    else S.box(x, 0.0085, 0, h.w + 0.02, 0.031, 2 * PARTY.thick + 0.03, m, f({ extra: [0, 0], bevel: 0.007 }));
  }
  for (let k = 2; k < V.marble.d.length; k += 4) V.marble.d[k] = 0;                                          // its doorways are of white marble
  return { bay, north, panels };
}
function stairs(P: Kit, L: Kit, G: Kit, V: Kit, Q: Kit, r: () => number) {
  const { inner, pole, foot, climb, steps } = TURRET, one = climb / steps, h = DECK / steps, R = inner / Math.cos(PI / 8), wide = 2 * inner * Math.tan(PI / 8);
  for (const t of TURRETS) {
    const garden = t === TURRETS[GARDENED], station = t === TURRETS[LETTERED], drawers = t === TURRETS[THREADED], S = drawers ? P.timber : P.dressed, coat_ = t === TURRETS[STORIED] ? P.fresco : garden ? P.grove : station ? P.metro : drawers ? P.drawers : P.plaster, lamp = station ? opal : lantern;
    const c = new Matrix4().makeTranslation(t.x, 0, t.z), at = (g: number, d: number, y: number): V3 => [Math.cos(t.a + g) * d, y, Math.sin(t.a + g) * d], f = (more: Finish = {}): Finish => ({ seed: r(), extra: [drawers ? 0 : 1, 0], bevel: 0.01, ...more });
    for (let k = 0; k < 8; k++) { const m = turretSide(t.a, k), /* The door to the wing is as narrow here as its stone lining, or daylight shows between the two. */ hs = TURRET_DOORS[k].map((v) => (k === 3 && v.sill < 1 ? { ...v, w: v.w - 0.02 } : v)), q = back(m, inner - TURRET.outer); face(coat_, q, wide, 0, 9.1, hs.map((v) => ({ ...v, x: -(v.x ?? 0) })), f()); for (const v of hs) { reveal(station ? P.hue : drawers ? P.timber : P.plaster, m, v, k === 3 && v.sill < 1 ? -0.16 : -0.2, inner - TURRET.outer, f(station ? { extra: [pack("#1d5a48"), 0.2] } : {})); if (v.sill > 1 && v.sill < DECK || v.sill > DECK + 0.5) P.clear.poly([[(v.x ?? 0) - v.w / 2, v.sill, -0.22], [(v.x ?? 0) + v.w / 2, v.sill, -0.22], [(v.x ?? 0) + v.w / 2, v.spring + v.w / 2, -0.22], [(v.x ?? 0) - v.w / 2, v.spring + v.w / 2, -0.22]], [0, 0, 1], m); } }
    // Where a turret stands in the corner of a wing its walls are lined, and lit by the wing.
    for (const k of [3, 4, 5]) { const o = TURRET.outer + 0.2, m = turretSide(t.a, k, o), hs = TURRET_DOORS[k].filter((h) => h.sill < 1), long = 2 * o * Math.tan(PI / 8), at = (x: number) => { const e = m.elements; return wingAt(Math.atan2(e[14] + e[2] * x, e[12] + e[0] * x)); }, lining = (g: number) => [G.painted, Q.honey, L.grey, V.rouge][g], coat = (g: number) => f({ extra: [g === VILLA ? 1 : 0, g === WINTER ? TILED : 0] });
      if (k === 4) for (const s of [-1, 1]) { const g = at(s * 0.3), q = m.clone().multiply(move((s * long) / 4, 0, 0)); face(lining(g), q, long / 2, 0, TOP, [], coat(g)); if (g === WINTER) rail(G, q, long / 2, TILED, [], f); } else { const g = at(0); face(lining(g), m, long, 0, TOP, hs, coat(g)); if (g === WINTER) rail(G, m, long, TILED, hs.map((h) => ({ ...h, w: h.w + 0.06 })), f); }
      const S = [G.dressed, Q.corbel, L.grey, V.marble][at(0)]; for (const h of hs) { reveal(S, m, { ...h, w: h.w - 0.02 }, 0, -0.36, f()); archivolt(S, h.w, 0, h.spring, 0.15, 0.05, m.clone().multiply(move(h.x ?? 0, 0, 0)), f()); } }
    // Its doors open for whoever comes (fittings.ts).
    if (t === TURRETS[STORIED]) P.dressed.lathe([[pole, 0], [pole, DECK + 0.9], [pole * 1.3, DECK + 0.95], [pole * 1.3, DECK + 1.02], [pole, DECK + 1.06], [0, DECK + 1.16]], 18, c, f());
    if (drawers) maze(P); else S.poly(Array.from({ length: 8 }, (_, k): V3 => at((k + 0.5) * (PI / 4), R, 0.004)), [0, 1, 0], c, f());
    for (let k = 0; k < steps; k++) {
      const a = foot + k * one, b = a + one, y = (k + 1) * h, nose = a - 0.035, out = f(), mid = (a + b) / 2, under = (g: number) => Math.max(0, ((g - foot) / one) * h - 0.09);
      S.poly([at(nose, pole * 0.9, y), at(nose, R, y), at(mid, R, y), at(b, R, y), at(b, pole * 0.9, y)], [0, 1, 0], c, out); const n: V3 = [Math.sin(t.a + a), 0, -Math.cos(t.a + a)];
      S.poly([at(a, pole * 0.9, y - h), at(a, R, y - h), at(a, R, y - 0.035), at(a, pole * 0.9, y - 0.035)], n, c, out); S.poly([at(nose, pole * 0.9, y - 0.035), at(nose, R, y - 0.035), at(nose, R, y), at(nose, pole * 0.9, y)], n, c, out);
      // The step reaches a little over its riser: the underside of that edge, or one sees through from below.
      S.poly([at(nose, pole * 0.9, y - 0.035), at(nose, R, y - 0.035), at(a, R, y - 0.035), at(a, pole * 0.9, y - 0.035)], [0, -1, 0], c, { ...out, ao: 0.8 });
      if (under(b) > 0) S.poly([at(a, pole * 0.9, under(a)), at(a, R, under(a)), at(b, R, under(b)), at(b, pole * 0.9, under(b))], [0, -1, 0], c, { ...out, ao: 0.8 });
    }
    const end = foot + climb, last = end + 38 * D; for (const [y, up] of [[DECK, 1], [DECK - 0.2, -1]]) for (let k = 0; k < 4; k++) { const a = end + ((last - end) * k) / 4, b = end + ((last - end) * (k + 1)) / 4; S.poly([at(a, pole * 0.9, y), at(a, R, y), at(b, R, y), at(b, pole * 0.9, y)], [0, up, 0], c, f()); } { const n: V3 = [-Math.sin(t.a + last), 0, Math.cos(t.a + last)]; S.poly([at(last, pole * 0.9, DECK - 0.2), at(last, R, DECK - 0.2), at(last, R, DECK), at(last, pole * 0.9, DECK)], n, c, f()); }
    // The landing is thicker than the last step: its edge between the two undersides.
    S.poly([at(end, pole * 0.9, DECK - 0.2), at(end, R, DECK - 0.2), at(end, R, DECK - 0.085), at(end, pole * 0.9, DECK - 0.085)], [Math.sin(t.a + end), 0, -Math.cos(t.a + end)], c, { seed: 0.5, extra: [1, 0], bevel: 0.01, ao: 0.8 });
    // A rail at the edge of the landing, and one along the wall.
    P.brass.tube([at(last, pole, DECK + 0.95), at(last, inner, DECK + 0.95)], 0.02, 8, c, f()); for (let k = 1; k < 11; k++) { const d = pole + ((inner - pole) * k) / 11; P.iron.tube([at(last, d, DECK), at(last, d, DECK + 0.94)], 0.009, 6, c, f()); } P.brass.tube(Array.from({ length: 60 }, (_, k): V3 => { const g = foot - 0.1 + ((climb - 0.1) * k) / 59; return at(g, inner - 0.07, Math.min(DECK, Math.max(0, ((g - foot) / one) * h)) + 0.95); }), 0.02, 8, c, f());
    if (t === TURRETS[STORIED]) frieze(P); if (garden) grove(P); if (station) metro(P); if (drawers) filing(P); (drawers ? P.plaster : coat_).lathe([[0, 10.1], [0.9, 9.95], [1.6, 9.5], [R + 0.05, 8.95]], 24, c, f()); lamp(P, c.clone().multiply(move(0, 7.7, 0)), 0.8, 2.3); const [x, , z] = at(PI / 2, 1.45, 0); lamp(P, c.clone().multiply(move(x, 2.3, z)), 0.6, 0.22); P.brass.tube([at(PI / 2, 1.45, 2.5), at(PI / 2, 1.8, 2.56)], 0.012, 7, c, f());
  }
}
/** The sides of the Sorting Hall's inner wall that have an opening, counted from its middle towards the west. */
const OPENINGS: Record<number, Hole> = { 1: { w: SORTING.hatch.w, sill: 0, spring: SORTING.hatch.spring }, 2: { w: SORTING.lift.w, sill: 0, spring: SORTING.lift.spring }, [-2]: { w: SORTING.arch.w, sill: 0, spring: SORTING.arch.spring } };
/** The insides of the ring: the stairs in its turrets, and the walls of the lobby, of the winter garden, of the Sorting Hall and of the villa. The bays of two of them have these corners. */
export function buildWings() {
  const wings = kit(), hall_ = kit(), winter = kit(), villa = kit(), sorting = kit(), r = dice(1759), { bay, north, panels } = walls(wings, hall_, winter, villa, sorting, r); stairs(wings, hall_, winter, villa, sorting, r);
  return { wings, hall: hall_, winter, villa, sorting, bay, north, panels };
}
