// The Selected Collection in the north wing, after the Villa of the Papyri at Herculaneum: painted walls, two rows of columns, two
// pools under the open sky, cabinets for its scrolls, and the bronzes' stands. Pure geometry; the walls themselves are in wings.ts.
// It was drawn in a frame of its own, where the wing lies towards +x and the east towards +z: ROOT turns it to its place.

import {
  BoxGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Matrix4, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry,
} from "three";
import { dice, Part, type Finish } from "./build.ts";
import { BAYS, DECK, OUT, ROOFLIGHTS, THICK, TURRET } from "./ring.ts";
import { archivolt, move } from "./room.ts";
import { outline, outward, PROUD, rotX, rotY, rotZ, type Hole, type Kit, type V2, type V3 } from "./shell.ts";
import { THINKERS } from "./thinkers.ts";
import { poised, rim } from "./sculpt.ts";
import { couchAt, HELD, spot, VILLA } from "./villaplan.ts";
import { ENAMEL, FLAME, WOOL } from "./villashade.ts";

const PI = Math.PI, TAU = PI * 2, D = PI / 180, V = VILLA, H = V.wall.high, K = H / 4.62, INNER = 13.36, RI = OUT - THICK - 0.003, MIDDLE = V.middle, AISLE = V.aisle;
export const ROOT = rotY(PI / 2);
/** A piece of the painted wall, looking along z into the room: what it is, and which. */
export interface Panel { m: Matrix4; w: number; holes: Hole[]; what: "window" | "bay" | "pier" | "slip" | "inner" | "half" | "end"; k: number }
/** Something painted or laid in stones: what is on it, how it is drawn, and which colour it lends to the light. */
export interface Picture { part: Part; art: string; kind: "fresco" | "tessera" | "remains"; tone: string }
/** A bronze that was carved beforehand, and where it stands. */
export interface Statue { figure: string; m: Matrix4 }

type Stuff = [kind: string, variant?: number, more?: number];
const STUCCO: Stuff = ["stucco"], MARBLE: Stuff = ["marble"], GREEN: Stuff = ["marble", 1], PORPHYRY: Stuff = ["marble", 2], BRONZE: Stuff = ["bronze"], DARK: Stuff = ["bronze", 1], GOLD: Stuff = ["gilt"], OAK: Stuff = ["wood"], WALNUT: Stuff = ["wood", 1], RED: Stuff = ["rouge"], ink = (k: keyof typeof ENAMEL, old = 0): Stuff => ["enamel", ENAMEL[k], old], dyed = (k: keyof typeof WOOL): Stuff => ["wool", WOOL[k]];
const at3 = (t: number, r: number, y = 0): V3 => [Math.cos(t * D) * r, y, Math.sin(t * D) * r], vec = (p: V3[]) => p.map((v) => new Vector3(...v));
/** Tools for one set of parts: each puts something in a frame, which is given in the villa's own directions. */
export function mason(P: Kit, seed: number) {
  const r = dice(seed), f = (s: Stuff, more: Finish = {}): Finish => ({ seed: r(), extra: [s[1] ?? 0, s[2] ?? 0], ...more }), put = (m: Matrix4) => ROOT.clone().multiply(m);
  const bring = (g: BufferGeometry, s: Stuff, m: Matrix4, more: Finish = {}) => { P[s[0]].bring(g, put(m), f(s, more)); g.dispose(); };
  return {
    r, f, bring,
    box: (m: Matrix4, x: number, y: number, z: number, w: number, h: number, d: number, s: Stuff, bevel = 0.004) => P[s[0]].box(x, y, z, w, h, d, put(m), f(s, { bevel, grain: h > w && h > d ? 1 : d > w ? 2 : 0 })),
    /** A profile turned round the upright axis. Its coordinates run in metres. */
    lathe(m: Matrix4, p: V2[], s: Stuff, n = 32) { const g = new LatheGeometry(p.map(([a, b]) => new Vector2(a, b)), n), u = g.attributes.uv, wide = Math.max(...p.map((v) => v[0])) * TAU, high = p.reduce((q, v, k) => q + (k ? Math.hypot(v[0] - p[k - 1][0], v[1] - p[k - 1][1]) : 0), 0); for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * wide, u.getY(k) * high); bring(g, s, m); },
    tube(m: Matrix4, p: V3[], radius: number, s: Stuff, n = 24, k = 8) { bring(new TubeGeometry(new CatmullRomCurve3(vec(p)), n, radius, k), s, m); },
    ball(m: Matrix4, x: number, y: number, z: number, radius: number, s: Stuff, n = 12) { bring(new SphereGeometry(radius, n, Math.ceil(n * 0.7)), s, m.clone().multiply(move(x, y, z))); },
    rod(m: Matrix4, x: number, y: number, z: number, radius: number, long: number, s: Stuff, along: "x" | "y" | "z" = "y", n = 12) { bring(new CylinderGeometry(radius, radius, long, n), s, m.clone().multiply(move(x, y, z)).multiply(along === "z" ? rotX(PI / 2) : along === "x" ? rotZ(PI / 2) : new Matrix4())); },
  };
}
type Mason = ReturnType<typeof mason>;
/** A frame at a place on the plan, whose z looks away from the middle of the house, or towards it. */
export const placed = (t: number, r: number, turn = 0) => move(...at3(t, r)).multiply(rotY(PI / 2 - t * D + turn));

// ---- Pieces that follow the curve ----

/** A flat piece between two angles and two distances. */
function patch(P: Part, t0: number, t1: number, r0: number, r1: number | ((t: number) => number), y: number, up: boolean, uv: (x: number, z: number, t: number, r: number) => V2, f: Finish = {}, n = Math.max(1, Math.ceil(t1 - t0))) {
  const first = P.p.length / 3, N: V3 = [0, up ? 1 : -1, 0]; for (let k = 0; k <= n; k++) { const t = t0 + ((t1 - t0) * k) / n; for (const r of [r0, typeof r1 === "number" ? r1 : r1(t)]) { const [x, z] = spot(t, r); P.vertex([x, y, z], N, uv(x, z, t, r), f); } }
  for (let k = 0; k < n; k++) { const a = first + k * 2, [b, c, d] = [a + 1, a + 2, a + 3]; if (up) P.i.push(a, c, b, b, c, d); else P.i.push(a, b, c, b, d, c); }
}
/** An upright piece that follows the curve, seen from within or from without. */
function curtain(P: Part, r: number, y0: number, y1: number, out: boolean, uv: (along: number, y: number) => V2, f: Finish = {}, t0 = -45, t1 = 45) {
  const n = Math.ceil(t1 - t0), first = P.p.length / 3; for (let k = 0; k <= n; k++) { const t = t0 + ((t1 - t0) * k) / n, [x, z] = spot(t, r), s = (out ? 1 : -1) / r; for (const y of [y0, y1]) P.vertex([x, y, z], [x * s, 0, z * s], uv(t * D * r, y), f); }
  for (let k = 0; k < n; k++) { const a = first + k * 2, [b, c, d] = [a + 1, a + 2, a + 3]; if (out) P.i.push(a, b, c, b, d, c); else P.i.push(a, c, b, b, c, d); }
}
/** How far the wing reaches at an angle, where a turret stands in its corner. `into`: how near to the turret's middle one may come. */
const reach = (t: number, into: number) => { const g = (45 - Math.abs(t)) * D, s = TURRET.r * Math.sin(g); return Math.min(RI + 0.1, s < into ? TURRET.r * Math.cos(g) - Math.sqrt(into * into - s * s) : 99); };
const metres = (k: number) => (x: number, z: number): V2 => [x / k, z / k];

// ---- The painted walls ----

const INK: Finish = { seed: 0.5 };
/** The part of a wall that a picture covers. */
function mural(P: Part, p: Panel, shape: Shape, u: (x: number) => number, y0: number, h: number) { const g = new ShapeGeometry(shape, 24), q = g.attributes.position, uv = g.attributes.uv; for (let k = 0; k < q.count; k++) uv.setXY(k, u(q.getX(k)), (q.getY(k) - y0) / h); P.bring(g, p.m.clone().multiply(move(0, 0, 0.006)), INK); }
/** What the emblems of the frieze show, from left to right for whoever looks at the wall. The full sides are counted from the west. */
export const FRIEZE: Record<string, string[]> = { half3: THINKERS.slice(0, 1), inner2: THINKERS.slice(1, 5), inner1: THINKERS.slice(5, 9), inner0: THINKERS.slice(9, 12), "inner-1": THINKERS.slice(12, 16), "inner-2": THINKERS.slice(16, 20), "half-3": THINKERS.slice(20) };
/** Where the emblems hang: the middle of each, in the frame of its wall, and how large it is. */
export const EMBLEMS: { name: string; m: Matrix4; R: number }[] = [];
function painted(P: Kit, panels: Panel[], put: (art: string, kind: Picture["kind"], tone: string) => Part) {
  const r = dice(79), f = (more: Finish = {}): Finish => ({ seed: r(), bevel: 0.005, extra: [0, 0], ...more }), S = P.stucco;
  EMBLEMS.length = 0;
  for (const p of panels) {
    const { m, w, holes, what, k } = p, plain = (art: string) => mural(put(art, "fresco", "redwall"), p, outline(w, 0, H, holes), (x) => x / w + 0.5, 0, H);
    // A cornice under the ceiling, and a moulding between the red and the frieze.
    for (const [y, h, d] of [[4.82, 0.07, 0.1], [4.88, 0.06, 0.16]]) S.box(0, y, d / 2, w + 0.02, h, d, m, f());
    const line = (x: number, l: number) => { const y = 3.55; for (const [up, h, d] of [[-0.05, 0.05, 0.07], [0.035, 0.05, 0.12], [0.072, 0.025, 0.15]]) S.box(x, y + up, d / 2, l, h, d, m, f()); for (let j = 0; j < Math.floor(l / 0.09); j++) S.box(x - l / 2 + (j + 0.5) * 0.09, y - 0.008, 0.045, 0.045, 0.04, 0.05, m, f({ bevel: 0.002 })); };
    if (what === "window") { plain(`window${Math.abs(k) % 2}`); for (const s of [-1, 1]) line(s * (w / 4 + 0.65), w / 2 - 1.3); }
    if (what === "bay") plain("bay"); if (what === "pier") { plain("pier"); line(0, w); }
    if (what === "inner") { plain(`inner${k}`); line(0, w); } if (what === "half") { plain(`half${k}`); line(0, w); }
    if (what === "slip") { if (w > 0.6) line(0, w); else { S.box(0, H / 2, 0.03, 0.3, H, 0.06, m, f({ bevel: 0.01 })); S.box(0, 4.5, 0.045, 0.38, 0.1, 0.09, m, f()); P.marble.box(0, 0.4, 0.04, 0.34, 0.8, 0.08, m, f({ extra: [2, 0] })); } }
    for (const [j, name] of (FRIEZE[`${what}${k}`] ?? []).entries()) { const n = FRIEZE[`${what}${k}`].length, s = w / n; EMBLEMS.push({ name, m: m.clone().multiply(move(-w / 2 + (j + 0.5) * s, (4.62 - 0.46) * K, 0.02)), R: Math.min(0.31, s / 2 - 0.17) }); }
    for (const h of holes) if (what === "window" || what === "bay") {
      // A frame of stucco, a sill, and a lattice of bronze scales in the depth of the wall.
      archivolt(S, h.w, h.sill, h.spring, 0.085, 0.045, m, f()); P.marble.box(0, h.sill - 0.035 + PROUD, 0.03, h.w + 0.3, 0.07, 0.3, m, f({ bevel: 0.01 })); lattice(P, m, h, what === "bay" ? -0.12 : -0.2);
    }
    if (what === "end") {
      // A great picture round the way to the next wing, over a dado of porphyry.
      const h = holes[0], dx = h.x ?? 0, foot = V.wall.foot, s = new Shape(), R = h.w / 2; s.moveTo(-w / 2, foot); s.lineTo(dx - R, foot); s.lineTo(dx - R, h.spring); s.absarc(dx, h.spring, R, PI, 0, true); s.lineTo(dx + R, foot); s.lineTo(w / 2, foot); s.lineTo(w / 2, H); s.lineTo(-w / 2, H); s.closePath();
      mural(k > 0 ? put("garden", "fresco", "gardenwall") : put("vines", "tessera", "vinewall"), p, s, (x) => 0.5 + (x - dx) / 13.7, foot, H - foot);
      for (const [a, b] of [[-w / 2, dx - R - 0.31], [dx + R + 0.31, w / 2]]) { P.marble.box((a + b) / 2, foot / 2, 0.03, b - a, foot, 0.06, m, f({ extra: [2, 0] })); S.box((a + b) / 2, foot + 0.02, 0.045, b - a, 0.05, 0.1, m, f()); }
    }
  }
}
/** Bronze cut into scales before a window, in a frame. */
function lattice(P: Kit, m: Matrix4, h: Hole, z: number) {
  const g = new ShapeGeometry(outline(1, 0, 1, []), 1); g.dispose(); const s = new Shape(), R = h.w / 2, r = dice(5), f = (): Finish => ({ seed: r(), bevel: 0.006, extra: [1, 0] }); s.moveTo(-R, h.sill); s.lineTo(R, h.sill); s.lineTo(R, h.spring); s.absarc(0, h.spring, R, 0, PI); s.closePath();
  const q = new ShapeGeometry(s, 30), p = q.attributes.position, u = q.attributes.uv, one = h.w / 3; for (let k = 0; k < p.count; k++) u.setXY(k, p.getX(k) / one + 0.5, (p.getY(k) - h.sill) / one); P.lattice.bring(q, m.clone().multiply(move(0, 0, z)), { seed: 0.5 });
  for (const x of [-R + 0.02, R - 0.02]) P.bronze.box(x, (h.sill + h.spring) / 2, z, 0.05, h.spring - h.sill, 0.06, m, f()); P.bronze.box(0, h.sill + 0.025, z, h.w, 0.05, 0.06, m, f()); P.bronze.bring(new TorusGeometry(R - 0.02, 0.028, 8, 40, PI), m.clone().multiply(move(0, h.spring, z)), f());
}

// ---- Floors and pools ----

function floors(P: Kit, bay: V3[], put: (art: string, kind: Picture["kind"], tone: string) => Part, M: Mason) {
  const { from: A, to: B, half, rim, deep, water } = V.pool, white = put("white", "tessera", "mosaic"), wave = put("wave", "tessera", "mosaic"), red = put("red", "fresco", "redfloor"), f: Finish = { seed: 0.5 }, along = (r0: number, r1: number, size: number) => (_x: number, _z: number, t: number, r: number): V2 => [(t * D * (r0 + r1)) / 2 / size, (r - r0) / size];
  patch(red, -45, 45, INNER - 0.06, 16.55, 0, true, metres(1.6), { ...f, extra: [0, 0.35] }); patch(wave, -45, 45, 16.55, 17.45, 0, true, along(16.55, 17.45, 0.9), f); patch(wave, -45, 45, 21.75, 22.65, 0, true, along(21.75, 22.65, 0.9), f);
  patch(put("cubes", "tessera", "mosaic"), -45, 45, 22.65, (t) => reach(t, 1.7) + 0.02, 0, true, metres(1.1), f, 180);
  // The middle leaves out the pools.
  const [p, q] = V.pools, whole = (a: number, b: number) => patch(white, a, b, 17.45, 21.75, 0, true, metres(1.5), f); whole(-45, p - half); whole(p + half, q - half); whole(q + half, 45); for (const t of [p, q]) { patch(white, t - half, t + half, 17.45, A, 0, true, metres(1.5), f); patch(white, t - half, t + half, B, 21.75, 0, true, metres(1.5), f); }
  for (let j = 1; j + 1 < bay.length; j++) white.poly([bay[0], bay[j], bay[j + 1]].map(([x, , z]): V3 => [x, 0.002, z]), [0, 1, 0], new Matrix4(), f); { const from = white.p.length / 3 - (bay.length - 2) * 3; for (let k = from; k < white.p.length / 3; k++) { white.u[k * 2] = white.p[k * 3] / 1.5; white.u[k * 2 + 1] = white.p[k * 3 + 2] / 1.5; } }
  // The sea of the web, before the way in from the Rotunda. Whoever comes from there sees it the right way up.
  { const sea = put("sea", "tessera", "seafloor"), n = 96, [cx, cz] = spot(0, V.sea.r), R = V.sea.R, first = sea.p.length / 3; sea.vertex([cx, 0.006, cz], [0, 1, 0], [0.5, 0.5], f); for (let k = 0; k <= n; k++) { const a = (k / n) * TAU, x = Math.cos(a), z = Math.sin(a); sea.vertex([cx + x * R, 0.006, cz + z * R], [0, 1, 0], [0.5 + x / 2, 0.5 - z / 2], f); if (k) sea.i.push(first, first + k + 1, first + k); } }
  for (const t of V.pools) {
    const s = new Shape(), arc = (c: Shape, r0: number, r1: number, w: number) => { c.absarc(0, 0, r1, (t - w) * D, (t + w) * D); c.absarc(0, 0, r0, (t + w) * D, (t - w) * D, true); c.closePath(); return c; }; arc(s, A - rim, B + rim, half + 0.5); s.holes.push(arc(new Shape(), A + 0.05, B - 0.05, half - 0.15));
    M.bring(new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 60 }).rotateX(PI / 2).translate(0, 0.12, 0), MARBLE, new Matrix4());
    const bed = put("pool", "tessera", "poolfloor"), uv = (_x: number, _z: number, a: number, r: number): V2 => [(a - t + half) / (2 * half), 1 - (B - r) / (B - A)]; patch(bed, t - half - 0.3, t + half + 0.3, A - 0.04, B + 0.04, -deep, true, uv, f); const m = { seed: M.r(), extra: [0, 0] as [number, number] }, flat = (a: number, y: number): V2 => [a, y];
    curtain(P.marble, A, -deep, 0.05, true, flat, m, t - half, t + half); curtain(P.marble, B, -deep, 0.05, false, flat, m, t - half, t + half); for (const e of [-1, 1]) { const [x0, z0] = spot(t + e * half, A - 0.02), [x1, z1] = spot(t + e * half, B + 0.02), n = spot(t + e * half - e * 90, 1); P.marble.poly([[x0, -deep, z0], [x1, -deep, z1], [x1, 0.05, z1], [x0, 0.05, z0]], [n[0], 0, n[1]], new Matrix4(), m); }
    patch(P.still, t - half, t + half, A, B, water, true, (x, z) => [x, z], f, 24);
  }
}

// ---- Columns, beams and ceilings ----

/** The scroll of an Ionic capital: from the eye outwards, two turns and three quarters, and over to the other side. */
const SCROLL = { x: 0.232, y: 3.806, R: 0.116, eye: 0.022, turns: 2.75, deep: 0.205 };
function capital(M: Mason, m: Matrix4) {
  const S = SCROLL, n = 20;
  // The neck with its painted band, a string of beads, and a cushion with eggs between the scrolls.
  M.lathe(m, [[0.176, 3.58], [0.176, 3.615], [0.189, 3.628], [0.176, 3.641], [0.176, 3.7], [0.186, 3.712], [0.198, 3.726], [0.186, 3.74], [0.2, 3.752], [0.228, 3.782], [0.238, 3.815], [0.232, 3.85], [0.2, 3.87]], STUCCO, 40); M.lathe(m, [[0.1785, 3.645], [0.1785, 3.697]], ink("sea", 1), 40);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; M.ball(m, Math.cos(a) * 0.194, 3.726, Math.sin(a) * 0.194, 0.0125, STUCCO, 8); }
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, c = Math.cos(a), s = Math.sin(a); M.bring(new SphereGeometry(1, 10, 8), STUCCO, m.clone().multiply(move(c * 0.226, 3.806, s * 0.226)).multiply(rotY(-a)).multiply(new Matrix4().makeScale(0.02, 0.037, 0.024))); M.tube(m, [[Math.cos(a + PI / n) * 0.246, 3.845, Math.sin(a + PI / n) * 0.246], [Math.cos(a + PI / n) * 0.236, 3.765, Math.sin(a + PI / n) * 0.236]], 0.0055, STUCCO, 3, 5); }
  // The scrolls of both faces are the ends of two bolsters, drawn in at the waist and tied there.
  for (const e of [-1, 1]) { const w = m.clone().multiply(move(e * S.x, S.y, 0)).multiply(rotX(PI / 2)), d = S.deep; M.lathe(w, [[0, -d], [S.R * 0.97, -d], [S.R, -d + 0.008], [S.R * 0.96, -d + 0.03], [0.082, -0.07], [0.078, -0.028], [0.088, -0.02], [0.092, 0], [0.088, 0.02], [0.078, 0.028], [0.082, 0.07], [S.R * 0.96, d - 0.03], [S.R, d - 0.008], [S.R * 0.97, d], [0, d]], STUCCO, 36); }
  M.box(m, 0, 3.886, 0, 2 * S.x, 0.064, 2 * S.deep - 0.006, STUCCO, 0.003);
  const grow = Math.log(S.R / S.eye) / (S.turns * TAU), at = (e: number, u: number, z: number): V3 => { const g = u * S.turns * TAU, R = S.R * Math.exp(-grow * g) - 0.007 * (1 - u); return [e * (S.x + Math.sin(g) * R), S.y + Math.cos(g) * R, z]; };
  for (const f of [-1, 1]) { const z = f * (S.deep + 0.001), k = 96, half = (e: number) => Array.from({ length: k + 1 }, (_, i) => at(e, (i / k) ** 0.8, z)), line = [...half(-1).reverse(), [-S.x / 3, S.y + S.R - 0.007, z] as V3, [S.x / 3, S.y + S.R - 0.007, z] as V3, ...half(1)];
    { const c = new CatmullRomCurve3(vec(line)); c.arcLengthDivisions = 900; const N = 300, g = new TubeGeometry(c, N, 1, 6), p = g.attributes.position, v = new Vector3(); for (let i = 0; i <= N; i++) { c.getPointAt(i / N, v); const far = Math.min(1, Math.hypot(Math.abs(v.x) - S.x, v.y - S.y) / S.R), R = Math.abs(v.x) < S.x - 0.02 && v.y > S.y + S.R * 0.8 ? 0.0115 : 0.004 + 0.0078 * far; for (let j = 0; j <= 6; j++) { const q = i * 7 + j; p.setXYZ(q, v.x + (p.getX(q) - v.x) * R, v.y + (p.getY(q) - v.y) * R, v.z + (p.getZ(q) - v.z) * R); } } M.bring(g, STUCCO, m); }
    M.tube(m, [[-S.x + 0.1, 3.862, z], [-0.06, 3.851, z], [0.06, 3.851, z], [S.x - 0.1, 3.862, z]], 0.0075, STUCCO, 16, 6);
    for (const e of [-1, 1]) { M.bring(new SphereGeometry(1, 14, 10), GOLD, m.clone().multiply(move(e * S.x, S.y, z)).multiply(new Matrix4().makeScale(0.019, 0.019, 0.011))); for (let j = 0; j < 3; j++) M.bring(new SphereGeometry(1, 8, 6), STUCCO, m.clone().multiply(move(e * (S.x - 0.108 - j * 0.014), 3.842 - j * 0.013, z - f * 0.006)).multiply(rotZ(e * (0.9 - j * 0.35))).multiply(new Matrix4().makeScale(0.034 - j * 0.006, 0.0085, 0.01))); } }
  // The plate on top, in two steps.
  M.box(m, 0, 3.942, 0, 0.5, 0.04, 0.45, STUCCO, 0.01); M.box(m, 0, 4.016, 0, 0.57, 0.108, 0.57, STUCCO, 0.01);
}
function columns(M: Mason) {
  const n = 20, flutes = () => { const g = new CylinderGeometry(0.175, 0.198, 2.55, n * 6, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - 0.075 * Math.abs(Math.cos((a * n) / 2)) ** 0.7; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  for (const t of V.spokes) for (const r of V.rows) {
    const m = placed(t, r); M.lathe(m, [[0.28, 0], [0.28, 0.08], [0.27, 0.09], [0.27, 0.14], [0.225, 0.17], [0.24, 0.21], [0.225, 0.25], [0.205, 0.29]], MARBLE, 40); M.lathe(m, [[0.207, 0.28], [0.204, 1.28], [0.212, 1.3], [0.212, 1.34], [0.198, 1.36]], RED, 40); M.bring(flutes(), STUCCO, m.clone().multiply(move(0, 1.34 + 1.275, 0)));
    capital(M, m);
  }
}
function ceilings(P: Kit, bay: V3[], put: (art: string, kind: Picture["kind"], tone: string) => Part, M: Mason) {
  const S = P.stucco, f: Finish = { seed: 0.37, extra: [0, 0] }, [A, B] = V.rows, low = V.beam, uv = metres(1), side = (a: number, y: number): V2 => [a, y], meander = put("meander", "fresco", "palewall");
  for (const r of V.rows) {
    curtain(S, r + 0.21, low, MIDDLE + 0.02, true, side, f); curtain(S, r - 0.21, low, MIDDLE + 0.02, false, side, f); patch(S, -45, 45, r - 0.21, r + 0.21, low, false, uv, f);
    for (const o of [0.215, -0.215]) curtain(meander, r + o, low + 0.27, low + 0.51, o > 0, (a, y) => [a / 1.92, (y - low - 0.27) / 0.24], { seed: 0.5, extra: [0.7, 0.92] });
    for (const o of [0.25, -0.25]) for (const y of [low + 0.05, low + 0.61, MIDDLE - 0.06]) M.bring(new TorusGeometry(r + o, 0.035, 8, 160, PI / 2).rotateZ(-PI / 4).rotateX(PI / 2), STUCCO, move(0, y, 0));
  }
  patch(S, -45, 45, INNER - 0.05, A, AISLE, false, uv, f); patch(S, -45, 45, B, (t) => reach(t, 2.0), AISLE, false, uv, f, 180); for (let j = 1; j + 1 < bay.length; j++) S.poly([bay[0], bay[j], bay[j + 1]].map(([x, , z]): V3 => [x, AISLE - 0.003, z]), [0, -1, 0], new Matrix4(), f);
  // Over the middle: white, open under the rooflights, with coffers of blue and gold.
  const { r: at, along: L, across: W } = ROOFLIGHTS, wells = ROOFLIGHTS.angles.map((a) => a / D), bare = (t: number, r: number, more: number) => wells.every((a) => { const d = (t - a) * D; return Math.abs(r * Math.cos(d) - at) > L + more || Math.abs(r * Math.sin(d)) > W + more; });
  { // The white between is cut round each opening: beside it, before it and behind it.
    const span = Math.asin(W / (at - L)) / D, ends = wells.flatMap((a) => [a - span, a + span]); [[-45, ends[0]], [ends[1], ends[2]], [ends[3], ends[4]], [ends[5], ends[6]], [ends[7], 45]].forEach(([a, b]) => { if (b > a) patch(S, a, b, A, B, MIDDLE, false, uv, f); });
    for (const a of wells) { const m = placed(a, 0), q = ROOT.clone().multiply(m), half = (r: number) => r * Math.sin(span * D), z = (r: number) => r * Math.cos(span * D), n = 6, on = (r: number, k: number): V3 => { const t = (span * D * k) / n; return [Math.sin(t) * r, MIDDLE, Math.cos(t) * r]; }; for (const [r, edge] of [[A, at - L], [B, at + L]] as const) for (let k = -n; k < n; k++) { const p = on(r, k), o = on(r, k + 1), s = W / half(r); S.poly([p, o, [o[0] * s, MIDDLE, edge], [p[0] * s, MIDDLE, edge]], [0, -1, 0], q, f); } for (const s of [-1, 1]) S.poly([[s * half(A), MIDDLE, z(A)], [s * half(B), MIDDLE, z(B)], [s * W, MIDDLE, at + L], [s * W, MIDDLE, at - L]], [0, -1, 0], q, f); }
  }
  const coffer = put("coffer", "fresco", "coffers"), size = 0.86; for (let i = 0; i < 6; i++) { const r = A + 0.21 + (i + 0.5) * ((B - A - 0.42) / 6), n = Math.floor((r * PI) / 2 / size), wide = (r * PI) / 2 / n; for (let j = 0; j < n; j++) {
    const t = -45 + ((j + 0.5) * 90) / n; if (!bare(t, r, size * 0.47)) continue; const m = move(...at3(t, r, MIDDLE - 0.012)).multiply(rotY(-t * D)), h = 0.09, a = size * 0.92, b = wide * 0.96; coffer.bring(new PlaneGeometry(size * 0.9, wide * 0.94).rotateX(PI / 2), ROOT.clone().multiply(m), { seed: 0.5, extra: [0.62, 0.7] }); for (const e of [-1, 1]) { M.box(m, (e * a) / 2, -h / 2, 0, 0.05, h, b + 0.05, STUCCO); M.box(m, 0, -h / 2, (e * b) / 2, a + 0.05, h, 0.05, STUCCO); }
  } }
  // Red lines and stars on the white of the aisles.
  const star = (R: number) => { const s = new Shape(); for (let k = 0; k < 16; k++) s[k ? "lineTo" : "moveTo"](Math.cos((k * PI) / 8) * (k % 2 ? R * 0.37 : R), Math.sin((k * PI) / 8) * (k % 2 ? R * 0.37 : R)); return new ShapeGeometry(s).rotateX(PI / 2); };
  for (const [a, b] of [[INNER + 0.35, 16.45], [22.75, 24.9]]) { for (const r of [a, b]) patch(P.enamel, r > 24 ? -40.6 : -44.2, r > 24 ? 40.6 : 44.2, r - 0.012, r + 0.012, AISLE - 0.005, false, uv, { seed: 0.5, extra: [ENAMEL.red, 1] }); for (let t = -43.5; t <= 43.5; t += 3) for (let i = 0; i < 4; i++) { const r = a + 0.35 + (i * (b - a - 0.7)) / 3, g = t + (i % 2) * 1.5; if (r > reach(g, 2.4)) continue; M.bring(star(0.06), i % 2 ? ink("red", 1) : GOLD, move(...at3(g, r, AISLE - 0.006))); } }
  // The openings themselves: white sides, a gold frame, and thin bars under the glass.
  for (const a of wells) { const m = placed(a, at), y1 = DECK + 0.46, q = ROOT.clone().multiply(m); for (const s of [-1, 1]) { S.poly([[s * W, MIDDLE - 0.02, -L], [s * W, MIDDLE - 0.02, L], [s * W, y1, L], [s * W, y1, -L]], [-s, 0, 0], q, M.f(STUCCO)); S.poly([[-W, MIDDLE - 0.02, s * L], [W, MIDDLE - 0.02, s * L], [W, y1, s * L], [-W, y1, s * L]], [0, 0, -s], q, M.f(STUCCO)); M.box(m, s * (W + 0.05), MIDDLE - 0.03, 0, 0.14, 0.1, 2 * L + 0.24, GOLD, 0.012); M.box(m, 0, MIDDLE - 0.03, s * (L + 0.05), 2 * W + 0.24, 0.1, 0.14, GOLD, 0.012); } for (let i = -3; i <= 3; i++) M.box(m, 0, DECK + 0.455, i * 0.52, 2 * W, 0.05, 0.035, DARK); M.box(m, 0, DECK + 0.46, 0, 0.04, 0.06, 2 * L, DARK); }
}

// ---- The cabinets of scrolls ----

const CELL = V.hole, TIERS = V.tiers;
/** The frame of a cabinet: its z looks into the room, and its x runs to the right of whoever stands before it. */
export const shelf = (c: number) => { const [k, along] = V.cabinets[c]; return ROOT.clone().multiply(placed(k * 15, INNER)).multiply(move(-along, 0, 0)); };
export interface Place { c: number; i: number; j: number; s: number }
/** Where each scroll of the cabinets belongs: cabinet by cabinet from the left, and in each of them down one column of holes after another. */
export const PLACES: Place[] = [...V.cabinets.keys()].reverse().flatMap((c) => Array.from({ length: V.cabinets[c][2] * TIERS }, (_, n) => [0, 1, 2].map((s): Place => ({ c, i: Math.floor(n / TIERS), j: TIERS - 1 - (n % TIERS), s }))).flat());
if (PLACES.length !== HELD) throw new Error("The cabinets do not hold what they should.");
/** The middle of a scroll in the frame of its cabinet, for one so thick. */
export function lying({ c, i, j, s }: Place, R: number): V2 { const w = V.cabinets[c][2] * CELL, y = V.low + 0.007 + j * CELL + R; return s < 2 ? [-w / 2 + (i + 0.5) * CELL + (s ? 0.033 : -0.033), y] : [-w / 2 + (i + 0.5) * CELL, y + Math.sqrt(Math.max(0, 4 * R * R - 0.033 ** 2))]; }
function cabinets(M: Mason) {
  V.cabinets.forEach(([k, along, n]) => {
    const m = placed(k * 15, INNER).multiply(move(-along, 0, 0)), w = n * CELL, h = TIERS * CELL, y0 = V.low - 0.03, z = 0.2, small = n < 12; M.box(m, 0, 0.25, z, w + 0.3, 0.5, 0.44, WALNUT, 0.008); M.box(m, 0, 0.51, z + 0.01, w + 0.34, 0.05, 0.5, OAK, 0.012); const doors = small ? 2 : 4; for (let i = 0; i < doors; i++) M.box(m, (i - (doors - 1) / 2) * (w / doors + 0.02), 0.26, z + 0.225, w / doors - 0.1, 0.32, 0.02, OAK, 0.008);
    M.box(m, 0, y0 + h / 2, 0.03, w, h, 0.02, WALNUT); for (let i = 0; i <= n; i++) M.box(m, -w / 2 + i * CELL, y0 + h / 2 + 0.03, z, 0.014, h, 0.34, OAK, 0.002); for (let j = 0; j <= TIERS; j++) M.box(m, 0, y0 + 0.03 + j * CELL, z, w, 0.014, 0.34, OAK, 0.002);
    for (const x of small ? [-w / 2 - 0.08, w / 2 + 0.08] : [-w / 2 - 0.08, 0, w / 2 + 0.08]) M.lathe(m.clone().multiply(move(x, y0 + 0.04, z + 0.21)), [[0.075, 0], [0.075, 0.05], [0.055, 0.08], [0.05, 0.12], [0.042, h - 0.18], [0.065, h - 0.08], [0.08, h]], ink("ivory", 1), 20);
    const T = y0 + h + 0.05; M.box(m, 0, T + 0.05, z + 0.03, w + 0.36, 0.1, 0.52, WALNUT, 0.008); M.box(m, 0, T + 0.12, z + 0.05, w + 0.4, 0.045, 0.6, OAK, 0.012); const teeth = small ? 16 : 40; for (let i = 0; i < teeth; i++) M.box(m, -w / 2 - 0.12 + (i * (w + 0.24)) / (teeth - 1), T + 0.075, z + 0.3, 0.035, 0.035, 0.03, ink("ivory", 1));
  });
}

// ---- Lamps, herms and beasts ----

/** Where each flame burns. */
export const FLAMES: V3[] = V.lamps.map(([t, r], k) => { const a = k * 1.7, v = new Vector3(0.128, V.stand + 0.092, 0).applyMatrix4(ROOT.clone().multiply(move(...at3(t, r))).multiply(rotY(a))); return [v.x, v.y, v.z]; });
function lamps(P: Kit, M: Mason) {
  V.lamps.forEach(([t, r], j) => {
    const m = move(...at3(t, r)).multiply(rotY(j * 1.7)), h = V.stand; for (let k = 0; k < 3; k++) { const c = Math.cos(k * 2.094), s = Math.sin(k * 2.094); M.tube(m, [[0, 0.2, 0], [c * 0.1, 0.15, s * 0.1], [c * 0.17, 0.05, s * 0.17], [c * 0.22, 0.02, s * 0.22]], 0.014, BRONZE, 14); M.ball(m, c * 0.22, 0.02, s * 0.22, 0.024, BRONZE, 10); }
    M.lathe(m, [[0.03, 0.17], [0.05, 0.21], [0.02, 0.25], [0.016, 0.3], [0.013, h - 0.3], [0.03, h - 0.26], [0.014, h - 0.2], [0.03, h - 0.1], [0.09, h - 0.03], [0.11, h], [0.0, h]], BRONZE, 18); M.lathe(m, [[0, h], [0.05, h + 0.005], [0.075, h + 0.03], [0.05, h + 0.055], [0, h + 0.06]], DARK, 20); M.tube(m, [[0.05, h + 0.03, 0], [0.1, h + 0.035, 0], [0.125, h + 0.05, 0]], 0.017, DARK, 8);
    P.flame.bring(new LatheGeometry([[0, 0], [0.007, 0.004], [0.0115, 0.013], [0.0125, 0.023], [0.0105, 0.036], [0.0065, 0.052], [0.003, 0.066], [0, 0.078]].map(([x, y]) => new Vector2(x, y)), 12), ROOT.clone().multiply(m).multiply(move(0.128, h + FLAME.from, 0)), { seed: (j * 0.37) % 1 });
  });
}
const STATUES: Statue[] = [];
const herm = (k: number) => { const [t, r, turn] = V.herms[k]; return placed(t, r, turn); };
function bronzes(M: Mason, put: (art: string, kind: Picture["kind"], tone: string) => Part) {
  const stand = (figure: string, m: Matrix4) => STATUES.push({ figure, m: ROOT.clone().multiply(m) }), names = put("names", "fresco", "palewall"), y = 1.12, s = 1.25; STATUES.length = 0;
  V.herms.forEach(([, , , head], k) => {
    const m = herm(k), n = V.herms.length; M.box(m, 0, 0.05, 0, 0.44, 0.1, 0.36, MARBLE, 0.012); M.box(m, 0, y / 2, 0, 0.34, y, 0.26, GREEN, 0.01); M.box(m, 0, y - 0.04, 0, 0.4, 0.07, 0.32, MARBLE, 0.012); const b = m.clone().multiply(move(0, y + 0.385 * s, 0)).multiply(new Matrix4().makeScale(s, s, s)); stand(`head${head}`, b);
    // The eyes are of bone, with an iris of stone that the upper lid cuts, and sit in a casing of bronze with lashes.
    { const h = b.clone().multiply(poised(head)), iris = (["iris", "hazel", "grey"] as const)[k % 3]; for (const s of [-1, 1]) {
      M.ball(h, s * 0.03, 0.004, 0.0745, 0.0146, ink("bone", 1), 24); for (const [r, d, c] of [[0.0126, 0.0023, iris], [0.0062, 0.0089, "pupil"]] as const) { const v = new Vector3(s * -0.03, 0.02, 1).normalize().multiplyScalar(d); M.ball(h, s * 0.03 + v.x, 0.004 + v.y, 0.0745 + v.z, r, ink(c), 24); }
      const edge = Array.from({ length: 25 }, (_, j) => rim(head, s, (j / 24) * TAU)); M.tube(h, edge, 0.00075, DARK, 48, 5); for (let j = 1; j < 11; j++) { const a = (j / 11) * PI, p = rim(head, s, a); M.tube(h, [p, [p[0] + s * Math.cos(a) * 0.0016, p[1], p[2] + 0.0016], [p[0] + s * Math.cos(a) * 0.0024, p[1] + 0.001, p[2] + 0.0029]], 0.0004, DARK, 4, 4); } } }
    const g = new PlaneGeometry(0.32, 0.069), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - (k + 1 - u.getY(i)) / n); names.bring(g, ROOT.clone().multiply(m).multiply(move(0, y - 0.2, 0.132)), { seed: 0.5, extra: [0.5, 1] });
  });
  { const m = dolphin(); M.lathe(m, [[0.3, -0.24], [0.3, 0.1], [0.26, 0.13], [0.26, 0.2], [0.0, 0.2]], MARBLE, 36); stand("dolphin", m.clone().multiply(move(0, 0.2, 0))); }
  V.deer.forEach(([t, r, a], k) => { const m = move(...at3(t, r)).multiply(rotY(a)); M.box(m, 0, 0.07, 0, 0.98, 0.14, 0.42, MARBLE, 0.015); stand(`deer${k}`, m.clone().multiply(move(0.05, 0.14, 0))); if (!k) for (const s of [-1, 1]) { M.tube(m, [[0.53, 1.29, s * 0.03], [0.47, 1.42, s * 0.08], [0.5, 1.56, s * 0.1]], 0.012, BRONZE, 10); M.tube(m, [[0.47, 1.42, s * 0.08], [0.55, 1.49, s * 0.09]], 0.009, BRONZE, 8); } });
  // It runs to the right for whoever comes from the sea in the floor, and shows them its snout rather than its tail.
  { const m = move(...at3(...V.piglet)).multiply(rotY(-PI / 2 - 0.15)); M.box(m, 0, 0.29, 0, 0.42, 0.5, 0.26, GREEN, 0.008); M.box(m, 0, 0.04, 0, 0.52, 0.08, 0.36, MARBLE, 0.012); M.box(m, 0, 0.57, 0, 0.5, 0.06, 0.34, MARBLE, 0.012); stand("piglet", m.clone().multiply(move(0, 0.6, 0))); }
}
const dolphin = () => move(...at3(...V.dolphin)).multiply(rotY(0.7));
/** The stream from its beak: so far on and so high, for 0 at the beak. It meets the water at FALL. */
const stream = (u: number): V3 => [-0.165 - u * 0.75, 0.297 + 0.36 * u - 0.66 * u * u, 0], FALL = (0.36 + Math.sqrt(0.36 ** 2 + 4 * 0.66 * (0.297 - V.pool.water))) / (2 * 0.66);
/** Where the dolphin's water falls into the pool, and how high the pool stands there. */
export const SPOUT: V3 = (() => { const v = new Vector3(...stream(FALL)).applyMatrix4(ROOT.clone().multiply(dolphin())); return [v.x, v.y, v.z]; })();
/** The stream, the collar of froth where it goes in, the bubbles that it takes down with it, and the drops that jump up. See JET in villashade.ts. */
function spouting(M: Mason) {
  const m = dolphin(), at = stream(FALL), hit = m.clone().multiply(move(...at)), taper = (p: V3[], n: number, thick: (u: number) => number, kind: number) => {
    const c = new CatmullRomCurve3(vec(p)), g = new TubeGeometry(c, n, 1, 10), q = g.attributes.position, v = new Vector3(); for (let i = 0; i <= n; i++) { const o = c.getPointAt(i / n), t = thick(i / n); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; v.fromBufferAttribute(q, k).sub(o).multiplyScalar(t).add(o); q.setXYZ(k, v.x, v.y, v.z); } } M.bring(g, ["jet", kind], m); };
  taper(Array.from({ length: 15 }, (_, i) => stream((i / 14) * (FALL + 0.012))), 90, (u) => 0.0098 - 0.0026 * u, 0);
  taper([at, [at[0] - 0.03, at[1] - 0.05, 0], [at[0] - 0.05, at[1] - 0.1, 0], [at[0] - 0.06, at[1] - 0.16, 0]], 20, (u) => 0.016 + 0.05 * Math.sqrt(u), 2);
  M.bring(new LatheGeometry(([[0.046, 0.0005], [0.034, 0.0055], [0.022, 0.0135], [0.013, 0.02], [0.0065, 0.024]] as V2[]).map(([a, b]) => new Vector2(a, b)), 28), ["jet", 3], hit);
  for (let k = 0; k < 34; k++) M.bring(new SphereGeometry(0.0022 + 0.0026 * M.r() ** 2, 6, 5), ["jet", 1, M.r()], hit);
}

// ---- The bay, and the burnt scroll ----

/** What the sign on its case says. */
export const LABEL = ["A scroll burnt by Vesuvius in the year 79", "The text: an unknown Greek philosopher on wisdom and learning, 2nd century BC"];

/** The case in the bay: its z looks away from the house. */
const glassCase = () => placed(0, V.glass.r);
export const CASE_AT = ROOT.clone().multiply(glassCase());
function theBay(P: Kit, M: Mason, put: (art: string, kind: Picture["kind"], tone: string) => Part) {
  const C = V.bay, seat = (r0: number, r1: number, y0: number, y1: number, m: Stuff, a = C.half) => { const s = new Shape(); s.absarc(0, 0, r1, -a * D, a * D); s.absarc(0, 0, r0, a * D, -a * D, true); M.bring(new ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 60 }).rotateX(PI / 2).translate(C.r, y1, 0), m, new Matrix4()); }; seat(C.from, C.to, 0.4, 0.48, MARBLE); seat(C.from + 0.1, C.to - 0.06, 0.02, 0.4, STUCCO); seat(C.from + 0.06, C.to - 0.06, 0.49, 0.55, dyed("wine"), 80);
  // The ends of the bench roll up like the capital of a column.
  for (const s of [-1, 1]) { const a = s * C.half * D, m = move(C.r + Math.cos(a) * 2.61, 0, Math.sin(a) * 2.61).multiply(rotY(-a)), e = new Shape(); e.moveTo(0.26, 0); e.lineTo(0.26, 0.42); e.bezierCurveTo(0.27, 0.62, 0.36, 0.7, 0.3, 0.84); e.bezierCurveTo(0.24, 0.94, 0.1, 0.92, 0.1, 0.82); e.bezierCurveTo(0.1, 0.62, -0.02, 0.52, -0.16, 0.5); e.bezierCurveTo(-0.3, 0.46, -0.28, 0.34, -0.2, 0.28); e.bezierCurveTo(-0.12, 0.22, -0.16, 0.14, -0.24, 0.11); e.bezierCurveTo(-0.33, 0.08, -0.33, 0, -0.27, 0); e.closePath(); M.bring(new ExtrudeGeometry(e, { depth: 0.13, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 20 }), MARBLE, m.clone().multiply(move(0, 0, -0.065))); for (const z of [-0.085, 0.085]) { M.bring(new TorusGeometry(0.062, 0.018, 10, 28), MARBLE, m.clone().multiply(move(0.2, 0.82, z))); M.ball(m, 0.2, 0.82, z, 0.026, GOLD, 14); } }
  const g = glassCase(); M.box(g, 0, 0.04, 0, 1.3, 0.08, 0.76, MARBLE, 0.012); for (const s of [-1, 1]) { M.box(g, s * 0.45, 0.44, 0, 0.13, 0.74, 0.5, MARBLE, 0.01); M.lathe(g.clone().multiply(move(s * 0.45, 0, -0.27)), [[0.06, 0.08], [0.075, 0.3], [0.05, 0.55], [0.09, 0.8]], MARBLE, 18); } M.box(g, 0, 0.84, 0, 1.34, 0.07, 0.78, PORPHYRY, 0.012); M.box(g, 0, 0.885, 0, 1.26, 0.02, 0.7, DARK);
  const pane = (x: number, y: number, z: number, w: number, h: number, d: number) => P.clear.add(new BoxGeometry(w, h, d), ROOT.clone().multiply(g).multiply(move(x, y, z)), { seed: 0.5 }); pane(0, 1.17, 0.34, 1.22, 0.56, 0.006); pane(0, 1.17, -0.34, 1.22, 0.56, 0.006); pane(0.61, 1.17, 0, 0.006, 0.56, 0.68); pane(-0.61, 1.17, 0, 0.006, 0.56, 0.68); pane(0, 1.45, 0, 1.22, 0.006, 0.68);
  for (const x of [-0.61, 0.61]) { for (const z of [-0.34, 0.34]) M.box(g, x, 1.17, z, 0.018, 0.57, 0.018, GOLD); for (const y of [0.9, 1.45]) M.box(g, x, y, 0, 0.02, 0.02, 0.69, GOLD); } for (const z of [-0.34, 0.34]) for (const y of [0.9, 1.45]) M.box(g, 0, y, z, 1.23, 0.02, 0.02, GOLD);
  // Whoever comes from the house sees the scroll above, and below it what was read there.
  const h = g.clone().multiply(rotY(PI)); STATUES.push({ figure: "charred", m: ROOT.clone().multiply(h).multiply(move(0, 1.21, -0.1)) }); for (const x of [-0.075, 0.075]) { M.tube(h, [[x, 0.9, -0.1], [x, 1.1, -0.1], [x, 1.145, -0.1]], 0.006, GOLD, 8); M.bring(new TorusGeometry(0.056, 0.005, 8, 20, PI).rotateY(PI / 2).rotateX(PI), GOLD, h.clone().multiply(move(x, 1.2, -0.1))); }
  put("cure", "remains", "burntpage").bring(new PlaneGeometry(1.12, 0.26, 1, 1).rotateX(-0.98), ROOT.clone().multiply(h).multiply(move(0, 1.0, 0.18)), { seed: 0.5 }); M.bring(new BoxGeometry(1.15, 0.29, 0.012).rotateX(-0.98), WALNUT, h.clone().multiply(move(0, 0.99, 0.172)));
  // The sign leans against the front of the table.
  const sign = h.clone().multiply(move(0, 0.842, 0.424)).multiply(rotX(-0.62)); M.box(sign, 0, 0, -0.011, 1.1, 0.116, 0.02, MARBLE, 0.005); put("label", "fresco", "palewall").bring(new PlaneGeometry(1.08, 0.108), ROOT.clone().multiply(sign), { seed: 0.5 });
}

// ---- The sky machine, after the one from Antikythera ----

const machine = () => placed(V.machine.t, V.machine.r, V.machine.turn);
export const MACHINE_AT = ROOT.clone().multiply(machine()), HUB = 1.52, DIAL_Z = 0.262;
/** Its wheels: how large, how many teeth, where, and how often each goes round in a year. */
export const WHEELS: [R: number, teeth: number, x: number, y: number, z: number, rounds: number][] = [[0.5, 112, 0, HUB, 0.16, 1], [0.24, 54, -0.28, HUB + 0.3, 0.1, -3], [0.3, 64, 0.22, HUB - 0.42, 0.08, -2], [0.16, 36, -0.3, HUB - 0.5, 0.12, 4], [0.36, 80, 0.1, HUB + 0.36, 0.0, 2], [0.2, 44, -0.36, HUB - 0.12, 0.0, -4], [0.28, 60, -0.14, HUB - 0.48, -0.04, 3], [0.34, 76, 0.16, HUB - 0.1, -0.09, -2], [0.14, 32, 0.44, HUB + 0.28, -0.05, 5], [0.3, 66, -0.24, HUB + 0.34, -0.14, 2], [0.17, 38, 0.4, HUB - 0.52, -0.12, -4]];
/** A wheel of the machine, round the origin. */
export function wheel(P: Part, R: number, n: number) { const s = new Shape(), k = 0.012; for (let i = 0; i < n; i++) for (const [u, d] of [[0.02, -k], [0.28, k], [0.52, k], [0.78, -k]]) { const a = ((i + u) / n) * TAU; s[i || u > 0.1 ? "lineTo" : "moveTo"](Math.cos(a) * (R + d), Math.sin(a) * (R + d)); } s.closePath(); const arms = R > 0.12 ? 5 : 0; for (let i = 0; i < arms; i++) { const h = new Shape(), a = (i / arms) * TAU + 0.16, b = ((i + 1) / arms) * TAU - 0.16; h.absarc(0, 0, R * 0.8, a, b); h.absarc(0, 0, R * 0.28, b - 0.1, a + 0.1, true); h.closePath(); s.holes.push(h); } P.bring(new ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false }), new Matrix4(), { seed: 0.5 }); }
function skyMachine(M: Mason, put: (art: string, kind: Picture["kind"], tone: string) => Part) {
  const m = machine(), R = V.machine.R; M.lathe(m, [[R, 0], [R, 0.12], [R - 0.05, 0.14], [R - 0.05, 0.22], [0, 0.22]], MARBLE, 60);
  for (const s of [-1, 1]) { for (const z of [-0.2, 0.2]) { M.box(m, s * 0.62, 1.32, z, 0.07, 2.2, 0.07, WALNUT, 0.008); M.ball(m, s * 0.62, 2.47, z, 0.05, GOLD, 14); } M.box(m, s * 0.62, 0.4, 0, 0.07, 0.08, 0.4, WALNUT); M.box(m, s * 0.62, 2.36, 0, 0.07, 0.08, 0.4, WALNUT); } for (const z of [-0.2, 0.2]) for (const y of [0.4, 2.36]) M.box(m, 0, y, z, 1.2, 0.08, 0.07, WALNUT);
  put("dial", "fresco", "coffers").bring(new CircleGeometry(0.56, 90), ROOT.clone().multiply(m).multiply(move(0, HUB, DIAL_Z)), { seed: 0.5, extra: [0.34, 1] }); M.rod(m, 0, HUB, 0.244, 0.575, 0.03, GOLD, "z", 80); M.bring(new TorusGeometry(0.572, 0.02, 10, 90), GOLD, m.clone().multiply(move(0, HUB, DIAL_Z)));
  for (const [, , x, y, z] of WHEELS) M.rod(m, x, y, z + 0.01, 0.014, 0.12, DARK, "z");
}

// ---- Reading couches, a table, and a box of scrolls ----

const TABLE = at3(V.table.t, V.table.r), LOOK = PI / 2 - V.table.t * D;
function couch(M: Mason, m: Matrix4) {
  const L = V.couch.w, w = V.couch.d; for (const x of [-L / 2 + 0.08, L / 2 - 0.08]) for (const z of [-w / 2 + 0.06, w / 2 - 0.06]) M.lathe(m.clone().multiply(move(x, 0, z)), [[0.025, 0], [0.045, 0.02], [0.03, 0.05], [0.055, 0.1], [0.055, 0.12], [0.02, 0.15], [0.04, 0.2], [0.065, 0.24], [0.04, 0.27], [0.025, 0.3], [0.05, 0.36], [0.05, 0.42]], BRONZE, 20);
  M.box(m, 0, 0.42, 0, L, 0.09, w, WALNUT, 0.012); for (const z of [-w / 2 - 0.003, w / 2 + 0.003]) for (let i = -4; i <= 4; i++) M.rod(m, i * 0.21, 0.42, z, 0.022, 0.012, i % 2 ? GOLD : ink("ivory", 1), "z", 16);
  const soft = (l: number, d: number, h: number) => { const s = new Shape(), r = 0.09, x = l / 2, z = d / 2; s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r); s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z); s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r); s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z); return new ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5 }).rotateX(-PI / 2); };
  M.bring(soft(L - 0.14, w - 0.12, 0.08), dyed("wine"), m.clone().multiply(move(0, 0.5, 0))); for (const x of [-0.45, -0.38, 0.1, 0.17, 0.62]) M.box(m, x, 0.5775, 0, 0.03, 0.086, w - 0.042, dyed("gold"), 0.01);
  for (const e of [-1, 1]) M.tube(m, ([[-L / 2 + 0.24, 0.46], [-L / 2 - 0.02, 0.6], [-L / 2 - 0.06, 0.82], [-L / 2 + 0.03, 0.95], [-L / 2 + 0.1, 0.9]] as V2[]).map(([x, y]): V3 => [x, y, e * (w / 2 - 0.04)]), 0.028, BRONZE, 24);
  const pillow = (x: number, y: number, turn: number, s: Stuff) => { const g = new SphereGeometry(1, 28, 18), p = g.attributes.position, u = g.attributes.uv, q = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55; for (let i = 0; i < p.count; i++) p.setXYZ(i, q(p.getX(i)) * 0.19, p.getY(i) * 0.105, q(p.getZ(i)) * 0.34); for (let i = 0; i < u.count; i++) u.setXY(i, p.getZ(i), p.getX(i)); g.computeVertexNormals(); M.bring(g, s, m.clone().multiply(move(x, y, 0)).multiply(rotZ(turn))); }; pillow(-0.76, 0.74, -0.85, dyed("blue")); pillow(-0.6, 0.71, -0.45, dyed("cream"));
}
/** The scroll that lies open on the table: its middle, its z towards whoever reads it from the first couch. */
export const OPEN_AT = ROOT.clone().multiply(move(...TABLE)).multiply(move(0, V.table.high + 0.007, 0)).multiply(rotY(LOOK + 0.25));
function readers(M: Mason, put: (art: string, kind: Picture["kind"], tone: string) => Part) {
  V.couches.forEach(([a, d], k) => { const g = LOOK + a * D; couch(M, move(TABLE[0] + Math.sin(g) * d, 0, TABLE[2] + Math.cos(g) * d).multiply(rotY(g + (k === 1 ? PI : 0)))); });
  const m = move(...TABLE); M.lathe(m, [[0, 0.56], [0.46, 0.56], [0.48, 0.575], [0.48, 0.595], [0.46, 0.605], [0, 0.605]], MARBLE, 60); for (let k = 0; k < 3; k++) { const c = Math.cos(k * 2.094 + 0.4), s = Math.sin(k * 2.094 + 0.4), p = (r: number, y: number): V3 => [c * r, y, s * r]; M.tube(m, [p(0.34, 0.56), p(0.4, 0.44), p(0.33, 0.28), p(0.27, 0.16), p(0.32, 0.05), p(0.36, 0.02)], 0.024, BRONZE, 24); M.ball(m, ...p(0.36, 0.028), 0.032, BRONZE, 12); }
  const s = ROOT.clone().invert().multiply(OPEN_AT); put("page", "fresco", "palewall").bring(new PlaneGeometry(0.42, 0.25).rotateX(-PI / 2), OPEN_AT.clone().multiply(move(0, 0.004, 0)), { seed: 0.5, extra: [0.85, 0.95] }); for (const x of [-0.225, 0.225]) { M.rod(s, x, 0.024, 0, 0.026, 0.25, ["papyrus"], "z", 20); M.rod(s, x, 0.024, 0, 0.007, 0.33, WALNUT, "z", 10); for (const z of [-0.165, 0.165]) M.ball(s, x, 0.024, z, 0.013, ink("ivory"), 10); }
  M.lathe(move(...at3(...basket())), [[0, 0.01], [0.16, 0.01], [0.17, 0.03], [0.165, 0.29], [0.175, 0.3], [0.175, 0.33], [0.155, 0.33], [0.155, 0.12], [0, 0.12]], ["leather"], 36);
}
const basket = (): V2 => [V.basket.t, V.basket.r];
export const BASKET_AT = ROOT.clone().multiply(move(...at3(...basket())));

export interface Seat { says: string; at: V3; look: number; deep: number; down: number; m: Matrix4; lo: V3; hi: V3 }
/** Where one can sit down: on the couches, which one comes to from behind, since the table stands close before them; and on the bench in the bay. */
export const COUCHES: Seat[] = [
  ...V.couches.map(([a, d], k): Seat => { const [x, z, look] = couchAt(a, d), foot = new Vector3(k ? 0.35 : 0.78, 0, 0).transformDirection(ROOT.clone().multiply(rotY(LOOK + a * D + (k === 1 ? PI : 0)))).multiplyScalar(k ? 0.35 : 0.78); return { says: "A reading couch", at: [x - Math.cos(look) * 0.74 + foot.x, 0, z - Math.sin(look) * 0.74 + foot.z], look, deep: -0.68, down: 0.4, m: outward(look, 0).setPosition(x, 0, z), lo: [-1.0, 0.3, -0.45], hi: [1.0, 0.75, 0.43] }; }),
  ...[-52, 0, 52].map((g): Seat => { const [cx, cz] = spot(0, V.bay.r), a = -PI / 2 + g * D, x = cx + Math.cos(a) * 2.6, z = cz + Math.sin(a) * 2.6; return { says: "The bench in the bay", at: [cx + Math.cos(a) * 2.0, 0, cz + Math.sin(a) * 2.0], look: a + PI, deep: 0.55, down: 0.36, m: outward(a + PI, 0).setPosition(x, 0, z), lo: [-0.95, 0.35, -0.25], hi: [0.95, 0.65, 0.25] }; }),
];

/** Everything in the villa but its bare walls. `bay`: the corners of the bay's floor. */
export function dwell(P: Kit, bay: V3[], panels: Panel[]): { pictures: Picture[]; statues: Statue[] } {
  const pictures: Picture[] = [], put = (art: string, kind: Picture["kind"], tone: string) => (pictures.find((p) => p.art === art) ?? pictures[pictures.push({ part: new Part(), art, kind, tone }) - 1]).part, M = mason(P, 79);
  painted(P, panels, put); floors(P, bay, put, M); columns(M); ceilings(P, bay, put, M); cabinets(M); lamps(P, M); bronzes(M, put); theBay(P, M, put); skyMachine(M, put); readers(M, put);
  // The way into the bay: a beam over it, and a pillar on either side.
  { const m = placed(0, BAYS.at + 0.1); M.box(m, 0, AISLE - 0.16, 0, 6.5, 0.32, 0.3, STUCCO, 0.01); M.box(m, 0, AISLE - 0.34, 0, 6.5, 0.05, 0.36, STUCCO, 0.01); for (const s of [-1, 1]) { const q = placed(s * 8.75, 25.32); M.box(q, 0, AISLE / 2, 0, 0.42, AISLE, 0.42, STUCCO, 0.012); M.box(q, 0, 0.4, 0, 0.46, 0.8, 0.46, PORPHYRY, 0.012); M.box(q, 0, 4.4, 0, 0.5, 0.12, 0.5, STUCCO, 0.012); } }
  spouting(M); return { pictures, statues: STATUES.map((s) => ({ ...s })) };
}
