// What moves in the lift's machine room, and only when the real lift moves: the great wheel with the shaft of its motor, the ropes, the
// two small wheels, the brake, the governor, the needles, the little car on the long scale, the counterweight in the shaft and the
// telegraph. Everything follows from one number, how deep the car is, and from how fast that changes. And the door to the room.

import { Box3, ExtrudeGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, Vector3, type IUniform, type Object3D, type ShaderMaterial } from "three";
import { dice, Part } from "./build.ts";
import { leaning } from "./enginepaint.ts";
import { dialled, LOWEST, pointedAt, shown, swung, WORKS } from "./liftplan.ts";
import { BALLS, HANGS, HEAD, METERS, type Moving } from "./machine.ts";
import { liftDoorAt } from "./posts.ts";
import { ANNEXE, motion, place, put, smooth, surface, tex, U, WITHIN } from "./stage.ts";

const X = (a: number) => new Matrix4().makeRotationX(a), Y = (a: number) => new Matrix4().makeRotationY(a), Z = (a: number) => new Matrix4().makeRotationZ(a), T = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
/** The wheel does not stand quite straight when nothing has moved yet. */
const REST = 0.2;

export class Engine {
  /** Everything that moves, for whoever shows or hides the room. */
  readonly meshes: Mesh[] = [];
  private parts = new Map<string, { at: Matrix4; meshes: Mesh[] }>(); private run = { value: { x: 0, y: 0 } };
  /** How deep the car is, how fast it sinks, in metres and seconds, and how much faster it grows. */
  private depth = 0; private pace = 0; private push = 0; private round = 0; private free = 0; private pull = 0; private ordered = dialled(1); private turned = dialled(1); private volts = 500; private first = true; private foot = NaN;
  /** `skin`: a surface of the room, with values of its own if it needs them. */
  constructor(moving: Moving[], skin: (kind: string, own?: Record<string, IUniform>) => ShaderMaterial, to: Object3D) {
    const all = new Map<string, ShaderMaterial>(); for (const { name, kit, at } of moving) { const meshes = Object.entries(kit).map(([kind, part]) => { let m = all.get(kind); if (!m) all.set(kind, (m = skin(kind, kind === "rope" ? { uRun: this.run } : undefined))); return put(part.geometry(), m, to, WITHIN); }); this.meshes.push(...meshes); this.parts.set(name, { at, meshes }); }
    this.settle();
  }
  private set(name: string, ...by: Matrix4[]) { const p = this.parts.get(name)!, m = by.reduce((a, b) => a.multiply(b), p.at.clone()); for (const q of p.meshes) place(q, m); }
  /** The telegraph's handle goes to a place on its dial, and somebody pulls the lever. */
  order(stop: number) { this.ordered = dialled(stop); this.pull = 1; }
  /** The place on the dial that is pointed at, and how far away it is. */
  dial(from: Vector3, way: Vector3) {
    const m = this.parts.get("hand")!.at, un = m.clone().invert(), p = from.clone().applyMatrix4(un), d = way.clone().transformDirection(un), s = -p.z / d.z; if (!(s > 0) || d.z > 0) return null; const x = p.x + d.x * s, y = p.y + d.y * s, r = Math.hypot(x, y); return r > 0.27 ? null : { far: s, stop: r < 0.06 ? -1 : pointedAt(Math.atan2(x, y)) };
  }
  /** Where a place on the dial is in the room, and where one stands to turn to it. */
  dialAt(k: number) { const m = this.parts.get("hand")!.at, a = dialled(k), v = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(m).toArray(), b = v(0, 0, 0.75); return { at: v(Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0), before: [b[0], b[2]] }; }
  /** `depth`: how far below the library the floor of the car is now. `seen`: whether anybody is there to see it. */
  update(dt: number, depth: number, seen: boolean) {
    const speed = dt > 0 && !this.first ? (depth - this.depth) / dt : 0; this.first = false; this.depth = depth; const real = Math.abs(speed) < 14 ? speed : 0, was = this.pace; this.pace += (real - this.pace) * (1 - Math.exp(-dt * 14)); if (Math.abs(this.pace) < 0.002) this.pace = 0;
    this.push += ((this.pace - was) / Math.max(dt, 1e-3) - this.push) * (1 - Math.exp(-dt * 6)); this.round += this.pace * dt * 1.5; const near = (v: number, to: number, by: number) => (motion.still ? to : v + (to - v) * (1 - Math.exp(-dt * by)));
    this.free = near(this.free, Math.abs(this.pace) > 0.01 ? 1 : 0, 9); this.pull = near(this.pull, 0, 1.3); this.turned = near(this.turned, this.ordered, 7); this.volts = near(this.volts, 500 - 26 * Math.min(1, Math.abs(this.push) / 4), 5); if (seen) this.settle();
  }
  private settle() {
    const s = this.depth, v = Math.abs(this.pace), W = WORKS, wheel = REST - s / W.wheel.rope, B = BALLS, up = swung(this.pace), out = B.a + B.on * B.arm * Math.sin(up), high = B.top - B.on * B.arm * Math.cos(up), low = high - Math.sqrt(B.link ** 2 - (out - B.b) ** 2), lean = Math.asin((out - B.b) / B.link);
    U.uWheel.value = wheel % (2 * Math.PI); this.run.value.x = ((s % 2.9) + 2.9) % 2.9; this.run.value.y = v; this.set("wheel", Z(wheel)); this.set("ropes"); this.set("sheave0", Z(s / W.sheave)); this.set("sheave1", Z(-s / W.sheave)); this.hang(Math.max(-14, s - LOWEST));
    this.set("shoe", Z(0.016 * this.free)); this.set("load", T(0, 0.055 * this.free, 0)); for (const k of [0, 1]) { const g = Y(this.round + k * Math.PI); this.set(`arm${k}`, T(0, B.top, 0), g, T(B.a, 0, 0), Z(up)); this.set(`link${k}`, g, T(B.b, low, 0), Z(-lean)); } this.set("sleeve", T(0, low, 0), Y(this.round));
    this.set("hand", Z(-shown(s))); this.set("order", Z(-this.turned)); this.set("lever", X(-0.28 + 0.62 * Math.max(this.free, Math.min(1, this.pull * 1.4)))); this.set("little", T(0, -Math.max(0, Math.min(LOWEST, s)) / 200, 0)); this.set("counter", T(0, -Math.max(0, Math.min(LOWEST, LOWEST - s)) / 200, 0));
    // What the motor draws: enough to overcome the friction, and much more while it sets some eight tons going.
    const load = [v > 0.01 ? 60 + 9 * v + 55 * Math.abs(this.push) : 0, this.volts, v, 1.9 + (4.2 * Math.max(0, s)) / LOWEST]; METERS.forEach(([, , most], k) => this.set(`needle${k}`, Z(leaning(load[k] / most))));
  }
  /** The counterweight, so far from its highest place, and the lower ends of its cables. Under the last stones of the shaft nobody sees them. */
  private hang(by: number) {
    this.set("weight", T(0, by, 0)); this.set("hoist"); const foot = Math.max(-6, HANGS + by); if (foot === this.foot) return; this.foot = foot;
    for (const { geometry: g } of this.parts.get("hoist")!.meshes) { const p = g.getAttribute("position"), u = g.getAttribute("uv"); for (let k = 0; k < p.count; k++) if (p.getY(k) < HEAD - 0.01) { p.setY(k, foot); u.setX(k, -foot); } p.needsUpdate = u.needsUpdate = true; }
  }
  /** What its instruments show just now, for the tests. */
  get shows() { return { foot: this.foot, depth: this.depth, pace: this.pace, wheel: REST - this.depth / WORKS.wheel.rope, balls: swung(this.pace), brake: this.free, hand: shown(this.depth), order: this.turned }; }
}

/** The door from the Sorting Hall. It swings into the machine room for whoever comes near, and shuts behind them. */
export class LiftDoor {
  open = 0;
  /** The place of the doorway, for whoever wants to know if it can be seen. */
  readonly box = new Box3(new Vector3(-0.5, 0, -0.3), new Vector3(0.5, 2.1, 0.02)).applyMatrix4(liftDoorAt());
  private leaf: Mesh[];
  constructor() {
    const w = WORKS.door.w - 0.01, spring = WORKS.door.spring, thick = 0.045, r = dice(17), made = (kind: string, fill: (p: Part) => void) => { const p = new Part(); fill(p); return put(p.geometry(), surface(kind, [kind === "oak" ? tex.oak : tex.stone]), undefined, ANNEXE); }, I = new Matrix4();
    this.leaf = [made("oak", (p) => { const s = new Shape(); s.moveTo(0, 0.012); s.lineTo(-w, 0.012); s.lineTo(-w, spring); s.absarc(-w / 2, spring, w / 2, Math.PI, 0, true); s.closePath(); p.add(new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 24 }), T(0, 0, -thick / 2), { seed: r(), grain: 1 });
      for (const side of [1, -1]) for (let k = 0; k < 5; k++) { const c = -w * ((k + 0.5) / 5), top = spring + Math.sqrt(Math.max(0, (w / 2) ** 2 - (Math.abs(c + w / 2) + w / 10) ** 2)) - 0.03; p.box(c, top / 2 + 0.015, side * (thick / 2 + 0.004), w / 5 - 0.008, top - 0.02, 0.012, I, { seed: r(), grain: 1, bevel: 0.004 }); } }),
      made("iron", (p) => { for (const side of [1, -1]) for (const y of [0.36, 1.02, 1.62]) { p.box(-w / 2 + 0.02, y, side * (thick / 2 + 0.013), w - 0.08, 0.07, 0.01, I, { bevel: 0.002 }); for (let k = 0; k < 6; k++) p.lathe([[0.013, 0], [0.01, 0.006], [0, 0.009]], 8, T(-0.09 - k * 0.145, y, side * (thick / 2 + 0.018)).multiply(X((side * Math.PI) / 2))); } }),
      made("brass", (p) => { for (const side of [1, -1]) { p.box(-w + 0.1, 1.2, side * (thick / 2 + 0.014), 0.06, 0.2, 0.008, I, { bevel: 0.002 }); p.lathe([[0.024, 0], [0.024, 0.006], [0.011, 0.012], [0.011, 0.04], [0.024, 0.05], [0.027, 0.062], [0.018, 0.074], [0, 0.077]], 18, T(-w + 0.1, 1.22, side * (thick / 2 + 0.016)).multiply(X((side * Math.PI) / 2))); } for (const y of [0.36, 1.02, 1.62]) p.lathe([[0.012, y - 0.05], [0.014, y - 0.045], [0.014, y + 0.045], [0.012, y + 0.05]], 12, I); })];
    for (const l of this.leaf) l.layers.enable(WITHIN); this.settle();          // it is also seen from the car, through the window on the shaft
  }
  private settle() { const m = liftDoorAt().multiply(T((WORKS.door.w - 0.01) / 2, 0, -0.255)).multiply(Y(-1.92 * smooth(this.open))); for (const l of this.leaf) place(l, m); }
  update(dt: number, who: { x: number; y: number; z: number }) {
    const [x, , z] = new Vector3(0, 0, -0.15).applyMatrix4(liftDoorAt()).toArray(), want = Math.hypot(who.x - x, who.z - z) < 2.1 && who.y < 1 && who.y > -1 ? 1 : 0, was = this.open; this.open = motion.still ? want : want > was ? Math.min(1, was + dt / 0.95) : Math.max(0, was - dt / 1.5); if (this.open !== was) this.settle();
  }
}

/** The window between the machine room and the shaft: where it is, and what hides it while the room behind it is not drawn. */
export class ShaftWindow {
  readonly box = new Box3(new Vector3(WORKS.x - 0.1, 0, WORKS.window.from), new Vector3(WORKS.x + 0.15, WORKS.window.high, WORKS.window.to)); private blind: Mesh;
  constructor() { const w = WORKS.window, g = new PlaneGeometry(w.to - w.from + 0.1, w.high - w.low + 0.1); this.blind = put(g, new MeshBasicMaterial({ color: 0x020203 })); place(this.blind, T(WORKS.x + 0.06, (w.low + w.high) / 2, (w.from + w.to) / 2).multiply(Y(Math.PI / 2))); }
  set dark(on: boolean) { this.blind.visible = on; }
}
