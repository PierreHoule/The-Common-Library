// The drone in the garden: a hull like a rowing boat's in bottle-green lacquer, one leather seat, three dials, and four wooden
// propellers in rings. And the two round pads on which it stands. Pure geometry, but for the faces of the dials.

import { CanvasTexture, CatmullRomCurve3, LinearFilter, LinearMipmapLinearFilter, Matrix4, SRGBColorSpace, Vector3, type Texture } from "three";
import { dice, Part, type Finish } from "./build.ts";
import { DRONE } from "./droneplan.ts";
import { PADS } from "./ring.ts";
import { move } from "./room.ts";
import { kit, rotX, rotY, rotZ, type Kit, type V2, type V3 } from "./shell.ts";

const PI = Math.PI, TAU = PI * 2, I = new Matrix4(), { hull: H, fans: F } = DRONE;
export const COLOURS = { green: 0, cream: 1, slate: 2 };
const of = (colour: keyof typeof COLOURS, more: Finish = {}): Finish => ({ seed: 0.4, extra: [COLOURS[colour], 0], ...more });

/** A curved skin over a grid of places, with smooth normals. It faces away from `core`, or towards it. */
function skin(P: Part, nu: number, nv: number, at: (u: number, v: number) => V3, core: (p: Vector3) => Vector3, f: Finish, inward = false) {
  const p = (u: number, v: number) => new Vector3(...at(Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)))), e = 0.004, first = P.p.length / 3, side = inward ? -1 : 1;
  let run = 0; const all: Vector3[] = [], ns: Vector3[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, q = p(u, v), n = p(u + e, v).sub(p(u - e, v)).cross(p(u, v + e).sub(p(u, v - e))), out = q.clone().sub(core(q)); if (n.lengthSq() < 1e-16) n.copy(out); n.normalize().multiplyScalar(Math.sign(n.dot(out)) * side || 1);
    if (!j && i) run += q.distanceTo(all[(i - 1) * (nv + 1)]); all.push(q); ns.push(n); P.vertex([q.x, q.y, q.z], [n.x, n.y, n.z], [run, v * 1.2], f);
  }
  const a = new Vector3(), b = new Vector3();
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const o = i * (nv + 1) + j, k = [o, o + 1, o + nv + 2, o + nv + 1]; const n = a.copy(all[k[1]]).sub(all[k[3]]).cross(b.copy(all[k[2]]).sub(all[k[0]])), m = ns[k[0]].clone().add(ns[k[2]]); if (n.dot(m) < 0) P.i.push(first + k[0], first + k[1], first + k[2], first + k[0], first + k[2], first + k[3]); else P.i.push(first + k[0], first + k[2], first + k[1], first + k[0], first + k[3], first + k[2]); }
}

/** Turn every face the way its normals point, so that it is lit from the side one sees. */
function outwards(k: Kit) {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
  for (const P of Object.values(k)) for (let t = 0; t < P.i.length; t += 3) {
    const [i, j, l] = [P.i[t], P.i[t + 1], P.i[t + 2]]; a.fromArray(P.p, i * 3); b.fromArray(P.p, j * 3).sub(a); c.fromArray(P.p, l * 3).sub(a); b.cross(c); n.set(0, 0, 0); for (const q of [i, j, l]) n.add(c.fromArray(P.n, q * 3)); if (b.dot(n) < 0) { P.i[t + 1] = l; P.i[t + 2] = j; }
  }
  return k;
}
const curve = (p: V3[], n: number) => new CatmullRomCurve3(p.map((q) => new Vector3(...q)), false, "centripetal").getPoints(n).map((q): V3 => [q.x, q.y, q.z]);

// ---- The hull ----

const along = (z: number) => Math.min(1, Math.abs(z < 0 ? z / H.front : z / H.back));
/** Half its breadth, the height of its rim, of its keel, and how far the deck rises over the rim. */
const wide = (z: number) => H.wide * (1 - along(z) ** (z < 0 ? 2.3 : 1.9)) ** 0.72, rim = (z: number) => 0.87 + 0.05 * along(z) ** 2, keel = (z: number) => rim(z) - 0.52 * (1 - along(z) ** 2.6) ** 0.62, deck = (z: number) => 0.13 * (1 - along(z) ** 2.4) ** 0.6 + 0.17 * Math.exp(-(((z - 0.72) / 0.27) ** 2)) * (1 - along(z) ** 6);
/** The cockpit: half its breadth at a place, or nothing. */
const PIT = { z: -0.04, half: 0.6, wide: 0.365 }, open = (z: number) => { const v = Math.abs((z - PIT.z) / PIT.half); return v >= 1 ? 0 : PIT.wide * (1 - v ** (z < PIT.z ? 4.5 : 3)) ** 0.42; };
const over = (x: number, z: number) => rim(z) + deck(z) * Math.sqrt(Math.max(0, 1 - (x / Math.max(1e-6, wide(z))) ** 2));
const zAt = (u: number) => { const t = 0.5 - 0.5 * Math.cos(u * PI); return H.front + (H.back - H.front) * t; };

function body(P: Kit) {
  const L = P.lacquer, core = (p: Vector3) => new Vector3(0, 0.84, p.z * 0.86);
  skin(L, 64, 28, (u, v) => { const z = zAt(u), a = v * PI; return [Math.cos(a) * wide(z), rim(z) - (rim(z) - keel(z)) * Math.sin(a), z]; }, core, of("green"));
  // The deck, on either side of the cockpit.
  for (const s of [-1, 1]) skin(L, 120, 10, (u, v) => { const z = zAt(u), w = wide(z), o = Math.min(open(z), w * 0.985), x = (o + (w - o) * Math.sin((v * PI) / 2)) * s; return [x, over(x, z), z]; }, (p) => new Vector3(p.x * 0.5, 0.3, p.z * 0.9), of("green"));
  // Round the cockpit runs a padded edge, and round the hull a line of brass.
  const edge: V3[] = Array.from({ length: 72 }, (_, k) => { const a = (k / 72) * TAU, c = Math.cos(a), z = PIT.z + PIT.half * 0.995 * Math.sign(c) * Math.abs(c) ** 0.8, x = Math.sign(Math.sin(a)) * open(z); return [x, over(x, z) + 0.004, z]; });
  P.leather.tube(edge, 0.021, 9, I, { seed: 0.3 }, true);
  for (const s of [-1, 1]) P.brass.tube(Array.from({ length: 60 }, (_, k): V3 => { const z = zAt((k + 0.5) / 60); return [s * (wide(z) + 0.003), rim(z) - 0.004, z]; }), 0.0085, 7, I, { seed: 0.6 });
  // Within: a tub lined with leather, a floor of slats, and a wall before and behind.
  const inner = (z: number, a: number): V3 => [Math.cos(a) * (wide(z) - 0.03), Math.max(0.475, rim(z) - 0.005 - (rim(z) - keel(z) - 0.04) * Math.sin(a)), z], front = PIT.z - PIT.half + 0.02, back = PIT.z + PIT.half + 0.02;
  skin(P.leather, 24, 24, (u, v) => inner(front - 0.02 + (back - front + 0.04) * u, v * PI), (p) => new Vector3(0, 0.84, p.z), { seed: 0.7, ao: 0.75 }, true);
  for (let k = -3; k <= 3; k++) P.oak.box(k * 0.074, 0.482, -0.2, 0.062, 0.014, 0.78, I, { seed: 0.2 + 0.09 * k, grain: 2, ao: 0.7 });
  const wall = (z: number, look: number, Q: Part, f: Finish) => Q.poly([...Array.from({ length: 17 }, (_, k) => inner(z, (k / 16) * PI)), ...Array.from({ length: 15 }, (_, k): V3 => { const x = -(wide(z) - 0.03) * Math.cos(((k + 1) / 16) * PI); return [x, over(x, z) - 0.006, z]; })], [0, 0, look], I, f);
  wall(front, 1, P.oak, { seed: 0.35, grain: 0 }); wall(back, -1, P.leather, { seed: 0.5, ao: 0.8 });
  // The board with the dials leans a little towards whoever sits there.
  const board = move(0, 0.975, front + 0.115).multiply(rotX(-0.36)); P.oak.box(0, 0, 0, 0.5, 0.155, 0.03, board, { seed: 0.52, bevel: 0.012 });
  for (const [k, x, r] of [[0, -0.156, 0.057], [1, 0, 0.066], [2, 0.156, 0.057]] as const) {
    const m = board.clone().multiply(move(x, 0, 0.016)), D = P.dial, mid = new Vector3(0, 0, 0.004).applyMatrix4(m), n = new Vector3(0, 0, 1).transformDirection(m), first = D.vertex([mid.x, mid.y, mid.z], [n.x, n.y, n.z], [0, 0], {}, [k, 0]);
    for (let j = 0; j <= 40; j++) { const a = (j / 40) * TAU, q = new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.004).applyMatrix4(m); D.vertex([q.x, q.y, q.z], [n.x, n.y, n.z], [Math.cos(a), Math.sin(a)], {}, [k, 0]); if (j) D.i.push(first, first + j, first + j + 1); }
    P.brass.lathe([[r + 0.012, 0], [r + 0.011, 0.01], [r + 0.004, 0.015], [r - 0.004, 0.012], [r - 0.005, 0.003]] as V2[], 40, m.clone().multiply(rotX(PI / 2)), { seed: 0.3 + 0.2 * k });
  }
  // Two levers, for the hands.
  for (const s of [-1, 1]) { P.brass.tube([[s * 0.27, 0.49, -0.2], [s * 0.275, 0.68, -0.235], [s * 0.27, 0.8, -0.27]], 0.0085, 8, I); P.oak.lathe([[0, -0.028], [0.017, -0.022], [0.025, 0], [0.019, 0.02], [0, 0.028]], 14, move(s * 0.27, 0.815, -0.274), { seed: 0.8 }); P.brass.lathe([[0.04, 0], [0.036, 0.012], [0.012, 0.018]], 16, move(s * 0.27, 0.488, -0.2), {}); }
  // A low windscreen in a brass frame. It is right before the eye of whoever flies, so it is bent finely.
  { const arc = (x: number, h: number): V3 => { const z = -0.74 + 0.5 * x * x * 1.6 + h * 0.55; return [x, over(x, Math.min(z, -0.5)) - 0.012 + h, z]; }, n = 80, top = (x: number) => 0.17 * (1 - (x / 0.335) ** 4) ** 0.5, xs = Array.from({ length: n + 1 }, (_, k) => -0.33 * Math.cos((k / n) * PI));
    P.brass.tube(xs.map((x) => arc(x, top(x))), 0.0065, 16, I, { seed: 0.2 }); P.brass.tube(xs.map((x) => arc(x, 0.004)), 0.0075, 16, I, { seed: 0.25 });
    skin(P.visor, 72, 4, (u, v) => { const x = -0.328 * Math.cos(u * PI); return arc(x, 0.004 + (top(x) - 0.004) * v); }, (p) => new Vector3(p.x * 0.5, p.y - 0.3, p.z + 0.6), {}); }
  // The seat: rolls of leather, side by side.
  for (let k = -2; k <= 2; k++) { const x = k * 0.102, f: Finish = { seed: 0.31 + 0.13 * k }; P.leather.tube([[x, 0.565, -0.12], [x, 0.578, 0.05], [x, 0.572, 0.3]], 0.056, 12, I, f); P.leather.tube([[x, 0.6, 0.335], [x, 0.78, 0.385], [x, 1.0, 0.44], [x, 1.07, 0.462]], 0.053, 12, I, f); }
  const roll = (y: number, z: number, r: number, w: number) => P.leather.lathe([[0, -w], [r * 0.6, -w + 0.004], [r * 0.93, -w + 0.02], [r, -w + 0.05], [r, w - 0.05], [r * 0.93, w - 0.02], [r * 0.6, w - 0.004], [0, w]], 16, move(0, y, z).multiply(rotZ(PI / 2)), { seed: 0.44 });
  roll(0.56, -0.13, 0.062, 0.262); roll(1.085, 0.468, 0.062, 0.262); P.oak.box(0, 0.505, 0.09, 0.5, 0.05, 0.42, I, { seed: 0.4, bevel: 0.01 }); P.leather.box(0, 0.8, 0.46, 0.5, 0.52, 0.05, rotX(0), { seed: 0.2, bevel: 0.015 });
  // A fin at the stern, a lamp at the prow, one under the keel, and steps to get in by.
  skin(L, 16, 14, (u, v) => { const a = v * TAU, y = u, chord = 0.36 - 0.2 * u, z = 1.23 + 0.17 * u + chord * 0.5 * Math.cos(a), t = 0.02 * Math.sin(a) * (1 - 0.5 * u) * (u > 0.96 ? 0 : 1); return [t, 0.93 + 0.32 * y, z]; }, (p) => new Vector3(0, p.y, 1.23 + (0.17 * (p.y - 0.93)) / 0.32), of("cream"));
  const prow = move(0, rim(H.front + 0.03) - 0.005, H.front + 0.05).multiply(rotX(-PI / 2)); P.brass.lathe([[0.03, -0.09], [0.055, -0.05], [0.066, 0], [0.068, 0.03], [0.058, 0.036], [0.052, 0.02]], 24, prow, { seed: 0.5 }); P.glow.lathe([[0.053, 0.018], [0.04, 0.03], [0.02, 0.037], [0, 0.039]], 20, prow, { extra: [0.8, 0] });
  const belly = move(0, keel(-0.2) + 0.012, -0.2).multiply(rotX(PI)); P.brass.lathe([[0.075, -0.02], [0.075, 0.02], [0.062, 0.028], [0.058, 0.016]], 24, belly, { seed: 0.4 }); P.glow.lathe([[0.059, 0.014], [0.03, 0.03], [0, 0.034]], 20, belly, { extra: [0.8, 0] });
  // Runners of ash, on struts of brass.
  for (const s of [-1, 1]) {
    P.oak.tube([...curve([[s * 0.5, 0.17, -1.19], [s * 0.505, 0.108, -1.12], [s * 0.51, 0.056, -1.0], [s * 0.514, 0.03, -0.84], [s * 0.517, 0.026, -0.68]], 22), [s * 0.52, 0.026, 0], [s * 0.515, 0.026, 0.8], ...curve([[s * 0.514, 0.026, 0.88], [s * 0.512, 0.034, 0.97], [s * 0.51, 0.055, 1.05]], 8)], 0.026, 12, I, { seed: 0.4 + s * 0.2 });
    for (const [x, y, z] of [[0.5, 0.17, -1.19], [0.51, 0.055, 1.05]]) P.brass.lathe([[0, -0.036], [0.018, -0.032], [0.031, -0.016], [0.034, 0], [0.031, 0.016], [0.018, 0.032], [0, 0.036]], 16, move(s * x, y, z), {});
    for (const z of [-0.55, 0.6]) { P.brass.tube([[s * wide(z) * 0.62, keel(z) + 0.11, z], [s * 0.42, 0.24, z * 1.05], [s * 0.515, 0.045, z * 1.1]], 0.016, 10, I); P.brass.box(s * 0.518, 0.032, z * 1.1, 0.066, 0.046, 0.1, I, { bevel: 0.01 }); }
    P.brass.box(s * 0.56, 0.25, 0.02, 0.15, 0.012, 0.24, I, { bevel: 0.004 }); P.brass.tube([[s * 0.34, 0.45, 0.02], [s * 0.42, 0.29, 0.02], [s * 0.5, 0.244, 0.02]], 0.013, 8, I);
  }
  // The rings, their hubs, and the arms that carry them.
  for (const sx of [-1, 1]) for (const z of [F.front, F.back]) {
    const m = move(sx * F.x, F.y, z), r = F.r, h = F.deep / 2, inside = z < 0 ? -0.5 : 0.62;
    P.lacquer.lathe([[r + 0.05, -h], [r + 0.066, -h * 0.3], [r + 0.066, h * 0.3], [r + 0.05, h * 0.85], [r + 0.028, h * 1.12], [r + 0.008, h * 0.9], [r, h * 0.2], [r + 0.004, -h * 0.6], [r + 0.014, -h * 1.02], [r + 0.032, -h * 1.12], [r + 0.05, -h]] as V2[], 72, m, of("cream"));
    for (const y of [-0.36, 0.36]) P.brass.tube(Array.from({ length: 64 }, (_, k): V3 => [Math.cos((k / 64) * TAU) * (r + 0.066), h * y, Math.sin((k / 64) * TAU) * (r + 0.066)]), 0.005, 6, m, { seed: 0.4 }, true);
    P.brass.lathe([[0, -0.13], [0.03, -0.125], [0.058, -0.1], [0.07, -0.06], [0.07, -0.01], [0.062, 0.004], [0.02, 0.006]], 24, m, { seed: 0.3 });
   
    P.brass.lathe([[0.062, -0.014], [0.064, 0.012], [0.052, 0.034], [0.03, 0.058], [0.012, 0.07], [0, 0.072]], 24, m, { seed: 0.5 });
    for (let k = 0; k < 5; k++) { const g = (k / 5) * TAU + 0.4 * sx, q = m.clone().multiply(rotY(-g)); P.brass.box((r + 0.07) / 2, -0.062, 0, r - 0.05, 0.022, 0.007, q, { seed: 0.2 * k, bevel: 0.002 }); }
    const from: V3 = [sx * wide(inside) * 0.93, rim(inside) - 0.13, inside], to: V3 = [sx * F.x, F.y - 0.115, z], bow = Array.from({ length: 13 }, (_, k): V3 => { const t = k / 12, e = t * t * (3 - 2 * t); return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * e - 0.055 * Math.sin(t * PI), from[2] + (to[2] - from[2]) * e]; });
    P.lacquer.tube(bow, 0.031, 12, I, of("cream")); P.brass.lathe([[0.034, -0.014], [0.05, -0.01], [0.052, 0.01], [0.034, 0.016]], 18, move(sx * (wide(inside) * 0.968 + 0.016), from[1], from[2]).multiply(rotZ(PI / 2)), { seed: 0.7 });
  }
}

/** A propeller of four blades, for its hub at the origin. `s`: which way it turns. */
function propeller(P: Kit, s: 1 | -1) {
  const r = F.r - 0.018;
  for (let k = 0; k < 4; k++) {
    const m = rotY((k / 4) * TAU), chord = (t: number) => 0.055 + 0.065 * Math.sin(Math.min(1, t * 1.15) * PI) ** 0.8 * (1 - 0.35 * t), pitch = (t: number) => s * (0.62 - 0.42 * t);
    const at = (r0: number, r1: number) => (u: number, v: number): V3 => { const t = r0 + (r1 - r0) * u, a = v * TAU, c = Math.cos(a) * chord(t) * 0.5, h = Math.sin(a) * 0.0075 * (1.25 - t), q = pitch(t), p = new Vector3(0.03 + (r - 0.03) * t, h * Math.cos(q) + c * Math.sin(q), c * Math.cos(q) - h * Math.sin(q)).applyMatrix4(m); return [p.x, p.y, p.z]; };
    const core = (p: Vector3) => { const q = p.clone().applyMatrix4(m.clone().invert()); return new Vector3(q.x, 0, 0).applyMatrix4(m); }; skin(P.oak, 14, 12, at(0, 0.9), core, { seed: 0.13 + 0.2 * k }); skin(P.brass, 3, 12, at(0.9, 1), core, { seed: 0.4 });
  }
}
/** What one sees of it when it turns fast: a disc, with `vU` measured from its middle. */
function whirl(P: Kit) { const D = P.whirl, first = D.vertex([0, 0.004, 0], [0, 1, 0], [0, 0], {}); for (let k = 0; k <= 48; k++) { const a = (k / 48) * TAU, c = Math.cos(a), s = Math.sin(a); D.vertex([c * F.r * 0.985, 0.004, s * F.r * 0.985], [0, 1, 0], [c, s], {}); if (k) D.i.push(first, first + k + 1, first + k); } }

/** The drone, by what moves together: its body, and the propellers that turn one way and the other. */
export function assembleDrone() { const still = kit(), left = kit(), right = kit(); body(still); propeller(left, 1); propeller(right, -1); whirl(left); whirl(right); return { still: outwards(still), left: outwards(left), right: outwards(right) }; }

// ---- The pads ----

/** Round pads of slate with an H of pale stone let into them, and small lamps round the edge. */
export function pads(P: Kit) {
  const r = dice(77);
  for (const p of PADS) {
    const m = move(p.x, p.y, p.z).multiply(rotY(-p.look)), Q = P.pad, up = p.name === "garden" ? 0.55 : 0.04, first = Q.vertex([p.x, p.y, p.z], [0, 1, 0], [0, 0], { seed: r() }, [p.r, 0]);
    for (let k = 0; k <= 96; k++) { const a = (k / 96) * TAU, x = Math.cos(a) * (p.r - 0.02), z = Math.sin(a) * (p.r - 0.02), q = new Vector3(x, 0, z).applyMatrix4(m); Q.vertex([q.x, q.y, q.z], [0, 1, 0], [x, z], { seed: 0.5 }, [p.r, 0]); if (k) Q.i.push(first, first + k + 1, first + k); }
    P.dressed.lathe([[p.r + 0.012, -up], [p.r + 0.012, -0.014], [p.r, -0.002], [p.r - 0.022, 0]] as V2[], 96, m, { seed: r(), extra: [1, 0] });
    for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU, q = m.clone().multiply(move(Math.cos(a) * (p.r - 0.16), 0, Math.sin(a) * (p.r - 0.16))); P.brass.lathe([[0.062, 0], [0.06, 0.012], [0.046, 0.02], [0.042, 0.018]] as V2[], 20, q, { seed: r() }); P.glow.lathe([[0.043, 0.016], [0.036, 0.03], [0.02, 0.038], [0, 0.04]] as V2[], 16, q, { extra: [0.42, 0] }); }
  }
}

// ---- The dials ----

/** Their faces, side by side: how high, which way, and how fast. */
export function faces(): Texture {
  const n = 512, c = document.createElement("canvas"); c.width = n * 3; c.height = n; const g = c.getContext("2d")!; g.fillStyle = "#e9dfc4"; g.fillRect(0, 0, n * 3, n); g.textAlign = "center"; g.textBaseline = "middle";
  const tick = (a: number, r0: number, r1: number, w: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); g.lineTo(Math.sin(a) * r1, -Math.cos(a) * r1); g.stroke(); };
  const gauge = (k: number, most: number, each: number, small: number, name: string) => {
    g.save(); g.translate(n * (k + 0.5), n / 2); g.strokeStyle = g.fillStyle = "#1c1710"; for (let v = 0; v <= most + 1e-6; v += small) { const a = (v / most) * SWEEP - SWEEP / 2, big = Math.abs(v / each - Math.round(v / each)) < 1e-6; tick(a, big ? 196 : 214, 236, big ? 8 : 4); if (big) { g.font = "600 50px Georgia, serif"; g.fillText(String(Math.round(v)), Math.sin(a) * 156, -Math.cos(a) * 156 + 3); } }
    g.font = "italic 38px Georgia, serif"; g.fillText(name, 0, 92); g.restore(); };
  gauge(0, HIGH, 10, 2, "metres"); gauge(2, FAST, 10, 2, "km/h");
  g.save(); g.translate(n * 1.5, n / 2); g.strokeStyle = g.fillStyle = "#1c1710"; for (let k = 0; k < 72; k++) tick((k / 72) * TAU, k % 6 ? 220 : 204, 236, k % 6 ? 3 : 7);
  g.beginPath(); for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, r = k % 2 ? 26 : k % 4 ? 74 : 112; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); g.lineWidth = 4; g.stroke(); g.fillStyle = "#7d2b1c"; g.beginPath(); g.moveTo(0, -112); g.lineTo(-26, -20); g.lineTo(26, -20); g.fill(); g.fillStyle = "#1c1710";
  ["N", "E", "S", "W"].forEach((t, k) => { g.save(); g.rotate((k * PI) / 2); g.font = "700 66px Georgia, serif"; g.fillText(t, 0, -160); g.restore(); }); g.restore();
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
}
/** How far the needles go round, and what the two gauges end at. */
export const SWEEP = 300 * (PI / 180), HIGH = 50, FAST = 70;
