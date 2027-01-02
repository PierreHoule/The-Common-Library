// The body all the library's androids share: a turned figure of enamel, brass and porcelain that rolls on a ball, with a
// lantern for a head and a padded tray on two jointed arms. It is plainly a machine. What it does is decided elsewhere:
// here a pose becomes the places of its parts.

import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, Quaternion, SplineCurve, Vector2, Vector3, Vector4, type Mesh, type ShaderMaterial } from "three";
import { Part, type Finish } from "./build.ts";
import { mix, motion, place, put, surface, tex, U } from "./stage.ts";

type V3 = [number, number, number];
const ENAMEL = 0, PORCELAIN = 1, BRASS = 2, PAD = 3, IRON = 4, LENS = 5, VENT = 6, FACE = 7, VISOR = 8;
const I = new Matrix4(), TAU = Math.PI * 2;
const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z), turnX = (a: number) => new Matrix4().makeRotationX(a), turnY = (a: number) => new Matrix4().makeRotationY(a), turnZ = (a: number) => new Matrix4().makeRotationZ(a);

/** Measures of the body, in metres. The waist is where the upper body sits on its telescopic column. */
const BALL = 0.14, NECK = 0.5, HEAD = 0.18, SHOULDER = { x: 0.146, y: 0.355 }, ARM = 0.31, WRIST = { x: 0.196, y: 0.004, z: -0.02 };
export const TRAY = { w: 0.36, d: 0.245, top: 0.03 };
/** Lowest, usual and highest place of the waist. */
export const WAIST = { low: 0.64, rest: 0.82, high: 1.56 };

/** What a body can do. Every number here is reached smoothly, never at once. */
export interface Pose {
  /** Height of the waist, and how far the body bows from it. */
  waist: number; bow: number;
  /** The lantern: turned, tipped down and tilted aside, seen from the body. */
  yaw: number; pitch: number; roll: number;
  /** Middle of the tray's underside, in front of the body, and its own turn and slope. */
  x: number; y: number; z: number; turn: number; slope: number;
  /** Lamplight, and how wide its iris is. */
  light: number; iris: number;
  /** What the dial on the chest points at. */
  dial: number;
  /** The pincers: 0 is shut, 1 is wide open. */
  grip: number;
}
export const REST: Pose = { waist: WAIST.rest, bow: 0, yaw: 0, pitch: 0.06, roll: 0, x: 0, y: 0.925, z: 0.25, turn: 0, slope: 0.03, light: 0.8, iris: 0.72, dial: 0, grip: 0.4 };
/** The wrists of somebody who carries nothing: the arms hang down, a little bent. */
export const AT_EASE: [number, number, number] = [0.21, -0.125, 0.125];
/** How quickly each part answers. The head is quick, the column slow. */
const PACE: Record<keyof Pose, number> = { waist: 3.2, bow: 3.4, yaw: 5.5, pitch: 5.5, roll: 4.5, x: 4.2, y: 4.2, z: 4.2, turn: 4, slope: 4.2, light: 4, iris: 6, dial: 5, grip: 4 };

const curve = (points: [number, number][], n: number) => new SplineCurve(points.map((p) => new Vector2(...p))).getPoints(n).map((p) => [Math.max(0, p.x), p.y] as [number, number]);
/** A turned shape that knows how far round and how far up each of its points is, for the lines drawn on it. */
function turned(p: Part, profile: [number, number][], sides: number, m: Matrix4, kind: number, lined = false, seed = 0.5) {
  const from = p.p.length / 3, last = profile.length - 1;
  p.lathe(profile, sides, m, { ao: kind, seed, extra: [-1, 0] });
  if (lined) for (let k = from; k < p.p.length / 3; k++) { const n = k - from; p.d[k * 4 + 2] = (n % (sides + 1)) / sides; p.d[k * 4 + 3] = Math.floor(n / (sides + 1)) / last; }
}
const of = (kind: number, seed = 0.5): Finish => ({ ao: kind, seed, extra: [-1, 0] });
const circle = (r: number, n: number, at: (x: number, y: number) => V3): V3[] => Array.from({ length: n }, (_, k) => at(Math.cos((k / n) * TAU) * r, Math.sin((k / n) * TAU) * r));

function ball(p: Part) {
  turned(p, Array.from({ length: 25 }, (_, k) => { const a = (k / 24 - 0.5) * Math.PI; return [Math.max(0, Math.cos(a) * BALL), Math.sin(a) * BALL] as [number, number]; }), 40, I, ENAMEL);
  // Three brass bands let into it, so that one can see it roll.
  p.tube(circle(BALL - 0.0012, 60, (x, y) => [x, y, 0]), 0.0034, 6, I, of(BRASS), true); p.tube(circle(BALL - 0.0012, 60, (x, y) => [x, 0, y]), 0.0034, 6, I, of(BRASS), true); p.tube(circle(BALL - 0.0012, 60, (x, y) => [0, x, y]), 0.0034, 6, I, of(BRASS), true);
}
function base(p: Part) {
  turned(p, curve([[0.198, 0.112], [0.192, 0.145], [0.165, 0.215], [0.122, 0.315], [0.086, 0.43], [0.066, 0.53], [0.06, 0.608]], 34), 56, I, ENAMEL, true, 0.2);
  turned(p, [[0.15, 0.108], [0.198, 0.108]], 40, I, IRON);
  p.tube(circle(0.199, 72, (x, z) => [x, 0.108, z]), 0.0085, 10, I, of(BRASS, 0.3), true);
  p.tube(circle(0.1905, 72, (x, z) => [x, 0.151, z]), 0.0028, 7, I, of(BRASS, 0.6), true);
  turned(p, [[0.06, 0.604], [0.071, 0.608], [0.073, 0.618], [0.066, 0.627], [0.056, 0.63], [0.052, 0.638], [0.036, 0.641]], 36, I, BRASS);
}
/** A drawn tube with a scale engraved up it, like a surveyor's staff. */
function column(p: Part, r: number, long: number) {
  const from = p.p.length / 3, sides = 28;
  p.lathe([[r, -long], [r, 0]], sides, I, { ao: BRASS, seed: 0.7 });
  for (let k = from; k < p.p.length / 3; k++) { p.d[k * 4 + 2] = Math.abs((((k - from) % (sides + 1)) / sides) - 0.25) * 2 + 1e-4; p.d[k * 4 + 3] = p.p[k * 3 + 1]; }
  turned(p, [[r, -long - 0.001], [r + 0.004, -long], [r + 0.004, -long + 0.008], [r, -long + 0.01]], sides, I, BRASS);
}
/** Broader than it is deep, as a figure is. */
const BUILD = new Matrix4().makeScale(1.13, 1, 0.9);
function torso(p: Part) {
  turned(p, [[0.036, -0.012], [0.052, -0.01], [0.056, -0.002], [0.056, 0.008], [0.05, 0.014]], 36, I, BRASS);
  turned(p, curve([[0.05, 0.01], [0.055, 0.04], [0.074, 0.1], [0.097, 0.17], [0.114, 0.245], [0.121, 0.325]], 26), 56, BUILD, ENAMEL, true, 0.8);
  turned(p, [[0.121, 0.322], [0.1265, 0.326], [0.128, 0.332], [0.1265, 0.338], [0.122, 0.341]], 56, BUILD, BRASS);
  // A porcelain collar, which is as near to dress as they come.
  turned(p, curve([[0.1225, 0.34], [0.1215, 0.366], [0.111, 0.405], [0.087, 0.44], [0.058, 0.463], [0.041, 0.487]], 24), 56, BUILD, PORCELAIN, true, 0.4);
  turned(p, [[0.045, 0.484], [0.0475, 0.488], [0.046, 0.496], [0.036, 0.5], [0.032, 0.506], [0.0, 0.507]], 30, I, BRASS);
  for (const s of [-1, 1]) {
    const m = move(s * 0.118, SHOULDER.y, 0).multiply(turnZ(-s * Math.PI / 2));
    turned(p, [[0.03, -0.004], [0.031, 0.004], [0.026, 0.01], [0.017, 0.012], [0.0155, 0.02], [0.0, 0.021]], 24, m, BRASS, false, 0.3);
  }
  // The dial's case. Its face looks slightly up, to be read by someone standing.
  const m = DIAL.clone().multiply(turnX(Math.PI / 2));
  turned(p, [[0.049, -0.03], [0.05, 0.002], [0.047, 0.0065], [0.0435, 0.0068], [0.043, 0.003]], 40, m, BRASS, false, 0.4);
  const f = Array.from({ length: 40 }, (_, k) => k), at = f.map((k) => { const x = Math.cos((k / 40) * TAU), y = Math.sin((k / 40) * TAU), q = new Vector3(x * 0.0435, y * 0.0435, 0.003).applyMatrix4(DIAL), n = new Vector3(0, 0, 1).transformDirection(DIAL); return p.vertex([q.x, q.y, q.z], [n.x, n.y, n.z], [x * 0.04, y * 0.04], { ao: FACE }, [0.5 + x * 0.5, 0.5 + y * 0.5]); });
  const c = new Vector3(0, 0, 0.0036).applyMatrix4(DIAL), n = new Vector3(0, 0, 1).transformDirection(DIAL), o = p.vertex([c.x, c.y, c.z], [n.x, n.y, n.z], [0, 0], { ao: FACE }, [0.5, 0.5]);
  for (const k of f) p.i.push(o, at[k], at[(k + 1) % 40]);
}
const DIAL = move(0, 0.243, 0.1145).multiply(turnX(-0.17));
function needle(p: Part) {
  p.poly([[-0.0016, -0.01, 0], [0.0016, -0.01, 0], [0.0011, 0.024, 0], [0, 0.031, 0], [-0.0011, 0.024, 0]], [0, 0, 1], I, of(IRON));
  turned(p, [[0.0034, -0.001], [0.0034, 0.0014], [0, 0.0022]], 12, turnX(Math.PI / 2), BRASS);
}
function yoke(p: Part) {
  turned(p, [[0.02, 0.004], [0.022, 0.008], [0.02, 0.014], [0.0125, 0.018], [0.0115, 0.04], [0.016, 0.046], [0.016, 0.052], [0.008, 0.058], [0, 0.058]], 24, I, BRASS);
  const arc: V3[] = [];
  for (let k = 0; k <= 20; k++) { const a = Math.PI * (1 + k / 20); arc.push([Math.cos(a) * 0.114, HEAD + Math.sin(a) * 0.125, 0]); }
  p.tube([[-0.114, HEAD + 0.012, 0], ...arc, [0.114, HEAD + 0.012, 0]], 0.0062, 9, I, of(BRASS, 0.2));
  for (const s of [-1, 1]) {
    const m = move(s * 0.104, HEAD, 0).multiply(turnZ(-s * Math.PI / 2));
    turned(p, [[0.008, -0.016], [0.0125, -0.006], [0.018, 0], [0.018, 0.012], [0.015, 0.016]], 20, m, BRASS); turned(p, [[0.015, 0.0155], [0.012, 0.0195], [0.006, 0.0215], [0, 0.022]], 20, m, PORCELAIN);
  }
}
/** A ship's lantern with a lighthouse lens. Its own forward is +z. */
function head(p: Part) {
  const z = turnX(Math.PI / 2);
  turned(p, curve([[0, -0.112], [0.028, -0.109], [0.056, -0.097], [0.077, -0.074], [0.0855, -0.047]], 18), 48, z, ENAMEL, false, 0.6);
  turned(p, [[0.0855, -0.047], [0.0895, -0.044], [0.0895, -0.04], [0.0865, -0.038]], 48, z, BRASS);
  turned(p, [[0.0862, -0.039], [0.0862, -0.012]], 72, z, VENT, true);
  turned(p, [[0.0865, -0.013], [0.0895, -0.011], [0.0895, -0.007], [0.0862, -0.005]], 48, z, BRASS);
  turned(p, [[0.0862, -0.006], [0.0862, 0.032]], 48, z, ENAMEL, false, 0.6);
  turned(p, [[0.0862, 0.03], [0.0935, 0.034], [0.0965, 0.042], [0.0965, 0.054], [0.093, 0.063], [0.0865, 0.0665], [0.081, 0.065], [0.0785, 0.058]], 56, z, BRASS, false, 0.8);
  // The lens itself, slightly domed.
  const rings = 9, sides = 48, R = 0.0792, id: number[][] = [];
  for (let k = 0; k <= rings; k++) { const r = 1 - k / rings; id.push(Array.from({ length: sides }, (_, s) => { const a = (s / sides) * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r, up = new Vector3(x * 0.42, y * 0.42, 1).normalize(); return p.vertex([x * R, y * R, 0.058 + 0.0165 * (1 - r * r)], [up.x, up.y, up.z], [x * R, y * R], { ao: LENS }, [x, y]); })); }
  for (let k = 0; k < rings; k++) for (let s = 0; s < sides; s++) { const t = (s + 1) % sides; p.i.push(id[k][s], id[k][t], id[k + 1][t], id[k][s], id[k + 1][t], id[k + 1][s]); }
  // A chimney, and the ring it could once be hung from.
  turned(p, [[0.034, 0.078], [0.031, 0.088], [0.027, 0.092], [0.026, 0.106], [0.036, 0.11], [0.038, 0.114], [0.034, 0.119], [0.018, 0.127], [0.008, 0.131], [0.006, 0.139], [0, 0.14]], 28, move(0, 0, -0.012), BRASS, false, 0.35);
  p.tube(circle(0.0145, 24, (x, y) => [0, 0.152 + y, -0.012 + x]), 0.0024, 7, I, of(BRASS), true);
}
/** Upper arm and forearm lie along +y, from one joint to the next. */
function upperArm(p: Part) {
  turned(p, [[0, -0.021], [0.013, -0.0165], [0.0205, -0.005], [0.0205, 0.005], [0.014, 0.0155], [0.0105, 0.022]], 22, I, BRASS);
  turned(p, curve([[0.0095, 0.02], [0.0165, 0.06], [0.0175, 0.12], [0.0135, 0.22], [0.01, ARM - 0.026]], 14), 24, I, ENAMEL, false, 0.35);
  turned(p, [[0.0105, 0.018], [0.0125, 0.022], [0.0125, 0.027], [0.01, 0.031]], 20, I, BRASS); turned(p, [[0.01, ARM - 0.034], [0.0125, ARM - 0.03], [0.0125, ARM - 0.022], [0.009, ARM - 0.016]], 20, I, BRASS);
}
function forearm(p: Part) {
  const m = turnZ(Math.PI / 2);
  turned(p, [[0.0, -0.0165], [0.012, -0.016], [0.0165, -0.012], [0.0175, 0], [0.0165, 0.012], [0.012, 0.016], [0, 0.0165]], 22, m, BRASS); turned(p, [[0.0105, 0.0162], [0.008, 0.0195], [0, 0.021]], 18, m, PORCELAIN); turned(p, [[0.0, -0.021], [0.008, -0.0195], [0.0105, -0.0162]], 18, m, PORCELAIN);
  turned(p, [[0.0085, 0.012], [0.0085, 0.05], [0.0062, 0.056], [0.0062, ARM - 0.03], [0.009, ARM - 0.024], [0.009, ARM - 0.012], [0.006, ARM - 0.008]], 18, I, BRASS, false, 0.4);
  turned(p, curve([[0.0098, 0.05], [0.0125, 0.09], [0.0115, 0.15], [0.0085, 0.2]], 10), 20, I, ENAMEL, false, 0.55);
  turned(p, [[0, ARM - 0.012], [0.0085, ARM - 0.0085], [0.0125, ARM], [0.0085, ARM + 0.0085], [0, ARM + 0.012]], 18, I, BRASS);
}
/** The fingers of a pincer: how far from the wrist and from one another they begin, and how long their two joints are. */
const FINGER = { y: 0.037, z: 0.0095, long: [0.042, 0.04] as const };
/** What turns on what: a barrel of brass with a white cap at either end, as at the elbow. */
function knuckle(p: Part, r: number, half: number, m: Matrix4 = I) {
  const q = m.clone().multiply(turnZ(Math.PI / 2)); turned(p, [[0, -half], [r * 0.8, -half], [r, -half * 0.8], [r, half * 0.8], [r * 0.8, half], [0, half]], 20, q, BRASS);
  for (const s of [-1, 1]) turned(p, s > 0 ? [[r * 0.62, half - 0.0004], [r * 0.45, half + 0.0016], [0, half + 0.0022]] : [[0, -half - 0.0022], [r * 0.45, -half - 0.0016], [r * 0.62, -half + 0.0004]], 16, q, PORCELAIN);
}
/** From the wrist to where the fingers begin. The hand lies along +y, and opens towards +z and -z. */
function palm(p: Part) {
  turned(p, [[0.005, 0.008], [0.0098, 0.0105], [0.0122, 0.0135], [0.0122, 0.0165], [0.0105, 0.0185]], 24, I, BRASS); turned(p, curve([[0.0105, 0.018], [0.0142, 0.0225], [0.0148, 0.028], [0.0125, 0.033]], 8), 24, I, ENAMEL, false, 0.45); turned(p, [[0.0125, 0.0325], [0.0135, 0.034], [0.012, 0.0365], [0, 0.037]], 24, I, BRASS);
}
/** The first joint of a finger, and the second, with a pad on the side that grips. */
function finger(p: Part, joint: 0 | 1) {
  const l = FINGER.long[joint]; knuckle(p, joint ? 0.0062 : 0.0076, joint ? 0.0078 : 0.0098);
  if (!joint) { turned(p, curve([[0.0054, 0.005], [0.0076, 0.013], [0.0074, 0.022], [0.0056, l - 0.009]], 10), 20, I, ENAMEL, false, 0.55); turned(p, [[0.0056, l - 0.0095], [0.0068, l - 0.008], [0.0068, l - 0.0055], [0.0045, l - 0.004]], 18, I, BRASS); return; }
  turned(p, curve([[0.0046, 0.004], [0.0063, 0.011], [0.0061, 0.02], [0.0048, 0.031], [0.0034, l - 0.003], [0, l]], 16), 20, I, BRASS, false, 0.3); p.box(0, 0.0255, -0.0052, 0.0088, 0.02, 0.0042, I, { ...of(PAD, 0.4), bevel: 0.0016 });
}
/** The tray: enamel beneath, a quilted pad above, a brass rail on three sides and nothing in front, where books slide on. */
function tray(p: Part) {
  const { w, d } = TRAY;
  p.box(0, 0.006, 0, w, 0.012, d, I, { ...of(ENAMEL, 0.45), bevel: 0.005 }); p.box(0, 0.0125, 0, w - 0.012, 0.003, d - 0.012, I, { ...of(BRASS, 0.3), bevel: 0.001 });
  const nx = 48, nz = 32, id: number[][] = [], W = w - 0.034, D = d - 0.034, lift = (x: number, z: number) => { const ex = 1 - Math.abs(x * 2) ** 14, ez = 1 - Math.abs(z * 2) ** 12, q = Math.abs(Math.sin((x * 5 + z * 3) * Math.PI) * Math.sin((x * 5 - z * 3) * Math.PI)); return 0.0135 + Math.min(ex, ez) * (0.0105 + 0.0052 * Math.sqrt(q)); };
  for (let j = 0; j <= nz; j++) id.push(Array.from({ length: nx + 1 }, (_, i) => { const x = i / nx - 0.5, z = j / nz - 0.5, e = 0.004, n = new Vector3((lift(x - e, z) - lift(x + e, z)) / (2 * e * W), 1, (lift(x, z - e) - lift(x, z + e)) / (2 * e * D)).normalize(); return p.vertex([x * W, lift(x, z), z * D], [n.x, n.y, n.z], [x * W, z * D], of(PAD)); }));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) p.i.push(id[j][i], id[j + 1][i], id[j][i + 1], id[j][i + 1], id[j + 1][i], id[j + 1][i + 1]);
  const x = w / 2 - 0.008, z = d / 2 - 0.008, y = 0.046, r = 0.03, rail: V3[] = [[-x, 0.014, z - 0.004], [-x, y - 0.012, z - 0.006], [-x, y, z - 0.02]];
  for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI / 2; rail.push([-x + r - Math.cos(a) * r, y, -z + r - Math.sin(a) * r]); }
  p.tube([...rail, ...rail.map(([a, b, c]) => [-a, b, c] as V3).reverse()], 0.0036, 8, I, of(BRASS, 0.65));
  for (const [px, pz] of [[-x, 0.01], [x, 0.01], [-0.09, -z], [0.09, -z], [0, -z]]) turned(p, [[0.0045, 0.012], [0.0045, 0.016], [0.0024, 0.02], [0.0036, 0.03], [0.0024, 0.04], [0.003, y]], 10, move(px, 0, pz), BRASS);
  for (const s of [-1, 1]) p.box(s * (w / 2 + 0.006), 0.005, WRIST.z, 0.024, 0.012, 0.03, I, { ...of(BRASS, 0.5), bevel: 0.003 });
}

/** A writing board in place of the tray: a sheet under a brass clip, an ink pad, and stamps in their rack. */
function board(p: Part) {
  const { w, d } = TRAY;
  p.box(0, 0.006, 0, w, 0.012, d, I, { ...of(ENAMEL, 0.45), bevel: 0.005 }); p.box(0, 0.0125, 0, w - 0.012, 0.003, d - 0.012, I, { ...of(BRASS, 0.3), bevel: 0.001 }); p.box(0, 0.0155, 0, w - 0.03, 0.004, d - 0.03, I, { ...of(PAD), bevel: 0.0015 });
  p.box(-0.055, 0.0185, 0.006, 0.17, 0.003, 0.2, I, { ...of(PORCELAIN, 0.7), bevel: 0.0008 }); p.box(-0.055, 0.0225, -0.09, 0.07, 0.006, 0.018, I, { ...of(BRASS), bevel: 0.002 });
  p.box(0.105, 0.022, 0.06, 0.085, 0.01, 0.055, I, { ...of(IRON), bevel: 0.002 }); p.box(0.105, 0.0275, 0.06, 0.072, 0.003, 0.043, I, { ...of(PAD, 0.2), bevel: 0.001 });
  for (const [k, x] of [0.078, 0.105, 0.132].entries()) { const m = move(x, 0.0175, -0.05); turned(p, [[0.0115, 0], [0.0115, 0.012], [0.005, 0.016], [0.0045, 0.03], [0.0095, 0.042], [0.0085, 0.054], [0, 0.059]], 16, m, k === 1 ? BRASS : ENAMEL, false, 0.3 + k * 0.2); }
  for (const s of [-1, 1]) p.box(s * (w / 2 + 0.006), 0.005, WRIST.z, 0.024, 0.012, 0.03, I, { ...of(BRASS, 0.5), bevel: 0.003 });
}
/** A clerk's eyeshade, worn on the lantern. */
function eyeshade(p: Part) {
  const n = 28, rows = 6, from = 0.22, bill = (t: number, a: number): V3 => { const r = 0.0985 + 0.018 * t, out = 0.036 + 0.088 * t * Math.sqrt(Math.sin(a)); return [Math.cos(a) * r, Math.sin(a) * r - 0.022 * t * t, out]; };
  for (const [side, lift] of [[1, 0.0012], [-1, 0]] as const) {
    const id: number[][] = [];
    for (let j = 0; j <= rows; j++) id.push(Array.from({ length: n + 1 }, (_, k) => { const a = from + ((Math.PI - from * 2) * k) / n, t = j / rows, q = bill(t, a), up = new Vector3(Math.cos(a), Math.sin(a), 0.32).normalize().multiplyScalar(side); return p.vertex([q[0] + up.x * lift, q[1] + up.y * lift, q[2]], [up.x, up.y, up.z], [q[0], q[2]], of(VISOR), [a / Math.PI, t]); }));
    for (let j = 0; j < rows; j++) for (let k = 0; k < n; k++) { const q = [id[j][k], id[j][k + 1], id[j + 1][k + 1], id[j][k], id[j + 1][k + 1], id[j + 1][k]]; p.i.push(...(side < 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]])); }
  }
  p.tube(Array.from({ length: n + 1 }, (_, k) => bill(1, from + ((Math.PI - from * 2) * k) / n)), 0.0018, 6, I, of(BRASS));
  p.tube(circle(0.0985, 44, (x, y) => [x, y, 0.036]), 0.0034, 7, I, of(PAD), true);
}
/** A bookbinder's loupe on a hinged arm. It turns about the bolt on the left of the lantern. */
function loupe(p: Part) {
  turned(p, [[0.012, -0.004], [0.013, 0.004], [0.008, 0.009], [0, 0.0095]], 16, turnZ(-Math.PI / 2), BRASS);
  p.tube([[0.006, 0, 0], [0.012, 0, 0.05], [0.006, 0, 0.112], [-0.03, 0, 0.128]], 0.0034, 7, I, of(BRASS));
  p.tube(circle(0.05, 44, (x, y) => [x - 0.08, y, 0.128]), 0.0045, 9, I, of(BRASS, 0.3), true); p.tube(circle(0.0455, 44, (x, y) => [x - 0.08, y, 0.128]), 0.0014, 6, I, of(PORCELAIN), true);
}
/** Brass bands on the upper arms, to keep imaginary cuffs out of the ink. */
const garter = (p: Part) => turned(p, [[0.0172, 0.108], [0.0205, 0.11], [0.0205, 0.126], [0.0172, 0.128]], 22, I, BRASS, false, 0.6);

/** What sets one of them apart from another. */
export interface Fittings { enamel: [number, number, number]; words: [string, string][]; name: string; /** What they are called, engraved on a plate at the collar. */ called: string; layer?: number; index?: number; eyeshade?: boolean; loupe?: boolean; board?: boolean; garters?: boolean }
/** What the dial says, in the order of its hand: resting, listening, searching, fetching, guiding. */
export const DIAL_WORDS: [string, string][] = [["REPOS", "AT REST"], ["À L’ÉCOUTE", "LISTENING"], ["RECHERCHE", "SEARCHING"], ["EN COURSE", "FETCHING"], ["GUIDE", "GUIDING"]];
export const LIBRARIAN: Fittings = { enamel: [0.003, 0.0088, 0.0185], words: DIAL_WORDS, name: "RÉFÉRENCE", called: "LIBERACE" };
const SWEEP = 1.66;
function face(words: [string, string][], name: string) {
  const S = 512, c = Object.assign(document.createElement("canvas"), { width: S, height: S }).getContext("2d")!, serif = '"Palatino Linotype",Palatino,Georgia,serif';
  c.fillStyle = "#fff"; c.fillRect(0, 0, S, S); c.translate(S / 2, S / 2); c.strokeStyle = c.fillStyle = "#1a2230"; c.textAlign = "center"; c.textBaseline = "middle";
  c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 236, 0, TAU); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 150, -Math.PI / 2 - SWEEP * 1.12, -Math.PI / 2 + SWEEP * 1.12); c.stroke();
  words.forEach(([fr, en], k) => {
    const a = SWEEP * (k / 2 - 1);
    c.save(); c.rotate(a); c.font = `600 26px ${serif}`; c.fillText(fr, 0, -205, 134); c.font = `italic 23px ${serif}`; c.fillStyle = "#5a2a1c"; c.fillText(en, 0, -175, 112); c.fillStyle = "#1a2230"; c.fillRect(-2, -150, 4, 12); c.restore();
  });
  c.font = `600 31px ${serif}`; c.letterSpacing = "4px"; c.fillText(name, 0, 92, 300); c.letterSpacing = "0px"; c.font = `italic 24px ${serif}`; c.fillStyle = "#5a2a1c"; c.fillText("Common Library", 0, 128, 260); c.fillRect(-46, 154, 92, 2);
  const t = new CanvasTexture(c.canvas);
  return Object.assign(t, { colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
}

/** A plate of brass at the collar, bent as the collar is, with a name engraved in it. */
function tag(p: Part) {
  const n = 12, v = Array.from({ length: n + 1 }, (_, k) => { const u = k / n, a = (u - 0.5) * 1.12, x = Math.sin(a), z = Math.cos(a); return [0, 1].map((j) => p.vertex([x * (j ? 0.1175 : 0.1255), j ? 0.3985 : 0.363, z * (j ? 0.1175 : 0.1255)], [x * 0.976, 0.22, z * 0.976], [u * 0.13, j * 0.034], { ao: 9 }, [u, j])); });
  for (let k = 0; k < n; k++) p.i.push(v[k][0], v[k + 1][0], v[k + 1][1], v[k][0], v[k + 1][1], v[k][1]);
}
function engraved(name: string) {
  const c = Object.assign(document.createElement("canvas"), { width: 512, height: 134 }).getContext("2d")!; c.fillStyle = "#fff"; c.fillRect(0, 0, 512, 134); c.strokeStyle = c.fillStyle = "#000"; c.lineWidth = 4; c.strokeRect(12, 12, 488, 110); c.lineWidth = 1.5; c.strokeRect(20, 20, 472, 94);
  c.textAlign = "center"; c.textBaseline = "middle"; c.font = '600 66px "Palatino Linotype",Palatino,Georgia,serif'; c.letterSpacing = "9px"; c.fillText(name, 260, 70, 440);
  return Object.assign(new CanvasTexture(c.canvas), { colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
}

export class Automaton {
  /** Where they stand and which way they face: 0 looks along +z, and angles run towards +x. */
  x = 0; y = 0; z = 0; heading = 0;
  /** What they are doing, and what they are moving towards. */
  pose: Pose = { ...REST }; want: Pose = { ...REST };
  shown = true;
  /** How much brighter the lantern burns while its bearer speaks: 0.07 for seven hundredths. It shows in the lens alone, and not in what the lantern lights. */
  spoken = 0;
  /** The loupe: 0 is folded up, 1 is before the lens. */
  loupe = 0;
  /** With nothing to carry there is no tray, and this is where the wrists are, measured from the waist: out to the side, up, and forward. */
  free: V3 | null = null;
  /** The tray's place in the room, for whatever lies on it. */
  tray = new Matrix4();
  private parts: Record<string, Mesh>; private part: (fill: (p: Part) => void) => Mesh; private look = new Vector4(1, 0.7, 0, 0); private rolled = new Quaternion(); private was: V3 | null = null; private sway = { x: 0, z: 0, vx: 0, vz: 0 }; private speed: Record<string, number> = {};

  private index: number;

  constructor(f: Fittings = LIBRARIAN) {
    this.index = f.index ?? 0;
    const material = surface("figure", [tex.stone, face(f.words, f.name)], { uTex3: { value: tex.leather }, uLook: { value: this.look }, uTint: { value: new Vector3(...f.enamel) } });
    const part = (fill: (p: Part) => void) => { const p = new Part(); fill(p); return put(p.geometry(), material as ShaderMaterial, undefined, f.layer); };
    this.part = part; this.parts = { ball: part(ball), base: part(base), outer: part((p) => column(p, 0.034, 0.48)), inner: part((p) => column(p, 0.0275, 0.52)), torso: part(torso), needle: part(needle), yoke: part(yoke), head: part((p) => { head(p); if (f.eyeshade) eyeshade(p); }), tray: part(f.board ? board : tray), ...(f.loupe && { loupe: part(loupe) }),
      ...Object.fromEntries(["upperLeft", "upperRight"].map((k) => [k, part((p) => { upperArm(p); if (f.garters) garter(p); })])), foreLeft: part(forearm), foreRight: part(forearm) };
    { const p = new Part(); tag(p); this.parts.tag = put(p.geometry(), surface("figure", [tex.stone, engraved(f.called)], { uTex3: { value: tex.leather }, uLook: { value: this.look }, uTint: { value: new Vector3(...f.enamel) } }), undefined, f.layer); }
    this.set();
  }
  /** Pincers, for whoever goes about with nothing to carry. They are seen only then. */
  hands() { if (this.parts.palm0) return; for (const s of [0, 1]) { this.parts[`palm${s}`] = this.part(palm); for (const k of [0, 1]) for (const j of [0, 1] as const) this.parts[`finger${s}${k}${j}`] = this.part((p) => finger(p, j)); } this.set(); }
  /** Whoever goes from one room to another is drawn with the one they are in. */
  room(layer: number) { if (!this.parts.ball.layers.isEnabled(layer)) for (const m of this.meshes) m.layers.set(layer); }
  /** All they are made of. */
  get meshes() { return Object.values(this.parts); }
  get ahead() { return new Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)); }
  /** Middle of the lantern. */
  get eye() { return new Vector3(0, HEAD, 0).applyMatrix4(this.neck()); }
  private stand() {
    const s = this.sway;
    return move(this.x, this.y, this.z).multiply(new Matrix4().makeRotationAxis(new Vector3(s.z, 0, -s.x).normalize(), Math.hypot(s.x, s.z)).multiply(turnY(this.heading)));
  }
  private upper(stand = this.stand()) { return stand.multiply(move(0, this.pose.waist, 0)).multiply(turnX(this.pose.bow)); }
  private neck(upper = this.upper()) { return upper.multiply(move(0, NECK, 0)); }
  /** The turn and tip of the lantern that would look at a place in the room. */
  aim(at: Vector3) {
    const d = at.clone().applyMatrix4(this.neck().multiply(move(0, HEAD, 0)).invert()), yaw = Math.atan2(d.x, d.z);
    return { yaw: Math.max(-2, Math.min(2, yaw)), pitch: Math.max(-0.6, Math.min(1.1, -Math.atan2(d.y, Math.hypot(d.x, d.z)))) };
  }

  /** Ease towards the wanted pose, roll the ball by as much as was travelled, and lean a little with every start and stop. */
  update(dt: number) {
    for (const k of Object.keys(PACE) as (keyof Pose)[]) {
      if (motion.still) { this.pose[k] = this.want[k]; this.speed[k] = 0; continue; }
      // A spring that never overshoots, except the dial's hand, which trembles as such hands do.
      const w = PACE[k] * 1.9, damp = k === "dial" ? 0.45 : 1, v = this.speed[k] ?? 0, a = (this.want[k] - this.pose[k]) * w * w - 2 * damp * w * v;
      this.speed[k] = v + a * dt; this.pose[k] += this.speed[k] * dt;
    }
    const at: V3 = [this.x, this.y, this.z];
    if (this.was) {
      const dx = at[0] - this.was[0], dz = at[2] - this.was[2], far = Math.hypot(dx, dz), s = this.sway;
      if (far > 1e-5 && far < 0.5) this.rolled.premultiply(new Quaternion().setFromAxisAngle(new Vector3(dz / far, 0, -dx / far), far / BALL)).normalize();
      const vx = dt > 0 && far < 0.5 ? dx / dt : 0, vz = dt > 0 && far < 0.5 ? dz / dt : 0, ax = dt > 0 ? (vx - s.vx) / dt : 0, az = dt > 0 ? (vz - s.vz) / dt : 0, limit = 0.045, l = Math.min(1, limit / (Math.hypot(ax, az) * 0.03 + 1e-6)), ease = 1 - Math.exp(-dt * 5);
      s.vx = vx; s.vz = vz;
      if (motion.still) s.x = s.z = 0; else { s.x += (ax * 0.03 * l - s.x) * ease; s.z += (az * 0.03 * l - s.z) * ease; }
    }
    this.was = at;
    this.set();
  }
  /** A hand: it hangs a little more than the forearm does, and opens forward and inward, so that one sees from most sides what it is. */
  private pinch(s: number, wrist: Vector3, along: Vector3, inward: Vector3, stand: Matrix4) {
    const y = along.clone().addScaledVector(new Vector3(0, -1, 0).transformDirection(stand), 0.45).normalize(), z = new Vector3(0, 0, 1).transformDirection(stand).addScaledVector(inward, 0.9), g = this.pose.grip; z.addScaledVector(y, -z.dot(y)).normalize();
    const hand = new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z).setPosition(wrist), on = this.shown && !!this.free, put_ = (name: string, m: Matrix4) => { const mesh = this.parts[name]; mesh.visible = on; place(mesh, m); };
    put_(`palm${s}`, hand);
    // Shut, the tips meet; open, the first joints lean out and the second ones straighten.
    for (const k of [0, 1]) { const root = hand.clone().multiply(move(0, FINGER.y, k ? -FINGER.z : FINGER.z)).multiply(turnY(k ? Math.PI : 0)).multiply(turnX(mix(0.52, 0.76, g))); put_(`finger${s}${k}0`, root); put_(`finger${s}${k}1`, root.clone().multiply(move(0, FINGER.long[0], 0)).multiply(turnX(-mix(1.16, 0.86, g)))); }
  }
  /** Put every part where the pose has it. */
  set() {
    const { parts, pose } = this, stand = this.stand(), waist = this.upper(stand.clone()), neck = this.neck(waist.clone());
    for (const m of Object.values(parts)) m.visible = this.shown; parts.tray.visible = this.shown && !this.free;
    place(parts.ball, move(this.x, this.y + BALL, this.z).multiply(new Matrix4().makeRotationFromQuaternion(this.rolled)));
    place(parts.base, stand);
    // Two stages: the outer one hangs from the body, the inner one follows when it runs out.
    place(parts.outer, stand.clone().multiply(move(0, pose.waist, 0))); place(parts.inner, stand.clone().multiply(move(0, Math.max(0.62, pose.waist - 0.45), 0)));
    place(parts.torso, waist); place(parts.tag, waist); place(parts.needle, waist.clone().multiply(DIAL).multiply(move(0, 0, 0.0055)).multiply(turnZ(-SWEEP * (pose.dial / 2 - 1))));
    const turnedNeck = neck.clone().multiply(turnY(pose.yaw)), lantern = turnedNeck.clone().multiply(move(0, HEAD, 0)).multiply(turnX(pose.pitch)).multiply(turnZ(pose.roll));
    place(parts.yoke, turnedNeck); place(parts.head, lantern);
    if (parts.loupe) place(parts.loupe, lantern.clone().multiply(move(0.088, 0.034, 0.012)).multiply(turnX(-1.75 * (1 - this.loupe))));
    this.tray = stand.clone().multiply(move(pose.x, pose.y, pose.z)).multiply(turnY(pose.turn)).multiply(turnX(pose.slope));
    place(parts.tray, this.tray);
    const back = new Vector3(0, -0.75, -0.62).transformDirection(stand), side = new Vector3(1, 0, 0).transformDirection(stand);
    for (const s of [-1, 1]) {
      const a = new Vector3(s * SHOULDER.x, SHOULDER.y, 0).applyMatrix4(waist), b = this.free ? new Vector3(s * this.free[0], this.free[1], this.free[2]).applyMatrix4(waist) : new Vector3(s * WRIST.x, WRIST.y, WRIST.z).applyMatrix4(this.tray), along = b.clone().sub(a), far = Math.min(along.length(), ARM * 1.999);
      along.normalize();
      // The elbow lies on a circle round the line from shoulder to wrist; it is let down and out.
      const pole = back.clone().addScaledVector(side, s * 0.4), out = pole.addScaledVector(along, -pole.dot(along)).normalize(), elbow = a.clone().addScaledVector(along, far / 2).addScaledVector(out, Math.sqrt(Math.max(0, ARM * ARM - (far * far) / 4)));
      const limb = (from: Vector3, to: Vector3) => { const y = to.clone().sub(from).normalize(), z = new Vector3().crossVectors(side, y).normalize(), x = new Vector3().crossVectors(y, z); return new Matrix4().makeBasis(x, y, z).setPosition(from); };
      place(s < 0 ? parts.upperLeft : parts.upperRight, limb(a, elbow)); place(s < 0 ? parts.foreLeft : parts.foreRight, limb(elbow, b)); if (this.parts.palm0) this.pinch(s < 0 ? 0 : 1, b, b.clone().sub(elbow).normalize(), side.clone().multiplyScalar(-s), stand);
    }
    const p = U.uPower.value as number, light = pose.light * (motion.still ? 1 : 1 + 0.02 * Math.sin((U.uTime.value as number) * 1.7) + 0.012 * Math.sin((U.uTime.value as number) * 4.3));
    this.look.set(light * mix(0.85, 1, p) * (1 + this.spoken), pose.iris, 0, 0);
    const beam = new Vector3(0, 0, 1).transformDirection(lantern), eye = new Vector3(0, 0, 0.075).applyMatrix4(lantern);
    const k = this.index;
    U.uBeam.value[k].set(eye.x, eye.y, eye.z, this.shown ? light * p * mix(0.35, 1, pose.iris) * 1.15 : 0); U.uBeamWay.value[k].set(beam.x, beam.y, beam.z, 0.62);
    U.uFigure.value[k].set(this.x, this.y, this.z, this.shown ? 1 : 0);
    if (k) return;                             // the sun does not reach the others
    U.uFigureUp.value = pose.waist;
    const t = new Vector3(0, 0.01, 0).applyMatrix4(this.tray); U.uTray.value.set(t.x, t.y, t.z, this.shown ? 0.165 : -1);
  }
}
