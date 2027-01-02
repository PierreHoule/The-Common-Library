// The lift between the library and the Closed Stacks: its car in the shaft beside the passage, and the same car in the stacks.

import { AdditiveBlending, Matrix4, type Mesh } from "three";
import type { Below } from "./below.ts";
import { car, gate, leaves, type Kit } from "./deepbuild.ts";
import { heading, lasts, LEVEL, PACE, PICK, progress, RUN, THROAT } from "./deep.ts";
import { Part } from "./build.ts";
import { LIFT } from "./plan.ts";
import { car as cabin, DECK } from "./ring.ts";
import { journey } from "./liftplan.ts";
import { CROWN, mix, motion, place, put, smooth, surface, tex, tween, U } from "./stage.ts";

/** The materials of the stacks, as the library has them. What it has no use for is left out. */
const AS: Record<string, string> = { oak: "oak", steel: "steel", brass: "brass", iron: "iron", bulb: "glow", pane: "pane" };
function hang(kit: Kit) {
  const out: Mesh[] = [];
  for (const [kind, part] of Object.entries(kit)) {
    const name = AS[kind]; if (!name) continue;
    if (name === "glow") for (let k = 2; k < part.d.length; k += 4) part.d[k] = 0.75;
    const m = surface(name, [name === "oak" ? tex.oak : tex.stone]); if (name === "pane") Object.assign(m, { transparent: true, depthWrite: false, blending: AdditiveBlending });
    const mesh = put(part.geometry(), m); if (name === "pane") mesh.renderOrder = 3; out.push(mesh);
  }
  return out;
}

/** The car as it waits in the library, behind its folding gates: one in the passage, one in the sun room, and its own. */
export class Entrance {
  /** How far the gates stand open, from 0 to 1. */
  open = 0;
  /** Keep them shut, for the car is leaving. */
  shut = false;
  /** How far the car has sunk towards the stacks. Less than nothing on its way up to the sun room. */
  sunk = 0;
  /** It is on its way from one floor of the library to the other. */
  moving = false;
  /** Where it is wanted by whoever stands at the telegraph in its machine room, and how fast it is going there. */
  private goal: number | null = null; private v = 0; private most = PACE; private quick = PACE / PICK;
  /** How far the gate in the sun room stands open. */
  private high = 0; private upper: Mesh[]; private cables: Mesh;
  private car = hang(car(0.21, false)); private gates: { meshes: Mesh[]; x: number; w: number }[];
  constructor() {
    this.gates = [{ meshes: hang(gate(LIFT.half - 0.01, LIFT.high - 0.06)), x: -1.08, w: LIFT.half - 0.01 }, { meshes: hang(leaves()), x: LIFT.x + LIFT.car - 0.01, w: 0.71 }];
    this.upper = hang(gate(0.77, 2.2)); for (const m of this.upper) m.layers.enable(CROWN);
    const rope = new Part(); for (const x of [-0.08, 0.08]) for (const z of [-0.12, 0.12]) rope.tube([[x, 0, z], [x, 1, z]], 0.011, 4, new Matrix4()); this.cables = put(rope.geometry(), surface("iron", [tex.stone]));
    this.settle();
  }
  /** At which floor of the library it waits, if it does: 0 in the passage, 1 in the sun room. */
  get at() { return this.moving || this.sunk > 0.01 ? -1 : this.sunk < -DECK + 0.01 ? 1 : this.sunk > -0.01 ? 0 : -1; }
  settle() {
    cabin.y = -this.sunk; const over = DECK + 2.36, foot = Math.max(-6, 2.52 - this.sunk);
    place(this.cables, new Matrix4().makeTranslation(LIFT.x, foot, LIFT.z).multiply(new Matrix4().makeScale(1, Math.max(0.01, over - foot), 1)));
    for (const m of this.upper) fold(m, 0.77, 1 - 0.86 * smooth(this.high), new Matrix4().makeTranslation(LIFT.x - 1.4, DECK, LIFT.z));
    for (const m of this.car) place(m, new Matrix4().makeTranslation(LIFT.x, -this.sunk, LIFT.z));
    for (const { meshes, x, w } of this.gates) for (const m of meshes) fold(m, w, 1 - 0.86 * smooth(this.open), new Matrix4().makeTranslation(x, x < -1.2 ? -this.sunk : 0, LIFT.z));
    const lamp = U.uRingColour.value.at(-1) as { x: number; y: number; z: number; own?: number[] } | undefined;
    if (lamp) { lamp.own ??= [lamp.x, lamp.y, lamp.z]; const k = Math.max(0, 1 - Math.abs(this.sunk) / 2.4); [lamp.x, lamp.y, lamp.z] = lamp.own.map((v) => v * k); }
  }
  update(dt: number, who: { x: number; z: number; y: number }) {
    const below = who.y < 1 && who.y > -1 && who.x < 1.2 && Math.abs(who.z - LIFT.z) < 1.15 && who.x > -4.4, above = who.y > DECK - 1 && who.x > -6 && who.x < -1.4 && Math.abs(who.z - LIFT.z) < 1.5, at = this.at;
    const next = (on: boolean, was: number) => (motion.still ? Number(on) : on ? Math.min(1, was + dt / 0.9) : Math.max(0, was - dt / 1.1)), open = next(!this.shut && below && at === 0, this.open), high = next(!this.shut && above && at === 1, this.high);
    if (open !== this.open || high !== this.high) { this.open = open; this.high = high; this.settle(); }
    // It comes for whoever walks up to it, wherever it has been sent.
    if ((this.goal !== null || (!this.shut && !this.moving)) && ((below && at !== 0) || (above && at !== 1))) void this.go(above); else if (this.goal !== null) this.run(Math.min(dt, 0.05));
  }
  /** Send it to a depth, for whoever watches it from its machine room. The answer is how many seconds that takes, or 0 if it is there or cannot go now. */
  send(depth: number) {
    if (this.moving && this.goal === null) return 0; const far = Math.abs(depth - this.sunk); if (far < 0.01 && this.goal === null) return 0;
    if (motion.still) { this.sunk = depth; this.settle(); return 0; }
    this.goal = depth; this.moving = this.shut = true; [this.most, this.quick] = far < 6.2 && Math.abs(this.v) < 2 ? [2, 1.2] : [PACE, PACE / PICK]; return journey(this.sunk, depth);
  }
  /** One step on that way: never faster than its pace, never with a jolt, and slowly at the end. */
  private run(dt: number) {
    if (this.open > 0 || this.high > 0) return; const left = this.goal! - this.sunk, want = Math.sign(left) * Math.min(this.most, Math.sqrt(2 * this.quick * Math.abs(left))), by = this.quick * 1.15 * dt; this.v += Math.max(-by, Math.min(by, want - this.v));
    if (Math.abs(left) <= Math.abs(this.v) * dt * 1.05 + 1e-4 && Math.abs(this.v) < 0.7) { this.sunk = this.goal!; this.rest(); } else this.sunk += this.v * dt; this.settle();
  }
  /** Somebody in it goes up or down with the camera of a path, which was there before: it goes with them. `null`: nobody does. */
  bear(y: number | null) {
    if (y !== null) { this.trips++; this.goal = null; this.v = 0; this.shut = false; this.borne = this.moving = true; this.sunk = -y; this.settle(); } else if (this.borne) { this.borne = this.moving = false; this.sunk = this.sunk < -DECK / 2 ? -DECK : 0; this.settle(); }
  }
  private borne = false; /** Each order has its number, and only the last one counts. */ private trips = 0;
  /** Wait in the passage or in the sun room, at once, whatever it was doing. */
  put(up: boolean) { this.trips++; this.rest(); this.borne = false; this.sunk = up ? -DECK : 0; this.settle(); }
  /** It has arrived, or its order no longer counts. */
  private rest() { this.goal = null; this.v = 0; this.moving = this.shut = false; }
  /** From the passage to the sun room or back again, once its gates are shut. `ride` is told how high its floor is. */
  async go(up: boolean, ride: (y: number) => void = () => {}) {
    const mine = ++this.trips; if (this.goal !== null) this.rest(); while (this.moving) await new Promise((f) => setTimeout(f, 30)); if (mine !== this.trips) return;
    // From far below one sees only the end of its way up.
    if (this.sunk > 4.4) this.sunk = 4.4; const from = this.sunk, to = up ? -DECK : 0; if (Math.abs(from - to) < 0.01) return ride(-to);
    const was = this.shut; this.moving = this.shut = true; while (this.open > 0 || this.high > 0) await new Promise((f) => setTimeout(f, 30)); if (mine !== this.trips) return;
    await tween(4.6, (k) => { if (mine !== this.trips) return; this.sunk = mix(from, to, smooth(k)); this.settle(); ride(-this.sunk); }); if (mine !== this.trips) return; this.moving = false; this.shut = was; this.settle();
  }
}
/** Fold a gate: every corner is drawn towards the post on its own side. */
function fold(mesh: Mesh, w: number, k: number, at: Matrix4) {
  const p = mesh.geometry.getAttribute("position"), own = (mesh.userData.own ??= Float32Array.from(p.array as Float32Array)) as Float32Array;
  if (mesh.userData.k !== k) { mesh.userData.k = k; for (let i = 0; i < p.count; i++) { const z = own[i * 3 + 2]; p.setZ(i, Math.sign(z) * (w - (w - Math.abs(z)) * k)); } p.needsUpdate = true; }
  place(mesh, at);
}

/** The car in the stacks. */
export class Lift {
  /** The floor at which it waits, and the height of its own floor in the building's measure. */
  floor = 0; y = 0; moving = false;
  open = 1; private turn = heading(0); private below: Below; private dark: (on: boolean) => Promise<void>;
  constructor(below: Below, dark: (on: boolean) => Promise<void>) { this.below = below; this.dark = dark; }
  /** The floor at which one can step in or out, if there is one now. */
  get at() { return !this.moving && this.open > 0.7 ? this.floor : -1; }
  /** Which way its doors look. */
  get facing() { return this.turn; }
  draw() { this.below.car(this.y, 0.5, this.turn - Math.PI / 2, 1 - 0.86 * smooth(this.open)); }
  private trip = 0; private hurry: (() => void) | null = null;
  /** Whether so much of the ride is left that it is worth skipping. */
  skippable = false;
  /** Leave out the middle of the ride. The lights dip, and it slows down before the floor it is going to. */
  skip() { this.hurry?.(); }
  /** Go up or down to a height, in full or until somebody would rather skip it. The answer is whether they did, and then the lights are down. */
  private async run(goal: number, turn: number, dip = false) {
    const mine = this.trip, start = this.y, far = Math.abs(goal - start), way = Math.sign(goal - start), t0 = this.turn, long = lasts(far); let cut = false, over = false, dark: Promise<void> | null = null;
    const hurried = new Promise<void>((f) => { this.hurry = () => { if (!this.skippable) return; cut = true; this.skippable = false; f(); } });
    const whole = tween(long, (k) => {
      if (mine !== this.trip || over) return;
      const gone = progress(k * long, far); this.y = start + way * gone; this.turn = mix(t0, turn, smooth(k)); this.skippable = !cut && far - gone > RUN + 4;
      if (dip && far - gone < 3.5) dark ??= this.dark(true);
    });
    await Promise.race([whole, hurried]); this.hurry = null;
    if (cut) { await this.dark(true); over = true; } else await dark;
    this.skippable = false; return cut;
  }
  /** Hang at a height, with its gates so far open, as a film wants it: `end` is the floor that says which way its doors look. */
  hold(y: number, open: number, end: number) { this.trip++; this.moving = true; this.y = y; this.open = open; this.turn = heading(end % 3); }
  /** Wait at a floor, at once, whatever it was doing. */
  set(floor: number) { this.trip++; this.moving = false; this.floor = floor; this.y = 0 - floor * LEVEL; this.turn = heading(floor % 3); this.open = 1; }

  /**
   * Go to a floor. The whole way is gone in full, however long, unless somebody skips it. `from`: how many metres above or below it to begin, for whoever has not been in it so far.
   */
  async go(floor: number, from: number | null = null) {
    if (this.moving) return;
    this.moving = true; const mine = ++this.trip;
    const goal = 0 - floor * LEVEL, end = heading(floor % 3), gates = (to: number) => { const was = this.open; return tween(0.55 * Math.abs(to - was), (k) => { if (mine === this.trip) this.open = mix(was, to, k); }); };
    if (from === null) await gates(0); else { this.open = 0; this.y = goal + from; this.turn = end; }
    const start = this.y, far = Math.abs(goal - start), way = Math.sign(goal - start), t0 = this.turn, d = ((end - t0 + Math.PI * 1.5) % Math.PI) - Math.PI / 2, t1 = t0 + d;     // its two ends are alike, so it never turns further than a third of a half turn
    if (far > 0.01 && motion.still) { if (from === null) await this.dark(true); this.y = goal; this.turn = end; await this.dark(false); }
    else if (far > 0.01 && await this.run(goal, t1) && mine === this.trip) {
      this.turn = end; void this.dark(false);
      await tween(PICK, (k) => { if (mine === this.trip) this.y = goal - way * RUN * (1 - k) ** 2; });
    }
    if (mine !== this.trip) return;
    this.y = goal; this.turn = end; this.floor = floor;
    await gates(1); this.moving = false;
  }
  /** Rise all the way to the library. At the end the lights are down. */
  async leave() {
    const mine = ++this.trip; this.moving = true; await tween(0.55, (k) => { if (mine === this.trip) this.open = 1 - k; });
    await this.run(Lift.ABOVE, this.turn, true); this.moving = false;
  }
  /** How far above the first floor it comes out of the library: in its shaft of stone, out of sight of the painted sky. */
  static readonly ABOVE = THROAT - 4.6;
}
