// The ironwork of the Closed Stacks, as pieces that repeat. A piece is built round its own origin: x to the right as somebody in the middle sees it, y up, z towards the middle.

import { BufferAttribute, BufferGeometry, Matrix4, SphereGeometry } from "three";
import { Part } from "./build.ts";
import { BASE, BAY, FRONT, LEDGE, LEVEL, PITCH, RIM, RISE, SHELVES, SPIRAL, START, THROAT, TOWER, WALLS } from "./deep.ts";
import { LIGHTS } from "./deepshade.ts";
import { along, curve, DOME, on as onDome, type Chart } from "./sky.ts";

type V3 = [number, number, number];
export type Kit = Record<string, Part>;
const I = new Matrix4(), T60 = Math.tan(Math.PI / 6), move = (x: number, y: number, z: number, turn = 0) => new Matrix4().makeRotationY(turn).setPosition(x, y, z);
const kit = (): Kit => new Proxy({} as Kit, { get: (k, name: string) => (k[name] ??= new Part()) });
const line = (from: V3, to: V3): V3[] => [from, to];
/** Half a circle or any other part of one, in the plane of x or z and y. */
const arc = (c: V3, r: number, from: number, to: number, n: number, plane: "x" | "z"): V3[] => Array.from({ length: n + 1 }, (_, k) => { const a = from + ((to - from) * k) / n, s = Math.cos(a) * r, y = c[1] + Math.sin(a) * r; return plane === "x" ? [c[0] + s, y, c[2]] : [c[0], y, c[2] + s]; });
/** A slab with any outline, seen from above, and its edges. */
function slab(p: Part, outline: [number, number][], top: number, bottom: number, under: Part, extra?: [number, number], edges: number[] | null = null, m = I) {
  p.poly(outline.map(([x, z]) => [x, top, z] as V3), [0, 1, 0], m, { extra });
  under.poly(outline.map(([x, z]) => [x, bottom, z] as V3), [0, -1, 0], m, { ao: 0.8 });
  let cx = 0, cz = 0; for (const [x, z] of outline) { cx += x / outline.length; cz += z / outline.length; }
  outline.forEach(([x, z], k) => { if (edges && !edges.includes(k)) return; const [a, b] = outline[(k + 1) % outline.length], nx = b - z, nz = x - a, s = Math.sign(nx * ((x + a) / 2 - cx) + nz * ((z + b) / 2 - cz)) || 1; under.poly([[x, top, z], [a, top, b], [a, bottom, b], [x, bottom, z]], [nx * s, 0, nz * s], m); });
}
/** A railing between two points, with rings between its upper bars. */
export function railing(k: Kit, a: [number, number], b: [number, number], m = I, posts = true, y = 0) {
  const dx = b[0] - a[0], dz = b[1] - a[1], long = Math.hypot(dx, dz), n = Math.max(1, Math.round(long / 0.128)), at = (t: number, h: number): V3 => [a[0] + dx * t, y + h, a[1] + dz * t], turn = Math.atan2(-dz, dx);
  k.brass.tube(line(at(0, 1.02), at(1, 1.02)), 0.023, 8, m);
  for (const h of [0.12, 0.79, 0.93]) k.iron.box(...at(0.5, h), long, 0.018, 0.026, m.clone().multiply(new Matrix4().makeTranslation(0, 0, 0)).multiply(spin(at(0.5, h), turn)), { bevel: 0.002 });
  for (let j = 0; j < n; j++) { const [x, , z] = at((j + 0.5) / n, 0); k.iron.tube(line([x, y + 0.12, z], [x, y + 0.79, z]), 0.0075, 5, m); if (long > 0.3) k.iron.tube(arc([0, 0.86, 0], 0.05, 0, Math.PI * 2, 9, "x").slice(0, -1), 0.006, 4, m.clone().multiply(move(x, y, z, turn)), {}, true); }
  if (posts) for (const t of long > 0.5 ? [0, 1] : [0]) { const [x, , z] = at(t, 0); k.iron.lathe([[0.03, 0], [0.03, 0.06], [0.017, 0.09], [0.017, 0.5], [0.022, 0.53], [0.017, 0.56], [0.017, 0.98], [0.028, 1.0]], 8, m.clone().multiply(move(x, y, z))); k.brass.lathe([[0.022, 1.04], [0.031, 1.065], [0.022, 1.09], [0.0, 1.098]], 9, m.clone().multiply(move(x, y, z))); }
}
/** Turns a box about its own middle. */
const spin = (c: V3, turn: number) => new Matrix4().makeTranslation(...c).multiply(new Matrix4().makeRotationY(turn)).multiply(new Matrix4().makeTranslation(-c[0], -c[1], -c[2]));
/** An opal globe on a stem. */
function globe(k: Kit, x: number, y: number, z: number, r: number, m = I) {
  k.bulb.add(new SphereGeometry(r, 14, 10).translate(x, y, z), m, { extra: [0, 0] });
  k.brass.lathe([[r * 0.35, -r * 1.25], [r * 0.62, -r * 0.95], [r * 0.5, -r * 0.8]], 10, m.clone().multiply(move(x, y, z)));
  k.brass.lathe([[r * 0.3, r * 0.92], [r * 0.18, r * 1.08], [0, r * 1.3]], 8, m.clone().multiply(move(x, y, z)));
}

/** One bay of shelves on one wall, with the bracket that carries the walk above. z = 0 is the front of the case. `top`: on the first floor there is no walk above, and so no bracket. */
export function bay(top = false): Kit {
  const k = kit(), half = BAY / 2, high = LEVEL - 0.05;
  for (const s of [-1, 1]) {
    k.iron.box(s * (half - 0.0225), high / 2, -0.17, 0.045, high, 0.35, I, { bevel: 0.002, seed: 0.3 });
    k.iron.tube(line([s * half, 0.2, 0.012], [s * half, 2.42, 0.012]), 0.02, 7, I);
    k.iron.lathe([[0.05, 0], [0.05, 0.1], [0.032, 0.15], [0.022, 0.2]], 10, move(s * half, 0, 0.012));
    k.brass.lathe([[0.022, 2.4], [0.036, 2.44], [0.05, 2.47], [0.05, 2.49]], 10, move(s * half, 0, 0.012));
  }
  for (let j = 0; j <= SHELVES; j++) { const y = BASE + j * PITCH; k.oak.box(0, y - 0.011, -0.165, BAY - 0.09, 0.022, 0.33, I, { bevel: 0.004, seed: 0.13 * j + 0.1, ao: j ? 0.9 : 0.8 }); if (j < SHELVES) k.brass.box(0, y - 0.011, 0.002, 0.09, 0.017, 0.004, I, { bevel: 0.001 }); }
  k.oak.poly([[-half, 0, -0.3], [half, 0, -0.3], [half, high, -0.3], [-half, high, -0.3]], [0, 0, 1], I, { ao: 0.45 });
  k.iron.box(0, (BASE - 0.022) / 2, -0.05, BAY - 0.09, BASE - 0.022, 0.03, I, { ao: 0.75 });
  // The frieze: a plate for the names, between two mouldings.
  k.iron.box(0, 2.62, -0.03, BAY, 0.3, 0.05, I, { bevel: 0.003 }); k.iron.box(0, 2.475, 0.01, BAY, 0.03, 0.05, I, { bevel: 0.006 }); k.iron.box(0, 2.785, 0.02, BAY, 0.05, 0.09, I, { bevel: 0.012 });
  for (let j = 0; j < 14; j++) { const x = -half + ((j + 0.5) / 14) * BAY; if (Math.abs(x) > 0.42) k.iron.tube(arc([x, 2.63, 0], 0.05, 0, Math.PI * 2, 10, "x").slice(0, -1), 0.007, 4, I, {}, true); }
  // The bracket: an arm, a quarter circle, and a ring in the corner between them.
  const x = -half, reach = FRONT - LEDGE;
  if (!top) {
  k.iron.box(x, 2.815, reach / 2 - 0.02, 0.035, 0.07, reach - 0.02, I, { bevel: 0.004 });
  k.iron.tube(Array.from({ length: 11 }, (_, j) => { const t = (j / 10) * (Math.PI / 2); return [x, 2.03 + 0.76 * Math.sin(t), 0.79 - 0.77 * Math.cos(t)] as V3; }), 0.014, 6, I);
  k.iron.tube(arc([x, 2.62, 0.17], 0.12, 0, Math.PI * 2, 14, "z").slice(0, -1), 0.011, 5, I, {}, true); k.iron.tube(arc([x, 2.715, 0.40], 0.055, 0, Math.PI * 2, 10, "z").slice(0, -1), 0.009, 5, I, {}, true);
  }
  k.sign.poly([[-0.4, 2.555, 0.001], [0.4, 2.555, 0.001], [0.4, 2.69, 0.001], [-0.4, 2.69, 0.001]], [0, 0, 1], I); k.sign.d.splice(-16, 16, ...[[0, 1], [1, 1], [1, 0], [0, 0]].flatMap(([u, v]) => [1, 0.5, u, v]));
  for (const s of [-1, 1]) k.brass.box(s * 0.405, 2.622, 0.003, 0.012, 0.15, 0.01, I, { bevel: 0.002 });
  return k;
}
/** The lamp over the walk. Its origin is the front of the case beneath it. */
export function pendant(): Kit {
  const k = kit(), z = FRONT - LIGHTS.walk[0], y = LIGHTS.walk[1], m = move(0, y, z);
  k.brass.tube([[0, 2.62, 0], [0, 2.66, z * 0.4], [0, 2.66, z * 0.8], [0, 2.6, z], [0, y + 0.13, z]], 0.009, 6, I);
  k.brass.lathe([[0.024, 0.07], [0.024, 0.13], [0.012, 0.15]], 10, m);
  k.enamel.lathe([[0.19, -0.02], [0.17, 0.015], [0.1, 0.055], [0.03, 0.09]], 22, m, { extra: [0, 0] });
  k.enamel.lathe([[0.03, 0.082], [0.1, 0.047], [0.168, 0.008], [0.188, -0.02]], 22, m, { extra: [1, 0] });
  k.bulb.add(new SphereGeometry(0.045, 12, 8).translate(0, 0.005, 0), m, { extra: [1, 0] });
  return k;
}
/** Half a bay of railing at the edge of a walk. Its origin is under it. */
export function rail(): Kit { const k = kit(); railing(k, [-BAY / 4, 0], [BAY / 4, 0]); return k; }
/** The same from some way off: a tenth of the corners, and nobody can tell. There are hundreds of them. It runs along x. */
function plain(k: Kit, from: number, to: number, z: number, posts: number[], rings = true) {
  const long = to - from, n = Math.round(long / 0.128), mid = (from + to) / 2;
  k.brass.tube(line([from, 1.02, z], [to, 1.02, z]), 0.023, 5, I); for (const y of [0.12, 0.79, 0.93]) k.iron.box(mid, y, z, long, 0.018, 0.026, I);
  for (let j = 0; j < n; j++) { const x = from + ((j + 0.5) * long) / n; k.iron.tube(line([x, 0.12, z], [x, 0.79, z]), 0.0085, 3, I); if (rings) k.iron.tube(arc([x, 0.86, z], 0.05, 0, Math.PI * 2, 7, "x").slice(0, -1), 0.007, 3, I, {}, true); }
  for (const x of posts) { k.iron.lathe([[0.028, 0], [0.017, 0.09], [0.019, 0.53], [0.026, 1.0]], 5, move(x, 0, z)); k.brass.lathe([[0.022, 1.04], [0.031, 1.065], [0.0, 1.098]], 6, move(x, 0, z)); }
}
export function rail0(): Kit { const k = kit(), h = BAY / 4; plain(k, -h, h, 0, [-h, h]); return k; }
/** A bridge over a canyon, a bay wide. Its origin is the middle. */
export function bridge(fine: boolean): Kit {
  const k = kit(), h = BAY / 2, L = LEDGE;
  slab(k.grating, [[-L, -h], [L, -h], [L, h], [-L, h]], 0, -0.045, k.iron, undefined, []);
  for (const s of [-1, 1]) {
    k.iron.box(0, -0.075, s * (h - 0.03), L * 2, 0.17, 0.06, I, { bevel: 0.005 });
    if (!fine) { plain(k, -L, L, s * (h - 0.03), [-L, 0, L], false); continue; }
    railing(k, [-L, s * (h - 0.03)], [0, s * (h - 0.03)]); railing(k, [0, s * (h - 0.03)], [L, s * (h - 0.03)]);
  }
  return k;
}
/** What closes an aisle where its last rows are: a railing across the end, and a plate that says so. */
export function ending(): Kit {
  const k = kit();
  slab(k.grating, [[-FRONT, -0.525], [FRONT, -0.525], [FRONT, 0.525], [-FRONT, 0.525]], 0, -0.045, k.iron);
  railing(k, [-FRONT, -0.5], [0, -0.5]); railing(k, [0, -0.5], [FRONT, -0.5]); railing(k, [-LEDGE, 0.5], [0, 0.5]); railing(k, [0, 0.5], [LEDGE, 0.5]);
  k.iron.box(0, 1.32, -0.5, 0.94, 0.42, 0.03, I); k.sign.poly([[-0.44, 1.14, -0.48], [0.44, 1.14, -0.48], [0.44, 1.5, -0.48], [-0.44, 1.5, -0.48]], [0, 0, 1], I); k.sign.d.splice(-16, 16, ...[[0, 1], [1, 1], [1, 0], [0, 0]].flatMap(([u, v]) => [1, 0.5, u, v]));
  return k;
}

// ---- The shaft ----

const CORNER = WALLS / Math.cos(Math.PI / 6), JAMB = WALLS * T60 - 0.69, PORTAL = FRONT + 0.06;
/** One side of the shaft, one floor high. `fine` for the few near the visitor. `top`: the first floor, which carries no gallery. */
export function side(fine: boolean, crossed: boolean, top = false): Kit {
  const k = kit(), W = -WALLS, E = RIM * T60, bevel = fine ? 0.012 : 0;
  const box = (p: Part, ...a: [number, number, number, number, number, number]) => { if (fine) p.box(...a, I, { bevel }); else { const [x, y, z, w, h, d] = a; for (const s of [-1, 1]) { p.poly([[x + s * w / 2, y - h / 2, z - d / 2], [x + s * w / 2, y - h / 2, z + d / 2], [x + s * w / 2, y + h / 2, z + d / 2], [x + s * w / 2, y + h / 2, z - d / 2]], [s, 0, 0], I, { extra: [1, 0] }); p.poly([[x - w / 2, y + s * h / 2, z - d / 2], [x + w / 2, y + s * h / 2, z - d / 2], [x + w / 2, y + s * h / 2, z + d / 2], [x - w / 2, y + s * h / 2, z + d / 2]], [0, s, 0], I, { extra: [1, 0] }); } p.poly([[x - w / 2, y - h / 2, z + d / 2], [x + w / 2, y - h / 2, z + d / 2], [x + w / 2, y + h / 2, z + d / 2], [x - w / 2, y + h / 2, z + d / 2]], [0, 0, 1], I, { extra: [1, 0] }); } };
  // The gallery.
  slab(k.lenses, [[-E, -RIM], [E, -RIM], [WALLS * T60, W], [-WALLS * T60, W]], 0, -0.16, k.iron, undefined, [0]);
  box(k.iron, 0, -0.13, -RIM + 0.02, E * 2 + 0.04, 0.3, 0.07); if (fine) { box(k.iron, 0, 0.0, -RIM + 0.045, E * 2 + 0.06, 0.05, 0.09); box(k.brass, 0, -0.14, -RIM + 0.06, E * 2 + 0.05, 0.018, 0.012); }
  for (const s of [-1, 1]) {
    // The pier: stone, with a pillar at either edge and a sunk panel between them.
    k.stone.poly([[s * PORTAL, -0.16, W], [s * JAMB, -0.16, W], [s * JAMB, LEVEL - 0.16, W], [s * PORTAL, LEVEL - 0.16, W]], [0, 0, 1], I, { seed: s > 0 ? 0.2 : 0.7 });
    k.stone.poly([[s * PORTAL, -0.16, W], [s * PORTAL, -0.16, -START], [s * PORTAL, LEVEL - 0.16, -START], [s * PORTAL, LEVEL - 0.16, W]], [-s, 0, 0], I, { seed: 0.4 });
    const c: V3 = [s * JAMB, 0, W], d = [s * 0.5, -0.8660254], far = 0.62;       // the cheek of the opening to the stair
    k.stone.poly([[c[0], -0.16, W], [c[0] + d[0] * far, -0.16, W + d[1] * far], [c[0] + d[0] * far, LEVEL - 0.16, W + d[1] * far], [c[0], LEVEL - 0.16, W]], [s * 0.866, 0, 0.5], I, { seed: 0.9, extra: [1, 0] });
    for (const [x, w] of [[s * (PORTAL + 0.32), 0.62], [s * (JAMB - 0.3), 0.56]]) {
      box(k.stone, x, LEVEL / 2 - 0.16, W + 0.09, w, LEVEL, 0.18);
      if (fine) { for (let j = -2; j <= 2; j++) k.stone.tube(line([x + j * w * 0.17, 0.42, W + 0.185], [x + j * w * 0.17, 2.3, W + 0.185]), w * 0.055, 6, I, { extra: [1, 0] });
        box(k.stone, x, 0.17, W + 0.13, w + 0.08, 0.34, 0.26); box(k.stone, x, 2.42, W + 0.12, w + 0.06, 0.12, 0.24); box(k.brass, x, 2.345, W + 0.17, w + 0.03, 0.022, 0.06); }
    }
    box(k.stone, s * (PORTAL + JAMB) / 2, 2.57, W + 0.14, JAMB - PORTAL, 0.2, 0.28); if (fine) { box(k.stone, s * (PORTAL + JAMB) / 2, 2.7, W + 0.18, JAMB - PORTAL + 0.04, 0.07, 0.38); box(k.stone, s * LIGHTS.pier[0], 0.2, W + 0.05, 2.1, 0.4, 0.1); }
    // Corbels, the lamp, and the number of the floor.
    if (!top) for (const x of [s * (PORTAL + 0.32), s * (JAMB - 0.3)]) { k.iron.poly([[x, 2.74, W + 0.3], [x, 2.2, W + 0.24], [x, 2.42, W + 0.42], [x, 2.6, W + 0.72], [x, 2.69, W + 1.1], [x, 2.74, W + 1.15]].map(([a, b, z]) => [a + 0.03, b, z] as V3), [1, 0, 0], I); k.iron.poly([[x, 2.74, W + 0.3], [x, 2.2, W + 0.24], [x, 2.42, W + 0.42], [x, 2.6, W + 0.72], [x, 2.69, W + 1.1], [x, 2.74, W + 1.15]].map(([a, b, z]) => [a - 0.03, b, z] as V3), [-1, 0, 0], I);
      const under: [number, number][] = [[2.2, 0.24], [2.42, 0.42], [2.6, 0.72], [2.69, 1.1]]; for (let j = 1; j < under.length; j++) { const [y0, z0] = under[j - 1], [y1, z1] = under[j]; k.iron.poly([[x - 0.03, y0, W + z0], [x + 0.03, y0, W + z0], [x + 0.03, y1, W + z1], [x - 0.03, y1, W + z1]], [0, -(z1 - z0), y1 - y0], I); } }
    if (fine) { globe(k, s * LIGHTS.pier[0], LIGHTS.pier[2], -LIGHTS.pier[1], 0.085); k.brass.tube([[s * LIGHTS.pier[0], 1.72, W + 0.02], [s * LIGHTS.pier[0], 1.7, W + 0.2], [s * LIGHTS.pier[0], 1.76, -LIGHTS.pier[1] - 0.0], [s * LIGHTS.pier[0], 1.96, -LIGHTS.pier[1]]], 0.013, 7, I); k.brass.box(s * LIGHTS.pier[0], 1.74, W + 0.012, 0.09, 0.26, 0.024, I, { bevel: 0.006 }); }
    const n = 0.36, y0 = 0.72, y1 = 1.42, nx = s * LIGHTS.pier[0]; k.number.poly([[nx - 1.5 * n, y0, W + 0.006], [nx + 1.5 * n, y0, W + 0.006], [nx + 1.5 * n, y1, W + 0.006], [nx - 1.5 * n, y1, W + 0.006]], [0, 0, 1], I); k.number.d.splice(-16, 16, ...[[0, 0], [1, 0], [1, 1], [0, 1]].flatMap(([u, v]) => [1, 0.5, u, v]));
    // Railings.
    if (fine) { const z = -RIM - 0.05, from = crossed ? 0.86 : 0; for (let j = 0; j < 4; j++) railing(k, [s * (from + ((E - from) * j) / 4), z], [s * (from + ((E - from) * (j + 1)) / 4), z]); if (s > 0) for (let j = 0; j < 3; j++) railing(k, [-LEDGE + (j * LEDGE * 2) / 3, W - 0.02], [-LEDGE + ((j + 1) * LEDGE * 2) / 3, W - 0.02]); }
  }
  // Words over the mouth of the aisle.
  if (fine) for (const s of [-1, 1]) { k.iron.box(s * (PORTAL + 0.32), 1.62, W + 0.2, 0.5, 0.3, 0.02, I); k.sign.poly([[-0.235, 1.49, 0.212], [0.235, 1.49, 0.212], [0.235, 1.75, 0.212], [-0.235, 1.75, 0.212]].map(([x, y, z]) => [x + s * (PORTAL + 0.32), y, W + z] as V3), [0, 0, 1], I); k.sign.d.splice(-16, 16, ...[[0, 1], [1, 1], [1, 0], [0, 0]].flatMap(([u, v]) => [1, 0.5, u, v]));
    // A white sticker beside the number of the aisle: how far it is to the last volume. Its words are on the same sheet, where it covers them.
    { const [u0, u1, v0, v1] = STICKER, X = (u: number) => s * (PORTAL + 0.32) + (u - 0.5) * 0.47, Y = (v: number) => 1.75 - v * 0.26, z = W + 0.2135, o = k.sign.d.length; k.sign.poly([[X(u0), Y(v1), z], [X(u1), Y(v1), z], [X(u1), Y(v0), z], [X(u0), Y(v0), z]], [0, 0, 1], I); k.sign.d.splice(o, 16, ...[[u0, v1], [u1, v1], [u1, v0], [u0, v0]].flatMap(([u, v]) => [0.25, 0.5, u, v])); } }
  return k;
}
/** Where on a plate the sticker is: from and to across, from and to downwards, as shares. */
export const STICKER = [0.715, 0.975, 0.05, 0.36] as const;
/** Every tenth floor has a gilt band round the edge of its gallery, with its number and where it begins. */
export function band(): Kit {
  const k = kit(), E = RIM * T60, z = -RIM + 0.07;
  k.iron.box(0, -0.22, z, E * 2 + 0.1, 0.62, 0.05, I, { bevel: 0.01 }); for (const y of [0.075, -0.5]) k.brass.box(0, y, z + 0.035, E * 2 + 0.16, 0.05, 0.06, I, { bevel: 0.014 });
  for (let j = 0; j < 74; j++) { const x = -E + ((j + 0.5) / 74) * E * 2; k.brass.box(x, -0.555, z + 0.02, 0.07, 0.07, 0.07, I, { bevel: 0.006 }); }
  k.sign.poly([[-3.2, -0.62, z + 0.03], [3.2, -0.62, z + 0.03], [3.2, 0.2, z + 0.03], [-3.2, 0.2, z + 0.03]], [0, 0, 1], I); k.sign.d.splice(-16, 16, ...[[0, 1], [1, 1], [1, 0], [0, 0]].flatMap(([u, v]) => [2, 0.5, u, v]));
  return k;
}
/** An inscription high on the drum over the first floor. */
export function motto(): Kit {
  const k = kit(), z = -WALLS + 0.03;
  k.sign.poly([[-7.4, 3.55, z], [7.4, 3.55, z], [7.4, 5.45, z], [-7.4, 5.45, z]], [0, 0, 1], I); k.sign.d.splice(-16, 16, ...[[0, 1], [1, 1], [1, 0], [0, 0]].flatMap(([u, v]) => [2, 0.5, u, v]));
  for (const y of [3.62, 5.38]) k.stone.box(0, y, z + 0.06, WALLS * T60 * 2, 0.12, 0.16, I, { bevel: 0.02, extra: [1, 0] });
  // Those beside the aisle end under the inscription, which is wider than they stand apart.
  for (const s of [-1, 1]) for (const [x, w, y0, y1] of [[PORTAL + 0.32, 0.62, 2.82, 3.58], [JAMB - 0.3, 0.56, 2.82, 5.58]]) k.stone.box(s * x, (y0 + y1) / 2, z + 0.12, w, y1 - y0, 0.2, I, { bevel: 0.02, extra: [1, 0] });
  return k;
}
/** The fences of the gallery, for floors too far off for bars. */
export function fences(crossed: boolean): Kit {
  const k = kit(), E = RIM * T60, z = -RIM - 0.05, put = (x0: number, x1: number, at: number) => { k.fence.poly([[x0, 0, at], [x1, 0, at], [x1, 1.06, at], [x0, 1.06, at]], [0, 0, 1], I); k.fence.u.splice(-8, 8, x0, 0, x1, 0, x1, 1.06, x0, 1.06); k.fence.d.splice(-16, 16, ...Array.from({ length: 4 }, () => [1, 0.5, 0, 0]).flat()); };
  if (crossed) { put(-E, -0.86, z); put(0.86, E, z); } else put(-E, E, z);
  put(-LEDGE, LEDGE, -WALLS - 0.02);
  return k;
}
/** The arrow at the doorway of a stair, for the way it goes if one turns to that side: up on the left, down on the right. */
export function arrow(up: boolean): Kit {
  const k = kit(), s = up ? 1 : -1, n: V3 = [s * 0.866, 0, 0.5], on = (t: number, y: number): V3 => [s * JAMB + s * 0.5 * t + n[0] * 0.014, 1.62 + y * s, -WALLS - 0.8660254 * t + n[2] * 0.014], back = (p: V3): V3 => [p[0] - n[0] * 0.008, p[1], p[2] - n[2] * 0.008];
  k.iron.poly([on(0.14, -0.2), on(0.46, -0.2), on(0.46, 0.2), on(0.14, 0.2)].map(back), n, I); k.brass.poly([on(0.19, 0.0), on(0.41, 0.0), on(0.3, 0.16)], n, I); k.brass.poly([on(0.265, -0.15), on(0.335, -0.15), on(0.335, 0.0), on(0.265, 0.0)], n, I);
  return k;
}
/** One turn of the stair at a corner. x runs along the line from the middle of the shaft, which its doorway looks back to. `end`: on the first floor nothing goes up, and on the last nothing goes down. */
export function turret(fine: boolean, end: "" | "first" | "last" = ""): Kit {
  const k = kit(), { outer, wall, steps, at } = SPIRAL, TAU = Math.PI * 2, open = Math.asin(0.6 / wall), n = fine ? 28 : 14, y0 = -0.16, y1 = LEVEL - 0.16;
  // Angles are counted as `ground` counts them: from the doorway, about the pole.
  const on = (a: number, r: number, y: number): V3 => [-Math.cos(a) * r, y, -Math.sin(a) * r];
  for (let j = 0; j < n; j++) { const a = open + ((TAU - 2 * open) * j) / n, b = open + ((TAU - 2 * open) * (j + 1)) / n, m = (a + b) / 2, o = k.stone.n.length; k.stone.poly([on(a, wall, y0), on(b, wall, y0), on(b, wall, y1), on(a, wall, y1)], [Math.cos(m), 0, Math.sin(m)], I, { seed: 0.3 });
    for (let q = o; q < k.stone.n.length; q += 3) { const [x, , z] = k.stone.p.slice(q, q + 3); k.stone.n[q] = -x / wall; k.stone.n[q + 1] = 0; k.stone.n[q + 2] = -z / wall; const turn = Math.atan2(-z, -x), at = (turn < 0 ? turn + TAU : turn) * wall; k.stone.u[(q / 3) * 2] = at + 2; } }
  for (let j = 0; j < (end === "first" ? 0 : steps); j++) {
    const a = ((j - 0.5) * TAU) / steps, b = ((j + 0.62) * TAU) / steps, y = j * RISE, p = [on(a, 0.06, y), on(a, outer, y), on(b, outer, y), on(b, 0.06, y)], low = p.map(([x, h, z]) => [x, h - 0.03, z] as V3), m = (a + b) / 2;
    k.grating.poly(p, [0, 1, 0], I, { extra: [1, 0], seed: 0.4 }); k.iron.poly(low, [0, -1, 0], I, { ao: 0.8 });
    k.iron.poly([p[0], p[1], low[1], low[0]], [-Math.sin(a) * -1, 0, Math.cos(a) * -1].map((v) => -v) as V3, I); k.iron.poly([p[1], p[2], low[2], low[1]], [-Math.cos(m), 0, -Math.sin(m)], I);
    if (fine) { k.brass.tube(line(on(a, 0.1, y + 0.002), on(a, outer, y + 0.002)), 0.006, 4, I); k.iron.poly([on(a, 0.06, y - 0.03), on(a, outer, y - 0.03), on(a, outer, y - RISE), on(a, 0.06, y - RISE)].map((v) => v as V3), [Math.sin(a), 0, -Math.cos(a)], I, { ao: 0.7 }); k.iron.poly([on(a, 0.06, y - 0.03), on(a, outer, y - 0.03), on(a, outer, y - RISE), on(a, 0.06, y - RISE)].map((v) => v as V3), [-Math.sin(a), 0, Math.cos(a)], I, { ao: 0.7 }); }
  }
  k.iron.lathe(end === "first" ? [[0.075, y0], [0.075, 1.08], [0.1, 1.1], [0.1, 1.14], [0.06, 1.2], [0, 1.22]] : [[0.075, y0], [0.075, y1]], fine ? 12 : 6, I);
  const disc = (y: number, part: Part, up: number) => part.poly(Array.from({ length: 24 }, (_, j) => on((j * TAU) / 24, wall, y)), [0, up, 0], I, { ao: 0.8, extra: [1, 0] });
  if (end === "first") {
    // The well is closed above. A landing takes up the quarter where no steps are, out to the wall, and a railing closes it from the pole to the wall.
    disc(y1, k.stone, -1); const edge = (-0.5 * TAU) / steps, rim = Array.from({ length: 13 }, (_, j) => edge + ((SPIRAL.rest - edge) * j) / 12), flat = (a: number, r: number): [number, number] => { const [x, , z] = on(a, r, 0); return [x, z]; };
    slab(k.lenses, [flat(edge, 0.05), ...rim.map((a) => flat(a, wall + 0.01)), flat(SPIRAL.rest, 0.05)], 0, -0.16, k.iron, undefined, [0, 13]);
    k.brass.tube(line(on(edge, 0.1, 0.002), on(edge, outer, 0.002)), 0.006, 4, I);
    railing(k, flat(SPIRAL.rest, 0.07), flat(SPIRAL.rest, wall + 0.01), I, false); const [ex, ez] = flat(SPIRAL.rest, wall - 0.012); for (const y of [1.02, 0.12]) k.brass.box(ex, y, ez, 0.09, 0.09, 0.024, I, { bevel: 0.006 });
  }
  if (end === "last") disc(-0.012, k.stone, 1);
  if (fine && end === "first") globe(k, LIGHTS.stair[0] + 0.12, LIGHTS.stair[1], 0, 0.055);
  else if (fine) {
    k.brass.tube(Array.from({ length: 21 }, (_, j) => { const a = open + 0.1 + ((TAU - 2 * open - 0.2) * j) / 20; return on(a, wall - 0.07, ((a / TAU) * LEVEL) + 0.94); }), 0.02, 7, I);
    globe(k, LIGHTS.stair[0] + 0.12, LIGHTS.stair[1], 0, 0.055);
  }
  // The sill between the gallery and the first step.
  const near = CORNER - 0.36 - at, far = -Math.sqrt(outer * outer - 0.36) + 0.03;
  if (end === "first") {
    // On the first floor the landing begins where the doorway ends; on the right the sill still leads down to the first step.
    const edge = (-0.5 * TAU) / steps, round = Array.from({ length: 9 }, (_, j) => { const [x, , z] = on(open + ((edge - open) * j) / 8, wall, 0); return [x, z] as [number, number]; }), [ix, , iz] = on(edge, outer - 0.02, 0);
    for (let j = 0; j < 8; j++) slab(k.lenses, [[near, round[j][1]], round[j], round[j + 1], [near, round[j + 1][1]]], 0, -0.16, k.iron, undefined, []);
    slab(k.lenses, [[near, 0.6], [near, round[8][1]], round[8], [ix, iz], [far, 0.6]], 0, -0.16, k.iron, undefined, [2, 3]);
  } else slab(k.lenses, [[near, -0.6], [far, -0.6], [-outer + 0.02, -0.2], [-outer + 0.02, 0.2], [far, 0.6], [near, 0.6]], 0, -0.16, k.iron, undefined, [1, 2, 3]);
  return k;
}
/** One storey of the tower that the lift runs in, and the landing round it. x is along the bridges. */
export function tower(fine: boolean): Kit {
  const k = kit(), hex = (d: number, j: number): [number, number] => { const a = (j - 0.5) * (Math.PI / 3), r = d / Math.cos(Math.PI / 6); return [Math.cos(a) * r, Math.sin(a) * r]; }, up = LEVEL - 0.1;
  for (let j = 0; j < 6; j++) {
    const [x, z] = hex(TOWER.r, j), [a, b] = hex(TOWER.r, j + 1), g = (j * Math.PI) / 3, m = move(x, 0, z, -(j - 0.5) * (Math.PI / 3)), mid: V3 = [(x + a) / 2, 0, (z + b) / 2], turn = Math.atan2(-(b - z), a - x), long = Math.hypot(a - x, b - z), door = j % 3 === 0;
    // A column of rolled steel: two flanges and a web.
    if (fine) { for (const s of [-1, 1]) k.steel.box(s * 0.05, LEVEL / 2, 0, 0.014, LEVEL, 0.12, m, { bevel: 0.002 }); k.steel.box(0, LEVEL / 2, 0, 0.1, LEVEL, 0.012, m, { bevel: 0.001 }); } else k.steel.lathe([[0.07, 0], [0.07, LEVEL]], 5, m);
    for (const y of door ? [2.28] : [1.4]) k.steel.box(0, y, 0, long, 0.05, 0.05, spin2(mid, turn), { bevel: 0.004 });
    k.steel.box(0, -0.05, 0, long, 0.12, 0.07, spin2(mid, turn), { bevel: 0.004 });
    if (!door) { const o: V3 = [Math.cos(g), 0, Math.sin(g)], p = (y: number, t: number): V3 => [x + (a - x) * t, y, z + (b - z) * t]; k.pane.poly([p(0.02, 0.05), p(0.02, 0.95), p(up, 0.95), p(up, 0.05)], o, I);
      if (fine) for (const s of [-1, 1]) for (const t of [0.08, 0.92]) { const [e, , h] = p(0, t); k.steel.tube(line([e, 0.02, h], [e, up, h]), 0.008, 5, I); void s; } }
    else { const p = (y: number, t: number): V3 => [x + (a - x) * t, y, z + (b - z) * t]; k.pane.poly([p(2.3, 0.05), p(2.3, 0.95), p(up, 0.95), p(up, 0.05)], [Math.cos(g), 0, Math.sin(g)], I);
      // The gates of the landing: a lattice, folded to the sides.
      for (const s of [0.09, 0.15, 0.85, 0.91]) { const [e, , h] = p(0, s); k.brass.tube(line([e, 0, h], [e, 2.26, h]), 0.008, 5, I); } }
    // The landing.
    const L = TOWER.landing * Math.cos(Math.PI / 6) + 0.12, [c, d] = hex(L, j), [e, h] = hex(L, j + 1);
    slab(k.lenses, [[x, z], [a, b], [e, h], [c, d]], 0, -0.12, k.iron, undefined, [2]); k.iron.box(0, -0.1, 0, Math.hypot(e - c, h - d) + 0.03, 0.2, 0.05, spin2([(c + e) / 2, 0, (d + h) / 2], turn), { bevel: 0.004 });
    if (fine && !door) railing(k, [c * 0.985, d * 0.985], [e * 0.985, h * 0.985]);
    else if (fine) for (const s of [0, 1]) { const q: [number, number] = s ? [e, h] : [c, d], w: [number, number] = [(c + e) / 2 + ((q[0] - (c + e) / 2) * 0.88) / 1.36, (d + h) / 2 + ((q[1] - (d + h) / 2) * 0.88) / 1.36]; railing(k, [q[0] * 0.985, q[1] * 0.985], [w[0] * 0.985, w[1] * 0.985]); }
    // Light under the landing above.
    if (fine) k.bulb.box(0, LIGHTS.tower + 0.2, 0, long * 0.8, 0.025, 0.05, spin2([mid[0] * 1.32, 0, mid[2] * 1.32], turn), { extra: [0, 0], bevel: 0.004 });
  }
  if (!fine) for (let j = 0; j < 6; j++) if (j % 3) { const L = TOWER.landing * Math.cos(Math.PI / 6) + 0.12, [c, d] = hex(L * 0.985, j), [e, h] = hex(L * 0.985, j + 1), g = (j * Math.PI) / 3; k.fence.poly([[c, 0, d], [e, 0, h], [e, 1.06, h], [c, 1.06, d]], [Math.cos(g), 0, Math.sin(g)], I); k.fence.u.splice(-8, 8, 0, 0, 2.5, 0, 2.5, 1.06, 0, 1.06); k.fence.d.splice(-16, 16, ...Array.from({ length: 4 }, () => [1, 0.5, 0.01, 0]).flat()); }
  return k;
}
const spin2 = (at: V3, turn: number) => new Matrix4().makeRotationY(turn).setPosition(...at);
/** Half of the way across: from the landing to the gallery, along x. */
export function crossing(fine: boolean): Kit {
  const k = kit(), from = TOWER.landing * Math.cos(Math.PI / 6) + 0.1, to = RIM, w = 0.86, long = to - from;
  slab(k.grating, [[from, -w], [to, -w], [to, w], [from, w]], 0, -0.045, k.iron, undefined, []);
  for (const s of [-1, 1]) {
    k.iron.box((from + to) / 2, -0.07, s * w, long, 0.2, 0.05, I, { bevel: fine ? 0.004 : 0 });
    if (fine) { for (let j = 0; j < 5; j++) railing(k, [from + (long * j) / 5, s * w], [from + (long * (j + 1)) / 5, s * w]);
      const z = s * LIGHTS.globe[0]; k.iron.lathe([[0.05, 0], [0.05, 0.12], [0.026, 0.2], [0.022, 0.9], [0.034, 0.95], [0.02, 1.0], [0.018, 1.3], [0.04, 1.33]], 10, move(LIGHTS.globe[1], 0, z)); globe(k, LIGHTS.globe[1], LIGHTS.globe[2], z, 0.085); }
    else { k.fence.poly([[from, 0, s * w], [to, 0, s * w], [to, 1.06, s * w], [from, 1.06, s * w]], [0, 0, s], I); k.fence.u.splice(-8, 8, 0, 0, long, 0, long, 1.06, 0, 1.06); k.fence.d.splice(-16, 16, ...Array.from({ length: 4 }, () => [1, 0.5, 0.01, 0]).flat()); }
  }
  // Underneath it is braced, as whoever looks up from the floor below can see.
  const bays = 6, step = long / bays;
  for (let j = 0; j <= bays; j++) k.iron.box(from + j * step, -0.115, 0, 0.07, 0.13, 2 * w - 0.05, I, { bevel: fine ? 0.004 : 0 });
  if (fine) for (let j = 0; j < bays; j++) { const a = from + j * step + 0.05, b = a + step - 0.1; for (const s of [-1, 1]) k.iron.tube(line([a, -0.125 - 0.012 * s, -s * (w - 0.06)], [b, -0.125 - 0.012 * s, s * (w - 0.06)]), 0.016, 5, I); k.iron.lathe([[0.075, -0.16], [0.075, -0.1]], 10, move((a + b) / 2, 0, 0)); }
  return k;
}
/** Half a turn of a folding gate: laths that cross, between uprights. It closes a doorway `w` to either side of x, z = 0 and is folded by squeezing it towards its posts. */
export function gate(w = 0.71, high = 2.2): Kit {
  const k = kit(), n = 6, cell = w / n;
  for (const s of [-1, 1]) {
    for (let j = 0; j <= n; j++) { const z = s * Math.max(0.0135, w - j * cell); (j === n ? k.brass : k.steel).box(0, high / 2 + 0.03, z, 0.016, high, j === n ? 0.022 : 0.012, I, { bevel: 0.002 }); }
    for (let j = 0; j < n; j++) for (let y = 0; y < 8; y++) { const a = s * Math.max(0.0135, w - j * cell), b = s * Math.max(0.0135, w - (j + 1) * cell), y0 = 0.1 + (y * (high - 0.14)) / 8, y1 = 0.1 + ((y + 1) * (high - 0.14)) / 8; k.brass.tube(line([0.009, y0, a], [0.009, y1, b]), 0.0045, 4, I); k.brass.tube(line([-0.009, y1, a], [-0.009, y0, b]), 0.0045, 4, I); }
    k.brass.box(0, 1.02, s * 0.05, 0.05, 0.16, 0.05, I, { bevel: 0.01 });
  }
  return k;
}
/** The car's own doors: narrow panes in steel, which fold in the same way. */
export function leaves(w = 0.71, high = 2.24): Kit {
  const k = kit(), n = 3, cell = w / n;
  for (const s of [-1, 1]) {
    for (let j = 0; j <= n; j++) k.steel.box(0, high / 2 + 0.03, s * Math.max(0.0135, w - j * cell), 0.026, high, 0.024, I, { bevel: 0.003 });
    for (let j = 0; j < n; j++) { const a = s * (w - j * cell), b = s * Math.max(0.0135, w - (j + 1) * cell), mid = (a + b) / 2; k.pane.poly([[0, 0.06, a], [0, 0.06, b], [0, high, b], [0, high, a]], [1, 0, 0], I); for (const y of [0.05, high]) k.steel.box(0, y, mid, 0.024, 0.04, Math.abs(a - b), I, { bevel: 0.003 }); }
    for (const x of [-0.035, 0.035]) k.brass.tube(line([x, 0.86, s * 0.045], [x, 1.24, s * 0.045]), 0.009, 7, I);
  }
  return k;
}
/** The car of the lift. Its origin is the middle of its floor, and its ways in are at either end of x. */
export function car(cables = 880, lettered = true): Kit {
  const k = kit(), d = 1.32, hex = (r: number, j: number): [number, number] => { const a = (j - 0.5) * (Math.PI / 3), q = r / Math.cos(Math.PI / 6); return [Math.cos(a) * q, Math.sin(a) * q]; }, ring = (r: number) => Array.from({ length: 6 }, (_, j) => hex(r, j)), top = 2.36;
  slab(k.oak, ring(d), 0.0, -0.1, k.steel); slab(k.steel, ring(d), top + 0.1, top, k.steel);
  k.bulb.lathe([[0.34, top - 0.02], [0.36, top - 0.035], [0.34, top - 0.05], [0.0, top - 0.055]], 24, I, { extra: [0, 0] }); k.brass.lathe([[0.42, top], [0.42, top - 0.03], [0.36, top - 0.04]], 24, I);
  for (let j = 0; j < 6; j++) {
    const [x, z] = hex(d, j), [a, b] = hex(d, j + 1), g = (j * Math.PI) / 3, turn = Math.atan2(-(b - z), a - x), long = Math.hypot(a - x, b - z), door = j % 3 === 0, mid: V3 = [(x + a) / 2, 0, (z + b) / 2];
    k.steel.box(0, top / 2, 0, 0.045, top, 0.045, move(x, 0, z, -(j - 0.5) * (Math.PI / 3)), { bevel: 0.006 });
    if (door) continue;
    k.pane.poly([[x, 0.02, z], [a, 0.02, b], [a, top, b], [x, top, z]], [Math.cos(g), 0, Math.sin(g)], I); k.brass.box(0, 0.98, 0, long - 0.06, 0.035, 0.035, spin2([mid[0] * 0.965, 0, mid[2] * 0.965], turn), { bevel: 0.01 }); k.steel.box(0, 0.12, 0, long, 0.05, 0.03, spin2(mid, turn));
  }
  // The dial over the way in, and the lever beside it.
  const board = (j: number) => spin2([Math.cos((j * Math.PI) / 3) * (d - 0.05), 0, Math.sin((j * Math.PI) / 3) * (d - 0.05)], -(j * Math.PI) / 3 - Math.PI / 2), face = (p: Part, m: Matrix4, w: number, y0: number, y1: number, z: number, uv: [number, number][], kind: number) => { p.poly([[-w, y0, z], [w, y0, z], [w, y1, z], [-w, y1, z]], [0, 0, 1], m); p.d.splice(-16, 16, ...uv.flatMap(([u, v]) => [kind, 0.5, u, v])); };
  // On one side the number of the floor and the buttons, on the other a notice.
  for (const j of [1, 4]) { const m = board(j); if (lettered) { k.brass.box(0, 1.47, 0, 0.4, 0.27, 0.03, m, { bevel: 0.008 }); k.oak.box(0, 1.47, 0.012, 0.37, 0.24, 0.02, m, { bevel: 0.004, grain: 0 }); face(k.number, m, 0.17, 1.365, 1.575, 0.0235, [[0, 0], [1, 0], [1, 1], [0, 1]], 2); }
    k.brass.box(0, 1.16, 0, 0.2, 0.26, 0.03, m, { bevel: 0.008 }); for (let y = 0; y < 4; y++) for (let x = -1; x <= 1; x++) { const b = m.clone().multiply(move(x * 0.056, 1.07 + y * 0.06, 0.015)).multiply(new Matrix4().makeRotationX(Math.PI / 2)); k.steel.lathe([[0.022, 0], [0.022, 0.007], [0.018, 0.01], [0.015, 0.008]], 16, b); k.bulb.lathe([[0.0155, 0.008], [0.01, 0.011], [0, 0.012]], 16, b, { extra: [0, 0] }); } }
  if (lettered) for (const j of [2, 5]) { const m = board(j); k.iron.box(0, 1.5, 0, 0.66, 0.2, 0.024, m, { bevel: 0.006 }); face(k.sign, m, 0.31, 1.415, 1.585, 0.0132, [[0, 1], [1, 1], [1, 0], [0, 0]], 0.5); }
  // Its sling, its wheels and its cables.
  for (const s of [-1, 1]) { k.steel.box(0, top + 0.2, s * 0.3, 1.9, 0.12, 0.05, I, { bevel: 0.004 }); for (const x of [-0.08, 0.08]) k.iron.tube(line([x, top + 0.2, s * 0.12], [x, top + cables, s * 0.12]), 0.011, 4, I); }
  k.iron.box(0, top + 0.3, 0, 0.36, 0.1, 0.5, I, { bevel: 0.01 });
  return k;
}

// ---- What there is only one of ----

/** The head of the shaft: its last wall, and a dome painted as a sky, lit by lamps that stand hidden on the cornice. There is no daylight down here. */
export function vault(): Kit {
  const k = kit(), hex = (r: number, j: number): [number, number] => { const a = -Math.PI / 2 + (j - 0.5) * (Math.PI / 3), q = r / Math.cos(Math.PI / 6); return [Math.cos(a) * q, Math.sin(a) * q]; };
  const wall = LEVEL - 0.16, { spring, eye, crown } = DOME, N = 32;
  for (let j = 0; j < 6; j++) {
    const g = -Math.PI / 2 + (j * Math.PI) / 3, inward: V3 = [-Math.cos(g), 0, -Math.sin(g)], quad = (p: Part, r0: number, y0: number, r1: number, y1: number, extra: [number, number], out: V3, w0 = 1, w1 = 1) => { const [a, b] = [hex(r0, j), hex(r0, j + 1)], [c, d] = [hex(r1, j), hex(r1, j + 1)], m = (e: [number, number], h: [number, number], t: number): [number, number] => [e[0] + (h[0] - e[0]) * t, e[1] + (h[1] - e[1]) * t], [l0, h0] = [(1 - w0) / 2, (1 + w0) / 2], [l1, h1] = [(1 - w1) / 2, (1 + w1) / 2]; const q = [m(a, b, l0), m(a, b, h0), m(c, d, h1), m(c, d, l1)], ys = [y0, y0, y1, y1]; p.poly(q.map(([x, z], n) => [x, ys[n], z] as V3), out, I, { extra }); };
    quad(k.stone, WALLS, wall, WALLS, spring, [0, 0], inward); quad(k.stone, WALLS - 0.35, spring - 0.5, WALLS - 0.35, spring + 0.16, [1, 0], inward); quad(k.stone, WALLS - 0.35, spring + 0.16, WALLS - 0.27, spring + 0.16, [1, 0], [0, 1, 0]); quad(k.brass, WALLS - 0.355, spring + 0.1, WALLS - 0.355, spring + 0.15, [1, 0], inward);
    { const [a, b] = [hex(WALLS - 0.17, j), hex(WALLS - 0.17, j + 1)]; k.bulb.tube(line([a[0], spring + 0.04, a[1]], [b[0], spring + 0.04, b[1]]), 0.03, 6, I, { extra: [0, 0] }); } quad(k.stone, WALLS - 0.35, spring - 0.5, WALLS, spring - 0.9, [1, 0], [inward[0], -0.6, inward[2]]); quad(k.stone, WALLS - 0.35, spring, WALLS - 0.02, spring, [1, 0], [0, 1, 0]);
    // The plaster, smooth from the cornice to the ring. It knows how far along and how far up it is, for the gilt borders.
    const rows = Array.from({ length: N + 1 }, (_, n) => [0, 1].map((f) => { const p = onDome(Math.min(5.99999, j + (f ? 0.99999 : 0)), n / N), a = hex(curve(n / N)[0], j + f); return k.heaven.vertex([a[0], p.at[1], a[1]], p.inward, [f, along(n / N)], {}, [along(1) - along(n / N), 0]); }));
    for (let n = 0; n < N; n++) k.heaven.i.push(rows[n][0], rows[n][1], rows[n + 1][1], rows[n][0], rows[n + 1][1], rows[n + 1][0]);
    // An iron rib at every corner, with a gilt bead along its middle and a gilt edge on either side.
    const [cx, cz] = hex(1, j).map((v) => v * Math.cos(Math.PI / 6)), steps = 40, way = Array.from({ length: steps + 1 }, (_, n) => { const t = 0.004 + (0.992 * n) / steps, [r, y] = curve(t), a = hex(r, j), [r0, y0] = curve(t - 0.004), [r1, y1] = curve(t + 0.004), dr = (r1 - r0) / Math.cos(Math.PI / 6), dy = y1 - y0, l = Math.hypot(dr, dy); return { at: [a[0], y, a[1]] as V3, inn: [(-cx * dy) / l, dr / l, (-cz * dy) / l] as V3 }; });
    const strip = (p: Part, profile: [number, number][]) => { for (let e = 1; e < profile.length; e++) { const [[u0, d0], [u1, d1]] = [profile[e - 1], profile[e]], l = Math.hypot(u1 - u0, d1 - d0), nu = -(d1 - d0) / l, nd = (u1 - u0) / l, o = p.p.length / 3; way.forEach(({ at, inn }, n) => { for (const [u, d] of [[u0, d0], [u1, d1]]) p.vertex([at[0] - cz * u + inn[0] * d, at[1] + inn[1] * d, at[2] + cx * u + inn[2] * d], [-cz * nu + inn[0] * nd, inn[1] * nd, cx * nu + inn[2] * nd], [u, n * 0.4], {}, [0, 0]); if (n) p.i.push(...facing([o + n * 2 - 2, o + n * 2 - 1, o + n * 2 + 1, o + n * 2], [0, 1, 3, 2].map((q) => p.p.slice((o + n * 2 - 2 + q) * 3, (o + n * 2 - 1 + q) * 3) as V3), [-cz * nu + inn[0] * nd, inn[1] * nd, cx * nu + inn[2] * nd])); }); } };
    strip(k.iron, [[-0.2, -0.16], [-0.2, 0.06], [-0.12, 0.09], [-0.1, 0.19], [0.1, 0.19], [0.12, 0.09], [0.2, 0.06], [0.2, -0.16]]);
    for (const c of [-0.17, 0, 0.17]) { const d = c ? 0.078 : 0.185, w = c ? 0.022 : 0.034; strip(k.brass, [[c - w, d], [c - w * 0.6, d + w * 0.8], [c + w * 0.6, d + w * 0.8], [c + w, d]]); }
    quad(k.iron, eye + 0.1, crown - 0.35, eye + 0.1, crown + 0.1, [0, 0], [Math.cos(g), 0, Math.sin(g)]); quad(k.stone, eye - 0.35, crown - 0.35, eye - 0.35, THROAT + 3, [0, 0], inward); quad(k.iron, eye - 0.35, crown - 0.35, eye + 0.1, crown - 0.35, [0, 0], [0, -1, 0]);
    const [x, z] = hex(TOWER.r, j); k.steel.lathe([[0.075, 0], [0.075, THROAT + 3 - LEVEL + 0.2]], 8, move(x, LEVEL - 0.2, z)); for (let y = LEVEL * 2 - 0.1; y < THROAT + 2; y += LEVEL) { const [a, b] = hex(TOWER.r, j + 1); k.steel.tube([[x, y, z], [a, y, b]], 0.035, 6, I); }
  }
  return k;
}
/** The two triangles of a four-sided piece, wound so that it is seen from the side its normal points to. */
function facing([a, b, c, d]: number[], [p, q, r]: V3[], n: V3) { const e = q.map((v, i) => v - p[i]), f = r.map((v, i) => v - p[i]), s = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2]; return s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; }
/** What is gilt on the painted sky. The first number of a corner's data says what it belongs to: a star, a line or a name; the last two where it is in that. */
export function gilt(chart: Chart, letters: (text: string) => { u0: number; u1: number; v0: number; v1: number; /** Width by height. */ shape: number }): Kit {
  const k = kit(), g = k.gilt, OFF = 0.02;
  const sheet = (corners: V3[], normal: V3, uv: [number, number], kind: number, own: number, inside: [number, number][]) => { const ids = corners.map((p, n) => g.vertex(p, normal, uv, { ao: kind, seed: own }, inside[n])); g.i.push(...facing(ids, corners, normal)); };
  const step = (p: V3, d: V3, s: number, e: V3, t: number): V3 => [p[0] + d[0] * s + e[0] * t, p[1] + d[1] * s + e[1] * t, p[2] + d[2] * s + e[2] * t], SQUARE: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  chart.stars.forEach((s, n) => { const { at, right, up, inward } = onDome(s.a, s.t, OFF), size = Math.max(s.r * 1.1, 0.05); sheet(SQUARE.map(([x, y]) => step(at, right, x * size, up, y * size)), inward, [s.r, 0], 0, (n * 0.618) % 1, SQUARE.map(([x, y]) => [x * size, y * size])); });
  for (const [p, q] of chart.lines) {
    const n = Math.max(2, Math.ceil(Math.hypot(...onDome(p.a, p.t).at.map((v, i) => v - onDome(q.a, q.t).at[i])) / 0.4)), way = Array.from({ length: n + 1 }, (_, i) => onDome(p.a + ((q.a - p.a) * i) / n, p.t + ((q.t - p.t) * i) / n, OFF)), long = [0]; for (let i = 1; i <= n; i++) long.push(long[i - 1] + Math.hypot(...way[i].at.map((v, d) => v - way[i - 1].at[d])));
    // From the edge of one star to the edge of the other.
    const from = p.r + 0.05, to = long[n] - q.r - 0.05;
    for (let i = 1; i <= n; i++) { const [a, b] = [way[i - 1], way[i]], d = b.at.map((v, e) => v - a.at[e]) as V3, l = Math.hypot(...d) || 1, side = [d[1] * a.inward[2] - d[2] * a.inward[1], d[2] * a.inward[0] - d[0] * a.inward[2], d[0] * a.inward[1] - d[1] * a.inward[0]].map((v) => v / l) as V3; sheet([step(a.at, side, -0.05, side, 0), step(b.at, side, -0.05, side, 0), step(b.at, side, 0.05, side, 0), step(a.at, side, 0.05, side, 0)], a.inward, [from, to], 1, 0.5, [[long[i - 1], -0.05], [long[i], -0.05], [long[i], 0.05], [long[i - 1], 0.05]]); }
  }
  for (const s of chart.names) { const { at, right, up, inward } = onDome(s.a, s.t, OFF), { u0, u1, v0, v1, shape } = letters(s.text); sheet(SQUARE.map(([x, y]) => step(at, right, (x * s.high * shape) / 2, up, (y * s.high) / 2)), inward, [0, 0], 2, 0.5, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
  return k;
}
/** The vault over the aisles of the first floor: half an ellipse from case to case. */
const VAULT = { foot: LEVEL + 0.14, rise: 3.1 }, bow = (a: number, inside = 0): [number, number] => [(FRONT - inside) * Math.cos(a), VAULT.foot + (VAULT.rise - inside) * Math.sin(a)];
/** An arch of brick under that vault, on two stones. It stands across the aisle. */
export function arch(): Kit {
  const k = kit(), N = 28, W = 0.21, D = 0.13; let s = 0;
  for (let n = 0; n < N; n++) {
    const [a, b] = [(Math.PI * n) / N, (Math.PI * (n + 1)) / N], p = bow(a, D), q = bow(b, D), P = bow(a, -0.02), Q = bow(b, -0.02), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const face = (points: V3[], normals: V3[], uv: [number, number][]) => { const ids = points.map((v, e) => k.brick.vertex(v, normals[e], uv[e], {}, [1, 0])); k.brick.i.push(...facing(ids, points, normals[0])); }, inward = (c: number): V3 => { const x = -Math.cos(c) * VAULT.rise, y = -Math.sin(c) * FRONT, z = Math.hypot(x, y); return [x / z, y / z, 0]; };
    face([[p[0], p[1], W], [p[0], p[1], -W], [q[0], q[1], -W], [q[0], q[1], W]], [inward(a), inward(a), inward(b), inward(b)], [[0, s], [2 * W, s], [2 * W, s + l], [0, s + l]]);
    face([[p[0], p[1], W], [q[0], q[1], W], [Q[0], Q[1], W], [P[0], P[1], W]], [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], [[0, s], [0, s + l], [D, s + l], [D, s]]);
    face([[p[0], p[1], -W], [P[0], P[1], -W], [Q[0], Q[1], -W], [q[0], q[1], -W]], [[0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]], [[0, s], [D, s], [D, s + l], [0, s + l]]);
    s += l;
  }
  for (const e of [-1, 1]) { k.stone.box(e * (FRONT - 0.03), VAULT.foot - 0.06, 0, 0.3, 0.14, W * 2 + 0.06, I, { bevel: 0.012, extra: [1, 0] }); k.stone.box(e * (FRONT + 0.0), VAULT.foot - 0.15, 0, 0.26, 0.08, W * 2 - 0.02, I, { bevel: 0.012, extra: [1, 0] }); }
  return k;
}
/** What runs over the whole length of an aisle on the first floor, on one side: a string of stone on top of the cases, and half of the vault. */
export function overhead(): Kit {
  const k = kit(), N = 14, run = (p: Part, list: { u: number; y: number; n: V3; s: number }[]) => { for (let j = 1; j < list.length; j++) for (let s = 0; s < 3; s++) { const [a, b] = [list[j - 1], list[j]], o = p.p.length / 3; for (const [q, v] of [[a, s], [b, s], [b, s + 1], [a, s + 1]] as const) p.vertex([q.u, q.y, v], q.n, [q.s, q.s], {}, [1, 1]); p.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  const foot = VAULT.foot, low = LEVEL - 0.044;
  run(k.stone, [{ u: FRONT + 0.34, y: low, n: [0, -1, 0], s: 0 }, { u: FRONT - 0.07, y: low, n: [0, -1, 0], s: 0.4 }]); run(k.stone, [{ u: FRONT - 0.07, y: low, n: [-1, 0, 0], s: 0.4 }, { u: FRONT - 0.07, y: foot - 0.03, n: [-1, 0, 0], s: 0.6 }]); run(k.stone, [{ u: FRONT - 0.07, y: foot - 0.03, n: [0, 1, 0], s: 0.6 }, { u: FRONT + 0.05, y: foot - 0.03, n: [0, 1, 0], s: 0.7 }]);
  run(k.stone, [{ u: FRONT + 0.05, y: 2.6, n: [-1, 0, 0], s: 0 }, { u: FRONT + 0.05, y: low, n: [-1, 0, 0], s: 0.3 }]);
  let s = 0, last = bow(0); run(k.brick, Array.from({ length: N + 1 }, (_, j) => { const a = (Math.PI / 2) * (j / N), p = bow(a), x = -Math.cos(a) * VAULT.rise, y = -Math.sin(a) * FRONT, l = Math.hypot(x, y); s += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; return { u: p[0], y: j ? p[1] : p[1] - 0.04, n: [x / l, y / l, 0] as V3, s }; }));
  return k;
}
/** The ground under the aisles of the last floor, a storey below them, and the wall from there up to their cases, on one side. */
export function ground(): Kit {
  const k = kit(), D = -LEVEL - 0.002, run = (u0: number, y0: number, u1: number, y1: number, n: V3, t: number) => { for (let s = 0; s < 3; s++) { const o = k.stone.p.length / 3; for (const [u, y, v, e] of [[u0, y0, s, t], [u1, y1, s, t + Math.hypot(u1 - u0, y1 - y0)], [u1, y1, s + 1, t + Math.hypot(u1 - u0, y1 - y0)], [u0, y0, s + 1, t]]) k.stone.vertex([u, y, v], n, [e, e], {}, [0, 1]); k.stone.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  run(0, D, FRONT + 0.02, D, [0, 1, 0], 0); run(FRONT + 0.02, D, FRONT + 0.02, 0.0, [-1, 0, 0], 0.03); return k;
}
/** The foot of the shaft, a storey below its last gallery. */
export function pit(): Kit {
  const k = kit(), hex = (r: number, j: number): [number, number] => { const a = -Math.PI / 2 + (j - 0.5) * (Math.PI / 3), q = r / Math.cos(Math.PI / 6); return [Math.cos(a) * q, Math.sin(a) * q]; };
  k.stone.poly(Array.from({ length: 6 }, (_, j) => { const [x, z] = hex(WALLS, j); return [x, -LEVEL, z] as V3; }), [0, 1, 0], I);
  for (let j = 0; j < 6; j++) { const [a, b] = [hex(WALLS, j), hex(WALLS, j + 1)], g = -Math.PI / 2 + (j * Math.PI) / 3; const at = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t], half = PORTAL / Math.hypot(b[0] - a[0], b[1] - a[1]);
    // Open below the mouth of an aisle, where the ground goes on.
    for (const [s, t] of [[0, 0.5 - half], [0.5 + half, 1]]) k.stone.poly([at(s, -LEVEL), at(t, -LEVEL), at(t, -0.16), at(s, -0.16)], [-Math.cos(g), 0, -Math.sin(g)], I); }
  return k;
}
/** What runs along an aisle on one side: the walk, its girder, and the top of the case. The third number of a corner says which of four places it lies at. */
export function strip(): Kit {
  const k = kit(), run = (p: Part, u0: number, y0: number, u1: number, y1: number, normal: V3, ao = 1) => { for (let s = 0; s < 3; s++) { const o = p.p.length / 3; for (const [u, y, v] of [[u0, y0, s], [u1, y1, s], [u1, y1, s + 1], [u0, y0, s + 1]]) p.vertex([u, y, v], normal, [u + y, y], { ao }, [0, p === k.grating ? 0 : 1]);
    // Outwards from the middle and upwards; the other side of the canyon mirrors it, so both faces are drawn.
    p.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  run(k.grating, LEDGE, 0, FRONT + 0.01, 0, [0, 1, 0]);
  run(k.iron, LEDGE, 0.02, LEDGE, -0.17, [-1, 0, 0]); run(k.iron, LEDGE, -0.17, LEDGE + 0.06, -0.17, [0, -1, 0]); run(k.iron, LEDGE + 0.06, -0.17, LEDGE + 0.06, 0.02, [1, 0, 0]); run(k.iron, LEDGE, 0.02, LEDGE + 0.06, 0.02, [0, 1, 0]);
  run(k.iron, 3.5, -0.05, 3.5, -0.13, [-1, 0, 0]); run(k.iron, 3.5, -0.05, 3.5, -0.13, [1, 0, 0]);
  run(k.fence, LEDGE + 0.04, 0, LEDGE + 0.04, 1.06, [-1, 0, 0]);
  for (let c = 0; c < k.fence.d.length; c += 4) k.fence.d[c + 2] = 0;
  return k;
}
export function walls() {
  const g = new BufferGeometry(), p: number[] = [], i: number[] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) { const o = p.length / 3; p.push(x, y, 0, x + 1, y, 0, x + 1, y + 1, 0, x, y + 1, 0); i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("data", new BufferAttribute(new Float32Array((p.length / 3) * 4), 4)); g.setIndex(i);
  return g;
}
