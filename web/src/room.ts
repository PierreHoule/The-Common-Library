// The Rotunda: every fixed surface, grouped by material. Pure geometry, so it also runs offline.

import { CatmullRomCurve3, ExtrudeGeometry, Matrix4, Path, Shape, ShapeGeometry, Vector3 } from "three";
import { dice, frame, Part, stands, type Finish } from "./build.ts";
import {
  ARCHES, BOARD, CABINETS, CASE, DESK, DRAWER, EDGE, FACETS, GALLERY, GALLERY_ROWS, GROUND_ROWS, HALF, isArch, isWindow, LECTERN, LIFT,
  LANDING, NEWEL, onLanding, OPENINGS, RISE, slots, SPRING, STAIR, STAIR_X, STAIR_Z, STEP, WALL, WING,
} from "./plan.ts";
import { WORKS } from "./liftplan.ts";
import { DECK, RISE as UP } from "./ring.ts";
import { risers } from "./risers.ts";

export type Parts = Record<"oak" | "stone" | "floor" | "brass" | "iron" | "paint" | "leather" | "glass" | "glow" | "shade" | "shell", Part>;

const ALL = Array.from({ length: FACETS }, (_, k) => k);
const CASES = ALL.filter((k) => !isArch(k));
/** All but the two on either side of the doorway to the sun room. */
const STAIR_UP = Math.round(UP.angle / STEP), PLAIN = ALL.filter((k) => k !== STAIR_UP && k !== STAIR_UP - 1);
const I = new Matrix4();
export const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

function archShape(w: number, h: number, hole: { w: number; sill: number; spring: number }) {
  const s = new Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([x, y]) => ({ x, y })) as never);
  s.holes.push(archPath(hole.w, hole.sill, hole.spring));
  return s;
}
export function archPath<T extends Path>(w: number, sill: number, spring: number, p: T = new Path() as T) {
  p.moveTo(-w / 2, sill); p.lineTo(w / 2, sill); p.lineTo(w / 2, spring);
  p.absarc(0, spring, w / 2, 0, Math.PI, false);
  p.lineTo(-w / 2, sill);
  return p;
}
/** A raised moulding following an arch, from the sill line up one side and down the other. */
export function archivolt(part: Part, w: number, sill: number, spring: number, broad: number, deep: number, m: Matrix4, f: Finish) {
  const s = new Shape(), r = w / 2;
  s.moveTo(r, sill); s.lineTo(r + broad, sill); s.lineTo(r + broad, spring); s.absarc(0, spring, r + broad, 0, Math.PI, false);
  s.lineTo(-r - broad, sill); s.lineTo(-r, sill); s.lineTo(-r, spring); s.absarc(0, spring, r, Math.PI, 0, true);
  part.add(new ExtrudeGeometry(s, { depth: deep, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 14 }), m, f);
}

function bookcase(P: Parts, facet: number, level: 0 | 1, r: () => number) {
  const m = frame((facet + 0.5) * STEP, CASE), rows = level ? GALLERY_ROWS : GROUND_ROWS, floor = level ? GALLERY : 0;
  const top = rows.base + rows.pitch.reduce((s, v) => s + v, 0), o = P.oak;
  const wood = (grain: 0 | 1 | 2, ao = 1, bevel = 0.004): Finish => ({ grain, ao, bevel, seed: r() });
  o.poly([[-0.88, floor, -0.335], [0.88, floor, -0.335], [0.88, top, -0.335], [-0.88, top, -0.335]], [0, 0, 1], m, wood(1, 0.4));
  for (const s of [-1, 1]) {
    o.box(s * (HALF + 0.02), (floor + top) / 2, -0.165, 0.04, top - floor, 0.33, m, wood(1, 0.85));
    // Pilaster, fluted, with base and capital. Its twin on the next case completes it.
    o.box(s * 0.945, (floor + top) / 2, -0.03, 0.125, top - floor, 0.11, m, wood(1, 1, 0.006));
    for (const x of [-0.034, 0, 0.034]) o.box(s * 0.945 + x, (rows.base + top) / 2 + 0.02, 0.028, 0.017, top - rows.base - 0.16, 0.014, m, wood(1, 1, 0.006));
    o.box(s * 0.945, floor + 0.09, -0.02, 0.15, 0.18, 0.15, m, wood(0, 1, 0.01));
    o.box(s * 0.945, top - 0.03, -0.012, 0.15, 0.05, 0.15, m, wood(0, 1, 0.012));
  }
  let y = rows.base;
  for (const p of [...rows.pitch, 0]) {
    o.box(0, y - BOARD / 2, -0.17, HALF * 2, BOARD, 0.33, m, wood(0, 0.9, 0.005));
    y += p;
  }
  // Panelled base.
  const h = rows.base - BOARD - floor;
  o.box(0, floor + h / 2, -0.05, HALF * 2, h, 0.03, m, wood(0, 0.9));
  o.box(0, floor + 0.05, -0.012, HALF * 2, 0.1, 0.06, m, wood(0, 0.95, 0.012));
  for (const x of [-0.425, 0.425]) {
    const w = 0.74, ph = h - 0.2;
    o.box(x, floor + 0.1 + ph / 2 + 0.03, -0.034, w, ph, 0.02, m, wood(1, 0.95, 0.018));
    o.box(x, floor + 0.1 + ph / 2 + 0.03, -0.024, w - 0.1, ph - 0.1, 0.02, m, wood(1, 1, 0.016));
    if (!level) P.brass.lathe([[0.006, 0], [0.006, 0.014], [0.014, 0.02], [0.013, 0.03], [0.0, 0.034]], 10,
      m.clone().multiply(move(x + (x < 0 ? 0.3 : -0.3), floor + h / 2 + 0.06, -0.016)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  }
  for (const s of [-1, 1]) o.box(s * 0.945, top + 0.11, -0.03, 0.14, 0.2, 0.09, m, wood(1, 1, 0.008));
  // Frieze, where the brass subject plate sits.
  o.box(0, top + 0.11, -0.05, 1.86, 0.2, 0.05, m, wood(0, 1, 0.006));
}

const sconce = (P: Parts, corner: number, y: number) => bracket(P, frame(corner * STEP, (CASE - 0.02) / Math.cos(STEP / 2), y));
/** A brass bracket with a small lamp under a shade, 43 cm out from the wall. */
export function bracket(P: Parts, m: Matrix4) {
  P.brass.lathe([[0.0, 0], [0.032, 0], [0.034, 0.008], [0.02, 0.016], [0.0, 0.02]], 14, m.clone().multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  const reach = 0.43;
  P.brass.tube(Array.from({ length: 11 }, (_, k) => {
    const t = k / 10;
    return [0, 0.11 * Math.sin(t * Math.PI) + 0.03 * t, reach * t] as [number, number, number];
  }), 0.0075, 7, m);
  const s = m.clone().multiply(move(0, 0, reach));
  P.brass.lathe([[0.075, -0.085], [0.077, -0.08], [0.062, -0.03], [0.03, 0.01], [0.014, 0.02], [0.012, 0.04], [0, 0.044]], 18, s);
  P.shade.lathe([[0.012, 0.0], [0.03, -0.012], [0.058, -0.045], [0.072, -0.083]].reverse() as [number, number][], 18, s, { extra: [1, 0] });
  P.glow.lathe([[0, -0.066], [0.016, -0.058], [0.021, -0.04], [0.014, -0.02], [0, -0.01]], 10, s, { extra: [1, 0] });
}

function arch(P: Parts, corner: number, r: () => number) {
  const half = STEP, reach = (WALL / Math.cos(STEP / 2)), d = reach * Math.cos(half) - 0.06, width = 2 * reach * Math.sin(half);
  const m = frame(corner * STEP, d), W = 2.0, spring = 1.78, seed = r();
  const wall = new Shape();
  wall.moveTo(-width / 2, 0); wall.lineTo(-W / 2, 0); wall.lineTo(-W / 2, spring); wall.absarc(0, spring, W / 2, Math.PI, 0, true); wall.lineTo(W / 2, 0);
  wall.lineTo(width / 2, 0); wall.lineTo(width / 2, 3.02); wall.lineTo(-width / 2, 3.02);
  P.stone.add(new ExtrudeGeometry(wall, { depth: 0.5, bevelEnabled: false, curveSegments: 16 }),
    m.clone().multiply(move(0, 0, -0.5)), { seed });
  archivolt(P.stone, W, 0, spring, 0.2, 0.05, m, { seed: r(), extra: [1, 0] });
  archivolt(P.stone, W + 0.26, 0, spring, 0.05, 0.075, m, { seed: r(), extra: [1, 0] });
  P.stone.box(0, spring + W / 2 + 0.09, 0.05, 0.2, 0.3, 0.14, m, { bevel: 0.015, seed: r(), extra: [1, 0] });
  for (const s of [-1, 1]) {
    P.stone.box(s * (W / 2 + 0.11), spring, 0.05, 0.3, 0.09, 0.13, m, { bevel: 0.018, seed: r(), extra: [1, 0] });
    P.stone.box(s * (W / 2 + 0.13), 0.14, 0.04, 0.32, 0.28, 0.13, m, { bevel: 0.02, seed: r(), extra: [1, 0] });
    P.stone.box(s * (width / 2 - 0.15), 1.5, 0.03, 0.26, 3.0, 0.1, m, { bevel: 0.015, seed: r(), extra: [1, 0] });
  }
  // A board for the name, standing clear of the angled gallery front.
  const board = frame(corner * STEP, EDGE - 0.2);
  P.oak.box(0, 3.13, -0.13, 3.36, 0.25, 0.28, board, { grain: 0, seed: r(), bevel: 0.012 });
  for (const y of [3.0, 3.26]) P.oak.box(0, y, -0.12, 3.44, 0.03, 0.32, board, { grain: 0, seed: r(), bevel: 0.01 });
  // A vaulted passage to one of the wings. Its doors are in fittings.ts.
  const far = -5.3, R = W / 2 + 0.004, open = corner === 6, line: [number, number][] = [[R, 0], [R, spring]];        // tucked behind the wall, so no light shows at the joint
  for (let k = 1; k <= 16; k++) line.push([Math.cos((k / 16) * Math.PI) * R, spring + Math.sin((k / 16) * Math.PI) * R]);
  line.push([-R, 0]);
  // The lift to the stacks is beside this passage, through a doorway in its wall.
  const lift = d - LIFT.z, from = lift + LIFT.half, to = lift - LIFT.half;
  for (let k = 1; k < line.length; k++) {
    const [x0, y0] = line[k - 1], [x1, y1] = line[k];
    for (const [a, b] of open && k < 5 ? [[-0.42, from], [to, far]] : [[-0.42, far]]) P.stone.poly([[x0, y0, a], [x1, y1, a], [x1, y1, b], [x0, y0, b]], [-(y1 - y0), x1 - x0, 0].map((v) => v) as [number, number, number], m, { seed: 0.3 });
  }
  if (open) hoistway(P, m, lift, far, r);
  for (const s of open ? [-1] : [-1, 1]) P.shell.poly([[s * 1.4, -0.1, -0.45], [s * 1.4, -0.1, far - 0.4], [s * 1.4, 3.3, far - 0.4], [s * 1.4, 3.3, -0.45]], [-s, 0, 0], m);
  P.shell.poly([[-1.5, 3.25, -0.45], [1.5, 3.25, -0.45], [1.5, 3.25, far - 0.4], [-1.5, 3.25, far - 0.4]], [0, -1, 0], m);
  P.shell.poly([[-1.5, -0.1, far - 0.3], [1.5, -0.1, far - 0.3], [1.5, 3.3, far - 0.3], [-1.5, 3.3, far - 0.3]], [0, 0, 1], m);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    let z = -1.15 - k * 1.13, w = 1.12;
    if (open && s > 0 && (k === 1 || k === 2)) { const a = k === 1 ? z + 0.56 : from - 2 * LIFT.half - 0.08, b = k === 1 ? from + 0.08 : z - 0.56; z = (a + b) / 2; w = a - b; }        // shorter on either side of the doorway
    P.oak.box(s * (W / 2 - 0.02), 0.62, z, 0.04, 1.24, w, m, { grain: 1, seed: r() });
    P.oak.box(s * (W / 2 - 0.045), 0.66, z, 0.03, 0.86, w - 0.26, m, { grain: 1, seed: r(), bevel: 0.014 });
    P.oak.box(s * (W / 2 - 0.05), 1.26, z, 0.09, 0.05, w + 0.01, m, { grain: 2, seed: r(), bevel: 0.012 });
  }
  for (const z of [-1.9, -3.6]) archivolt(P.stone, W - 0.12, 0, spring, 0.09, 0.2, m.clone().multiply(move(0, 0, z)), { seed: r(), extra: [1, 0] });
  const door = m.clone().multiply(move(0, 0, far));
  archivolt(P.oak, WING.door.w, 0, WING.door.spring, 0.13, 0.09, door, { seed: 0.6, grain: 1 });
  lobby(P, door);
  // Hanging lantern in the passage.
  const lamp = frame(corner * STEP, 10.3, 2.38);
  P.iron.tube([[0, 0.12, 0], [0, 0.45, 0]], 0.006, 6, lamp);
  P.brass.lathe([[0.0, 0.16], [0.02, 0.15], [0.09, 0.09], [0.095, 0.08], [0.02, 0.09]].reverse() as [number, number][], 12, lamp);
  P.glow.lathe(globe(0.064, 0), 28, lamp, { extra: [0.55, 0] });
  P.brass.lathe([[0, -0.125], [0.012, -0.11], [0.05, -0.09], [0.055, -0.08], [0.02, -0.075]], 12, lamp);
}
/** The shaft of the lift to the stacks, and the doorway to it. x runs from the middle of the passage into the wall. */
function hoistway(P: Parts, m: Matrix4, z: number, far: number, r: () => number) {
  const { half, high, car } = LIFT, X = -LIFT.x, near = 1.3, back = X + 1.62, side = 1.62, low = -5, top = DECK - 0.03, face = 0.8;
  // Walls of the shaft, going down out of sight. In the farthest is the window of the lift's machine room: see liftplan.ts.
  { const w = WORKS.window, un = m.clone().invert(), at = (v: number) => new Vector3(-4.444, 0, v).applyMatrix4(un).z, [a, b] = [at(w.from), at(w.to)].sort((p, q) => p - q);
    for (const [z0, z1, y0, y1] of [[z - side, a, low, top], [b, z + side, low, top], [a, b, low, w.low], [a, b, w.high, top]]) P.stone.poly([[back, y0, z0], [back, y0, z1], [back, y1, z1], [back, y1, z0]], [-1, 0, 0], m, { seed: 0.35, ao: 0.9 }); }
  for (const s of [-1, 1]) {
    P.stone.poly([[near, low, z + s * side], [back, low, z + s * side], [back, top, z + s * side], [near, top, z + s * side]], [0, 0, -s], m, { seed: 0.6, ao: 0.9 });
    P.stone.poly([[near, low, z + s * half], [near, low, z + s * side], [near, top, z + s * side], [near, top, z + s * half]], [1, 0, 0], m, { seed: 0.2, ao: 0.8 });
    // The reveal, and the door-case of iron and brass, which stands clear of the vault.
    P.stone.poly([[face, 0, z + s * half], [near, 0, z + s * half], [near, high, z + s * half], [face, high, z + s * half]], [0, 0, -s], m, { seed: 0.4, extra: [1, 0] });
    P.iron.box((face + 1.0) / 2, high / 2 + 0.14, z + s * (half + 0.045), 1.0 - face + 0.04, high + 0.28, 0.1, m, { bevel: 0.008, seed: r() });
    P.iron.box(face - 0.015, high / 2, z + s * (half + 0.045), 0.03, high - 0.1, 0.055, m, { bevel: 0.01, seed: r() });
    P.brass.box(face - 0.02, 0.09, z + s * (half + 0.045), 0.05, 0.18, 0.115, m, { bevel: 0.006 }); P.brass.box(face - 0.012, high + 0.0, z + s * (half + 0.045), 0.05, 0.03, 0.115, m, { bevel: 0.006 });
    for (let k = 0; k < 9; k++) P.iron.lathe([[0.011, 0], [0.009, 0.007], [0, 0.01]], 8, m.clone().multiply(move(face - 0.03, 0.3 + k * 0.2, z + s * (half + 0.045))).multiply(new Matrix4().makeRotationZ(Math.PI / 2)));
    // Rails that the car runs on, and a lamp to see the shaft by.
    P.iron.box(X, (low + top) / 2, z + s * (side - 0.05), 0.07, top - low, 0.1, m, { bevel: 0.004 }); P.iron.box(X, (low + top) / 2, z + s * (side - 0.11), 0.16, top - low, 0.014, m, { bevel: 0.002 });
  }
  P.stone.poly([[near, high, z - half], [near, high, z + half], [near, top, z + half], [near, top, z - half]], [1, 0, 0], m, { seed: 0.2, ao: 0.8 });
  P.stone.poly([[near, low, z - half], [near, low, z + half], [near, -0.1, z + half], [near, -0.1, z - half]], [1, 0, 0], m, { seed: 0.2, ao: 0.6 });
  P.stone.poly([[face, high, z - half], [near, high, z - half], [near, high, z + half], [face, high, z + half]], [0, -1, 0], m, { seed: 0.4, extra: [1, 0] });
  // The lintel, with room for a name, and the sill up to the floor of the car.
  P.iron.box((face + 1.02) / 2, high + 0.14, z, 1.02 - face, 0.28, half * 2 + 0.2, m, { bevel: 0.01, seed: 0.3 });
  for (const y of [0.02, 0.265]) P.brass.box(face - 0.008, high + y, z, 0.03, 0.022, half * 2 + 0.2, m, { bevel: 0.006 });
  P.iron.box((0.99 + X - car) / 2, -0.033, z, X - car - 0.99, 0.06, half * 2 + 0.24, m, { bevel: 0.004 }); P.brass.box(1.04, 0.002, z, 0.09, 0.012, half * 2, m, { bevel: 0.003 });
  // What keeps daylight out of it all.
  const a = 1.4, b = back + 0.14, u = z + side + 0.14, v = z - side - 0.14, Y = 3.3;
  for (const [p, q] of [[-0.45, u], [v, far - 0.1]]) P.shell.poly([[a, -0.1, p], [a, -0.1, q], [a, Y, q], [a, Y, p]], [-1, 0, 0], m);
  P.shell.poly([[a, Y - 0.1, u], [a, Y - 0.1, v], [a, top + 0.14, v], [a, top + 0.14, u]], [-1, 0, 0], m); P.shell.poly([[b, low, u], [b, low, v], [b, top + 0.14, v], [b, top + 0.14, u]], [-1, 0, 0], m);
  for (const [w, n] of [[u, -1], [v, 1]]) P.shell.poly([[a, low, w], [b, low, w], [b, top + 0.14, w], [a, top + 0.14, w]], [0, 0, n], m);
  for (const [y, n] of [[low, 1]]) P.shell.poly([[a, y, u], [b, y, u], [b, y, v], [a, y, v]], [0, n, 0], m);
}
/** The end of a passage: the wall round its doorway, and the way through to the wall of the wing behind it. */
function lobby(P: Parts, door: Matrix4) {
  const { w, spring } = WING.door, n = 14, arc = (r: number) => Array.from({ length: n + 1 }, (_, k): [number, number] => { const a = (k / n) * Math.PI; return [Math.cos(a) * r, spring + Math.sin(a) * r]; }), top = 3.0, deep = -0.3, stone = { seed: 0.4, extra: [1, 0] as [number, number] };
  const outer = arc(w / 2), inner = arc(w / 2 - 0.022), wide = (x: number) => x * (1.2 / (w / 2));
  for (const s of [-1, 1]) {
    P.stone.poly([[s * w / 2, 0, 0], [s * 1.2, 0, 0], [s * 1.2, spring, 0], [s * w / 2, spring, 0]], [0, 0, 1], door, { seed: 0.7 }); P.stone.poly([[s * w / 2, spring, 0], [s * 1.2, spring, 0], [s * 1.2, top, 0]], [0, 0, 1], door, { seed: 0.7 });
    P.stone.poly([[s * w / 2, 0, 0], [s * w / 2, spring, 0], [s * w / 2, spring, deep], [s * w / 2, 0, deep]], [-s, 0, 0], door, stone); P.oak.box(s * (w / 2 - 0.011), spring / 2, -0.225, 0.022, spring, 0.035, door, { grain: 1, seed: 0.3, bevel: 0.003 });
  }
  for (let k = 0; k < n; k++) {
    const [x0, y0] = outer[k], [x1, y1] = outer[k + 1], [a0, b0] = inner[k], [a1, b1] = inner[k + 1], down: [number, number, number] = [-(x0 + x1), -(y0 + y1 - 2 * spring), 0];
    P.stone.poly([[x0, y0, 0], [wide(x0), top, 0], [wide(x1), top, 0], [x1, y1, 0]], [0, 0, 1], door, { seed: 0.7 }); P.stone.poly([[x0, y0, 0], [x1, y1, 0], [x1, y1, deep], [x0, y0, deep]], down, door, stone);
    P.oak.poly([[x0, y0, -0.2075], [x1, y1, -0.2075], [a1, b1, -0.2075], [a0, b0, -0.2075]], [0, 0, 1], door, { seed: 0.3 }); P.oak.poly([[a0, b0, -0.2075], [a1, b1, -0.2075], [a1, b1, -0.2425], [a0, b0, -0.2425]], down, door, { seed: 0.3 });
  }
  P.brass.box(0, 0.003, -0.275, w, 0.012, 0.08, door, { bevel: 0.003 });
}

/** `where`: a list of the places where its balusters stand, for turned.ts. */
function balustrade(P: Parts, r: () => number, where: number[]) {
  const d = EDGE + 0.07, half = d * Math.tan(STEP / 2);
  for (const k of ALL) {
    const m = frame((k + 0.5) * STEP, d, GALLERY);
    const after = OPENINGS.includes(k), ahead = OPENINGS.includes(k + 1), gap = k === Math.round(STAIR.angle / STEP), x0 = gap ? -half + LANDING.gap[1] + 0.02 : after ? -half + 0.43 : -half, x1 = ahead ? half - 0.43 : half, w = x1 - x0, mid = (x0 + x1) / 2;
    P.oak.box(mid, 0.1, 0, w, 0.07, 0.1, m, { grain: 0, seed: r(), bevel: 0.012 });
    P.oak.box(mid, 0.875, 0, w + 0.02, 0.05, 0.13, m, { grain: 0, seed: r(), bevel: 0.018 });
    P.oak.box(mid, 0.84, 0, w, 0.04, 0.08, m, { grain: 0, seed: r(), bevel: 0.008 });
    const n = Math.round(w / 0.125);
    for (let j = 0; j < n; j++) { const at = m.clone().multiply(move(x0 + ((j + 0.5) * w) / n, 0.13, 0)), seed = r(); where.push(...stands(at, seed)); P.oak.lathe(TURNED, 9, at, { seed, grain: 1 }); }
    if (!after) P.oak.box(-half, 0.46, 0, 0.11, 0.92, 0.12, m, { grain: 1, seed: r(), bevel: 0.01 });
    if (!after) P.oak.lathe([[0.03, 0], [0.05, 0.02], [0.056, 0.05], [0.04, 0.085], [0, 0.1]], 12, m.clone().multiply(move(-half, 0.9, 0)), { seed: r() });
    for (const x of ahead ? [x1] : after || gap ? [x0] : []) P.oak.box(x, 0.47, 0, 0.09, 0.94, 0.11, m, { grain: 1, seed: r(), bevel: 0.01 });
  }
}

/** Above the arch to the north a doorway leads from the gallery to the stair up to the sun room. The wall on either side of it is panelled, and the cornice breaks round its frame. */
function gateway(P: Parts, corner: number, u: number, r: () => number) {
  const half = UP.half, high = 5.28, side = 0.17, edge = half + side, f = (more: Finish = {}): Finish => ({ seed: r(), ...more });
  for (const s of [-1, 1]) {
    // One facet on either side: x runs from the corner with the doorway to the corner with the bookcase.
    const m = frame((corner + s * 0.5) * STEP, 0), at = (d: number) => d * Math.tan(STEP / 2), X = (d: number, x: number) => s * (x - at(d)), from = (d: number) => (edge - d * Math.sin(STEP / 2) * 0) / Math.cos(STEP / 2);
    const strip = (part: Part, profile: [number, number][], x0: number, f: Finish) => { for (let k = 1; k < profile.length; k++) { const [d0, y0] = profile[k - 1], [d1, y1] = profile[k], l = Math.hypot(d1 - d0, y1 - y0); part.poly([[X(d0, x0), y0, -d0], [X(d0, 2 * at(d0)), y0, -d0], [X(d1, 2 * at(d1)), y1, -d1], [X(d1, x0), y1, -d1]], [0, (d1 - d0) / l, (y1 - y0) / l], m, f); } };
    strip(P.stone, [[WALL, GALLERY], [WALL, 5.96]], from(WALL) - 0.09, f()); strip(P.shell, [[WALL + 0.47, 3.0], [WALL + 0.47, 6.0]], from(WALL) - 0.02, {});
    strip(P.oak, [[CASE + 0.03, u], [CASE - 0.02, u + 0.01], [CASE - 0.02, u + 0.05], [CASE - 0.12, u + 0.14], [CASE - 0.12, u + 0.18], [WALL, u + 0.18]], from(CASE), f());
    const d = CASE + 0.02, x0 = from(d), x1 = 2 * at(d), mid = (x0 + x1) / 2, w = x1 - x0 + 0.01, q = m.clone().multiply(move(X(d, mid), 0, -d));
    P.oak.box(0, (GALLERY + u) / 2, -0.03, w, u - GALLERY, 0.04, q, f({ grain: 1 })); P.oak.box(0, GALLERY + 0.05, 0.02, w, 0.1, 0.05, q, f({ bevel: 0.012 }));
    for (const x of [-w / 4, w / 4]) for (const [y, h] of [[GALLERY + 0.36, 0.48], [GALLERY + 1.24, 1.08]]) { P.oak.box(x * 0.98, y, 0, w / 2 - 0.09, h, 0.03, q, f({ grain: 1, bevel: 0.016 })); P.oak.box(x * 0.98, y, 0.012, w / 2 - 0.22, h - 0.14, 0.03, q, f({ grain: 1, bevel: 0.02 })); }
  }
  // Over the doorway, and its frame.
  const m = frame(corner * STEP, CASE + 0.06), top = 5.96; P.stone.poly([[-edge, high, -0.36], [edge, high, -0.36], [edge, top, -0.36], [-edge, top, -0.36]], [0, 0, 1], m, f({ extra: [1, 0] })); P.shell.poly([[-0.8, high, -0.8], [0.8, high, -0.8], [0.8, 6, -0.8], [-0.8, 6, -0.8]], [0, 0, 1], m);
  for (const s of [-1, 1]) {
    P.oak.box(s * (half + side / 2), (GALLERY + high) / 2, 0.02, side, high - GALLERY, 0.15, m, f({ grain: 1, bevel: 0.012 })); P.oak.box(s * (half + side / 2), (GALLERY + high) / 2 + 0.06, 0.1, side - 0.07, high - GALLERY - 0.3, 0.02, m, f({ grain: 1, bevel: 0.008 }));
    P.oak.box(s * (half + side / 2), GALLERY + 0.11, 0.06, side + 0.03, 0.22, 0.15, m, f({ grain: 1, bevel: 0.012 })); P.oak.box(s * (half + 0.012), (GALLERY + high) / 2, -0.22, 0.03, high - GALLERY, 0.36, m, f({ grain: 1 }));
  }
  P.oak.box(0, high - 0.012, -0.22, half * 2, 0.03, 0.36, m, f({ grain: 0 })); P.oak.box(0, high + 0.1, 0.03, edge * 2 + 0.02, 0.2, 0.17, m, f({ grain: 0, bevel: 0.012 })); P.oak.box(0, high + 0.235, 0.05, edge * 2 + 0.16, 0.07, 0.25, m, f({ grain: 0, bevel: 0.018 })); P.oak.box(0, high + 0.29, 0.04, edge * 2 + 0.08, 0.04, 0.2, m, f({ grain: 0, bevel: 0.012 }));
}

function drum(P: Parts, r: () => number) {
  const base = 5.95, high = SPRING - base, width = 2 * WALL * Math.tan(STEP / 2);
  const W = 1.24, sill = 0.55, spring = 3.05;
  for (const k of ALL) {
    const m = frame((k + 0.5) * STEP, WALL, base), seed = r();
    P.stone.add(new ExtrudeGeometry(archShape(width, high, { w: W, sill, spring }), { depth: 0.5, bevelEnabled: false, curveSegments: 14 }), m.clone().multiply(move(0, 0, -0.5)), { seed });
    archivolt(P.stone, W, sill, spring, 0.12, 0.045, m, { seed: r(), extra: [1, 0] });
    P.stone.box(0, sill - 0.047, 0.04, W + 0.36, 0.1, 0.16, m, { bevel: 0.018, seed: r(), extra: [1, 0] });
    P.stone.box(0, spring + W / 2 + 0.05, 0.04, 0.14, 0.24, 0.11, m, { bevel: 0.012, seed: r(), extra: [1, 0] });
    if (isWindow(k)) {
      const z = -0.27, f = (): Finish => ({ bevel: 0.016, seed: r(), extra: [1, 0] });
      P.stone.box(0, (sill + spring + W / 2) / 2, z, 0.075, spring + W / 2 - sill, 0.12, m, f());
      P.stone.box(0, 1.85, z, W, 0.07, 0.12, m, f());
      P.stone.box(0, spring, z, W, 0.07, 0.12, m, f());
      for (const s of [-1, 1]) P.stone.box(s * (W / 2 - 0.02), (sill + spring) / 2, z, 0.05, spring - sill, 0.12, m, f());
      for (let y = sill + 0.33; y < spring + 0.4; y += 0.32) P.iron.box(0, y, z + 0.03, 2 * Math.sqrt(Math.max(0.01, (W / 2) ** 2 - Math.max(0, y - spring) ** 2)), 0.014, 0.014, m, { bevel: 0.002 });
      P.glass.add(new ShapeGeometry(archPath(W, sill, spring, new Shape()), 14), m.clone().multiply(move(0, 0, z)), { seed });
    } else {
      P.stone.poly([[-W / 2 - 0.2, sill - 0.2, -0.42], [W / 2 + 0.2, sill - 0.2, -0.42], [W / 2 + 0.2, spring + W / 2 + 0.2, -0.42], [-W / 2 - 0.2, spring + W / 2 + 0.2, -0.42]], [0, 0, 1], m, { seed: r(), ao: 0.8 });
      const urn = m.clone().multiply(move(0, sill, -0.2));
      P.stone.box(0, 0.2, 0, 0.34, 0.4, 0.34, urn, { bevel: 0.015, seed: r(), extra: [1, 0] });
      P.stone.lathe([[0.13, 0.4], [0.14, 0.43], [0.06, 0.5], [0.05, 0.56], [0.12, 0.64], [0.21, 0.82], [0.235, 1.0], [0.2, 1.1], [0.11, 1.17], [0.1, 1.24], [0.17, 1.3], [0.175, 1.33], [0.1, 1.38], [0.05, 1.46], [0.035, 1.5], [0.05, 1.55], [0, 1.6]], 28, urn, { seed: r(), extra: [1, 0] });
    }
    const c = frame(k * STEP, WALL / Math.cos(STEP / 2), base);
    P.stone.box(0, high / 2 - 0.05, 0.03, 0.3, high - 0.1, 0.14, c, { bevel: 0.02, seed: r(), extra: [1, 0] });
    P.stone.box(0, 0.12, 0.05, 0.38, 0.24, 0.18, c, { bevel: 0.025, seed: r(), extra: [1, 0] });
    P.stone.box(0, high - 0.38, 0.05, 0.36, 0.08, 0.17, c, { bevel: 0.02, seed: r(), extra: [1, 0] });
    P.stone.box(0, high - 0.24, 0.07, 0.42, 0.12, 0.22, c, { bevel: 0.03, seed: r(), extra: [1, 0] });
  }
  const f = (): Finish => ({ seed: r(), extra: [1, 0] });
  P.stone.ring([[WALL, base - 0.55], [WALL - 0.02, base - 0.5], [WALL - 0.02, base - 0.22], [WALL - 0.1, base - 0.17], [WALL - 0.1, base - 0.13], [WALL - 0.22, base - 0.06], [WALL - 0.22, base], [WALL, base]].map(([d, y]) => [d, y]) as [number, number][], ALL, f());
  P.stone.ring([[WALL, SPRING - 0.12], [WALL - 0.16, SPRING - 0.1], [WALL - 0.16, SPRING - 0.02], [WALL - 0.28, SPRING + 0.08], [WALL - 0.28, SPRING + 0.16], [WALL, SPRING + 0.16]], ALL, f());
}

function dome(P: Parts, r: () => number) {
  const end = Math.acos(1.35 / (WALL - 0.1)), rows = 6, at = (t: number): [number, number] => [(WALL - 0.1) * Math.cos(t), SPRING + 0.1 + RISE * Math.sin(t)];
  // Panels shrink towards the top, as real coffers do.
  const cuts = [0.02];
  for (let k = 1; k <= rows; k++) cuts.push(0.02 + (end - 0.02) * (1 - Math.pow(1 - k / rows, 1.22)));
  const k2 = 1 / Math.cos(STEP / 2);
  for (const k of ALL) {
    const g0 = k * STEP, g1 = g0 + STEP, mid = g0 + STEP / 2;
    for (let row = 0; row < rows; row++) {
      const n = 4, id = r();
      for (let j = 0; j < n; j++) {
        const t0 = cuts[row] + ((cuts[row + 1] - cuts[row]) * j) / n, t1 = cuts[row] + ((cuts[row + 1] - cuts[row]) * (j + 1)) / n;
        const [d0, y0] = at(t0), [d1, y1] = at(t1), l = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / l, ny = (d1 - d0) / l;
        const normal: [number, number, number] = [Math.cos(mid) * nd, ny, Math.sin(mid) * nd], f = { seed: id, ao: 0.92 };
        const p = (d: number, y: number, g: number): [number, number, number] => [Math.cos(g) * d * k2, y, Math.sin(g) * d * k2];
        const aspect = (2 * Math.tan(STEP / 2) * (d0 + d1) / 2) / (l * n);
        const v = [P.paint.vertex(p(d0, y0, g0), normal, [0, j / n], f, [aspect, row]), P.paint.vertex(p(d0, y0, g1), normal, [1, j / n], f, [aspect, row]),
          P.paint.vertex(p(d1, y1, g1), normal, [1, (j + 1) / n], f, [aspect, row]), P.paint.vertex(p(d1, y1, g0), normal, [0, (j + 1) / n], f, [aspect, row])];
        P.paint.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
      }
    }
    // Ribs on the corners.
    const c = frame(g0, 0), wood = r();
    const steps = 22;
    for (let j = 0; j < steps; j++) {
      const t0 = (end * j) / steps, t1 = (end * (j + 1)) / steps, [d0, y0] = at(t0), [d1, y1] = at(t1);
      const w0 = 0.055 + 0.055 * (1 - j / steps), l = Math.hypot(d1 - d0, y1 - y0), nd = -(y1 - y0) / l, ny = (d1 - d0) / l;
      const out: [number, number, number] = [0, ny, -nd];
      const q = (d: number, y: number, lift: number, x: number): [number, number, number] => [x, y + ny * lift, -(d * k2 + nd * lift)];
      const f: Finish = { seed: wood, grain: 1 };
      P.oak.poly([q(d0, y0, 0.1, -w0), q(d0, y0, 0.1, w0), q(d1, y1, 0.1, w0), q(d1, y1, 0.1, -w0)], out, c, f);
      P.oak.poly([q(d0, y0, 0.13, -w0 * 0.4), q(d0, y0, 0.13, w0 * 0.4), q(d1, y1, 0.13, w0 * 0.4), q(d1, y1, 0.13, -w0 * 0.4)], out, c, f);
      for (const s of [-1, 1]) {
        P.oak.poly([q(d0, y0, -0.02, s * w0 * 1.15), q(d0, y0, 0.1, s * w0), q(d1, y1, 0.1, s * w0), q(d1, y1, -0.02, s * w0 * 1.15)], [s, 0, 0], c, f);
        P.oak.poly([q(d0, y0, 0.1, s * w0 * 0.4), q(d0, y0, 0.13, s * w0 * 0.4), q(d1, y1, 0.13, s * w0 * 0.4), q(d1, y1, 0.1, s * w0 * 0.4)], [s, 0, 0], c, f);
      }
    }
  }
  for (let row = 1; row < rows; row++) {
    const w = 0.012 - row * 0.0008, lift = (t: number, h: number): [number, number] => {
      const [d, y] = at(t), nx = -Math.cos(t), ny = -Math.sin(t);
      return [d + nx * h, y + ny * h];
    };
    P.oak.ring([lift(cuts[row] - w, -0.01), lift(cuts[row] - w * 0.8, 0.07), lift(cuts[row] + w * 0.8, 0.07), lift(cuts[row] + w, -0.01)], ALL, { seed: r() });
  }
  // The lantern at the top.
  const [d, y] = at(end);
  P.oak.ring([[d + 0.12, y - 0.13], [d - 0.05, y - 0.13], [d - 0.09, y - 0.04], [d - 0.09, y + 0.12], [d + 0.02, y + 0.12]].reverse().map((p) => p as [number, number]).reverse(), ALL, { seed: r() });
  P.glass.ring([[d - 0.02, y + 0.1], [d - 0.02, y + 1.15]], ALL, { seed: 0.4 });
  for (const k of ALL) if (k % 2 === 0) P.oak.box(0, y + 0.62, 0.02, 0.09, 1.1, 0.09, frame(k * STEP, (d - 0.02) * k2), { grain: 1, seed: r() });
  P.oak.ring([[d + 0.05, y + 1.1], [d - 0.12, y + 1.12], [d - 0.12, y + 1.24], [d * 0.6, y + 1.5], [0.02, y + 1.62]].reverse().reverse() as [number, number][], ALL, { seed: r() });
}

/** The two sides of a sign are lettered alike. */
export const footSign = () => move(...NEWEL.sign).multiply(new Matrix4().makeRotationY(Math.PI / 2 - (205 * Math.PI) / 180)), headSign = () => move(...NEWEL.top).multiply(new Matrix4().makeRotationY(-STAIR.angle)).multiply(move(0.18, 0, 0));
/** A handrail of wood: a rounded bar that stays level across, however it winds. */
function handrail(P: Part, points: [number, number, number][], w: number, h: number, m: Matrix4, f: Finish) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal"), n = points.length * 4, S = 16, o = P.p.length / 3, long = curve.getLength(), sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
  for (let k = 0; k <= n; k++) {
    const p = curve.getPoint(k / n), d = curve.getTangent(k / n), side = new Vector3(-d.z, 0, d.x).normalize(), up = side.clone().cross(d).normalize();
    for (let j = 0; j <= S; j++) { const g = (j / S) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), q = p.clone().addScaledVector(side, (sq(c) * w) / 2).addScaledVector(up, (sq(s) * h) / 2).applyMatrix4(m), v = new Vector3().addScaledVector(side, (Math.sign(c) * Math.abs(c) ** 1.4) / w).addScaledVector(up, (Math.sign(s) * Math.abs(s) ** 1.4) / h).transformDirection(m); P.vertex([q.x, q.y, q.z], [v.x, v.y, v.z], [(k / n) * long, (g * (w + h)) / 4], f); }
  }
  for (let k = 0; k < n; k++) for (let j = 0; j < S; j++) { const a = o + k * (S + 1) + j, b = a + S + 1; P.i.push(a, b, a + 1, a + 1, b, b + 1); }
}
/** The balusters of the gallery, from their feet, and the same more slender for the stair. */
export const TURNED: [number, number][] = [[0.026, 0], [0.026, 0.05], [0.014, 0.07], [0.03, 0.17], [0.034, 0.24], [0.022, 0.38], [0.012, 0.5], [0.015, 0.56], [0.021, 0.575], [0.013, 0.6], [0.026, 0.64], [0.026, 0.7]];
/** How wide and how high the handrail of the stair is. */
const SLIM = [0.06, 0.036] as const;
const slender = (high: number): [number, number][] => TURNED.map(([a, y]) => [a * 0.64, (y * high) / 0.7]);
function stair(P: Parts, r: () => number) {
  const m = move(STAIR_X, 0, STAIR_Z), { outer, steps, turn, angle } = STAIR;
  P.iron.lathe([[0.09, 0], [0.09, 0.03], [0.05, 0.06], [0.042, 0.1], [0.042, 4.2], [0.055, 4.22], [0.06, 4.28], [0.035, 4.34], [0, 4.36]], 16, m);
  const edge = (q: number, rr: number, yy: number): [number, number, number] => [Math.cos(q) * rr, yy, Math.sin(q) * rr];
  const rail: [number, number, number][] = [];
  for (let k = 0; k < steps; k++) {
    const g = angle - (steps - k - 0.5) * turn, y = (k + 1) * STAIR.rise, g0 = g - turn / 2 - 0.03, g1 = g + turn / 2 + 0.03;
    const f: Finish = { seed: r(), grain: 0, ao: 0.95 }, seg = 4;
    const outline = [edge(g0, 0.034, 0), ...Array.from({ length: seg + 1 }, (_, j) => edge(g0 + ((g1 - g0) * j) / seg, outer - 0.03, 0)), edge(g1, 0.034, 0)];
    const lift = (yy: number) => outline.map(([x, , z]) => [x, yy, z] as [number, number, number]);
    P.oak.poly(lift(y), [0, 1, 0], m, f);
    P.oak.poly(lift(y - 0.045), [0, -1, 0], m, f);
    for (let j = 0; j < outline.length; j++) {
      const [x0, , z0] = outline[j], [x1, , z1] = outline[(j + 1) % outline.length];
      P.oak.poly([[x0, y - 0.045, z0], [x1, y - 0.045, z1], [x1, y, z1], [x0, y, z0]], [z1 - z0, 0, x0 - x1].map((v) => v * (j === outline.length ? -1 : 1)) as [number, number, number], m, f);
    }
    // Each step runs into the column and rests on a collar.
    P.iron.lathe([[0.043, y - 0.13], [0.052, y - 0.12], [0.056, y - 0.085], [0.074, y - 0.062], [0.078, y - 0.046]], 16, m);
    P.iron.lathe([[0.062, y], [0.06, y + 0.012], [0.05, y + 0.02], [0.043, y + 0.022]], 16, m);
    P.iron.tube([edge(g, 0.05, y - 0.2), edge(g, 0.4, y - 0.1), edge(g, outer - 0.08, y - 0.055)], 0.011, 6, m);
    for (const q of [g - turn / 4, g + turn / 4]) {
      // Beside the gallery the railing keeps clear of its edge.
      const out = Math.cos(q - angle) > 0 ? Math.min(outer - 0.05, (LANDING.deep - 0.075) / Math.cos(q - angle)) : outer - 0.05, top = y + 0.9 + ((q - g) / turn) * STAIR.rise;
      P.oak.lathe(slender(top - y - 0.01), 9, m.clone().multiply(move(Math.cos(q) * out, y, Math.sin(q) * out)), { seed: r(), grain: 1 }); rail.push(edge(q, out, top));
    }
  }
  // At the top the handrail rises to the post at the gallery's edge.
  { const y = GALLERY + 0.84; rail.push(edge(angle - 0.03, LANDING.deep - 0.04, y - 0.1), edge(angle - 0.01, LANDING.deep + 0.0, y), edge(angle, LANDING.deep + 0.12, y + 0.02)); }
  // The landing, with a railing of its own from the column round to the balustrade.
  {
    const I = new Matrix4(), y = LANDING.y, f: Finish = { seed: r(), grain: 0, ao: 0.95 }, n = 16, arc = (t: number, inset: number, yy: number): [number, number, number] => { const [x, z] = onLanding(Math.sin((t * Math.PI) / 2) * (LANDING.wide - inset), Math.cos((t * Math.PI) / 2) * (LANDING.deep - inset)); return [x, yy, z]; };
    const [cx, cz] = onLanding(0, 0), shape = (yy: number) => [[cx, yy, cz] as [number, number, number], ...Array.from({ length: n + 1 }, (_, j) => arc(j / n, 0, yy))];
    P.oak.poly(shape(y), [0, 1, 0], I, f); P.oak.poly(shape(y - 0.05), [0, -1, 0], I, f);
    for (let j = 0; j < n; j++) { const a = arc(j / n, 0, y), b = arc((j + 1) / n, 0, y), mx = (a[0] + b[0]) / 2 - cx, mz = (a[2] + b[2]) / 2 - cz; P.oak.poly([[a[0], y - 0.05, a[2]], [b[0], y - 0.05, b[2]], b, a], [mx, 0, mz], I, f); }
    const under = Array.from({ length: n + 1 }, (_, j) => arc(j / n, 0.05, y - 0.066)); P.iron.tube(under, 0.014, 6, I);
    P.iron.lathe([[0.043, y - 0.13], [0.052, y - 0.12], [0.056, y - 0.085], [0.074, y - 0.062], [0.078, y - 0.046]], 16, m); P.iron.lathe([[0.062, y], [0.06, y + 0.012], [0.05, y + 0.02], [0.043, y + 0.022]], 16, m);
    for (const t of [0.35, 0.68]) { const e = arc(t, 0.07, y - 0.066); P.iron.tube([[STAIR_X, y - 0.3, STAIR_Z], [(STAIR_X + e[0]) / 2, y - 0.17, (STAIR_Z + e[2]) / 2], e], 0.011, 6, I); }
    const high = (t: number) => y + 1.02 + 0.08 * t;
    for (let j = 1; j < 14; j++) { const [x, , z] = arc(j / 14, 0.05, 0); P.oak.lathe(slender(high(j / 14) - y - 0.01), 9, move(x, y, z), { seed: r(), grain: 1 }); }
    const [ex, ez] = onLanding(LANDING.gap[1] + 0.02, -0.11); handrail(P.oak, [[STAIR_X, high(0), STAIR_Z], ...Array.from({ length: n }, (_, j) => arc((j + 0.6) / n, 0.05, high((j + 0.6) / n))), [ex, high(1) + 0.01, ez]], ...SLIM, I, { seed: r() });
  }
  // The post at the foot, of the family of those on the gallery.
  { const q = angle - steps * turn + turn / 4 - 0.06, out = outer - 0.05, at = m.clone().multiply(move(Math.cos(q) * out, 0, Math.sin(q) * out)).multiply(new Matrix4().makeRotationY(-q)), top = rail[0][1]; P.oak.box(0, (top + 0.04) / 2, 0, 0.072, top + 0.04, 0.072, at, { grain: 1, seed: r(), bevel: 0.01 }); P.oak.lathe([[0.024, 0], [0.04, 0.016], [0.045, 0.04], [0.032, 0.068], [0, 0.08]], 14, at.clone().multiply(move(0, top + 0.03, 0)), { seed: r() }); rail.unshift(edge(q, out, top - 0.03)); }
  handrail(P.oak, rail, ...SLIM, m, { seed: r() });
  // At the foot stands a post with a lamp and a sign, which can be seen across the room. A second sign hangs over the gap in the balustrade.
  const post = move(NEWEL.x, 0, NEWEL.z), H = NEWEL.high;
  P.iron.lathe([[0.085, 0], [0.085, 0.03], [0.055, 0.06], [0.036, 0.1], [0.03, 0.2], [0.03, 0.92], [0.044, 0.95], [0.044, 0.99], [0.024, 1.03], [0.02, 1.9], [0.034, 1.93], [0.02, 1.97], [0.017, H - 0.17], [0.05, H - 0.13], [0.03, H - 0.105]], 16, post);
  const top = move(NEWEL.top[0], GALLERY, NEWEL.top[2]);
  P.iron.lathe([[0.03, 0], [0.03, 0.02], [0.016, 0.04], [0.013, 2.2], [0.026, 2.22], [0.0, 2.27]], 12, top);
  P.glow.lathe(globe(0.086, H), 32, post, { extra: [0.42, 0] });
  P.brass.lathe([[0.042, H - 0.115], [0.056, H - 0.1], [0.05, H - 0.085]], 16, post); P.brass.lathe([[0.034, H + 0.076], [0.024, H + 0.09], [0.008, H + 0.1], [0.012, H + 0.118], [0, H + 0.13]], 14, post);
  for (const board of [footSign(), headSign()]) P.oak.box(0, 0, 0, 0.66, 0.19, 0.046, board, { grain: 0, seed: r(), bevel: 0.007 });
}

function desk(P: Parts, r: () => number) {
  const { inner, outer, height: h, gap } = DESK, facets = ALL.filter((k) => !gap.includes(k)), f = (): Finish => ({ seed: r() });
  P.oak.ring([[outer + 0.05, h - 0.05], [outer + 0.05, h - 0.01], [outer + 0.035, h]].reverse().map((p) => p as [number, number]), facets, f());
  P.oak.ring([[outer + 0.05, h - 0.05], [outer - 0.03, h - 0.07], [outer - 0.03, 0.12], [outer + 0.02, 0.1], [outer + 0.02, 0]].map((p) => p as [number, number]), facets, f());
  P.oak.ring([[inner - 0.04, h], [inner + 0.09, h]], facets, f());
  P.oak.ring([[outer - 0.09, h], [outer + 0.035, h]], facets, f());
  P.leather.ring([[inner + 0.09, h + 0.0005], [outer - 0.09, h + 0.0005]], facets, f());
  P.oak.ring([[inner, 0], [inner, h - 0.05], [inner - 0.04, h - 0.05], [inner - 0.04, h]], facets, f());
  for (const k of facets) {
    const m = frame((k + 0.5) * STEP + Math.PI, -(outer - 0.03)), w = 2 * outer * Math.tan(STEP / 2);
    P.oak.box(0, 0.53, 0.012, w - 0.14, 0.72, 0.03, m, { grain: 1, seed: r(), bevel: 0.013 });
    P.oak.box(0, 0.53, 0.024, w - 0.26, 0.6, 0.03, m, { grain: 1, seed: r(), bevel: 0.016 });
    const c = frame(k * STEP + Math.PI, -(outer - 0.02) / Math.cos(STEP / 2));
    P.oak.box(0, 0.54, 0.02, 0.07, 0.86, 0.05, c, { grain: 1, seed: r(), bevel: 0.01 });
  }
  for (const g of [gap[0] * STEP, (gap[1] + 1) * STEP]) P.oak.box(0, h / 2, 0, 0.05, h, outer - inner + 0.06, frame(g, (outer + inner) / 2 / Math.cos(STEP / 2)), { grain: 1, seed: r(), bevel: 0.008 });
  for (let k = 1; k < 12; k += 2) {
    if (k === 9) continue;
    const l = frame((k * Math.PI) / 6, 1.96, h);
    P.brass.lathe([[0, 0.028], [0.02, 0.026], [0.05, 0.02], [0.082, 0.012], [0.086, 0.004], [0.086, 0]].reverse() as [number, number][], 26, l);
    P.brass.lathe([[0.011, 0.02], [0.016, 0.05], [0.008, 0.07], [0.007, 0.3], [0.012, 0.32], [0.012, 0.35]], 12, l);
    P.shade.lathe([[0.128, 0.31], [0.13, 0.318], [0.105, 0.38], [0.06, 0.425], [0.02, 0.44]], 28, l, { extra: [0, 0] });
    P.shade.lathe([[0.018, 0.434], [0.058, 0.419], [0.102, 0.375], [0.126, 0.311]], 28, l, { extra: [1, 0] });
    P.brass.lathe([[0.021, 0.436], [0.02, 0.45], [0.008, 0.458], [0.011, 0.475], [0, 0.482]], 12, l);
    P.glow.lathe([[0, 0.325], [0.018, 0.335], [0.024, 0.36], [0.015, 0.39], [0, 0.4]], 10, l, { extra: [1, 0] });
  }
  // A bell and a tray for slips.
  const bell = frame(1.75, 2.02, h);
  P.oak.lathe([[0.055, 0], [0.055, 0.014], [0.0, 0.016]], 20, bell, f());
  P.brass.lathe([[0.046, 0.022], [0.047, 0.026], [0.04, 0.046], [0.02, 0.058], [0.006, 0.061], [0.006, 0.07], [0, 0.074]], 22, bell);
  const tray = frame(1.3, 1.96, h);
  P.oak.box(0, 0.006, 0, 0.36, 0.012, 0.25, tray, f());
  for (const s of [-1, 1]) { P.oak.box(s * 0.175, 0.025, 0, 0.012, 0.04, 0.25, tray, f()); P.oak.box(0, 0.025, s * 0.12, 0.36, 0.04, 0.012, tray, f()); }
}

function cardCatalogue(P: Parts, r: () => number) {
  for (const { angle, d } of CABINETS) {
    const m = frame(angle, d), w = 2.0, deep = 0.62, low = 0.42, cols = 8, rows = 6, cw = (w - 0.08) / cols, ch = 0.128, high = low + rows * ch + 0.04;
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-deep / 2 + 0.05, deep / 2 - 0.05])
      P.oak.lathe([[0.02, 0], [0.026, 0.03], [0.018, 0.06], [0.034, 0.2], [0.03, 0.3], [0.04, 0.34], [0.04, 0.4]], 12, m.clone().multiply(move(x, 0, z)), { seed: r() });
    P.oak.box(0, low - 0.025, 0, w + 0.04, 0.05, deep + 0.04, m, { seed: r(), bevel: 0.014 });
    P.oak.box(0, (low + high) / 2, 0, w, high - low, deep - 0.05, m, { seed: r(), ao: 0.6 });
    P.oak.box(0, high + 0.02, 0, w + 0.08, 0.045, deep + 0.1, m, { seed: r(), bevel: 0.016 });
    for (const s of [-1, 1]) {
      P.oak.box(s * (w / 2 - 0.02), (low + high) / 2, 0, 0.04, high - low, deep, m, { grain: 1, seed: r() });
      P.oak.box(s * (w / 2 + 0.004), (low + high) / 2, 0, 0.02, high - low - 0.14, deep - 0.14, m, { grain: 1, seed: r(), bevel: 0.009 });
      const side = s > 0 ? m : m.clone().multiply(new Matrix4().makeRotationY(Math.PI));
      P.oak.poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [DRAWER.x + i * (DRAWER.w / 2 - 0.004), DRAWER.y + j * (DRAWER.h / 2 - 0.004), DRAWER.z - 0.004]), [0, 0, 1], side, { ao: 0.02 });
      for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) {
        if (c === 1 && q === 3) continue;       // the drawer that opens: see lectern.ts and cards.ts
        const x = -w / 2 + 0.04 + (c + 0.5) * cw, y = low + 0.02 + (q + 0.5) * ch, out = r() < 0.03 ? 0.05 + r() * 0.08 : 0;
        const z = deep / 2 - 0.02 + out;
        P.oak.box(x, y, z - out / 2, cw - 0.008, ch - 0.008, 0.024 + out, side, { grain: 0, seed: r(), bevel: 0.004 });
        P.brass.box(x, y + 0.022, z + 0.0135, 0.085, 0.045, 0.003, side, { bevel: 0.001 });
        P.shade.poly([[x - 0.036, y + 0.007, z + 0.0156], [x + 0.036, y + 0.007, z + 0.0156], [x + 0.036, y + 0.037, z + 0.0156], [x - 0.036, y + 0.037, z + 0.0156]], [0, 0, 1], side, { extra: [2, 0] });
        P.brass.lathe([[0.005, 0], [0.005, 0.012], [0.011, 0.017], [0.01, 0.024], [0, 0.027]], 10, side.clone().multiply(move(x, y - 0.026, z + 0.012)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
      }
    }
    // An armillary sphere on one, for want of anything to do with cards.
    if (angle > Math.PI) continue;
    const s = m.clone().multiply(move(0.55, high + 0.0425, 0)), R = 0.2;
    P.brass.lathe([[0.095, 0], [0.095, 0.012], [0.03, 0.03], [0.014, 0.06], [0.022, 0.09], [0.01, 0.12], [0.01, 0.15]], 20, s);
    const circle = (rx: number, rz: number, rr: number) => {
      const t = new Matrix4().makeRotationX(rx).multiply(new Matrix4().makeRotationZ(rz));
      P.brass.tube(Array.from({ length: 40 }, (_, k) => [Math.cos(k / 40 * Math.PI * 2) * rr, 0, Math.sin(k / 40 * Math.PI * 2) * rr] as [number, number, number]), 0.0045, 6, s.clone().multiply(move(0, 0.15 + R, 0)).multiply(t), {}, true);
    };
    circle(0, 0, R); circle(Math.PI / 2, 0.0, R); circle(Math.PI / 2, Math.PI / 2, R); circle(0.41, 0.2, R * 0.97); circle(0.41, 1.77, R * 0.93);
    P.brass.lathe([[0, -0.03], [0.02, -0.022], [0.03, 0], [0.02, 0.022], [0, 0.03]], 16, s.clone().multiply(move(0, 0.15 + R, 0)));
  }
}

/** The slope of the lectern: x across, y up the slope, z out of it. */
export const slope = () => frame(LECTERN.angle, LECTERN.d, LECTERN.height).multiply(new Matrix4().makeRotationX(LECTERN.slope - Math.PI / 2));

/** The reading desk: lift, lectern and returns box. What moves is in lectern.ts. */
function readingDesk(P: Parts, r: () => number) {
  const m = frame(LECTERN.angle, LECTERN.d), f = (more: Finish = {}): Finish => ({ seed: r(), ...more }), up = f({ grain: 1 });
  const s = slope(), sin = Math.sin(LECTERN.slope), cos = Math.cos(LECTERN.slope), x0 = -0.35, x1 = 0.68, mid = (x0 + x1) / 2, wide = x1 - x0, front = 0.21, rear = -0.22;
  const top = (z: number) => LECTERN.height - 0.02 - (z * sin) / cos;
  // Carcass: plinth, panelled front, sides that follow the slope.
  P.oak.box(mid, 0.05, 0, wide + 0.05, 0.1, 0.5, m, f({ bevel: 0.014 }));
  P.oak.box(mid, 0.115, 0, wide + 0.02, 0.035, 0.465, m, f({ bevel: 0.012 }));
  for (const [z, out] of [[front, 1], [rear, -1]] as const) P.oak.poly([[x0, 0.1, z], [x1, 0.1, z], [x1, top(z), z], [x0, top(z), z]], [0, 0, out], m, up);
  for (const [x, out] of [[x0, -1], [x1, 1]] as const) P.oak.poly([[x, 0.1, front], [x, 0.1, rear], [x, top(rear), rear], [x, top(front), front]], [out, 0, 0], m, f({ grain: 1 }));
  for (const x of [x0 + 0.2, x0 + 0.515, x1 - 0.2]) for (const z of [front, rear]) {
    const h = top(z) - 0.25, q = z > 0 ? m : m.clone().multiply(new Matrix4().makeRotationY(Math.PI)), at = z > 0 ? x : -x;
    P.oak.box(at, 0.16 + h / 2, Math.abs(z) + 0.006, 0.28, h, 0.024, q, f({ grain: 1, bevel: 0.011 }));
    P.oak.box(at, 0.16 + h / 2, Math.abs(z) + 0.016, 0.19, h - 0.09, 0.024, q, f({ grain: 1, bevel: 0.012 }));
  }
  for (const x of [x0, x1]) for (const z of [front, rear]) P.oak.box(x, (0.1 + top(z)) / 2, z, 0.045, top(z) - 0.1, 0.045, m, f({ grain: 1, bevel: 0.007 }));
  // The slope, its leather, and the ledge that books rest on.
  const long = (front - rear) / cos + 0.07;
  P.oak.box(mid, 0, -0.018, wide + 0.05, long, 0.032, s, f({ bevel: 0.01 }));
  P.leather.poly([[-0.33, -0.205, 0.0006], [0.33, -0.205, 0.0006], [0.33, 0.235, 0.0006], [-0.33, 0.235, 0.0006]], [0, 0, 1], s, f());
  P.oak.box(-0.005, -0.222, 0.012, 0.66, 0.02, 0.03, s, f({ bevel: 0.007 }));
  for (const y of [-0.12, 0.12]) P.brass.box(-0.02, y, 0.0008, 0.72, 0.006, 0.0026, s, { bevel: 0.0008 });
  // Returns: a box open on the lectern's side.
  const { x: bx, w: bw } = LECTERN.back, bh = 0.125, l = bx - bw / 2 + 0.03, e = bx + bw / 2 + 0.015, y0 = -0.235, y1 = 0.24;
  P.oak.box((l + e) / 2, (y0 + y1) / 2, bh, e - l + 0.02, y1 - y0 + 0.02, 0.016, s, f({ bevel: 0.006 }));
  P.oak.box(e, (y0 + y1) / 2, bh / 2, 0.016, y1 - y0, bh, s, f({ bevel: 0.004 }));
  for (const y of [y0, y1]) P.oak.box((l + e) / 2, y, bh / 2, e - l, 0.016, bh, s, f({ bevel: 0.004 }));
  P.oak.poly([[e - 0.0085, y0, 0], [e - 0.0085, y1, 0], [e - 0.0085, y1, bh], [e - 0.0085, y0, bh]], [-1, 0, 0], s, { ao: 0.03 });
  P.oak.poly([[l + 0.05, y0, 0.001], [e, y0, 0.001], [e, y1, 0.001], [l + 0.05, y1, 0.001]], [0, 0, 1], s, { ao: 0.05 });
  P.brass.box((l + e) / 2, 0, bh + 0.0095, 0.2, 0.036, 0.003, s, { bevel: 0.001 });
  // The lamp over the page.
  const ly = LECTERN.lamp.y, lz = LECTERN.lamp.z, foot = top(rear) + 0.01;
  P.brass.lathe([[0.045, 0], [0.045, 0.012], [0.02, 0.022], [0.011, 0.05]], 18, m.clone().multiply(move(0, foot, rear + 0.01)));
  P.brass.tube([[0, foot + 0.03, rear + 0.01], [0, foot + 0.25, rear - 0.02], [0, ly - 0.02, rear - 0.05], [0, ly + 0.055, rear - 0.035], [0, ly + 0.07, lz + 0.01]], 0.008, 8, m);
  const trough = m.clone().multiply(move(-0.17, ly + 0.014, lz + 0.03)).multiply(new Matrix4().makeRotationZ(-Math.PI / 2)), bend = (rr: number, back: boolean) => Array.from({ length: 11 }, (_, k): [number, number] => {
    const a = ((back ? 10 - k : k) / 10) * Math.PI; return [Math.cos(a) * rr, Math.sin(a) * rr]; });
  for (const [rr, back, part, extra] of [[0.052, false, P.brass, 0], [0.049, true, P.shade, 1]] as const) {
    const arc = bend(rr, back);
    for (let k = 0; k < 10; k++) {
      const [a0, b0] = arc[k], [a1, b1] = arc[k + 1], nx = (a0 + a1) * (back ? -1 : 1), ny = (b0 + b1) * (back ? -1 : 1);
      // The trough's axis is local y after the turn, so x is down-up and z front-back.
      part.poly([[-b0, 0, a0], [-b0, 0.34, a0], [-b1, 0.34, a1], [-b1, 0, a1]], [-ny, 0, nx], trough, { extra: [extra, 0] });
    }
  }
  for (const y of [0, 0.34]) P.brass.poly(bend(0.052, false).map(([a, b]) => [-b, y, a]), [0, y ? 1 : -1, 0], trough);
  P.glow.lathe([[0, 0.03], [0.012, 0.036], [0.012, 0.304], [0, 0.31]], 10, trough, { extra: [0.62, 0] });
  // The lift: an iron cage over a shaft, with the wheel and dial at the top.
  const { x: cx, w, deep, high } = LECTERN.lift, X = [cx - w / 2, cx + w / 2], Z = [-deep / 2, deep / 2];
  for (const x of X) for (const z of Z) {
    P.iron.box(x, high / 2, z, 0.026, high, 0.026, m, { bevel: 0.004, grain: 1 });
    P.brass.lathe([[0.024, 0], [0.026, 0.02], [0.018, 0.035]], 12, m.clone().multiply(move(x, 0.05, z)));
    P.brass.lathe([[0.0, 0], [0.02, 0.004], [0.026, 0.024], [0.018, 0.045], [0.006, 0.055], [0.007, 0.07], [0, 0.08]], 14, m.clone().multiply(move(x, high + 0.085, z)));
  }
  for (const z of Z) P.stone.box(cx, 0.024, z + Math.sign(z) * 0.03, w + 0.12, 0.05, 0.06, m, f({ bevel: 0.01, extra: [1, 0] }));
  for (const x of X) P.stone.box(x + Math.sign(x - cx) * 0.03, 0.024, 0, 0.06, 0.05, deep, m, f({ bevel: 0.01, extra: [1, 0] }));
  P.oak.box(cx, high + 0.03, 0, w + 0.09, 0.05, deep + 0.09, m, f({ bevel: 0.014 }));
  P.oak.box(cx, high + 0.07, 0, w + 0.05, 0.035, deep + 0.05, m, f({ bevel: 0.012 }));
  P.iron.box(cx, 1.42, Z[0], w, 0.018, 0.018, m, { bevel: 0.003 });
  for (const y of [0.72, 1.42]) P.iron.box(X[0], y, 0, 0.018, 0.018, deep, m, { bevel: 0.003 });
  P.iron.box(cx, 0.72, Z[1], w, 0.018, 0.018, m, { bevel: 0.003 });
  P.iron.box(cx, high - 0.24, Z[1], w, 0.014, 0.014, m, { bevel: 0.003 });
  // Lattice behind and on the outer side, and in front below the lectern.
  const lattice = (a: [number, number], b: [number, number], y: number, h: number) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(len / 0.115)), rise = len / n, rows = Math.max(1, Math.round(h / rise));
    for (let k = -rows; k < n; k++) for (const flip of [0, 1]) {
      const t0 = Math.max(0, k), t1 = Math.min(n, k + rows), q = (t: number): [number, number, number] => { const u = (flip ? n - t : t) / n; return [a[0] + (b[0] - a[0]) * u, y + ((t - k) * h) / rows, a[1] + (b[1] - a[1]) * u]; };
      if (t1 > t0) P.brass.tube([q(t0), q(t1)], 0.0032, 5, m);
    }
  };
  lattice([X[0], Z[0]], [X[1], Z[0]], 0.07, 1.35); lattice([X[0], Z[0]], [X[0], Z[1]], 0.07, 0.65); lattice([X[0], Z[1]], [X[1], Z[1]], 0.07, 0.65);
  P.brass.lathe([[0, 0], [0.085, 0], [0.088, 0.006], [0.082, 0.012], [0.0, 0.012]], 30, m.clone().multiply(move(cx, high - 0.125, Z[1] + 0.012)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  P.oak.box(cx, high - 0.125, Z[1], w - 0.02, 0.21, 0.02, m, f({ bevel: 0.005 }));
  // Brackets for the wheel above.
  for (const z of [-0.036, 0.036]) for (const s of [-1, 1]) P.iron.tube([[cx + s * 0.075, high + 0.085, z], [cx + s * 0.03, high + 0.16, z], [cx, high + 0.21, z]], 0.008, 7, m);
  P.iron.box(cx, high + 0.21, 0, 0.03, 0.03, 0.09, m, { bevel: 0.006 });
  for (let k = 0; k <= 8; k++) { const a = Math.PI * (1.15 - (k / 8) * 1.3), q = m.clone().multiply(move(cx, high - 0.125, Z[1] + 0.0252)).multiply(new Matrix4().makeRotationZ(a)); P.iron.box(0.06, 0, 0, k % 4 ? 0.01 : 0.018, 0.003, 0.0006, q, { bevel: 0.0002 }); }
  // The shaft below the floor. The floor has a hole here: see the floor's shader.
  const W = w / 2 - 0.012, D = deep / 2 - 0.012, low = -3;
  for (let y = 0; y > low; y -= 0.5) {
    const ao = Math.max(0, 0.5 + y * 0.32), g = { ao, extra: [1, 0] as [number, number], seed: r() };
    P.stone.poly([[cx - W, y, -D], [cx + W, y, -D], [cx + W, y - 0.5, -D], [cx - W, y - 0.5, -D]], [0, 0, 1], m, g); P.stone.poly([[cx - W, y, D], [cx + W, y, D], [cx + W, y - 0.5, D], [cx - W, y - 0.5, D]], [0, 0, -1], m, g);
    P.stone.poly([[cx - W, y, -D], [cx - W, y, D], [cx - W, y - 0.5, D], [cx - W, y - 0.5, -D]], [1, 0, 0], m, g); P.stone.poly([[cx + W, y, -D], [cx + W, y, D], [cx + W, y - 0.5, D], [cx + W, y - 0.5, -D]], [-1, 0, 0], m, g);
  }
  P.stone.poly([[cx - W, low, -D], [cx + W, low, -D], [cx + W, low, D], [cx - W, low, D]], [0, 1, 0], m, { ao: 0 });
}

/** A ladder on a brass rail, for the top shelves. */
function ladder(P: Parts, r: () => number) {
  const m = frame(20.68 * STEP, CASE - 0.02), foot = 0.42, high = 2.5, lean = Math.atan2(foot, high), at = m.clone().multiply(move(0, 0.05, foot)).multiply(new Matrix4().makeRotationX(-lean)), long = high / Math.cos(lean);
  for (const s of [-1, 1]) {
    P.oak.box(s * 0.21, long / 2, 0, 0.035, long, 0.075, at, { grain: 1, seed: r(), bevel: 0.006 });
    P.brass.lathe([[0, -0.012], [0.04, -0.012], [0.045, 0], [0.04, 0.012], [0, 0.012]], 18, m.clone().multiply(move(s * 0.21, 0.046, foot)).multiply(new Matrix4().makeRotationZ(Math.PI / 2)));
    P.brass.tube([[s * 0.21, long - 0.06, 0], [s * 0.21, long + 0.01, -0.02], [s * 0.21, long + 0.015, -0.05]], 0.009, 7, at);
  }
  for (let k = 1; k < 9; k++) P.oak.box(0, (k * long) / 9, 0, 0.4, 0.024, 0.085, at.clone().multiply(move(0, 0, 0)), { seed: r(), bevel: 0.005 });
}

function chandelier(P: Parts) {
  const y = 5.95, m = move(0, y, 0), R = 1.25;
  P.brass.tube(Array.from({ length: 64 }, (_, k) => [Math.cos(k / 64 * Math.PI * 2) * R, 0, Math.sin(k / 64 * Math.PI * 2) * R] as [number, number, number]), 0.022, 8, m, {}, true);
  P.brass.tube(Array.from({ length: 64 }, (_, k) => [Math.cos(k / 64 * Math.PI * 2) * R, 0.1, Math.sin(k / 64 * Math.PI * 2) * R] as [number, number, number]), 0.01, 6, m, {}, true);
  P.brass.lathe([[0, -0.16], [0.03, -0.13], [0.09, -0.03], [0.1, 0.03], [0.05, 0.09], [0.03, 0.2], [0.045, 0.24], [0.02, 0.3], [0.014, 1.15], [0, 1.2]], 20, m);
  for (let k = 0; k < 16; k++) {
    const g = (k / 16) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g), l = move(c * R, y, s * R);
    P.brass.lathe([[0.01, -0.05], [0.02, -0.03], [0.014, 0.03], [0.045, 0.07], [0.047, 0.078], [0.012, 0.08], [0.012, 0.13], [0, 0.131]], 12, l);
    P.glow.lathe([[0, 0.125], [0.017, 0.14], [0.021, 0.165], [0.012, 0.2], [0, 0.23]], 10, l, { extra: [0.9, 0] });
    if (k % 2 === 0) {
      P.brass.tube([[0.08 * c, 0, 0.08 * s], [0.5 * c, -0.07, 0.5 * s], [0.9 * c, -0.03, 0.9 * s], [R * c, 0, R * s]], 0.011, 6, m);
      P.iron.tube([[R * c, 0.02, R * s], [0.02 * c, 1.1, 0.02 * s]], 0.005, 5, m);
    }
  }
  P.iron.tube([[0, y + 1.15, 0], [0, 18, 0]], 0.009, 6, I);
}

/** A ball of glass as a profile. */
export const globe = (r: number, y: number) => Array.from({ length: 15 }, (_, k): [number, number] => [Math.sin((k / 14) * Math.PI) * r, y - Math.cos((k / 14) * Math.PI) * r]);
export const parts = () => Object.fromEntries(["oak", "stone", "floor", "brass", "iron", "paint", "leather", "glass", "glow", "shade", "shell"].map((k) => [k, new Part()])) as Parts;
export function buildRoom(where: number[] = []) {
  const P = parts();
  const r = dice(1602), f = (): Finish => ({ seed: r() });
  // The floor leaves the shaft of the lift open.
  const [x0, x1, z0, z1] = [LIFT.x - 1.62, -1.3, LIFT.z - 1.62, LIFT.z + 1.62];
  const B = 8.7, E = 13.3, W = 1.3;                    // within the room and along the four passages; the wings have floors of their own
  void x0; void z1; for (const [a, b, c, d] of [[B, E, -W, W], [-E, -B, -W, W], [-W, W, -E, -B], [-W, W, B, z0], [x1, W, z0, E]]) P.floor.poly([[a, 0, c], [b, 0, c], [b, 0, d], [a, 0, d]], [0, 1, 0], I);
  // Round towards the machine room of the lift and the room of the androids, whose own floors begin at the wall.
  { const round = (s: number) => Array.from({ length: 11 }, (_, k): [number, number, number] => { const a = (10 + 7 * k) * (Math.PI / 180); return [s * Math.sin(a) * 8.5, 0, Math.cos(a) * 8.5]; }); P.floor.poly([[-B, 0, -B], [B, 0, -B], [B, 0, W], ...round(1).reverse(), [W, 0, B], [-W, 0, B], ...round(-1), [-B, 0, W]], [0, 1, 0], I); }
  for (const k of CASES) { bookcase(P, k, 0, r); bookcase(P, k, 1, r); }
  // Outer shell behind the cases, and panelling above them.
  P.stone.ring([[WALL, 0], [WALL, 3.02]], CASES, f());
  P.stone.ring([[WALL, GALLERY], [WALL, 5.96]], PLAIN, f());
  const g = GROUND_ROWS.base + GROUND_ROWS.pitch.reduce((s, v) => s + v, 0) + 0.2, u = GALLERY_ROWS.base + GALLERY_ROWS.pitch.reduce((s, v) => s + v, 0) + 0.2;
  P.oak.ring([[CASE + 0.03, g], [CASE - 0.02, g + 0.01], [CASE - 0.02, g + 0.04], [CASE - 0.1, g + 0.12], [CASE - 0.1, g + 0.15], [CASE + 0.06, g + 0.15], [CASE + 0.06, 3.02]], CASES, f());
  P.oak.ring([[CASE + 0.03, u], [CASE - 0.02, u + 0.01], [CASE - 0.02, u + 0.05], [CASE - 0.12, u + 0.14], [CASE - 0.12, u + 0.18], [WALL, u + 0.18]], PLAIN, f());
  P.brass.ring([[CASE - 0.045, 2.545], [CASE - 0.06, 2.555], [CASE - 0.06, 2.565], [CASE - 0.045, 2.575]], CASES);
  // Gallery floor on its beams.
  P.oak.ring([[WALL, 3.02], [EDGE + 0.12, 3.02]], ALL, { ...f(), ao: 0.85 });
  P.oak.ring([[EDGE + 0.12, 3.02], [EDGE + 0.12, 2.94], [EDGE + 0.02, 2.94], [EDGE + 0.02, 2.99], [EDGE - 0.02, 3.01], [EDGE - 0.02, 3.23], [EDGE - 0.07, 3.27], [EDGE - 0.07, 3.3], [EDGE + 0.2, 3.3]], ALL, f());
  P.oak.ring([[EDGE + 0.2, GALLERY], [WALL, GALLERY]], ALL, f());
  for (const k of ALL) {
    P.oak.box(0, 2.96, 0, 0.13, 0.13, 1.0, frame(k * STEP, 7.15), { grain: 2, seed: r(), bevel: 0.012 });
    if (k % 2 && !(k % 6 === 0)) {
      // Turned columns under the gallery's edge.
      const c = frame(k * STEP, EDGE + 0.1);
      P.oak.box(0, 0.14, 0, 0.24, 0.28, 0.24, c, { grain: 1, seed: r(), bevel: 0.015 });
      P.oak.lathe([[0.1, 0.28], [0.105, 0.31], [0.085, 0.34], [0.09, 0.37], [0.074, 0.41], [0.078, 1.2], [0.066, 2.55], [0.076, 2.58], [0.066, 2.62], [0.085, 2.72], [0.1, 2.76]], 20, c, { seed: r() });
      P.oak.box(0, 2.85, 0, 0.23, 0.18, 0.23, c, { grain: 0, seed: r(), bevel: 0.02 });
    }
    if (k % 6) { sconce(P, k, 2.7); sconce(P, k, 5.5); }
    if (isArch(k) && PLAIN.includes(k)) {
      // Panelling above the other arches, at gallery level.
      const m = frame((k + 0.5) * STEP, CASE + 0.02); P.oak.box(0, (GALLERY + u) / 2, -0.03, 2.02, u - GALLERY, 0.04, m, { grain: 1, seed: r() }); P.oak.box(0, GALLERY + 0.05, 0.02, 2.0, 0.1, 0.05, m, { seed: r(), bevel: 0.012 });
      for (const x of [-0.48, 0.48]) for (const [y, h] of [[GALLERY + 0.36, 0.48], [GALLERY + 1.24, 1.08]]) { P.oak.box(x, y, 0, 0.82, h, 0.03, m, { grain: 1, seed: r(), bevel: 0.016 }); P.oak.box(x, y, 0.012, 0.66, h - 0.16, 0.03, m, { grain: 1, seed: r(), bevel: 0.02 }); }
    }
  }
  // Outside skin. Never drawn, but it stops sunlight entering by the seams.
  P.shell.ring([[WALL + 0.47, -0.05], [WALL + 0.47, 3.05]], CASES);
  P.shell.ring([[WALL + 0.47, 3.0], [WALL + 0.47, 6.0]], PLAIN);
  gateway(P, STAIR_UP, u, r);
  risers(P, r);
  P.shell.ring([[WALL + 0.4, SPRING - 0.1], [WALL + 0.4, SPRING + 0.15], ...Array.from({ length: 24 }, (_, k): [number, number] => {
    const t = (Math.acos(1.35 / (WALL - 0.1)) * k) / 23;
    return [(WALL + 0.3) * Math.cos(t), SPRING + 0.1 + (RISE + 0.4) * Math.sin(t)];
  })], ALL);
  for (const k of ALL) {
    const w = isWindow(k) ? 0 : 1.05;
    if (w) P.shell.poly([[-w, 5.9, -0.5], [w, 5.9, -0.5], [w, SPRING + 0.1, -0.5], [-w, SPRING + 0.1, -0.5]], [0, 0, 1], frame((k + 0.5) * STEP, WALL));
    P.shell.poly([[-0.2, 5.9, -0.3], [0.2, 5.9, -0.3], [0.2, SPRING + 0.1, -0.3], [-0.2, SPRING + 0.1, -0.3]], [0, 0, 1], frame(k * STEP, WALL / Math.cos(STEP / 2)));
  }
  for (const a of ARCHES) arch(P, a.corner, r);
  balustrade(P, r, where); drum(P, r); dome(P, r); stair(P, r); desk(P, r); cardCatalogue(P, r); readingDesk(P, dice(77)); ladder(P, r); chandelier(P);
  return P;
}

/** Stand-in for the books, so that light falls on shelves as if they were full. */
export function bookProxy() {
  const part = new Part();
  for (const s of slots()) part.box(0, s.y + 0.125, -0.17, HALF * 2, 0.25, 0.24, frame((s.facet + 0.5) * STEP, CASE), {});
  return part;
}
