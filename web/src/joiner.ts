// Tools for the Sorting Hall: it is built as a tree of small things, each in the frame of what it stands on, and then put together
// into as few parts as there are materials. It was drawn in a frame of its own, where the wing lies towards +x and the west towards
// +z: ROOT turns it to its place.

import * as T from "three";
import { dice, type Finish, type Part } from "./build.ts";
import { rotY, type Kit } from "./shell.ts";

export const PI = Math.PI, D = PI / 180, ROOT = rotY(-PI / 2), V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** A material: its recipe in sortshade.ts, and two numbers for it. */
export type Stuff = [kind: string, a?: number, b?: number];
type P = [number, number]; type To = T.Object3D;
/** A colour as one number, five bits for red, six for green, five for blue. */
export const pack = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (((n >> 19) & 31) << 11) | (((n >> 10) & 63) << 5) | ((n >> 3) & 31); };
/** Something in one colour: paint, paper, cloth, or metal. A sheet is seen from both sides. */
export const std = (colour: string, rough = 0.8, o: { metalness?: number; sheet?: boolean } = {}): Stuff => [o.sheet ? "sheet" : (o.metalness ?? 0) > 0.5 ? "metal" : "hue", pack(colour), rough];
/** What gives light. */
export const glow = (colour: string, strong = 1): Stuff => ["bulb", pack(colour), strong];
export const oak: Stuff = ["timber", 0], dark: Stuff = ["timber", 1], pale: Stuff = ["timber", 2], redBrick: Stuff = ["red"], stone: Stuff = ["corbel"];
export const cream = std("#e6d9bb", 0.85), green = std("#234a3a", 0.5), leather = std("#1f5a41", 0.6), hide = std("#7a4424", 0.65), paper = std("#f0e7cf", 0.9), kraft = std("#b28a57", 0.9), string = std("#efe3c4", 0.9), pages = std("#e9dfc4", 0.9);
export const brass = std("#c89640", 0.27, { metalness: 1 }), copper = std("#b86a42", 0.3, { metalness: 1 }), iron = std("#2c2e31", 0.45, { metalness: 0.65 }), steel = std("#969ba0", 0.3, { metalness: 0.9 });
export const CLOTH = ["#6b1f24", "#7a2e22", "#23483a", "#1f3a5a", "#8a6a32", "#3a2a22", "#54305a", "#a07a48", "#2b2b33", "#5a6a3a", "#8d3b2c", "#c2ab7c"];

// ---- Words and pictures ----

/** Words on a plate, or a picture, on one large sheet. `style`: 0 printed, 1 engraved in brass, 2 gold on dark wood. */
export interface Label { words: string; x: number; y: number; w: number; h: number; ground: string; ink: string; size: number; space: number; line: boolean; style: number }
export const SHEET = { w: 4096, h: 2304, first: 1540 };
/** Where the pictures lie on it. */
export const ART = { wheel: [0, 0, 1536, 1536], star: [1538, 0, 1024, 1024], blueprint: [2564, 0, 700, 933], boss: [3268, 0, 512, 512], clock: [3268, 514, 256, 256], rug: [1538, 1028, 1720, 430], levels: [3526, 514, 512, 256], register: [3268, 774, 824, 577], leaves: [3268, 1354, 824, 30] } as const;
export interface Look { ground?: string; ink?: string; size?: number; space?: number; line?: boolean; style?: number }
export const GILT: Look = { ground: "#2c1a0e", ink: "#e0b45c", size: 0.62, space: 0.16, line: false, style: 2 }, ENGRAVED: Look = { ground: "#d0a24e", style: 1 };
/** All the words, in the order in which they were asked for. */
export class Labels {
  readonly all: Label[] = []; private x: number; private y: number; private row = 0; private left: number;
  /** They begin so far down the sheet, and so far from its left. */
  constructor(first: number = SHEET.first, left = 0) { this.y = first; this.x = this.left = left; }
  put(words: string, w: number, h: number, o: Look): Label {
    const same = this.all.find((l) => l.words === words && l.style === (o.style ?? 0) && Math.abs(l.w / l.h - w / h) < 0.02); if (same) return same;
    const high = h > 0.2 ? 128 : h > 0.08 ? 88 : 60, wide = Math.min(SHEET.w - 4, Math.round((w / h) * high)); if (this.x + wide > SHEET.w) { this.x = this.left; this.y += this.row + 3; this.row = 0; } if (this.y + high > SHEET.h) throw new Error("No room for more words.");
    const l = { words, x: this.x, y: this.y, w: wide, h: high, ground: o.ground ?? "#c9a04e", ink: o.ink ?? "#2a1a0c", size: o.size ?? 0.5, space: o.space ?? 0.12, line: o.line ?? true, style: o.style ?? 0 }; this.x += wide + 3; this.row = Math.max(this.row, high); this.all.push(l); return l;
  }
}
/** Let a shape show a piece of the sheet. Its own UVs run from 0 to 1. */
export function show(g: T.BufferGeometry, [x, y, w, h]: readonly number[]) { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (x + 0.5 + u.getX(k) * (w - 1)) / SHEET.w, 1 - (y + 0.5 + (1 - u.getY(k)) * (h - 1)) / SHEET.h); return g; }

// ---- The tools ----

export function joiner(seed: number, labels: Labels) {
  const scene = new T.Group(), rnd = dice(seed), rr = (a: number, b: number) => a + (b - a) * rnd(), pick = <X,>(a: X[]) => a[Math.floor(rnd() * a.length)], small: { s: Stuff; m: T.Matrix4 }[] = [];
  const add = (g: T.BufferGeometry, s: Stuff, p = V(0, 0, 0), to: To = scene) => { const o = new T.Mesh(g); o.position.copy(p); o.userData.s = s; to.add(o); return o; };
  const group = (p: T.Vector3, ry = 0, to: To = scene) => { const g = new T.Group(); g.position.copy(p); g.rotation.y = ry; to.add(g); g.updateWorldMatrix(true, false); return g; };
  const box = (g: To, x: number, y: number, z: number, w: number, h: number, d: number, s: Stuff) => { const o = new T.Object3D(); o.position.set(x, y, z); o.userData = { s, size: [w, h, d] }; g.add(o); return o; };
  /** A profile turned round the upright axis. Its coordinates run in metres. */
  const lathe = (p: number[][], s: Stuff, at = V(0, 0, 0), to: To = scene, n = 28) => { const g = new T.LatheGeometry(p.map(([a, b]) => new T.Vector2(a, b)), n), u = g.attributes.uv, wide = Math.max(...p.map((v) => v[0])) * 2 * PI, high = p.reduce((q, v, k) => q + (k ? Math.hypot(v[0] - p[k - 1][0], v[1] - p[k - 1][1]) : 0), 0); for (let k = 0; k < u.count; k++) u.setXY(k, u.getY(k) * high, u.getX(k) * wide); return add(g, s, at, to); };
  const rod = (a: T.Vector3, b: T.Vector3, r: number, s: Stuff, to: To = scene, n = r < 0.004 ? 5 : 8) => { const d = b.clone().sub(a), l = d.length(), g = new T.CylinderGeometry(r, r, l, n), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getY(k) * l, u.getX(k) * r * 6.28); const o = add(g, s, a.clone().addScaledVector(d, 0.5), to); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
  const tube = (p: T.Vector3[], r: number, s: Stuff, to: To = scene, n = 24, k = 8, closed = false) => { const c = new T.CatmullRomCurve3(p, closed), g = new T.TubeGeometry(c, n, r, k, closed), u = g.attributes.uv, l = c.getLength(); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * l, u.getY(i) * r * 6.28); return add(g, s, V(0, 0, 0), to); };
  /** A frame on a wall: x to the right of whoever looks at it, z towards them. `a` is on their left. */
  const frame = (a: T.Vector3, b: T.Vector3) => { const d = b.clone().sub(a), g = group(a.clone().addScaledVector(d, 0.5), -Math.atan2(d.z, d.x)); g.userData.w = d.length(); return g; };
  const at = (t: number, r: number, y = 0) => V(Math.cos(t * D) * r, y, Math.sin(t * D) * r);
  /** A place on a circle, whose z looks outwards, or inwards. */
  const place = (t: number, r: number, y = 0, inwards = false, to: To = scene) => group(at(t, r, y), PI / 2 - t * D + (inwards ? PI : 0), to);
  /** Part of a ring, as a solid. The grain follows the curve. */
  function sect(r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, s: Stuff, to: To = scene, holes: T.Path[] = []) {
    const f = new T.Shape(); f.absarc(0, 0, r1, a0 * D, a1 * D, false); f.absarc(0, 0, r0, a1 * D, a0 * D, true); f.closePath(); f.holes.push(...holes);
    const g = new T.ExtrudeGeometry(f, { depth: y1 - y0, bevelEnabled: false, curveSegments: Math.max(4, Math.ceil((a1 - a0) * 0.9)) }).rotateX(PI / 2).translate(0, y1, 0), p = g.attributes.position, u = g.attributes.uv, o = rnd() * 5;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), R = Math.hypot(x, z); u.setXY(i, Math.atan2(z, x) * ((r0 + r1) / 2) + o, R + p.getY(i)); } return add(g, s, V(0, 0, 0), to);
  }
  const arch = <C extends T.Path>(w: number, sill: number, spring: number, C: new () => C, x = 0): C => { const s = new C(); s.moveTo(x - w / 2, sill); s.lineTo(x + w / 2, sill); s.lineTo(x + w / 2, spring); s.absarc(x, spring, w / 2, 0, PI, false); s.closePath(); return s; };
  /** Bricks on edge round an arch, and on either side of an opening. */
  const voussoirs = (g: To, w: number, spring: number, x = 0, d = 0.24) => { const R = w / 2 + d / 2, n = Math.round((R * PI) / 0.085); for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * PI, o = box(g, x + Math.cos(a) * R, spring + Math.sin(a) * R, 0, Math.min(0.074, (R * PI) / n - 0.011), d, 0.05, redBrick); o.rotation.z = a - PI / 2; } };
  const quoins = (g: To, w: number, y0: number, y1: number, x = 0) => { for (const s of [-1, 1]) for (let y = y0, k = 0; y < y1 - 0.03; y += 0.078, k++) box(g, x + s * (w / 2 + (k % 6 < 3 ? 0.12 : 0.065)), y + 0.035, 0, k % 6 < 3 ? 0.24 : 0.13, 0.068, 0.05, redBrick); };
  /** Panels of oak up to a height, between two places on a wall. */
  function wainscot(g: To, a: number, b: number, h = 1.12, m = oak) { const w = b - a, x = (a + b) / 2; if (w < 0.08) return; box(g, x, h / 2, 0.012, w, h, 0.024, m); box(g, x, h, 0.035, w, 0.05, 0.07, m); box(g, x, 0.07, 0.025, w, 0.14, 0.05, m); const n = Math.max(1, Math.round(w / 0.55)); if (w > 0.2) for (let k = 0; k < n; k++) box(g, a + ((k + 0.5) * w) / n, h * 0.55, 0.03, w / n - 0.14, h - 0.36, 0.02, dark); }
  const sign = (g: To, words: string, x: number, y: number, z: number, w: number, h: number, o: Look = {}, more: Look = {}) => { const l = labels.put(words, w, h, { ...o, ...more }); return add(show(new T.PlaneGeometry(w, h), [l.x, l.y, l.w, l.h]), ["inked", l.style], V(x, y, z), g); };
  // Books, slips and parcels, as many small boxes.
  const cube = (s: Stuff, m: T.Matrix4) => small.push({ s, m }), rot = (x = 0, y = 0, z = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(x, y, z)), mv = (x: number, y: number, z: number) => new T.Matrix4().makeTranslation(x, y, z);
  /** A volume in hand, bound but without a title yet: its back towards +z, x across the back. */
  function book(M: T.Matrix4, t: number, h: number, d: number, c = pick(CLOTH)) { const q = std(c, 0.62), b = (x: number, y: number, z: number, w: number, H: number, l: number, s: Stuff) => cube(s, M.clone().multiply(mv(x, y, z)).multiply(new T.Matrix4().makeScale(w, H, l))); for (const s of [-1, 1]) b(s * (t / 2 - 0.0015), h / 2, 0, 0.003, h, d, q); b(0, h / 2, d / 2 - 0.002, t, h, 0.004, q); b(0, h / 2, -0.003, t - 0.006, h - 0.008, d - 0.008, pages); }
  function row(g: To, x0: number, x1: number, y: number, z: number, share = 1, high = 0.27) { g.updateWorldMatrix(true, false); for (let x = x0; x < x0 + (x1 - x0) * share; ) { const t = rr(0.022, 0.056), h = rr(0.7, 1) * high, d = rr(0.15, 0.19); if (x + t > x1) break; book(g.matrixWorld.clone().multiply(mv(x + t / 2, y, z)).multiply(rot(0, 0, rnd() < 0.05 ? -0.12 : 0)), t, h, d); x += t + 0.0015; } }
  function pile(g: To, x: number, y: number, z: number, n: number, ry = rnd() * 6) { g.updateWorldMatrix(true, false); for (let k = 0; k < n; k++) { const t = rr(0.025, 0.05); book(g.matrixWorld.clone().multiply(mv(x, y, z)).multiply(rot(0, ry + rr(-0.2, 0.2), 0)).multiply(rot(0, 0, PI / 2)).multiply(mv(t / 2, -0.12, 0)), t, 0.25 * rr(0.85, 1), 0.18); y += t + 0.001; } return y; }
  /** A register that lies open: its cover, the leaves on either side, which rise towards the fold, and their edges. Its reader stands at +z. */
  function open(g: To, x: number, y: number, z: number, ry = 0) { const o = group(V(x, y, z), ry, g); box(o, 0, 0.004, 0, 0.424, 0.008, 0.3, hide); const high = (u: number) => 0.021 + 0.02 * Math.sin(PI * Math.min(1, u * 0.9 + 0.1)) * (1 - u * 0.35), [X, Y, W, H] = ART.register;
    for (const s of [-1, 1]) {
      const p = new T.PlaneGeometry(0.2, 0.28, 20, 1).rotateX(-PI / 2), a = p.attributes.position, up = (q: T.BufferAttribute | T.InterleavedBufferAttribute, i: number) => high((s * q.getX(i) + 0.1) / 0.2); for (let i = 0; i < a.count; i++) a.setY(i, up(a, i)); p.computeVertexNormals(); add(show(p, [X + (s > 0 ? W / 2 : 0), Y, W / 2, H]), ["inked", 0], V(s * 0.1, 0, 0), o);
      for (const f of [-1, 1]) { const e = new T.PlaneGeometry(0.2, 1, 20, 1), q = e.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) > 0 ? up(q, i) : 0.008); if (f < 0) { e.rotateY(PI); for (let i = 0; i < q.count; i++) if (q.getY(i) > 0.0081) q.setY(i, up(q, i)); } e.computeVertexNormals(); add(show(e, ART.leaves), ["inked", 0], V(s * 0.1, 0, f * 0.14), o); }
      add(show(new T.PlaneGeometry(0.28, high(1) - 0.008), ART.leaves), ["inked", 0], V(s * 0.2, (high(1) + 0.008) / 2, 0), o).rotation.y = s * PI / 2; for (let k = 0; k < 26; k++) rnd(); // As many throws of the dice as ever, so that nothing else in the hall moves.
    } return o; }
  const parcel = (g: To, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) => { const o = group(V(x, y + h / 2, z), ry, g); box(o, 0, 0, 0, w, h, d, kraft); box(o, 0, 0, 0, 0.007, h + 0.006, d + 0.006, string); box(o, 0, 0, 0, w + 0.006, h + 0.006, 0.007, string); box(o, w * 0.22, h / 2 + 0.001, d * 0.2, w * 0.36, 0.002, d * 0.3, paper); };
  /** Everything that was made, put into its parts. `root` turns it to its place; `from`: only what hangs on that. */
  function finish(K: Kit, root = ROOT, from: To = scene) {
    from.updateMatrixWorld(true); const r = dice(seed + 1), f = (s: Stuff, more: Finish = {}): Finish => ({ seed: r(), extra: [s[1] ?? 0, s[2] ?? 0], ...more });
    from.traverse((o) => {
      const s = o.userData.s as Stuff | undefined; if (!s) return; const m = root.clone().multiply(o.matrixWorld), part = K[s[0]];
      if (o instanceof T.Mesh) { part.bring(o.geometry, m, f(s)); o.geometry.dispose(); return; }
      const [w, h, d] = o.userData.size as number[], least = Math.min(w, h, d), grain = (h > w && h > d ? 1 : d > w ? 2 : 0) as 0 | 1 | 2; if (least < 0.022) block(part, m, w, h, d, f(s, { grain })); else part.box(0, 0, 0, w, h, d, m, f(s, { grain, bevel: Math.min(0.004, least * 0.12) }));
    });
    if (from === scene) for (const { s, m } of small) block(K[s[0]], root.clone().multiply(m), 1, 1, 1, f(s));
  }
  return { scene, rnd, rr, pick, add, group, box, lathe, rod, tube, frame, at, place, sect, arch, voussoirs, quoins, wainscot, sign, cube, rot, mv, book, row, pile, open, parcel, finish };
}
const FACES: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/** A box with sharp edges, for what is small. */
function block(part: Part, m: T.Matrix4, w: number, h: number, d: number, f: Finish) {
  const H = [w / 2, h / 2, d / 2]; for (const n of FACES) { const k = n.findIndex(Boolean), [p, q] = [0, 1, 2].filter((e) => e !== k); part.poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const v = [0, 0, 0]; v[k] = n[k] * H[k]; v[p] = a * H[p]; v[q] = b * H[q]; return v as [number, number, number]; }), n, m, f); }
}
