// The machine room of the lift: a hall of glazed tiles from the first years of electric power, with the great wheel that carries the
// ropes, its motor and its brake, a governor, a switchboard of marble, the driver's stand with a ship's telegraph, the whole shaft at
// 1 : 200, and a window on the real one. Pure geometry: what stands still is one set of parts, and each thing that moves is a set of
// its own, in its own frame. engine.ts moves them. The measures are in liftplan.ts, the surfaces in engineshade.ts.

import * as T from "three";
import { brass, copper, D, dark, ENGRAVED, glow, iron, joiner, Labels, oak, pale, PI, show, std, steel, V, type Label, type Look, type Stuff } from "./joiner.ts";
import { RIG, STAND, tangent, WORKS as M, WORKS_GLOBES } from "./liftplan.ts";
import { kit, type Kit } from "./shell.ts";

/** Something that moves: its parts in its own frame, and where that frame is when nothing has happened yet. */
export interface Moving { name: string; kit: Kit; at: T.Matrix4 }
/** Where the pictures lie on this room's own sheet: the long scale, the face of the telegraph, and the four dials. */
export const PICTURES = { scale: [0, 0, 1024, 2048], dial: [1028, 0, 1024, 1024], meters: [0, 1, 2, 3].map((k) => [2056 + (k % 2) * 516, Math.floor(k / 2) * 516, 512, 512]) } as const;
/** The dials of the switchboard: what they say, and up to how much. */
export const METERS = [["AMPERES", "MOTOR", 400], ["VOLTS", "MAINS", 600], ["METRES A SECOND", "SPEED", 10], ["TONS", "ON THE ROPES", 8]] as const;
/** The grooves of the wheel, one for each of the four ropes. */
const GROOVES = [-0.105, -0.035, 0.035, 0.105];
/** How high the cables go in the shaft, and where the counterweight hangs on them when the car is at the lowest floor. */
export const HEAD = 5.86, HANGS = 2.9;
/** The platform of the driver's stand is as high as this. */
const STEP = 0.05;
/** The governor: how long its arms and links are, and where they hang. */
export const BALLS = { top: 2.0, arm: 0.588, link: 0.393, on: 0.55, a: 0.04, b: 0.061 };

const I = new T.Matrix4(), HIGH = M.high, R0 = M.r0, R1 = M.r1, AX = M.wheel.y, RW = M.wheel.R, X0 = M.x, Z0 = M.z;
const crimson = std("#8e1518", 0.24), crimson2 = std("#8e1518", 0.24, { sheet: true }), navy = std("#14284f", 0.3), black = std("#15171a", 0.32), gold = std("#d9ab4c", 0.3, { metalness: 1 }), bright = std("#c3c8cc", 0.16, { metalness: 1 }), wire = std("#5b5f63", 0.45, { metalness: 1 });
const cobalt: Stuff = ["cobalt"], ivory: Stuff = ["ivory"], vault: Stuff = ["vault"], band: Stuff = ["band"], quarry: Stuff = ["quarry"], chequer: Stuff = ["chequer"], marble: Stuff = ["veined"], glass: Stuff = ["pipe"], opal: Stuff = ["opal"];
/** Plates of enamelled iron. */
const PLATE: Look = { ground: "#14284f", ink: "#f0e6cc", size: 0.6, line: false, style: 3 };

export function assemble(): { still: Kit; moving: Moving[]; labels: Label[] } {
  const labels = new Labels(1040, 1028), J = joiner(29, labels), { scene, add, group, box, lathe, rod, tube, frame, at, sect, arch, sign } = J, still = kit(), moving: Moving[] = [];
  const W = (t: number, r: number, y = 0) => at(90 + t, r, y), rig = group(V(RIG.x, 0, RIG.z), RIG.turn);
  /** A set of parts that moves. `make` builds it round its own origin. */
  const mover = (name: string, at_: T.Matrix4, make: (g: T.Group) => void) => { const g = new T.Group(), own = kit(); make(g); J.finish(own, I, g); moving.push({ name, kit: own, at: at_ }); };
  const on = (g: T.Object3D, x: number, y: number, z: number, rx = 0) => { g.updateWorldMatrix(true, false); return g.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(x, y, z)).multiply(new T.Matrix4().makeRotationX(rx)); };
  /** Something turned round an axle that lies along z. */
  const face = (p: number[][], n = 96) => new T.LatheGeometry(p.map(([a, b]) => new T.Vector2(a, b)), n).rotateX(PI / 2), drum = (r: number, l: number, n = 40) => new T.CylinderGeometry(r, r, l, n).rotateX(PI / 2);
  const inMetres = (g: T.BufferGeometry) => { const p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(n.getY(i)) > 0.7) u.setXY(i, p.getX(i), p.getZ(i)); else u.setXY(i, p.getX(i) + p.getZ(i), p.getY(i)); return g; };
  const rivet = (r: number) => new T.SphereGeometry(r, 7, 5), ring = (r: number, w: number, n = 48, k = 6) => new T.TorusGeometry(r, w, k, n);

  // ---- The floor, with the pit of the wheel. ----
  {
    const s = new T.Shape(), edge: [number, number][] = [], t = (v: number) => v / D; for (let k = 0; k <= 40; k++) { const a = t(Math.asin(4.55 / 13.2)) + ((t(Math.acos(1.55 / 13.2)) - t(Math.asin(4.55 / 13.2))) * k) / 40, p = W(a, 13.2); edge.push([p.x, -p.z]); }
    for (let k = 40; k >= 0; k--) { const a = t(Math.asin(4.55 / 8.4)) + ((t(Math.acos(1.55 / 8.4)) - t(Math.asin(4.55 / 8.4))) * k) / 40, p = W(a, 8.4); edge.push([p.x, -p.z]); }
    edge.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
    const h = new T.Path(); [[-1.62, -0.36], [1.62, -0.36], [1.62, 0.36], [-1.62, 0.36]].forEach(([x, z], i) => { const p = V(x, 0, z).applyMatrix4(rig.matrixWorld); if (i) h.lineTo(p.x, -p.z); else h.moveTo(p.x, -p.z); }); h.closePath(); s.holes.push(h); add(new T.ShapeGeometry(s, 40).rotateX(-PI / 2), quarry);
    for (const z of [-0.36, 0.36]) box(rig, 0, -0.35, z, 3.3, 0.7, 0.05, black); for (const x of [-1.62, 1.62]) box(rig, x, -0.35, 0, 0.05, 0.7, 0.72, black); box(rig, 0, -0.7, 0, 3.3, 0.04, 0.8, black);
    // Iron plates round the machine, edged with brass.
    const plate = (x: number, z: number, w: number, d: number) => add(inMetres(new T.BoxGeometry(w, 0.014, d)), chequer, V(x, 0.007, z), rig); plate(0, 0.66, 4.5, 0.6); plate(0, -1.08, 3.3, 1.44); plate(-1.95, 0, 0.62, 0.72); plate(1.95, 0, 0.62, 0.72); box(rig, 0, 0.01, 0.965, 4.54, 0.02, 0.03, brass);
  }

  // ---- The walls: cobalt below, a painted band, ivory above. ----
  const facet = (k: number) => { const R = R1 / Math.cos(7.5 * D); return frame(k === 1 ? V(X0, 0, 12.293) : W(k * 15 - 7.5, R), W(k * 15 + 7.5, R)); };
  function tiled(g: T.Group, holes: T.Path[] = [], spans?: [number, number][]) {
    const w = g.userData.w as number, s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, HIGH + 0.4); s.lineTo(-w / 2, HIGH + 0.4); s.closePath(); s.holes.push(...holes); add(new T.ShapeGeometry(s, 24), ivory, V(0, 0, 0), g);
    for (const [a, b] of spans ?? [[-w / 2, w / 2]]) { const c = (a + b) / 2, l = b - a; add(inMetres(new T.BoxGeometry(l, 1.4, 0.02)), cobalt, V(c, 0.7, 0.01), g); const o = new T.PlaneGeometry(l, 0.16), u = o.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * l + a); add(o, band, V(c, 1.48, 0.024), g); box(g, c, 1.575, 0.02, l, 0.03, 0.05, navy); box(g, c, 0.09, 0.025, l, 0.18, 0.05, black); }
  }
  const F = [0, 1, 2, 3, 4, 5].map((k) => (k ? facet(k) : scene)) as T.Group[], END = frame(V(-13.1, 0, Z0), V(-8.3, 0, Z0)), EAST = frame(V(X0, 0, 7.15), V(X0, 0, 12.3)), X = (z: number) => z - 9.725, N = M.window;
  const DW = M.door.w, SP = M.door.spring;
  for (const k of [1, 3, 4, 5]) tiled(F[k]); tiled(END); tiled(frame(W(82.4, R1 / Math.cos(7.5 * D)), V(-13.09, 0, Z0 - 0.02))); { const w = F[2].userData.w as number; tiled(F[2], [arch(DW + 0.02, 0.001, SP, T.Path)], [[-w / 2, -0.62], [0.62, w / 2]]); }
  { const g = F[2], p = navy, half = DW / 2;      // the door-case, and the lining of the wall
    for (const s of [-1, 1]) { box(g, s * 0.555, 0.8, 0.03, 0.13, 1.6, 0.1, p); box(g, s * (half + 0.012), SP / 2, -0.15, 0.024, SP, 0.34, p); } add(new T.TorusGeometry(0.555, 0.062, 10, 40, PI), p, V(0, SP, 0.03), g).scale.z = 0.8;
    const l = new T.Shape(); l.absarc(0, 0, half + 0.024, 0, PI, false); l.absarc(0, 0, half, PI, 0, true); l.closePath(); add(new T.ExtrudeGeometry(l, { depth: 0.34, bevelEnabled: false, curveSegments: 24 }), p, V(0, SP, -0.32), g); box(g, 0, 0.004, -0.15, DW, 0.012, 0.34, brass);
    // What the door shuts against, so that no light comes past it.
    for (const s of [-1, 1]) box(g, s * (half - 0.013), SP / 2, -0.11, 0.03, SP, 0.03, p); { const c = new T.Shape(); c.absarc(0, 0, half + 0.002, 0, PI, false); c.absarc(0, 0, half - 0.028, PI, 0, true); c.closePath(); add(new T.ExtrudeGeometry(c, { depth: 0.03, bevelEnabled: false, curveSegments: 24 }), p, V(0, SP, -0.125), g); } sign(g, "SORTING HALL", 0, 2.42, 0.03, 0.95, 0.17, PLATE, { size: 0.52, line: true }); }
  { // The drum of the Rotunda, on the inner side.
    const a = Math.asin(4.56 / R0), b = Math.acos(1.58 / R0), curved = (r: number, y0: number, y1: number, m: Stuff, whole = false) => { const g = new T.CylinderGeometry(r, r, y1 - y0, 60, 1, true, -b, b - a), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (b - a) * r, whole ? u.getY(i) : y0 + u.getY(i) * (y1 - y0)); add(g, m, V(0, (y0 + y1) / 2, 0)); };
    curved(R0, 0, HIGH + 0.4, ivory); curved(R0 + 0.02, 0, 1.4, cobalt); curved(R0 + 0.024, 1.4, 1.56, band, true); sect(R0, R0 + 0.05, 90 + a / D, 90 + b / D, 1.56, 1.59, navy); sect(R0, R0 + 0.05, 90 + a / D, 90 + b / D, 0, 0.18, black);
  }
  // ---- The window on the shaft: riveted iron. ----
  {
    const g = EAST, w = g.userData.w as number, p = new T.Path(); p.moveTo(X(N.from), N.low); p.lineTo(X(N.to), N.low); p.lineTo(X(N.to), N.high); p.lineTo(X(N.from), N.high); p.closePath(); tiled(g, [p], [[-w / 2, X(8.98)], [X(12.12), w / 2]]);
    const bar = (z: number, wide = 0.09, d = 0.1, y0 = 0, y1 = HIGH) => box(g, X(z), (y0 + y1) / 2, 0.02, wide, y1 - y0, d, navy); bar(9.02, 0.13, 0.14); bar(N.part, 0.13, 0.14); bar(12.08, 0.13, 0.14); for (const y of [5.02, 0.06]) box(g, X(10.55), y, 0.02, 3.2, y < 1 ? 0.12 : 0.16, 0.16, navy); for (const z of [10.55, 11.3]) bar(z, 0.045, 0.06, 0.5, 5);
    for (const z of [N.from - 0.01, N.to + 0.01]) box(g, X(z), 2.56, -0.08, 0.03, 4.9, 0.16, navy); for (const y of [N.low - 0.01, N.high + 0.01]) box(g, X(10.55), y, -0.08, 3.0, 0.03, 0.16, navy);
    for (const y of [0.5, 1.55, 2.6, 3.65]) { box(g, X(10.95), y, 0.02, 2.26, 0.05, 0.07, navy); if (y < 3.6) box(g, X(9.42), y, 0.02, 0.8, 0.05, 0.07, navy); } box(g, X(10.95), 0.3, 0, 2.2, 0.4, 0.02, navy); box(g, X(9.42), 0.3, 0, 0.7, 0.4, 0.02, navy);
    for (let z = 9.02; z < 12.1; z += 0.153) for (const y of [0.06, 5.02]) add(rivet(0.016), gold, V(X(z), y, 0.105), g); for (const z of [9.02, 9.82, 12.08]) for (let y = 0.3; y < 4.95; y += 0.22) add(rivet(0.014), gold, V(X(z), y, 0.092), g);
    add(new T.PlaneGeometry(2.2, 4.5), glass, V(X(10.95), 2.75, 0), g); add(new T.PlaneGeometry(0.72, 3.1), glass, V(X(9.42), 2.05, 0), g); sign(g, "CAR", X(10.95), 5.02, 0.112, 0.4, 0.1, PLATE); sign(g, "COUNTERWEIGHT", X(9.42), 0.3, 0.022, 0.6, 0.09, PLATE);
  }

  // ---- The ceiling: shallow vaults of white tile between iron girders. ----
  const low = (a: number) => Math.min(13.2, Math.max(8.45, 4.56 / Math.sin(a * D), 1.58 / Math.cos(a * D)));
  for (let k = 2; k < 11; k++) {
    const a = 3 + k * 7.5, n = 16, pos: number[] = [], uv: number[] = [], idx: number[] = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) { const f = i / n, g = a + f * 7.5, r = low(g) + ((13.2 - low(g)) * j) / 4, p = W(g, r, HIGH + 0.02 + 0.3 * Math.sin(f * PI)); pos.push(p.x, p.y, p.z); uv.push(f * 1.6 + k * 0.3, r); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const p = i * 5 + j; idx.push(p, p + 1, p + 5, p + 1, p + 6, p + 5); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, vault);
    const from = low(a) - 0.05, l = R1 - from + 0.08, c = from + l / 2; if (from > 12.9) continue; const o = group(V(0, 0, 0), -(90 + a) * D); box(o, c, HIGH - 0.02, 0, l, 0.03, 0.2, navy); box(o, c, HIGH - 0.16, 0, l, 0.27, 0.03, navy); box(o, c, HIGH - 0.3, 0, l, 0.035, 0.2, navy); for (let r = from + 0.2; r < R1; r += 0.2) for (const s of [-1, 1]) add(rivet(0.014), navy, V(r, HIGH - 0.32, s * 0.07), o);
    if (k > 2 && k !== 5 && k !== 6) { const x = R1 - 0.02, s = new T.Shape(); s.moveTo(x, HIGH - 0.32); s.lineTo(x - 0.95, HIGH - 0.32); s.quadraticCurveTo(x - 0.16, HIGH - 0.42, x - 0.06, HIGH - 1.35); s.lineTo(x, HIGH - 1.35); s.closePath(); for (const [cx, cy, r] of [[x - 0.2, HIGH - 0.53, 0.13], [x - 0.12, HIGH - 0.82, 0.075], [x - 0.47, HIGH - 0.41, 0.055]]) { const h = new T.Path(); h.absarc(cx, cy, r, 0, 2 * PI, false); s.holes.push(h); } add(new T.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }), navy, V(0, 0, -0.02), o); add(ring(0.13, 0.014, 32, 8), gold, V(x - 0.2, HIGH - 0.53, 0.03), o); }
  }

  // ---- The great wheel, with the shaft of the motor on it. ----
  mover("wheel", on(rig, 0, AX, 0), (G) => {
    const p = [[1.44, -0.19], [RW, -0.19], [RW + 0.02, -0.17], [RW + 0.02, -0.14]]; for (const z of GROOVES) p.push([RW, z - 0.03], [RW - 0.05, z - 0.012], [RW - 0.055, z], [RW - 0.05, z + 0.012], [RW, z + 0.03]); p.push([RW + 0.02, 0.14], [RW + 0.02, 0.17], [RW, 0.19], [1.44, 0.19], [1.42, 0.15], [1.42, -0.15], [1.44, -0.19]); add(face(p, 144), crimson2, V(0, 0, 0), G);
    for (const s of [-1, 1]) { for (const r of [1.47, 1.66]) add(ring(r, 0.006, 144, 5), gold, V(0, 0, s * 0.191), G); { const g = new T.RingGeometry(1.52, 1.61, 144), q = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < q.count; i++) u.setXY(i, Math.floor(i % 145) * 0.068, Math.hypot(q.getX(i), q.getY(i))); add(g, ["polished"], V(0, 0, s * 0.193), G).rotation.y = s < 0 ? PI : 0; } for (let k = 0; k < 32; k++) { const a = (k / 32) * 2 * PI; add(drum(0.014, 0.02, 6), brass, V(Math.cos(a) * 1.69, Math.sin(a) * 1.69, s * 0.195), G); } }
    add(face([[0, -0.3], [0.17, -0.3], [0.19, -0.27], [0.2, -0.2], [0.33, -0.17], [0.36, -0.13], [0.36, 0.13], [0.33, 0.17], [0.2, 0.2], [0.19, 0.27], [0.17, 0.3], [0, 0.3]], 56), crimson2, V(0, 0, 0), G);
    for (const s of [-1, 1]) { for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * 2 * PI; add(drum(0.022, 0.05, 6), brass, V(Math.cos(a) * 0.265, Math.sin(a) * 0.265, s * 0.185), G); } add(ring(0.335, 0.007, 64), gold, V(0, 0, s * 0.165), G); add(ring(0.19, 0.012, 48, 8), gold, V(0, 0, s * 0.25), G); }
    for (let k = 0; k < 8; k++) {        // eight curved spokes
      const pts: T.Vector3[] = [], a0 = (k / 8) * 2 * PI; for (let i = 0; i <= 12; i++) { const u = i / 12, a = a0 + 0.085 * Math.sin(u * 2 * PI) * (1 - u * 0.35), r = 0.3 + u * 1.17; pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); } const c = new T.CatmullRomCurve3(pts), n = 32, m = 12, pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (let i = 0; i <= n; i++) { const u = i / n, o = c.getPointAt(u), t = c.getTangentAt(u), w = 0.085 - 0.03 * u + 0.24 * Math.max(0, u - 0.88) + 0.28 * Math.max(0, 0.12 - u); for (let j = 0; j < m; j++) { const q = (j / m) * 2 * PI; pos.push(o.x - t.y * Math.cos(q) * w, o.y + t.x * Math.cos(q) * w, Math.sin(q) * 0.055); uv.push(u, j / m); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m); idx.push(a, a + m, b, b, a + m, b + m); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, crimson2, V(0, 0, 0), G); for (const s of [-1, 1]) add(new T.TubeGeometry(c, 28, 0.0055, 5), gold, V(0, 0, s * 0.056), G);
    }
    add(drum(0.095, 2.3), bright, V(0, 0, -0.42), G); add(face([[0, 0], [0.12, 0], [0.13, 0.02], [0.1, 0.05], [0, 0.06]], 32), std("#c89640", 0.27, { metalness: 1 }), V(0, 0, 0.73), G); for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * PI; add(drum(0.012, 0.02, 6), bright, V(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.782), G); }
    // The armature of the motor, and what takes the current to it.
    add(drum(0.4, 0.5, 48), std("#7c3f22", 0.4, { metalness: 1 }), V(0, 0, -1.2), G); for (let k = 0; k < 40; k++) { const a = (k / 40) * 2 * PI, o = box(G, Math.cos(a) * 0.402, Math.sin(a) * 0.402, -1.2, 0.012, 0.012, 0.5, copper); o.rotation.z = a; } for (const e of [-0.2, 0, 0.2]) add(ring(0.408, 0.008), brass, V(0, 0, e - 1.2), G);
    add(drum(0.2, 0.2, 48), copper, V(0, 0, -0.8), G); for (let k = 0; k < 36; k++) { const a = (k / 36) * 2 * PI, o = box(G, Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.8, 0.005, 0.005, 0.2, black); o.rotation.z = a; }
  });
  for (const z of [0.52, -0.52]) {      // its bearings, and the oil in them
    const s = new T.Shape(); s.moveTo(-0.62, 0.1); s.lineTo(0.62, 0.1); s.quadraticCurveTo(0.24, 0.55, 0.2, AX - 0.12); s.lineTo(-0.2, AX - 0.12); s.quadraticCurveTo(-0.24, 0.55, -0.62, 0.1); const h = new T.Path(); h.moveTo(-0.32, 0.24); h.lineTo(0.32, 0.24); h.quadraticCurveTo(0.12, 0.55, 0.08, 1.02); h.lineTo(-0.08, 1.02); h.quadraticCurveTo(-0.12, 0.55, -0.32, 0.24); s.holes.push(h);
    add(new T.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 14 }), navy, V(0, 0, z - 0.065), rig); box(rig, 0, 0.055, z, 1.5, 0.11, 0.3, black); for (const x of [-0.66, 0.66]) add(new T.CylinderGeometry(0.026, 0.026, 0.05, 6), brass, V(x, 0.13, z), rig); box(rig, 0, AX - 0.05, z, 0.44, 0.16, 0.22, navy); add(drum(0.17, 0.2), brass, V(0, AX, z), rig); for (const x of [-0.17, 0.17]) { rod(V(x, AX, z), V(x, AX + 0.19, z), 0.016, bright, rig); add(new T.CylinderGeometry(0.026, 0.026, 0.03, 6), brass, V(x, AX + 0.16, z), rig); }
    lathe([[0, 0.16], [0.012, 0.16], [0.012, 0.21], [0.034, 0.215], [0.034, 0.225]], brass, V(0, AX, z), rig, 20); add(new T.CylinderGeometry(0.032, 0.032, 0.09, 20), glass, V(0, AX + 0.27, z), rig); add(new T.CylinderGeometry(0.029, 0.029, 0.055, 20), std("#c98a1e", 0.15), V(0, AX + 0.254, z), rig); lathe([[0.036, 0], [0.036, 0.012], [0.01, 0.03], [0.01, 0.045], [0, 0.05]], brass, V(0, AX + 0.315, z), rig, 20);
  }
  { // The motor, as they were built in the 1880s: an armature between the feet of two tall coils.
    const g = group(V(0, 0, -1.2), 0, rig), wound = std("#7d2620", 0.45); box(g, 0, 0.1, 0, 1.75, 0.2, 0.9, black);
    for (const s of [-1, 1]) {
      const f = new T.Shape(); f.moveTo(s * 0.06, AX + 0.62); f.lineTo(s * 0.72, AX + 0.62); f.lineTo(s * 0.72, AX - 0.62); f.lineTo(s * 0.12, AX - 0.62); f.absarc(0, AX, 0.445, s < 0 ? -PI + 1.45 : -1.45, s < 0 ? -PI - 1.35 : 1.4, s < 0); f.closePath(); add(new T.ExtrudeGeometry(f, { depth: 0.52, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 24 }), navy, V(0, 0, -0.26), g); box(g, s * 0.45, (0.2 + AX - 0.62) / 2, 0, 0.42, AX - 0.8, 0.44, black);
      const x = s * 0.4, y = AX + 0.63; add(new T.CylinderGeometry(0.235, 0.235, 1.2, 40), std("#6e1d1a", 0.5), V(x, y + 0.63, 0), g); for (let k = 0; k < 44; k++) add(ring(0.236, 0.0115, 36, 5).rotateX(PI / 2), k % 11 === 5 ? gold : wound, V(x, y + 0.055 + k * 0.0268, 0), g); for (const e of [0.02, 1.25]) lathe([[0, -0.02], [0.29, -0.02], [0.3, 0], [0.29, 0.02], [0, 0.02]], brass, V(x, y + e, 0), g, 48);
      box(g, s * 0.24, AX + 0.02, 0.4, 0.1, 0.05, 0.14, brass); tube([V(s * 0.29, AX, 0.4), V(s * 0.5, AX - 0.1, 0.5), V(s * 0.62, 0.6, 0.5), V(s * 0.66, 0.2, 0.46)], 0.016, copper, g);
    }
    box(g, 0, AX + 2.05, 0, 1.44, 0.3, 0.56, navy); box(g, 0, AX + 2.05, 0.285, 1.3, 0.2, 0.01, navy); sign(g, "No. 1 · MCMI", 0, AX + 2.05, 0.292, 0.8, 0.13, ENGRAVED); for (const x of [-0.6, 0.6]) add(new T.SphereGeometry(0.045, 16, 12), brass, V(x, AX + 2.24, 0), g);
  }

  // ---- The ropes, each in one piece: down the shaft, under one small wheel, round the great one, under the other, and up again. ----
  mover("ropes", rig.matrixWorld.clone(), (G) => {
    const [A, B] = [tangent(0), tangent(1)], r1 = M.sheave, R = M.wheel.rope, turn = (v: number) => ((v % (2 * PI)) + 2 * PI) % (2 * PI), path: [number, number][] = [[A.at[0] + r1, HEAD]], arc = (c: readonly number[], r: number, a: number, b: number) => { const n = Math.ceil(Math.abs(b - a) / 0.07); for (let k = 0; k <= n; k++) { const v = a + ((b - a) * k) / n; path.push([c[0] + r * Math.cos(v), c[1] + r * Math.sin(v)]); } };
    const up = Math.atan2(A.from[1] - AX, A.from[0]), down = Math.atan2(B.from[1] - AX, B.from[0]); arc(A.at, r1, 2 * PI, turn(A.turn)); arc([0, AX], R, up, turn(down)); arc(B.at, r1, turn(B.turn), 2 * PI); path.push([B.at[0] + r1, HEAD]);
    const n = path.length, m = 6, along = [0]; for (let k = 1; k < n; k++) along.push(along[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
    for (const z of GROOVES) { const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []; path.forEach(([x, y], k) => { const a = path[Math.max(0, k - 1)], b = path[Math.min(n - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; for (let j = 0; j <= m; j++) { const q = (j / m) * 2 * PI, c = Math.cos(q), s = Math.sin(q); pos.push(x + u[0] * c * 0.013, y + u[1] * c * 0.013, z + s * 0.013); nor.push(u[0] * c, u[1] * c, s); uv.push(along[k] + z * 7, j / m); } });
      for (let k = 0; k + 1 < n; k++) for (let j = 0; j < m; j++) { const a = k * (m + 1) + j; idx.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); add(g, ["rope"], V(0, 0, 0), G); }
  });
  M.sheaves.forEach(([off, y], k) => {
    const c = RIG.reach - off; mover(`sheave${k}`, on(rig, c, y, 0), (G) => { const p = [[0.3, -0.17], [0.44, -0.17], [0.44, -0.14]]; for (const z of GROOVES) p.push([0.42, z - 0.03], [0.39, z], [0.42, z + 0.03]); p.push([0.44, 0.14], [0.44, 0.17], [0.3, 0.17], [0.3, -0.17]); add(face(p, 56), crimson2, V(0, 0, 0), G); add(drum(0.09, 0.42, 24), brass, V(0, 0, 0), G); for (let i = 0; i < 6; i++) { const o = box(G, 0, 0, 0, 0.06, 0.62, 0.07, crimson); o.rotation.z = (i / 6) * PI; } });
    for (const z of [-0.25, 0.25]) box(rig, c - 0.02, y, z, 0.24, 0.16, 0.05, navy);
  });
  for (const z of [-0.27, 0.27]) { box(rig, RIG.reach - 0.12, 3.9, z, 0.18, 2.25, 0.05, navy); for (let y = 2.9; y < 5; y += 0.17) add(rivet(0.013), gold, V(RIG.reach - 0.12, y, z + Math.sign(z) * 0.028), rig); } box(rig, RIG.reach - 0.12, 2.8, 0, 0.2, 0.09, 0.62, navy);
  // The counterweight, as it hangs when the car is at the lowest floor. Then only does it come up as far as the window.
  mover("weight", new T.Matrix4().makeTranslation(M.weight.x, 0, M.weight.z), (G) => { const slab = std("#3a3d42", 0.4); for (let k = 0; k < 11; k++) box(G, 0, 1.0 + k * 0.17, 0, 0.16, 0.155, 0.54, k % 2 ? iron : slab); for (const z of [-0.3, 0.3]) box(G, 0, 1.9, z, 0.12, 2.1, 0.05, crimson); for (const y of [0.88, 2.9]) box(G, 0, y, 0, 0.16, 0.1, 0.66, crimson); });
  // Its cables, from the head of the shaft down to it, or to where the shaft is lost in the dark. Their lower ends follow it: see engine.ts.
  mover("hoist", new T.Matrix4().makeTranslation(M.weight.x + 0.03, 0, M.weight.z), (G) => { for (const z of GROOVES) { const g = new T.CylinderGeometry(0.013, 0.013, 1, 6, 1, true).translate(0, 0.5, z), p = g.attributes.position, u = g.attributes.uv; for (let k = 0; k < p.count; k++) { const y = p.getY(k) > 0.5 ? HEAD : HANGS; u.setXY(k, -y, u.getX(k)); p.setY(k, y); } add(g, ["rope"], V(0, 0, 0), G); } });

  // ---- The brake: a shoe of poplar on the rim, and the weights that hold it there. ----
  { const x = -(RW + 0.26), y = 0.1, LOAD = 0.4; box(rig, x, 0.08, 0, 0.5, 0.16, 0.5, black);
    mover("shoe", on(rig, x, y, 0), (G) => { const o = new T.Shape(); o.absarc(0, AX, RW + 0.16, PI - 0.33, PI + 0.33, false); o.absarc(0, AX, RW + 0.03, PI + 0.33, PI - 0.33, true); o.closePath(); add(new T.ExtrudeGeometry(o, { depth: 0.26, bevelEnabled: false, curveSegments: 16 }), pale, V(-x, -y, -0.13), G); box(G, 0, 1.45 - y, 0, 0.13, 2.3, 0.2, navy); for (const z of [-0.12, 0.12]) rod(V(0, 1.2 - y, z), V(-LOAD, 1.2 - y, z), 0.018, bright, G); });
    mover("load", on(rig, x - LOAD, 0, 0), (G) => { rod(V(0, 0.4, 0), V(0, 1.24, 0), 0.03, bright, G); for (let k = 0; k < 4; k++) add(new T.CylinderGeometry(0.17, 0.17, 0.085, 32), k % 2 ? black : iron, V(0, 0.62 + k * 0.09, 0), G); }); add(new T.CylinderGeometry(0.12, 0.13, 0.46, 32), brass, V(x - LOAD, 0.24, 0), rig); }

  // ---- A railing of polished steel round it. ----
  { const Q = M.rail, p = [[Q.motor, -2.56], [Q.motor, -1.5], [Q.motor, Q.back], [Q.from, Q.back], [Q.from, Q.end], [Q.bend, Q.out], [0.55, Q.out], [Q.to, Q.out], [Q.to, 0.1], [Q.to, -0.75]]; for (const [x, z] of p) lathe([[0, 0], [0.055, 0], [0.055, 0.02], [0.022, 0.05], [0.02, 0.45], [0.03, 0.47], [0.02, 0.5], [0.018, 0.9], [0.03, 0.92], [0.04, 0.96], [0.03, 1.0], [0, 1.01]], brass, V(x, 0, z), rig, 20); for (let i = 0; i + 1 < p.length; i++) for (const y of [0.5, 0.96]) rod(V(p[i][0], y, p[i][1]), V(p[i + 1][0], y, p[i + 1][1]), 0.016, bright, rig); }

  // ---- The governor: the faster the lift, the farther out its balls. ----
  { const g = group(W(M.governor.t, M.governor.r)), B = BALLS; lathe([[0, 0], [0.3, 0], [0.3, 0.05], [0.24, 0.09], [0.13, 0.16], [0.1, 0.5], [0.12, 0.86], [0.17, 0.92], [0.17, 0.97], [0, 0.98]], navy, V(0, 0, 0), g, 40); add(ring(0.172, 0.008, 40).rotateX(PI / 2), gold, V(0, 0.945, 0), g); rod(V(0, 0.95, 0), V(0, 2.05, 0), 0.022, bright, g); add(new T.CylinderGeometry(0.1, 0.1, 0.05, 32), brass, V(0, 1.05, 0), g); lathe([[0, 0], [0.05, 0], [0.05, 0.05], [0.02, 0.08], [0.03, 0.12], [0, 0.15]], brass, V(0, 2.0, 0), g, 24);
    add(ring(0.17, 0.02, 40, 10), crimson, V(0, 0.7, 0.16), g); for (const s of [-1, 1]) rod(V(s * 0.17, 0.7, 0.16), V(s * 0.17, HIGH, 0.16), 0.006, wire, g, 6);
    const base = on(g, 0, 0, 0); for (const k of [0, 1]) { mover(`arm${k}`, base, (G) => { rod(V(0, 0, 0), V(0, -B.arm, 0), 0.012, bright, G); add(new T.SphereGeometry(0.088, 32, 24), brass, V(0, -B.arm, 0), G); add(new T.SphereGeometry(0.02, 12, 8), brass, V(0, 0, 0), G); }); mover(`link${k}`, base, (G) => { rod(V(0, 0, 0), V(0, B.link, 0), 0.009, bright, G); }); } mover("sleeve", base, (G) => { add(new T.CylinderGeometry(0.05, 0.05, 0.12, 24), brass, V(0, -0.02, 0), G); box(G, 0, 0, 0, 0.14, 0.03, 0.03, brass); }); }

  // ---- The driver's stand: a ship's telegraph with the floors on it, and a lever. ----
  { const g = group(V(STAND.x, 0, STAND.z), STAND.turn), y0 = STEP; add(inMetres(new T.CylinderGeometry(0.78, 0.79, y0, 64)), chequer, V(0, y0 / 2, 0.32), g); add(ring(0.785, 0.014, 80, 8).rotateX(PI / 2), brass, V(0, y0 - 0.004, 0.32), g);
    lathe([[0, y0], [0.2, y0], [0.2, y0 + 0.03], [0.13, y0 + 0.07], [0.07, 0.24], [0.06, 0.8], [0.075, 0.98], [0.1, 1.02], [0.1, 1.06], [0, 1.07]], brass, V(0, 0, -0.12), g, 40); const h = group(V(0, 1.3, -0.12), 0, g); h.rotation.x = -0.35; h.updateMatrixWorld(true);
    add(face([[0, -0.1], [0.25, -0.1], [0.27, -0.08], [0.27, 0.08], [0.255, 0.1], [0.235, 0.1], [0.235, 0.085]], 64), std("#c89640", 0.27, { metalness: 1 }), V(0, 0, 0), h); add(show(new T.CircleGeometry(0.236, 64), PICTURES.dial), ["inked", 3], V(0, 0, 0.088), h); add(drum(0.03, 0.03, 24), brass, V(0, 0, 0.1), h);
    mover("hand", on(h, 0, 0, 0.1), (G) => { box(G, 0, 0.07, 0, 0.012, 0.18, 0.006, crimson); const s = new T.Shape(); s.moveTo(-0.018, 0.15); s.lineTo(0.018, 0.15); s.lineTo(0, 0.2); s.closePath(); add(new T.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false }), crimson, V(0, 0, -0.0025), G); });
    mover("order", on(h, 0, 0, 0), (G) => { add(drum(0.05, 0.04, 24), brass, V(0, 0, -0.12), G); rod(V(0, 0, -0.12), V(0, 0.33, -0.12), 0.016, bright, G); rod(V(0, 0.33, -0.12), V(0, 0.33, 0.03), 0.014, bright, G); lathe([[0, 0], [0.022, 0.006], [0.028, 0.05], [0.019, 0.11], [0, 0.116]], dark, V(0, 0, 0), group(V(0, 0.33, 0.02), 0, G), 20).rotation.x = PI / 2; });
    { const l = group(V(0.46, y0, -0.1), 0, g); box(l, 0, 0.09, 0, 0.16, 0.18, 0.44, navy); for (const s of [-1, 1]) add(new T.TorusGeometry(0.2, 0.012, 8, 32, PI).rotateY(PI / 2), brass, V(s * 0.05, 0.18, 0), l); mover("lever", on(l, 0, 0.12, 0), (G) => { rod(V(0, 0, 0), V(0, 0.95, 0), 0.019, bright, G); lathe([[0, 0], [0.026, 0.01], [0.03, 0.08], [0.022, 0.15], [0, 0.16]], dark, V(0, 0.95, 0), G, 20); }); }
    for (const a of [PI + 0.05, 2 * PI - 0.05]) { const p = V(Math.cos(a) * 0.74, y0, 0.32 + Math.sin(a) * 0.74); rod(p, p.clone().add(V(0, 0.95, 0)), 0.018, brass, g); add(new T.SphereGeometry(0.034, 16, 12), brass, p.clone().add(V(0, 0.97, 0)), g); } }

  // ---- The long scale: the whole shaft at 1 : 200, with a small car on it that is where the real one is. ----
  { const g = F[3], { w, h: H, y, top } = M.scale; box(g, 0, y, 0.05, w + 0.16, H + 0.16, 0.06, navy); add(show(new T.PlaneGeometry(w, H), PICTURES.scale), ["inked", 3], V(0, y, 0.082), g); for (const s of [-1, 1]) { box(g, s * (w / 2 + 0.03), y, 0.07, 0.06, H + 0.12, 0.06, brass); box(g, 0, y + s * (H / 2 + 0.03), 0.07, w + 0.12, 0.06, 0.06, brass); }
    const y0 = y + H / 2 - top; for (const [name, x, c, a] of [["little", -0.13, brass, 0.055], ["counter", -0.055, crimson, 0.035]] as [string, number, Stuff, number][]) { rod(V(x, y0 + 0.05, 0.1), V(x, y0 - 4.41, 0.1), 0.003, bright, g, 6); mover(name, on(g, x, y0, 0.105), (G) => { box(G, 0, 0.02, 0, a, a * 1.5, 0.03, c); }); } }

  // ---- Tools, oil and paint along the hollow wall. ----
  { const g = F[4], x0 = M.bench.x; box(g, x0, 2.0, 0.03, 2.0, 1.3, 0.04, dark); box(g, x0, 2.66, 0.05, 2.1, 0.05, 0.08, oak); for (let i = 0; i < 9; i++) { const l = 0.34 + i * 0.075, x = x0 - 0.82 + i * 0.205, y = 2.55 - l / 2; box(g, x, y, 0.065, 0.028 + i * 0.002, l, 0.014, bright); for (const e of [-1, 1]) add(new T.TorusGeometry(0.03 + i * 0.003, 0.012, 8, 20, e > 0 ? 4.6 : 6.28), bright, V(x, y + e * (l / 2 + 0.02), 0.065), g).rotation.z = -0.75; }
    const b = group(V(x0, 0, 0.3), 0, g); box(b, 0, 0.92, 0, 2.2, 0.07, 0.5, pale); for (const x of [-1, 1]) for (const z of [-0.2, 0.2]) box(b, x, 0.45, z, 0.08, 0.9, 0.08, navy); box(b, 0, 0.35, 0, 2.1, 0.05, 0.42, oak);
    for (let i = 0; i < 5; i++) { const s = 1.0 - i * 0.12, o = group(V(-0.85 + i * 0.27, 0.955, 0.02), 0.4 + i * 0.1, b), m = i % 2 ? copper : brass; lathe([[0, 0], [0.085, 0], [0.09, 0.01], [0.085, 0.09], [0.03, 0.16], [0.02, 0.2], [0, 0.2]].map(([a, c]) => [a * s, c * s]), m, V(0, 0, 0), o, 28); tube([V(0.05 * s, 0.1 * s, 0), V(0.14 * s, 0.17 * s, 0), V(0.25 * s, 0.3 * s, 0)], 0.007, m, o, 16, 6); tube([V(-0.07 * s, 0.03, 0), V(-0.15 * s, 0.09 * s, 0), V(-0.04 * s, 0.17 * s, 0)], 0.006, brass, o, 16, 6); }
    for (const [x, m] of [[0.55, copper], [0.8, steel]] as [number, Stuff][]) for (let k = 0; k < 5; k++) add(ring(0.085 - k * 0.004, 0.011, 28).rotateX(PI / 2), m, V(x, 0.967 + k * 0.021, 0), b); for (let i = 0; i < 4; i++) lathe([[0, 0], [0.11, 0], [0.11, 0.24], [0.05, 0.3], [0.05, 0.33], [0, 0.33]], i % 2 ? navy : crimson, V(-0.75 + i * 0.45, 0.38, 0), b, 24); }

  // ---- A bench to sit and watch from, and a spare wheel. ----
  { const g = F[5], b = group(V(M.seat.x, 0, 0.3), 0, g); for (let k = 0; k < 6; k++) box(b, 0, 0.46, -0.17 + k * 0.07, M.seat.w, 0.03, 0.055, oak); for (let k = 0; k < 4; k++) box(b, 0, 0.62 + k * 0.09, -0.22 - k * 0.012, M.seat.w, 0.055, 0.028, oak); for (const x of [-0.62, 0.62]) { tube([V(x, 0, 0.2), V(x, 0.25, 0.13), V(x, 0.44, 0.2)], 0.02, navy, b, 16); tube([V(x, 0, -0.24), V(x, 0.45, -0.2), V(x, 0.95, -0.27)], 0.02, navy, b, 16); tube([V(x, 0.44, 0.2), V(x, 0.68, 0.2), V(x, 0.68, -0.2)], 0.016, navy, b, 16); }
    const o = group(V(M.spare.x, 0.765, 0.13), 0, g); o.rotation.x = -0.06; add(face([[0.62, -0.07], [0.76, -0.07], [0.76, -0.04], [0.71, 0], [0.76, 0.04], [0.76, 0.07], [0.62, 0.07], [0.62, -0.07]], 72), crimson2, V(0, 0, 0), o); for (let i = 0; i < 6; i++) { const s = box(o, 0, 0, 0, 0.07, 1.28, 0.06, crimson); s.rotation.z = (i / 6) * PI; } add(drum(0.13, 0.17, 32), brass, V(0, 0, 0), o); add(ring(0.64, 0.006, 72), gold, V(0, 0, 0.071), o);
    sign(g, "OIL TWICE A DAY", M.seat.x, 2.1, 0.03, 0.9, 0.2, { ground: "#f0e6cc", ink: "#8f1f22", size: 0.5, style: 3 }); }

  // ---- The switchboard. ----
  { const g = END, x0 = M.board.x + 10.7, w = M.board.w, h = 2.35, y = 1.62, z = 0.23; for (const s of [-1, 1]) { box(g, x0 + s * (w / 2 + 0.06), 1.55, 0.2, 0.12, 3.1, 0.14, navy); add(new T.SphereGeometry(0.075, 24, 18), brass, V(x0 + s * (w / 2 + 0.06), 3.17, 0.2), g); } box(g, x0, y, 0.2, w, h, 0.05, marble); box(g, x0, y + h / 2 + 0.12, 0.2, w + 0.2, 0.22, 0.1, navy); sign(g, "MAIN SWITCHBOARD", x0, y + h / 2 + 0.12, 0.255, 2.0, 0.18, PLATE, { ink: "#e8c987", size: 0.58, space: 0.2, line: true }); box(g, x0, 0.22, 0.2, w, 0.3, 0.12, black); for (const x of [-0.55, 0.55]) box(g, x0 + x * w * 0.61, y, z, 0.006, h, 0.004, black);
    METERS.forEach((_, i) => { const x = x0 - 1.2 + i * 0.8, r = 0.2, yy = 2.42; add(face([[0, 0], [r + 0.02, 0], [r + 0.025, 0.03], [r + 0.01, 0.06], [r - 0.01, 0.06], [r - 0.01, 0.045]], 48), std("#c89640", 0.27, { metalness: 1 }), V(x, yy, z), g); add(show(new T.CircleGeometry(r, 48), PICTURES.meters[i]), ["inked", 3], V(x, yy, z + 0.046), g); mover(`needle${i}`, on(g, x, yy, z + 0.052), (G) => { box(G, 0, 0.065, 0, 0.005, 0.17, 0.003, black); add(drum(0.014, 0.008, 16), brass, V(0, 0, 0.002), G); }); });
    ["MOTOR", "LAMPS", "BRAKE", "HATCH", "SHAFT"].forEach((name, i) => { const x = x0 - 1.28 + i * 0.64, up = i !== 3; for (const yy of [1.42, 1.72]) for (const s of [-1, 0, 1]) box(g, x + s * 0.09, yy, z + 0.03, 0.035, 0.06, 0.06, brass); const k = group(V(x, 1.42, z + 0.05), 0, g); k.rotation.x = up ? 0 : 0.95; k.updateMatrixWorld(true); for (const s of [-1, 0, 1]) box(k, s * 0.09, 0.17, 0, 0.012, 0.36, 0.035, copper); box(k, 0, 0.34, 0.01, 0.24, 0.03, 0.03, black); rod(V(0, 0.34, 0.02), V(0, 0.34, 0.12), 0.013, dark, k); add(new T.SphereGeometry(0.024, 16, 12), dark, V(0, 0.34, 0.14), k); add(new T.SphereGeometry(0.026, 16, 12), up ? glow("#ffdf9a", 0.3) : std("#5a2a20", 0.2), V(x, 2.02, z + 0.03), g); add(ring(0.03, 0.007, 24, 8), brass, V(x, 2.02, z + 0.02), g); sign(g, name, x, 1.2, z + 0.004, 0.24, 0.06, ENGRAVED); });
    add(ring(0.17, 0.018, 48, 12), black, V(x0 - 0.85, 0.78, z + 0.12), g); for (let i = 0; i < 3; i++) box(g, x0 - 0.85, 0.78, z + 0.12, 0.02, 0.33, 0.016, brass).rotation.z = (i * PI) / 3; rod(V(x0 - 0.85, 0.78, z), V(x0 - 0.85, 0.78, z + 0.13), 0.02, brass, g); for (let i = 0; i < 3; i++) { const x = x0 + 0.1 + i * 0.5; add(new T.CylinderGeometry(0.05, 0.05, 0.22, 24), std("#e9e2d0", 0.2), V(x, 0.78, z + 0.06), g); for (const e of [-0.13, 0.13]) add(new T.CylinderGeometry(0.056, 0.056, 0.05, 24), brass, V(x, 0.78 + e, z + 0.06), g); } }

  // ---- Lamps: opal globes on brass. ----
  for (const [t, r, y] of WORKS_GLOBES) { const p = W(t, r, y); add(new T.SphereGeometry(0.165, 32, 24), opal, p); rod(p.clone().add(V(0, 0.17, 0)), V(p.x, HIGH, p.z), 0.012, brass); lathe([[0.02, 0.24], [0.05, 0.22], [0.09, 0.16], [0.095, 0.13], [0.07, 0.13]], brass, p, scene, 28); }
  J.finish(still, I); return { still, moving, labels: labels.all };
}
/** The moving parts as they stand at rest, for the light calculation. */
export const resting = (moving: Moving[]): Kit[] => moving.map(({ kit: own, at }) => { const out = {} as Kit, v = new T.Vector3(); for (const [k, p] of Object.entries(own)) { const q = Object.assign(Object.create(Object.getPrototypeOf(p) as object), p) as typeof p; q.p = p.p.slice(); for (let i = 0; i < q.p.length; i += 3) { v.set(q.p[i], q.p[i + 1], q.p[i + 2]).applyMatrix4(at); q.p[i] = v.x; q.p[i + 1] = v.y; q.p[i + 2] = v.z; } out[k] = q; } return out; });
