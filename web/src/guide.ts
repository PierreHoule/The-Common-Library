// "Guide me": small brass lamps rise from the floor along the way, and a clip-on lamp marks the book itself.

import { Matrix4, Vector3, type Mesh } from "three";
import { frame, Part } from "./build.ts";
import type { Placed } from "./books.ts";
import { GALLERY, STAIR_X, STAIR_Z } from "./plan.ts";
import { before, route, spaced, type Point } from "./route.ts";
import { WAY } from "./shaders.ts";
import { motion, place, put, smooth, surface, tex, U } from "./stage.ts";
import { floor } from "./walk.ts";

const GAP = 0.8, MOST = 52, SUNK = 0.17;
interface Lamp { at: Vector3; up: number; meshes: Mesh[]; delay: number }

export class Guide {
  target: Placed | null = null;
  /** Called when the visitor has arrived. */
  arrived: () => void = () => {};
  private lamps: Lamp[] = []; private spare: Mesh[][] = []; private end: Point = [0, 0, 0]; private passed = 0; private strayed = 0; private on = false; private clip: Mesh[]; private clipAt = new Vector3(); private clipUp = 0;
  private make: () => Mesh[];

  constructor() {
    const brass = surface("brass", [tex.stone]), glow = surface("glow", []), I = new Matrix4(), body = new Part(), light = new Part(), arm = new Part(), bulb = new Part();
    body.lathe([[0.036, -0.02], [0.036, 0.008], [0.028, 0.014], [0.012, 0.024], [0.014, 0.036], [0.021, 0.04], [0.021, 0.044], [0, 0.044]], 18, I);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; body.tube([[Math.cos(a) * 0.018, 0.043, Math.sin(a) * 0.018], [Math.cos(a) * 0.02, 0.07, Math.sin(a) * 0.02], [Math.cos(a) * 0.016, 0.1, Math.sin(a) * 0.016]], 0.0018, 5, I); }
    body.lathe([[0.026, 0.098], [0.024, 0.104], [0.012, 0.116], [0.005, 0.122], [0.007, 0.13], [0, 0.136]], 18, I);
    light.lathe([[0, 0.046], [0.008, 0.05], [0.0115, 0.064], [0.007, 0.08], [0, 0.094]], 12, I, { extra: [0.75, 0] });
    const bodies = body.geometry(), lights = light.geometry();
    this.make = () => this.spare.pop() ?? [put(bodies, brass), put(lights, glow)];
    // The clip: x across the shelf, y up, z out of it, from the edge of the board above the book.
    arm.box(0, 0.004, 0.004, 0.022, 0.03, 0.016, I, { bevel: 0.003 });
    arm.tube([[0, 0.006, 0.01], [0, 0.012, 0.05], [0, 0.002, 0.085], [0, -0.02, 0.098]], 0.0035, 7, I);
    arm.lathe([[0.024, -0.05], [0.022, -0.042], [0.012, -0.026], [0.006, -0.02], [0, -0.018]], 18, new Matrix4().makeTranslation(0, 0, 0.1).multiply(new Matrix4().makeRotationX(0.35)));
    bulb.lathe([[0, -0.052], [0.008, -0.047], [0.009, -0.04], [0, -0.03]], 10, new Matrix4().makeTranslation(0, 0, 0.1).multiply(new Matrix4().makeRotationX(0.35)), { extra: [0.9, 0] });
    this.clip = [put(arm.geometry(), brass), put(bulb.geometry(), glow)];
    for (const m of this.clip) m.visible = false;
  }

  /** Light the way to a book. */
  lead(from: Point, b: Placed) {
    this.stop();
    this.target = b; this.on = true;
    this.end = before(b.centre.x, b.centre.y, b.centre.z, b.angle, b.level);
    this.lay(from, 0.05);
    const top = b.centre.y + (b.lean > 1 ? b.w : b.h) / 2 + 0.03, out = frame(b.angle, 7.6 + 0.004, top), x = -b.centre.x * Math.sin(b.angle) + b.centre.z * Math.cos(b.angle);
    out.multiply(new Matrix4().makeTranslation(x, 0, 0));
    for (const m of this.clip) { place(m, out); m.visible = true; }
    this.clipAt.set(0, -0.05, 0.12).applyMatrix4(out);
  }
  private lay(from: Point, pace: number) {
    const way = route(from, this.end), points = spaced(way, GAP, 0.7).slice(0, MOST);
    this.passed = this.strayed = 0;
    points.forEach((p, k) => {
      // To the right of the way if there is floor there; on the stair, towards the outside of the step.
      const q = points[k + 1] ?? this.end, l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, sx = -(q[2] - p[2]) / l, sz = (q[0] - p[0]) / l;
      let spot: Point = p;
      const stair = Math.hypot(p[0] - STAIR_X, p[2] - STAIR_Z), aloft = p[1] > 0.02 && p[1] < GALLERY - 0.02;
      if (aloft) spot = [STAIR_X + ((p[0] - STAIR_X) / stair) * 0.8, 0, STAIR_Z + ((p[2] - STAIR_Z) / stair) * 0.8];
      else for (const off of [0.34, 0.22]) if (floor(p[0] + sx * off, p[2] + sz * off, p[1]) === p[1]) { spot = [p[0] + sx * off, p[1], p[2] + sz * off]; break; }
      // Steps are level, so the lamp stands on its own step.
      const y = aloft ? Math.max(0, Math.ceil((p[1] / GALLERY) * 15 - 0.5) / 15) * GALLERY : p[1];
      this.lamps.push({ at: new Vector3(spot[0], y, spot[2]), up: 0, meshes: this.make(), delay: k * pace });
    });
  }
  /** Put the lamps out. The one at the book goes last. */
  stop() { this.on = false; this.target = null; }

  update(dt: number, eye: { x: number; y: number; z: number }) {
    if (!this.on && !this.lamps.length && this.clipUp <= 0) return;
    if (this.on) {
      let near = Infinity, index = 0;
      this.lamps.forEach((l, k) => { const d = Math.hypot(l.at.x - eye.x, (l.at.y - eye.y) * 1.5, l.at.z - eye.z); if (d < near) { near = d; index = k; } });
      if (near < 1.1) this.passed = Math.max(this.passed, index);
      const left = Math.hypot(this.end[0] - eye.x, (this.end[1] - eye.y) * 2, this.end[2] - eye.z);
      this.strayed = near > 2.4 && left > 2 ? this.strayed + dt : 0;
      if (this.strayed > 0.8) { for (const l of this.lamps) l.delay = -1; const old = this.lamps; this.lamps = []; this.lay([eye.x, eye.y, eye.z], 0.03); this.lamps = [...old, ...this.lamps]; }
      if (left < 0.9) { this.on = false; this.arrived(); }
    }
    const lit: [number, Vector3, number][] = [], jump = motion.still ? 1 : 0, first = this.lamps.findIndex((l) => l.delay >= 0);
    this.lamps = this.lamps.filter((l, k) => {
      const want = this.on && l.delay >= 0 && k - Math.max(0, first) >= this.passed - 1;
      if (want && l.delay > 0 && !jump) l.delay = Math.max(0, l.delay - dt); else l.up = jump ? Number(want) : Math.min(1, Math.max(0, l.up + (want ? dt * 2.6 : -dt * 1.8)));
      const y = -SUNK * (1 - smooth(l.up)), m = new Matrix4().makeTranslation(l.at.x, l.at.y + y, l.at.z);
      for (const mesh of l.meshes) { place(mesh, m); mesh.visible = l.up > 0; }
      if (l.up > 0.02) lit.push([Math.hypot(l.at.x - eye.x, l.at.y - eye.y, l.at.z - eye.z), new Vector3(l.at.x, l.at.y + 0.075 + Math.max(0, y + 0.07), l.at.z), 0.105 * smooth(l.up)]);
      if (!want && l.up <= 0) { this.spare.push(l.meshes); for (const mesh of l.meshes) mesh.visible = false; return false; }
      return true;
    });
    this.clipUp = Math.min(1, Math.max(0, this.clipUp + (this.target ? dt * 1.5 : -dt * 2) + (jump ? (this.target ? 1 : -1) : 0)));
    for (const m of this.clip) m.visible = this.clipUp > 0.02;
    if (this.clipUp > 0) lit.push([0, this.clipAt, 0.05 * this.clipUp]);
    lit.sort((a, b) => a[0] - b[0]);
    U.uWayCount.value = Math.min(WAY, lit.length);
    lit.slice(0, WAY).forEach(([, p, power], k) => U.uWay.value[k].set(p.x, p.y, p.z, power * U.uPower.value));
  }
/** A place a few steps along the way, for the visitor to look towards. */
  get ahead() { const l = this.lamps[Math.min(this.lamps.length - 1, 4)]; return l?.at.clone().setY(l.at.y + 0.75) ?? null; }
  get burning() { return this.lamps.filter((l) => l.up > 0.5).length; }
}
