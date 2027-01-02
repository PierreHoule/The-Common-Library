// What moves or changes in the Sorting Hall: the doors of the passages, the hatch with its gate and its platform, the cart, the dial
// for the disk, slips in their trays, the carrier in the message tubes, and the slings on the rail. Each shows something that is really so.

import { Box3, CanvasTexture, ConstantAlphaFactor, CustomBlending, ExtrudeGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshBasicMaterial, type Material, NoColorSpace, OneMinusConstantAlphaFactor, Quaternion, Shape, Vector3, Vector4, type InstancedBufferAttribute, type InstancedBufferGeometry, type BufferGeometry, type Mesh, type WebGLRenderer } from "three";
import { instances, pick, setDown, Titles, type Book, type Placed } from "./books.ts";
import { dice, Part, type Finish } from "./build.ts";
import { CART, WING } from "./plan.ts";
import { at, GAUGE, gaugeAt, hatchAt, marks, trayAt } from "./posts.ts";
import { opens, DECK, OUT, TURRET, TURRETS } from "./ring.ts";
import { move } from "./room.ts";
import { door, frontAt, frontLeaf, kit, TURRET_DOORS, turretSide } from "./shell.ts";
import { BOOK_VERTEX } from "./shaders.ts";
import { ANNEXE, ROTUNDA, WITHIN, hitBox, mix, motion, place, put, smooth, surface, tex, tween } from "./stage.ts";
import { bent, pipes, rail, RAIL_HIGH } from "./sorting.ts";
import { SORTING, spot, WAYS } from "./sortingplan.ts";
import { others } from "./walk.ts";

const UP = new Vector3(0, 1, 0), I = new Matrix4(), turnX = (a: number) => new Matrix4().makeRotationX(a), turnY = (a: number) => new Matrix4().makeRotationY(a), turnZ = (a: number) => new Matrix4().makeRotationZ(a);
/** For whatever takes the light of the Sorting Hall, wherever it is. */
const HALL = { uHall: { value: 1 } };
const made = (kind: string, fill: (p: Part) => void, own = {}) => { const p = new Part(); fill(p); return put(p.geometry(), surface(kind, { oak: [tex.oak], leather: [tex.leather] }[kind] ?? [tex.stone], own), undefined, ANNEXE); };

// ---- Bells ----

const DOME: [number, number][] = [[0.0435, 0.0268], [0.0455, 0.0256], [0.0478, 0.026], [0.0486, 0.0274], [0.0482, 0.0288], [0.0466, 0.0304], ...Array.from({ length: 19 }, (_, k): [number, number] => { const a = (k / 18) * 1.39; return [0.0462 * Math.cos(a) ** 0.92, 0.0318 + 0.0352 * Math.sin(a)]; }), [0.0092, 0.0668], [0.0096, 0.0682], [0.0088, 0.0698], [0.0062, 0.0704], [0, 0.0705]];
/** A bell on a counter: a dome of brass over an oak foot, and a button that goes down when it is rung. */
export class Bell {
  private button: Mesh; private at: Matrix4; private since = 9;
  constructor(at: Matrix4, hall: boolean) {
    const of = (kind: string, fill: (p: Part) => void) => { const p = new Part(); fill(p); const mesh = put(p.geometry(), surface(kind, [kind === "oak" ? tex.oak : tex.stone], hall ? HALL : {}), undefined, hall ? ANNEXE : ROTUNDA); place(mesh, at); return mesh; }; this.at = at;
    of("oak", (p) => p.lathe([[0.0585, 0], [0.0615, 0.0015], [0.062, 0.005], [0.0605, 0.0085], [0.0575, 0.0105], [0.0565, 0.0112], [0.0562, 0.0135], [0.0545, 0.0165], [0.0515, 0.0178], [0.049, 0.0181], [0, 0.0182]], 56, I, { seed: 0.37 }));
    of("brass", (p) => { p.lathe([[0.0495, 0.018], [0.0505, 0.0192], [0.0498, 0.0206], [0.047, 0.0216], [0.03, 0.022], [0, 0.022]], 56, I); p.lathe([[0.036, 0.0215], [0.036, 0.03]], 24, I); p.lathe(DOME, 64, I); });
    this.button = of("brass", (p) => p.lathe([[0.0042, -0.006], [0.0042, 0.0045], [0.0078, 0.0052], [0.0104, 0.0064], [0.011, 0.0082], [0.0102, 0.0102], [0.0078, 0.0118], [0.004, 0.0127], [0, 0.0129]], 32, move(0, 0.0705, 0)));
  }
  ring() { this.since = 0; }
  /** Down at once, and up again more slowly. */
  update(dt: number) { if (this.since > 1) return; this.since += dt; const t = this.since; place(this.button, this.at.clone().multiply(move(0, -0.0042 * (t < 0.07 ? t / 0.07 : Math.max(0, 1 - (t - 0.12) / 0.2) ** (t < 0.12 ? 0 : 1)), 0))); }
  /** The middle of its dome. */
  get middle() { return new Vector3(0, 0.05, 0).applyMatrix4(this.at); }
  touch(from: Vector3, dir: Vector3) { return hitBox(this.at, [-0.07, 0, -0.07], [0.07, 0.1, 0.07], from, dir); }
}

// ---- Doors ----

/** Two leaves that swing back for whoever comes near, and shut behind them. */
export class Doors {
  /** How far they stand open, from 0 to 1. */
  open = 0;
  /** Keep them open, for somebody on their way through. */
  held = false;
  /** The place of the doorway, for whoever wants to know if it can be seen. */
  readonly box: Box3;
  private leaves: Mesh[][]; private turn: Matrix4; private g: number; private blind: Mesh | null = null;
  /** `g`: the direction in which the passage leads that they close. */
  constructor(g: number, skin: (kind: string) => Material) {
    this.g = g; this.turn = turnY(Math.PI / 2 - g); this.box = new Box3(new Vector3(-WING.door.w / 2, 0, 12.9), new Vector3(WING.door.w / 2, 2.4, WING.z0)).applyMatrix4(this.turn);
    const r = dice(9), w = WING.door.w / 2, spring = WING.door.spring, thick = 0.045;
    this.leaves = [1, -1].map((s) => {
      const f = (more: Finish = {}): Finish => ({ seed: r(), grain: 1, ...more }), top = (x: number) => spring + Math.sqrt(Math.max(0, w * w - (w - x) ** 2));
      const wood = made("oak", (p) => {
        const e = new Shape(), edge = [[0, 0.012], [w - 0.003, 0.012], ...Array.from({ length: 15 }, (_, k) => { const x = (w - 0.003) * (1 - k / 14); return [x, top(x) - 0.008]; })]; if (s < 0) edge.reverse(); edge.forEach(([x, y], k) => (k ? e.lineTo(s * x, y) : e.moveTo(s * x, y)));
        p.add(new ExtrudeGeometry(e, { depth: thick, bevelEnabled: false }), move(0, 0, -thick / 2), f());
        for (const side of [1, -1]) { const m = side > 0 ? I : turnY(Math.PI), x = (v: number) => s * v * side;
          for (const [y, h] of [[0.42, 0.58], [1.2, 0.78]]) { p.box(x(w / 2), y, thick / 2 + 0.006, w - 0.2, h, 0.026, m, f({ bevel: 0.012 })); p.box(x(w / 2), y, thick / 2 + 0.014, w - 0.34, h - 0.14, 0.024, m, f({ bevel: 0.012 })); }
          p.box(x(w / 2), 0.07, thick / 2 + 0.004, w - 0.02, 0.13, 0.016, m, f({ grain: 0 })); p.box(x(w - 0.022), 0.85, thick / 2 + 0.005, 0.04, 1.66, 0.018, m, f()); }
      });
      const brass = made("brass", (p) => { for (const side of [1, -1]) { const m = side > 0 ? I : turnY(Math.PI), x = s * (w - 0.07) * side, k = move(x, 0.98, thick / 2 + 0.012).premultiply(m).multiply(turnX(Math.PI / 2)); p.lathe([[0.034, 0], [0.034, 0.005], [0.018, 0.009], [0.013, 0.03], [0.022, 0.04], [0.026, 0.052], [0.02, 0.066], [0, 0.07]], 20, k); }
        for (const y of [0.3, 1.0, 1.62]) p.lathe([[0.011, y - 0.05], [0.013, y - 0.045], [0.013, y + 0.045], [0.011, y + 0.05]], 12, I); });
      for (const m of [wood, brass]) m.layers.set(0);
      // Seen from the wing they stand in its light.
      return [wood, brass, put(wood.geometry, skin("oak"), undefined, WITHIN), put(brass.geometry, skin("brass"), undefined, WITHIN)];
    });
    // Behind doors that are shut the wing is not drawn, and nothing may be seen through their joints.
    { const p = new Part(); p.poly([[-0.8, 0, WING.z0 + 0.01], [0.8, 0, WING.z0 + 0.01], [0.8, 2.6, WING.z0 + 0.01], [-0.8, 2.6, WING.z0 + 0.01]], [0, 0, -1], this.turn); p.poly([[-0.75, 0, WING.z0 - 0.07], [0.75, 0, WING.z0 - 0.07], [0.75, 2.36, WING.z0 - 0.07], [-0.75, 2.36, WING.z0 - 0.07]], [0, 0, 1], this.turn); this.blind = put(p.geometry(), new MeshBasicMaterial({ color: 0 })); this.blind.layers.enable(WITHIN); }
    this.settle();
  }
  /** Whether they are looked at from the wing. */
  from(within: boolean) { for (const l of this.leaves) for (const [k, m] of l.entries()) m.visible = (k > 1) === within; }
  private settle() { if (this.blind) this.blind.visible = this.open === 0;  this.leaves.forEach((l, k) => { const s = k ? -1 : 1; for (const m of l) place(m, this.turn.clone().multiply(move(-s * WING.door.w / 2, 0, WING.z0 - 0.03)).multiply(turnY(-s * 2.12 * smooth(this.open)))); }); }
  /** `all`: everybody for whom they open. */
  update(dt: number, ...all: { x: number; z: number; y: number }[]) {
    const c = Math.cos(this.g), s = Math.sin(this.g), near = all.some((who) => Math.abs(who.x * c + who.z * s - WING.z0) < 2.5 && Math.abs(-who.x * s + who.z * c) < 2 && who.y < 1 && who.y > -1), want = near || this.held ? 1 : 0, was = this.open;
    this.open = motion.still ? want : want > was ? Math.min(1, was + dt / 1.1) : Math.max(0, was - dt / 1.7);
    if (this.open !== was) this.settle();
  }
}

/** A leaf is thinner than the sun's shadows are exact. So that no edge of its panels shines through the wood, the edges look the way the side does that they are on. `all`: they all look inwards. */
function calm(p: Part, all = false) { const n = p.n; for (let k = 0; k < n.length; k += 3) if (Math.abs(n[k + 2]) < 0.5) { const l = Math.hypot(n[k] * 0.9, n[k + 1] * 0.9, 1); n[k] *= 0.9 / l; n[k + 1] *= 0.9 / l; n[k + 2] = (all || p.p[k + 2] < 0 ? -1 : 1) / l; } return p.geometry(); }
/** The doors of the turrets: on the ground one to the garden and one to a wing, which swing in for whoever comes near, and one to the terrace, which swings out. Otherwise they are shut. */
export class TurretDoors {
  private all: { open: number; at: Matrix4; x: number; y: number; z: number; near: number; /** How far they turn. */ turn: number; turret: number; leaf: Mesh[]; /** The same in the light of the garden, if it has another side. */ out: Mesh[]; box: Box3 | null }[] = []; private moved: (box: Box3) => void;
  /** `casts`: put a shape that moves within a box, in a wall that faces some way, among what throws a shadow. `moved`: it has moved. Only the doors on the roof do this: the others are in the shade. */
  constructor(skin: (kind: string, place?: "garden") => Material, casts: (g: BufferGeometry, box: Box3, faces: Vector3) => Mesh, moved: (box: Box3) => void) {
    const r = dice(41), skins = { oak: skin("oak"), brass: skin("brass") }, open = { oak: skin("oak", "garden"), brass: skin("brass", "garden") }, shapes = [[0, 0.98, 1], [3, 0.82, 1], [4, 0.998, -1]].map(([k, w, side]) => { const P = kit(); door(P, I, w, 1.75, side, r); const look = k === 4 ? open : skins; return { k, w, side, parts: [[k === 4 ? calm(P.oak) : P.oak.geometry(), look.oak], [P.brass.geometry(), look.brass]] as const }; }); this.moved = moved;
    TURRETS.forEach((t, turret) => { for (const { k, w, side, parts } of shapes) {
      const top = k === 4, m = turretSide(t.a, k, top ? TURRET.outer : TURRET.inner), x = TURRET_DOORS[k][0].x ?? 0, y = top ? DECK : 0, q = new Vector3(x, y, 0.1).applyMatrix4(m), box = top ? new Box3(new Vector3(-1.05, DECK, -0.2), new Vector3(0.6, DECK + 2.3, 1.1)).applyMatrix4(m) : null;
      const leaf: Mesh[] = parts.map(([g, s]) => put(g, s, undefined, WITHIN)); if (box) leaf.push(casts(parts[0][0], box, new Vector3(-Math.cos(t.a), 0, -Math.sin(t.a))));
      // Towards the garden a leaf is drawn a second time over the first, in the light out there: wholly while it is shut, and less and less as it swings in, so that nothing jumps when one steps over the threshold.
      const out = k ? [] : (["oak", "brass"] as const).map((n, j) => put(parts[j][0], Object.assign(skin(n, "garden"), { transparent: true, blending: CustomBlending, blendSrc: ConstantAlphaFactor, blendDst: OneMinusConstantAlphaFactor, blendAlpha: 1 }), undefined, WITHIN));
      this.all.push({ open: 0, at: m.multiply(move(x + (side * (top ? 1 : w)) / 2, y, top ? 0.06 : 0.03)), x: q.x, y, z: q.z, near: top ? 2.9 : 1.9, turn: top ? (side * 112 * Math.PI) / 180 : -side * opens(turret, k), turret, leaf, out, box }); } });
    for (const d of this.all) this.settle(d);
  }
  private settle(d: TurretDoors["all"][number]) { const m = d.at.clone().multiply(turnY(d.turn * smooth(d.open))); for (const l of [...d.leaf, ...d.out]) place(l, m); for (const l of d.out) (l.material as Material).blendAlpha = 1 - smooth(d.open); }
  /** Whether they are seen from within. Those to the garden stand in its light for everybody else, as long as they are shut. */
  from(within: boolean) { for (const d of this.all) for (const m of d.out) m.visible = !within && d.open < 1; }
  /** Whether one can see through a turret, by both of its doors on the ground. */
  through(turret: number) { return this.all.every((d) => d.turret !== turret || d.y > 0 || d.open > 0); }
  update(dt: number, who: { x: number; y: number; z: number }) {
    for (const d of this.all) { const want = Math.hypot(who.x - d.x, who.z - d.z) < d.near && Math.abs(who.y - d.y) < 1 ? 1 : 0, was = d.open; d.open = motion.still ? want : want > was ? Math.min(1, was + dt / 0.85) : Math.max(0, was - dt / 1.5); if (d.open !== was) { this.settle(d); if (d.box) this.moved(d.box); } }
  }
}

/** The front door of the lobby: two great leaves that swing out for whoever comes near, from either side, and shut behind them. */
export class FrontDoors {
  /** How far they stand open, from 0 to 1. */
  open = 0; private leaves: { s: number; /** As the garden lights them, as the lobby does, and their shadow. */ parts: Mesh[][] }[]; private moved: (box: Box3) => void;
  /** Where they are and swing. */
  readonly box = new Box3(new Vector3(-OUT - 1.3, 0, -1.5), new Vector3(-OUT + 0.7, 3.75, 1.5));
  /** `casts`: put a shape among what throws a shadow. `moved`: they stand otherwise than they did, and so does their shadow. */
  constructor(skin: (kind: string, place: "garden" | "hall") => Material, casts: (g: BufferGeometry, box: Box3, faces: Vector3) => Mesh, moved: (box: Box3) => void) {
    const skins = (["garden", "hall"] as const).map((p) => ({ oak: skin("oak", p), brass: skin("brass", p) })); this.moved = moved;
    this.leaves = [-1, 1].map((s) => { const P = frontLeaf(s), oak = P.oak.geometry(), brass = P.brass.geometry(), inner = calm(P.oak, true);
      return { s, parts: [...skins.map((k, j) => [put(j ? inner : oak, k.oak, undefined, WITHIN), put(brass, k.brass, undefined, WITHIN)]), [casts(oak, this.box, new Vector3(-1, 0, 0))]] }; }); this.settle();
  }
  /** Whether they are seen from within, and so in the light of the lobby. */
  from(within: boolean) { for (const { parts: [out, inn] } of this.leaves) { for (const m of out) m.visible = !within; for (const m of inn) m.visible = within; } }
  private settle() { for (const { s, parts } of this.leaves) { const m = frontAt(s, smooth(this.open)); for (const p of parts.flat()) place(p, m); } }
  update(dt: number, who: { x: number; y: number; z: number }) {
    const want = Math.hypot(who.x + OUT, who.z) < 3.6 && who.y < 2 && who.y > -1 ? 1 : 0, was = this.open; this.open = motion.still ? want : want > was ? Math.min(1, was + dt / 1.2) : Math.max(0, was - dt / 2); if (this.open !== was) { this.settle(); this.moved(this.box); }
  }
}

/** The hatch by which goods come up from the stacks: a folding gate of brass, a platform behind it, and a lamp beside it that is lit while an order is under way. */
export class GoodsDoor {
  private open = 0; private deep = 0; private halves: Mesh[]; private plate: Mesh; private lamp = { value: 0 }; lit = false;
  constructor() {
    const w = SORTING.hatch.w / 2 - 0.01, h = 2.5, bar: Finish = { bevel: 0.002 };
    this.halves = [-1, 1].map((s) => made("brass", (p) => { const n = 6, rise = h / 8;
      for (let k = 0; k <= n; k++) p.box((-s * (k / n) * w), h / 2, 0, k === n ? 0.034 : 0.016, h, 0.012, I, bar);
      for (let k = 0; k < n; k++) for (let j = 0; j < 8; j++) for (const q of [-1, 1]) { const a = Math.atan2(rise * q, w / n); p.box(0, 0, q * 0.008, Math.hypot(w / n, rise), 0.011, 0.005, move(-s * ((k + 0.5) / n) * w, (j + 0.5) * rise, 0).multiply(turnZ(a)), { bevel: 0 }); }
      p.box(-s * (w - 0.03), 1.05, 0.02, 0.03, 0.16, 0.03, I, bar); }, HALL));
    this.plate = made("iron", (p) => { p.box(0, -0.03, 0, 1.4, 0.06, 0.66, I, { bevel: 0.004 }); for (let k = 0; k < 9; k++) p.box(-0.6 + k * 0.15, 0.002, 0, 0.02, 0.006, 0.6, I, { bevel: 0.001 }); }, HALL);
    const m = hatchAt().multiply(move(1.02, 1.95, 0.02));
    place(made("brass", (p) => { p.lathe([[0.06, 0], [0.06, 0.012], [0.035, 0.022], [0.03, 0.03]], 20, turnX(Math.PI / 2)); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; p.tube([[Math.cos(a) * 0.034, Math.sin(a) * 0.034, 0.025], [Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0.07], [0, 0, 0.115]], 0.0022, 5, I); } }), m);
    place(made("glow", (p) => p.lathe([[0, 0.02], [0.02, 0.025], [0.029, 0.05], [0.022, 0.085], [0, 0.1]], 18, turnX(Math.PI / 2), { extra: [0.7, 0] }), { uPower: this.lamp }), m);
    this.settle();
  }
  /** How far down the platform is. */
  get depth() { return this.deep; }
  private settle() { const m = hatchAt(); this.halves.forEach((g, k) => { const s = k ? 1 : -1; place(g, m.clone().multiply(move(s * (SORTING.hatch.w / 2 - 0.005 + 0.125 * this.open), 0, -0.13)).multiply(new Matrix4().makeScale(mix(1, 0.16, this.open), 1, 1))); }); place(this.plate, m.multiply(move(0, 0.012 - this.deep, -0.58))); }
  async slide(open: boolean) { const from = this.open; await tween(1.5 * Math.abs(Number(open) - from), (k) => { this.open = mix(from, Number(open), smooth(k)); this.settle(); }); }
  /** The platform goes down, or comes up again. `with_`: whatever rides on it. */
  async sink(down: boolean, with_: () => void) { const from = this.deep, to = down ? 2.6 : 0; await tween(1.1 * Math.abs(to - from), (k) => { this.deep = mix(from, to, smooth(k)); this.settle(); with_(); }); }
  update(dt: number, time: number) { const want = this.lit ? 0.75 + 0.25 * Math.sin(time * 1.6) : 0.015; this.lamp.value += (want - this.lamp.value) * (motion.still ? 1 : 1 - Math.exp(-dt * 4)); }
}

// ---- The cart ----

const ROWS = [0.3, 0.71], LONG = CART.w - 0.15, DEEP = CART.d / 2;
/** Where it waits beside the counter, with the side that is filled first towards whoever comes to look at it. */
export const PARKED = (() => { const [x, z] = spot(...SORTING.cart), [a, b] = WAYS.goods[WAYS.goods.length - 1]; return { x, z, turn: Math.atan2(x - a, z - b) + Math.PI / 2 }; })();
/** A cart with room for some forty books on each side. On it stand the first of those that came, with their own titles. */
export class Cart {
  x = PARKED.x; z = PARKED.z; turn = PARKED.turn;
  /** How far below the floor it is, on the platform of the hatch. */
  low = 0;
  /** Whether it is in the room at all. */
  here = false;
  /** The books on it, and how many more came with them than fit. */
  books: Placed[] = []; more = 0;
  private meshes: Mesh[]; private mesh: Mesh | null = null; private titles: Titles | null = null; private gl: WebGLRenderer; private spots: { at: Vector3; side: number; lean: number }[] = []; private still: Placed[];
  private stops = [-1, 1].map(() => ({ x: 0, y: 0, z: 0, r: 0 }));

  constructor(gl: WebGLRenderer) {
    this.gl = gl; this.still = blanks();
    const r = dice(55), f = (more: Finish = {}): Finish => ({ seed: r(), ...more }), w = CART.w, d = CART.d, h = CART.h;
    this.meshes = [made("oak", (p) => {
      for (const s of [-1, 1]) { p.box(s * (w / 2 - 0.02), h / 2 + 0.05, 0, 0.032, h - 0.16, d - 0.06, I, f({ grain: 1, bevel: 0.008 })); p.box(s * (w / 2 - 0.02), h - 0.02, 0, 0.045, 0.05, d, I, f({ grain: 2, bevel: 0.016 })); for (const z of [-1, 1]) p.box(s * (w / 2 - 0.02), h / 2 + 0.03, z * (d / 2 - 0.03), 0.045, h - 0.13, 0.045, I, f({ grain: 1, bevel: 0.008 })); }
      for (const y of ROWS) { p.box(0, y - 0.012, 0, w - 0.06, 0.024, d - 0.05, I, f({ bevel: 0.006 })); for (const z of [-1, 1]) p.box(0, y - 0.002, z * (d / 2 - 0.028), w - 0.07, 0.036, 0.014, I, f({ bevel: 0.004 })); }
      // Two beams beneath the lowest shelf, from which the casters hang.
      for (const s of [-1, 1]) p.box(s * (w / 2 - 0.1), (0.176 + ROWS[0] - 0.022) / 2, 0, 0.1, ROWS[0] - 0.022 - 0.176, d - 0.07, I, f({ grain: 2, bevel: 0.007 }));
      p.box(0, 0.71, 0, w - 0.06, 0.82, 0.02, I, f({ bevel: 0.004 })); p.box(0, h - 0.045, 0, w - 0.05, 0.026, d - 0.08, I, f({ bevel: 0.008 }));
    }, HALL), made("brass", (p) => {
      for (const s of [-1, 1]) { p.tube([[s * (w / 2), 0.9, -0.14], [s * (w / 2 + 0.05), 0.91, -0.13], [s * (w / 2 + 0.05), 0.91, 0.13], [s * (w / 2), 0.9, 0.14]], 0.011, 9, I); for (const z of [-1, 1]) { const c = move(s * (w / 2 - 0.1), 0, z * (d / 2 - 0.06)); p.lathe([[0, -0.016], [0.05, -0.016], [0.058, -0.008], [0.058, 0.008], [0.05, 0.016], [0, 0.016]], 22, c.clone().multiply(move(0, 0.058, 0)).multiply(turnX(Math.PI / 2))); p.tube([[0, 0.058, -0.024], [0, 0.118, -0.024], [0, 0.136, -0.012], [0, 0.14, 0], [0, 0.136, 0.012], [0, 0.118, 0.024], [0, 0.058, 0.024]], 0.008, 9, c); p.lathe([[0.016, 0.132], [0.018, 0.14], [0.018, 0.15], [0.012, 0.155], [0.012, 0.164], [0.03, 0.166], [0.034, 0.169], [0.034, 0.1775], [0, 0.1775]], 20, c); p.lathe([[0, -0.031], [0.009, -0.031], [0.012, -0.027], [0.012, 0.027], [0.009, 0.031], [0, 0.031]], 14, c.clone().multiply(move(0, 0.058, 0)).multiply(turnX(Math.PI / 2))); } }
      p.box(0, h - 0.13, d / 2 - 0.042, 0.2, 0.05, 0.004, I, { bevel: 0.001 });
    }, HALL)];
    others.push(...this.stops);
    this.load([]);
  }
  /** Put these on it. */
  load(all: Book[]) {
    this.books = []; this.spots = [];
    const own = dice(all[0]?.id ?? 1);
    let next = 0;
    for (const side of [1, -1]) for (const row of [1, 0]) {
      let x = -LONG / 2 + own() * 0.02;
      while (next < all.length) {
        const b = setDown(all[next], new Vector3(), 0, 1, 0, row ? 0.33 : 0.36);
        if (x + b.w > LONG / 2) break;
        this.spots.push({ at: new Vector3(x + b.w / 2, ROWS[row] + b.h / 2, DEEP - 0.045 - own() * 0.008 - b.d / 2), side, lean: 0 }); this.books.push(b);
        x += b.w + 0.0012; next++;
      }
    }
    this.more = all.length - next;
    this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.titles?.dispose();
    const g = instances([...this.books, ...this.still], this.books.length);
    this.titles = new Titles(this.gl, this.books, g.getAttribute("iSlot") as InstancedBufferAttribute, 8, 48);
    this.mesh = put(g, surface("book", [tex.leather, tex.cloth], { ...HALL, uFar: { value: this.titles.far }, uNear: { value: this.titles.near } }, BOOK_VERTEX), undefined, ANNEXE);
    this.set();
  }
  /** Move everything to where the cart is. Out of sight, it waits below the floor. */
  set() {
    const y = this.here ? -this.low : -9, m = at(this.x, y, this.z, this.turn), iPlace = (this.mesh!.geometry as InstancedBufferGeometry).getAttribute("iPlace") as InstancedBufferAttribute;
    for (const x of this.meshes) place(x, m);
    this.books.forEach((b, k) => { const s = this.spots[k], q = s.side > 0 ? m : m.clone().multiply(turnY(Math.PI)), out = new Vector3(0, 0, 1).transformDirection(q); b.centre.copy(s.at).applyMatrix4(q); b.angle = Math.atan2(-out.z, -out.x); iPlace.setXYZW(k, b.centre.x, b.centre.y, b.centre.z, b.angle); });
    iPlace.needsUpdate = true;
    this.stops.forEach((o, k) => { const p = new Vector3((k ? 1 : -1) * 0.27, 0, 0).applyMatrix4(m); Object.assign(o, { x: p.x, y: 0, z: p.z, r: this.here ? 0.28 : 0 }); });
  }
  letter(eye: Vector3, look: Vector3, ms?: number, zoom = 1) { return this.here && this.books.length ? this.titles!.update(eye, look, ms, zoom) : 0; }
  pick(from: Vector3, dir: Vector3, far: number) { return this.here ? pick(this.books, from, dir, far) : null; }
  touch(from: Vector3, dir: Vector3) { return this.here ? hitBox(at(this.x, -this.low, this.z, this.turn), [-CART.w / 2, 0, -CART.d / 2], [CART.w / 2, CART.h, CART.d / 2], from, dir) : Infinity; }
}

/** The one that is being mended, on the mat before the cataloguer. It has no title: it stands for no volume, and says so by saying nothing. */
export const MAT = (() => { const [x, z] = spot(22.4, 21.42); return new Vector3(x, 0.956, z); })();
function blanks() {
  const b = setDown({ id: 900777, room: "", level: 0, topic: "", format: "Academic Writing", site: "s4", language: "fra", characters: 30000, title: "", edition: null, captured: "" }, new Vector3(MAT.x, 0, MAT.z), 0.1, -1, Math.PI / 2, 0.25); b.w = 0.042; b.centre.y = MAT.y + b.w / 2; return [b];
}

// ---- Slips, tubes and the dial ----

const SHEETS = 9;
/** Paper in the three trays: quotes to sign, orders under way, orders filled. */
export class Trays {
  private stacks: { mesh: Mesh; each: number; shown: number }[];
  constructor() {
    this.stacks = [0, 1, 2].map((k) => { const r = dice(70 + k), p = new Part(); let each = 0; for (let j = 0; j < SHEETS; j++) { p.box((r() - 0.5) * 0.02, 0.0145 + j * 0.0042, (r() - 0.5) * 0.02, 0.17, 0.003, 0.24, turnY((r() - 0.5) * 0.09), { bevel: 0.0006, extra: [2, 0] }); each ||= p.i.length; } const mesh = put(p.geometry(), surface("shade", []), undefined, ANNEXE); place(mesh, trayAt(k)); mesh.geometry.setDrawRange(0, 0); return { mesh, each, shown: 0 }; });
  }
  show(counts: number[]) { this.stacks.forEach((s, k) => { const n = Math.min(SHEETS, counts[k] ?? 0); if (n !== s.shown) { s.shown = n; s.mesh.geometry.setDrawRange(0, n * s.each); s.mesh.visible = n > 0; } }); }
  touch(from: Vector3, dir: Vector3) { const d = [0, 1, 2].map((k) => hitBox(trayAt(k), [-0.13, 0, -0.17], [0.13, 0.1, 0.17], from, dir)), k = d.indexOf(Math.min(...d)); return { tray: k, distance: d[k] }; }
}
/** The carrier that takes a signed slip from the counter down to the stacks, and brings one back when they have finished. */
export class Carrier {
  private mesh: Mesh; private way = bent(pipes[1]); private long = this.way.getLength();
  constructor() { this.mesh = made("figure", (p) => { const f = (ao: number): Finish => ({ ao, seed: 0.4, extra: [-1, 0] }); p.lathe([[0, 0], [0.03, 0], [0.036, 0.006], [0.036, 0.02], [0.031, 0.024], [0.031, 0.13], [0.036, 0.134], [0.036, 0.15], [0.03, 0.156], [0, 0.158]], 22, I, f(3)); for (const y of [0.012, 0.142]) p.lathe([[0.037, y - 0.006], [0.039, y], [0.037, y + 0.006]], 22, I, f(2)); }, { uTex2: { value: tex.stone }, uTex3: { value: tex.leather }, uLook: { value: new Vector4() }, uTint: { value: new Vector3() } }); this.set(0); }
  /** Put it so far along its tube, in metres. */
  private set(far: number) { const t = Math.min(0.9995, Math.max(0, far / this.long)), p = this.way.getPointAt(t)!, d = this.way.getTangentAt(t)!; place(this.mesh, new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(UP, d)).setPosition(p.addScaledVector(d, -0.08))); }
  async send() { await tween(this.long / 5, (k) => this.set(this.long * k * k * (1.6 - 0.6 * k))); this.set(this.long); }
  async receive() { await tween(this.long / 5, (k) => this.set(this.long * (1 - k * (1.6 - 0.6 * k)))); this.set(0); }
}
/** Slings of leather that hang from the rail under the ceiling. They go round, with books in hand in them, only while an order is under way. */
export class Slings {
  private each: { at: number; mesh: Mesh[]; load: Mesh }[]; private pace = 0; private long = rail.getLength(); lit = false;
  constructor() {
    const r = dice(77), brass = new Part(), hide = new Part(); for (const s of [-1, 1]) { brass.lathe([[0, -0.012], [0.03, -0.012], [0.034, 0], [0.03, 0.012], [0, 0.012]], 18, move(0, 0.03, s * 0.045).multiply(turnX(Math.PI / 2)), {}); for (const x of [-1, 1]) brass.tube([[0, 0.03, s * 0.04], [0, -0.12, s * 0.055], [x * 0.17, -0.3, s * 0.12]], 0.006, 6, I); }
    for (const x of [-1, 1]) brass.tube([[x * 0.17, -0.3, -0.12], [x * 0.17, -0.3, 0.12]], 0.007, 6, I); const n = 12, y = (a: number) => -0.3 - 0.2 * Math.sin(a); for (let k = 0; k < n; k++) { const [a, b] = [(k / n) * Math.PI, ((k + 1) / n) * Math.PI], p = (v: number, z: number): [number, number, number] => [Math.cos(v) * 0.17, y(v), z]; for (const s of [-1, 1]) hide.poly(s < 0 ? [p(a, -0.11), p(b, -0.11), p(b, 0.11), p(a, 0.11)] : [p(a, 0.11), p(b, 0.11), p(b, -0.11), p(a, -0.11)], [s * Math.cos((a + b) / 2), s * -Math.sin((a + b) / 2), 0], I, { extra: [1, 0] }); }
    const [a, b] = [brass.geometry(), hide.geometry()];
    this.each = Array.from({ length: 7 }, (_, k) => { const load = new Part(); for (let j = 0, x = -0.09; j < 4; j++) { const w = 0.032 + r() * 0.02, h = 0.2 + r() * 0.05; load.box(x + w / 2, -0.47 + h / 2, 0, w, h, 0.15, turnZ(0.04), { seed: r(), bevel: 0.004, extra: [j % 2, 0] }); x += w + 0.002; } const m = (g: Parameters<typeof put>[0], kind: string) => put(g, surface(kind, [kind === "brass" ? tex.stone : tex.leather]), undefined, ANNEXE); return { at: (k + 0.35 * r()) / 7, mesh: [m(a, "brass"), m(b, "leather")], load: m(load.geometry(), "leather") }; });
    this.set();
  }
  private set() { for (const e of this.each) { const t = ((e.at % 1) + 1) % 1, p = rail.getPointAt(t), d = rail.getTangentAt(t), m = at(p.x, RAIL_HIGH, p.z, Math.atan2(-d.z, d.x)); for (const x of [...e.mesh, e.load]) place(x, m); e.load.visible = this.lit; } }
  update(dt: number) { const want = this.lit && !motion.still ? 0.42 : 0; if (!want && this.pace < 1e-3) { if (this.each[0].load.visible !== this.lit) this.set(); return; } this.pace += (want - this.pace) * (1 - Math.exp(-dt * 1.2)); for (const e of this.each) e.at += (this.pace * dt) / this.long; this.set(); }
}
/** How full the disk is, and how far the order in hand has come. */
export class Gauge {
  private c: CanvasRenderingContext2D; private texture: CanvasTexture; private needle: Mesh; private angle = -1; private want = -1; private speed = 0; private drawn = "";
  constructor() {
    this.c = Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 }).getContext("2d")!;
    this.texture = Object.assign(new CanvasTexture(this.c.canvas), { colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
    const own = { uTex2: { value: this.texture }, uTex3: { value: tex.leather }, uLook: { value: new Vector4() }, uTint: { value: new Vector3() } }, R = GAUGE.r, m = gaugeAt(), brass: Finish = { ao: 2, seed: 0.3, extra: [-1, 0] };
    place(made("figure", (p) => {
      p.lathe([[R + 0.05, 0], [R + 0.055, 0.02], [R + 0.03, 0.05], [R + 0.01, 0.062], [R - 0.005, 0.058], [R - 0.008, 0.03]], 72, turnX(Math.PI / 2), brass);
      const rim = Array.from({ length: 64 }, (_, k) => { const x = Math.cos((k / 64) * Math.PI * 2), y = Math.sin((k / 64) * Math.PI * 2); return p.vertex([x * R, y * R, 0.03], [0, 0, 1], [x * R, y * R], { ao: 7 }, [0.5 + x * 0.5, 0.5 + y * 0.5]); }), o = p.vertex([0, 0, 0.03], [0, 0, 1], [0, 0], { ao: 7 }, [0.5, 0.5]);
      rim.forEach((v, k) => p.i.push(o, v, rim[(k + 1) % 64]));
    }, own), m);
    this.needle = made("figure", (p) => { p.poly([[-0.007, -0.07, 0], [0.007, -0.07, 0], [0.0045, 0.2, 0], [0, 0.262, 0], [-0.0045, 0.2, 0]], [0, 0, 1], I, { ao: 4, extra: [-1, 0] }); p.lathe([[0.02, -0.003], [0.02, 0.006], [0.008, 0.012], [0, 0.013]], 20, turnX(Math.PI / 2), brass); }, own);
    this.read(0, 100, 10, ""); this.set();
  }
  /** Gigabytes used, how many more there is room for, how few of them call for a warning, and a line about the order in hand. */
  read(used: number, left: number, few: number, line: string) {
    const limit = Math.max(1, used + left), step = marks(limit), warn = Math.max(0, limit - few); this.want = used / limit;
    const label = `${Math.round(limit)}|${used.toFixed(1)}|${Math.round(left)}|${line}`;
    if (label === this.drawn) return;
    this.drawn = label;
    const { c } = this, serif = '"Palatino Linotype",Palatino,Georgia,serif', from = Math.PI * 0.78, sweep = Math.PI * 1.44, a = (v: number) => from + (v / limit) * sweep;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#fff"; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); c.textAlign = "center"; c.textBaseline = "middle"; c.letterSpacing = "0px";
    c.lineWidth = 34; c.strokeStyle = "#9c3a22"; c.beginPath(); c.arc(0, 0, 402, a(warn), a(limit)); c.stroke();
    c.strokeStyle = c.fillStyle = "#1a2230"; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 424, from, from + sweep); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 380, from, from + sweep); c.stroke();
    for (let v = 0; v <= (limit / step) * 4 + 1e-6; v++) { const g = a((v / 4) * step), big = v % 4 === 0; c.lineWidth = big ? 7 : 3; c.beginPath(); c.moveTo(Math.cos(g) * 424, Math.sin(g) * 424); c.lineTo(Math.cos(g) * (big ? 362 : 396), Math.sin(g) * (big ? 362 : 396)); c.stroke(); if (big) { c.font = `600 ${limit < 1000 ? 56 : 44}px ${serif}`; c.fillText(String((v / 4) * step), Math.cos(g) * 318, Math.sin(g) * 318); } }
    c.font = `600 50px ${serif}`; c.letterSpacing = "8px"; c.fillText("DISK · DISQUE", 0, 116, 420); c.letterSpacing = "0px"; c.font = `italic 46px ${serif}`; c.fillStyle = "#5a2a1c"; c.fillText(`${used.toFixed(1)} GB · room for ${Math.round(left)}`, 0, 172, 380);
    c.fillStyle = "#1a2230"; c.fillRect(-190, 250, 380, 92); c.fillStyle = "#f4ead2"; c.font = `600 50px ${serif}`; c.fillText(line || "no order in hand", 0, 298, 350);
    this.texture.needsUpdate = true;
  }
  private set() { place(this.needle, gaugeAt().multiply(move(0, 0, 0.036)).multiply(new Matrix4().makeScale(GAUGE.r / 0.36, GAUGE.r / 0.36, 1)).multiply(turnZ(-(Math.PI * 1.28 - Math.PI * 1.5) + Math.PI * 0.5 - Math.max(0, this.angle) * Math.PI * 1.44))); }
  update(dt: number) {
    if (this.angle < 0 || motion.still) { this.angle = this.want; this.speed = 0; } else { const a = (this.want - this.angle) * 14 - this.speed * 2.6; this.speed += a * dt; this.angle += this.speed * dt; if (Math.abs(this.speed) < 1e-5 && Math.abs(this.want - this.angle) < 1e-5) return; }
    this.set();
  }
  touch(from: Vector3, dir: Vector3) { return hitBox(gaugeAt(), [-GAUGE.r, -GAUGE.r, 0], [GAUGE.r, GAUGE.r, 0.07], from, dir); }
}
