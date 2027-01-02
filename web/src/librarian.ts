// The reference librarian: what they do with their body. They stand at the enquiry desk, turn their lantern to whoever comes,
// fetch volumes from the shelves on both floors, lay them on the lectern, and wait beside a book for a visitor to find it.
// What they say is in desk.ts and phrases.ts.

import { Matrix4, Quaternion, Vector3 } from "three";
import { Automaton, REST, TRAY, WAIST, type Pose } from "./automaton.ts";
import { frame } from "./build.ts";
import type { Placed, Shelves } from "./books.ts";
import { Hoist } from "./hoist.ts";
import type { Lectern } from "./lectern.ts";
import { CASE, DESK, GALLERY, HOIST, LECTERN, WING } from "./plan.ts";
import { Mover, night, rounded, spare, wrap, type Trip, type Visitor } from "./mover.ts";
import { before, route, type Point } from "./route.ts";
import { COUNTERS, Service } from "./service.ts";
import { DEN, inward, spot } from "./sortingplan.ts";
import { ANNEXE, hitBox, mix, motion, ROTUNDA, smooth, tween } from "./stage.ts";
import { depths, Tome, type Binding } from "./tome.ts";
import { floor, others } from "./walk.ts";

const TAU = Math.PI * 2, UP = 7.08;
const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z), turnY = (a: number) => new Matrix4().makeRotationY(a), turnZ = (a: number) => new Matrix4().makeRotationZ(a);
/** From a closed book's own directions to those of a book on a shelf: spine outwards, front cover to the right. */
const SHELVED = new Matrix4().makeBasis(new Vector3(0, 0, -1), new Vector3(0, 1, 0), new Vector3(1, 0, 0));
const DIAL = { rest: 0, listen: 1, search: 2, fetch: 3, guide: 4 };

export class Librarian extends Mover {
  hoist = new Hoist();
  /** The volume on the tray, if there is one. */
  carrying: Placed | null = null;
  /** What they are about. */
  doing: "nothing" | "fetching" | "guiding" = "nothing";
  /** Looking something up: the iris narrows and the hand of the dial moves. */
  searching = false;
  /** Taking the book back, because it is no longer wanted. */
  returning = false;
  /** When they come to your side of the desk, and when they attend to somebody where they are. */
  readonly service = new Service(COUNTERS.librarian);
  /** In their alcove, or on the way there or back. */
  resting = false; private asleep = false; /** Seconds since anybody wanted anything. */ private quiet = 0; /** So many seconds more they look up at somebody. */ private up = 0;
  /** Has an errand, begun or not. */
  private called = false;
  /** Over the lectern with a book. That is not broken off half way. */
  private laying = false;
  private taking: Placed | null = null; private shelves: Shelves; private lectern: Lectern; private tome = new Tome(); private errand = 0; private tail: Promise<unknown> = Promise.resolve();
  private gaze: Vector3 | null = null; private still = 0; /** Seconds until they take a few steps, when nobody is there. */ private roam = 45; private idle = { next: 0, at: new Vector3() }; private bob = { pitch: 0, roll: 0 };
  /** How the book lies on the tray: from upright, 0, to flat, a quarter turn; and turned to suit whoever will read it. */
  private hold = { tip: Math.PI / 2, spin: 0, free: null as Matrix4 | null }; private place = { x: 0, y: 0, z: 0, r: 0.21 };

  constructor(shelves: Shelves, lectern: Lectern) {
    super(new Automaton());
    this.shelves = shelves; this.lectern = lectern;
    const [x, , z] = this.post(Math.PI / 2 + 0.38);
    this.body.x = x; this.body.z = z; this.face = this.body.heading = Math.atan2(-x, 6.2 - z);
    this.body.set(); others.push(this.place);
  }

  // ---- Errands: one at a time ----

  /** A new errand calls off the last. That one first puts back what it carries, and only then does the new one begin. */
  private run<T>(work: (ok: () => boolean) => Promise<T>): Promise<T | null> {
    const mine = ++this.errand, ok = () => mine === this.errand, before = this.tail;
    this.trip?.done(false); this.called = true;
    const all = (async () => { await before; return ok() ? work(ok) : null; })();
    this.tail = all.then(() => { if (ok()) { this.doing = "nothing"; this.called = false; void this.home(); } }, console.error);
    return all;
  }
  /** Look up for a moment. */
  look(seconds: number) { this.up = seconds; }
  /** At night, when nobody has wanted anything for a while, they go to their alcove in the androids' room. The bell fetches them from there, or an errand. */
  private rest() {
    const mine = this.errand, ok = () => mine === this.errand && this.drowsy(0), place = (r: number): Point => { const [x, z] = spot(DEN.alcoves[2][1], r); return [x, 0, z]; }, before = place(11.35), within = place(DEN.alcove.stand), front = inward(DEN.alcoves[2][1]); this.resting = true;
    this.tail = (async () => {
      if (await this.go(before, front, ok) && ok()) { await this.follow([before, within], front, true); this.asleep = true; await this.until(() => !ok()); this.asleep = false; await this.follow([within, before], front, true); }
      this.resting = false; if (mine === this.errand) void this.home();
    })().catch(console.error);
  }
  /** Whether it is a time to rest. Somebody who reads at the lectern keeps them up. */
  private drowsy(seconds: number) { return night() && this.quiet >= seconds && !this.service.wanted && !this.busy && !motion.still && spare.time; }
  /** Leave whatever they are doing. */
  stop() { if (this.busy) void this.run(async () => null); }
  /** On the tray, or on its way to it. */
  has(id?: number) { return id !== undefined && (this.carrying?.id === id || this.taking?.id === id); }
  get busy() { return this.called || this.carrying !== null; }

  /** Get a book from its shelf and stand at the lectern with it. Nothing is laid down yet: see `lay`. */
  private fetch(b: Placed, binding: Binding) {
    return this.run(async (ok) => {
      this.doing = "fetching";
      const [at, face] = this.reachable(b);
      if (!await this.go(at, face, ok)) return false;
      if (!ok()) return false;
      await this.take(b, binding);
      const [stand, towards] = this.beside();
      if (!ok() || !await this.go(stand, towards, ok) || !ok()) { await this.back(); return false; }
      this.gaze = null;
      // Stays here until somebody calls `lay` or `back`.
      await this.until(() => !this.carrying || (!ok() && !this.laying));
      if (this.carrying) { await this.back(); return false; }
      // Back out with the tray still high: the box for returns is in the way of whoever lowers it or turns too soon. Then a small bow.
      await tween(0.25, () => {}); await this.glide(stand, towards, () => true, true);
      this.body.want = { ...REST }; void this.nod();
      return true;
    });
  }
  /** Standing at the lectern with this book. */
  ready(b: Placed) { const [at] = this.beside(); return this.carrying === b && !this.trip && Math.hypot(this.body.x - at[0], this.body.z - at[2]) < 0.05; }
  /** Get a book, and settle when they stand at the lectern with it, or no longer bring it. */
  async bring(b: Placed, binding: Binding) {
    let over = false;
    void this.fetch(b, binding).then(() => { over = true; });
    await this.until(() => over || this.ready(b));
    return this.ready(b);
  }

  /** Lay the book on the lectern, where it becomes the lectern's own. False if there is none to lay. */
  async lay() {
    const { body, hold } = this, b = this.carrying, binding = this.tome.binding;
    if (!b || !binding || !this.ready(b)) return false;
    const rest = this.lectern.rest(binding), up = new Vector3(0, 1, 0).transformDirection(rest);
    this.laying = true;
    // Raise the tray clear of the box for returns while turning the book to face the reader, roll in with it, then tip it and let the book slide.
    const mine = new Vector3(0, 1, 0).transformDirection(this.lying()), spin = wrap(Math.atan2(up.x, up.z) - Math.atan2(mine.x, mine.z));
    this.reach(0.3, 1.36); body.want.x = 0; this.gaze = new Vector3().setFromMatrixPosition(rest);
    await tween(0.75, (k) => { hold.spin = spin * smooth(k); });
    body.want.z = 0.41; await this.glide(...this.beside(0), () => true, true);
    body.want.slope = 0.42;
    await tween(0.3, () => {});
    const q0 = new Quaternion(), q1 = new Quaternion().setFromRotationMatrix(rest), p0 = new Vector3(), p1 = new Vector3().setFromMatrixPosition(rest);
    await tween(0.95, (k) => { const from = this.lying(), e = smooth(k); q0.setFromRotationMatrix(from); p0.setFromMatrixPosition(from); hold.free = new Matrix4().makeRotationFromQuaternion(q0.slerp(q1, e)).setPosition(p0.lerp(p1, e).add(new Vector3(0, Math.sin(Math.PI * e) * 0.025, 0))); this.tome.at(hold.free); });
    this.lectern.receive(binding); this.tome.show(false); this.settled(); this.carrying = null;
    // Level again; the errand itself then takes them out of there.
    body.want.slope = REST.slope; body.want.z = REST.z; this.gaze = null; this.laying = false;
    return true;
  }
  /** Put the book back where it came from. */
  async back() {
    const b = this.carrying;
    if (!b) return;
    this.returning = true;
    const [at, face] = this.reachable(b);
    while (!await this.go(at, face, () => true)) await this.until(() => !this.trip);
    await this.take(b, this.tome.binding!, true);
    this.returning = false;
  }
  /** Stand by a book, with the lantern on it, until the visitor has found it. `from` is the side they will come from. */
  guide(b: Placed, from: Point) {
    return this.run(async (ok) => {
      this.doing = "guiding";
      const [at, face] = this.aside(b, from);
      if (!await this.go(at, face, ok) || !ok()) return false;
      this.gaze = b.centre.clone();
      const here = () => Math.hypot(this.who.x - b.centre.x, this.who.z - b.centre.z) < 1.5 && Math.abs(this.who.y - at[1]) < 1;
      let waited = 0;
      await this.until((dt) => { waited += dt; return !ok() || here() || waited > 240; });
      if (ok() && here()) { await this.nod(); waited = 0; await this.until((dt) => { waited += dt; return !ok() || waited > 5 || !here(); }); }
      this.gaze = null;
      return true;
    });
  }
  private home() {
    const mine = this.errand, ok = () => mine === this.errand && this.doing === "nothing";
    this.body.want = { ...REST };
    if (Math.hypot(this.body.x, this.body.z) < 1.3 && this.body.y < 0.1) return;
    const to = this.post(Math.PI / 2 + 0.38);
    this.tail = this.tail.then(() => (ok() ? this.go(to, Math.atan2(-to[0], 6.2 - to[2]), ok) : null)).catch(console.error);
  }

  // ---- Places to stand ----

  /** Inside the desk, facing out at an angle. */
  private post(angle: number): Point { return [Math.cos(angle) * 1.03, 0, Math.sin(angle) * 1.03]; }
  /** Before a book, as near to square on as the furniture allows. */
  private reachable(b: Placed): [Point, number] {
    const c = Math.cos(b.angle), s = Math.sin(b.angle), across = -b.centre.x * s + b.centre.z * c, y = b.level ? GALLERY : 0;
    for (const d of [CASE - 0.53, CASE - 0.6, CASE - 0.66]) for (const k of [0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24]) { const a = across + k, x = c * d - s * a, z = s * d + c * a; if (floor(x, z, y) === y) return [[x, y, z], Math.atan2(c, s)]; }
    return [before(b.centre.x, b.centre.y, b.centre.z, b.angle, b.level), Math.atan2(c, s)];
  }
  /** Beyond the book as one comes to it, so as not to stand in the way. */
  private aside(b: Placed, from: Point): [Point, number] {
    const to = before(b.centre.x, b.centre.y, b.centre.z, b.angle, b.level), way = route(from, to), last = way.findLast((p) => Math.hypot(p[0] - to[0], p[2] - to[2]) > 0.4) ?? from, c = Math.cos(b.angle), s = Math.sin(b.angle), side = Math.sign((to[0] - last[0]) * -s + (to[2] - last[2]) * c) || 1;
    for (const k of [side, -side]) for (const far of [0.8, 0.95, 0.7, 1.1]) for (const d of [CASE - 0.5, CASE - 0.62, CASE - 0.8]) { const a = -b.centre.x * s + b.centre.z * c + k * far, x = c * d - s * a, z = s * d + c * a, y = to[1]; if (floor(x, z, y) === y) return [[x, y, z], Math.atan2(b.centre.x - x + c * 0.2, b.centre.z - z + s * 0.2)]; }
    return [to, Math.atan2(c, s)];
  }
  /** Across the lectern from the reader, clear of its lamp: so far back that the tray can go up and down and round, or, with 0, as near as it takes to lay a book down. */
  private beside(back = 0.24): [Point, number] {
    const m = frame(LECTERN.angle, LECTERN.d), out = new Vector3(0.36 - 0.24, 0, -0.62 - 0.3).normalize(), at = new Vector3(0.36, 0, -0.62).addScaledVector(out, back).applyMatrix4(m), to = new Vector3(0.24, 0, 0.3).applyMatrix4(m);
    return [[at.x, 0, at.z], Math.atan2(to.x - at.x, to.z - at.z)];
  }

  // ---- Getting about ----

  /** Glide to a place, by way of the platform if it is on the other floor. False if called off. */
  private async go(to: Point, face: number, ok: () => boolean): Promise<boolean> {
    const { body, hoist } = this, up = to[1] > 1, upstairs = () => body.y > 1;
    if (upstairs() !== up) {
      const deck: Point = [hoist.x, body.y, hoist.z], landing: Point = [Math.cos(HOIST.angle) * UP, GALLERY, Math.sin(HOIST.angle) * UP], outwards = Math.atan2(hoist.x, hoist.z);
      if (up) {
        if (!await this.glide(deck, outwards, ok)) return false;
        await this.until(() => Math.abs(wrap(body.heading - outwards)) < 0.05);
        await hoist.travel(true, (y) => { body.y = y; });
        void hoist.gate(true); await tween(0.45, () => {});
        await this.glide(landing, outwards, () => true, true); void hoist.gate(false);
      } else {
        if (!await this.glide(landing, outwards + Math.PI, ok)) return false;
        await this.until(() => Math.abs(wrap(body.heading - outwards - Math.PI)) < 0.05);
        void hoist.gate(true); await tween(0.45, () => {});
        await this.glide(deck, outwards + Math.PI, () => true, true); await hoist.gate(false);
        // Nobody may be standing where the platform comes down.
        const clear = () => this.who.y > 1 || Math.hypot(this.who.x - hoist.x, this.who.z - hoist.z) > 0.75;
        if (!clear()) { this.pardon(); await this.until(clear); }
        await hoist.travel(false, (y) => { body.y = y; });
      }
      if (!ok()) return false;
    }
    return this.glide(to, face, ok);
  }
  // ---- Books ----

  /** Bend and stretch so that the tray can be at this distance and height. */
  private reach(z: number, y: number) {
    const w = this.body.want;
    w.y = y; w.z = z; w.waist = Math.max(WAIST.low, Math.min(WAIST.high, y - 0.12)); w.bow = 0.95 * smooth((0.66 - y) / 0.36); w.slope = 0;
  }
  /** Where the book on the tray is. */
  private lying() {
    const b = this.carrying!, { tip, spin } = this.hold, { whole } = depths(this.tome.binding!), w = this.tome.binding!, high = (Math.abs(Math.cos(tip)) * b.h + Math.abs(Math.sin(tip)) * whole) / 2;
    return this.body.tray.clone().multiply(move(0, TRAY.top - 0.004 + high, 0)).multiply(turnY(Math.PI + spin)).multiply(turnZ(tip)).multiply(SHELVED).multiply(move(-w.width / 2, 0, -whole / 2));
  }
  /** Draw a book out over the tray, lay it down there and come away; or the same backwards. */
  private async take(b: Placed, binding: Binding, back = false) {
    const { body, hold, shelves } = this, bottom = b.centre.y - (Math.abs(Math.cos(b.lean)) * b.h + Math.abs(Math.sin(b.lean)) * b.w) / 2, c = Math.cos(b.angle), s = Math.sin(b.angle), across = -b.centre.x * s + b.centre.z * c, d = CASE - TRAY.d / 2 - 0.014;
    const m = move(body.x, body.y, body.z).multiply(turnY(this.face)).invert().multiply(frame(b.angle, d, bottom - TRAY.top)).multiply(move(across, 0, 0)), at = new Vector3().setFromMatrixPosition(m), out = b.centre.x * c + b.centre.z * s - d;
    const offer = () => { this.reach(at.z, at.y); body.want.x = at.x; body.want.turn = wrap(Math.atan2(c, s) - this.face); }, carry = () => { Object.assign(body.want, { waist: WAIST.rest + 0.03, bow: 0, x: 0, y: 1.0, z: 0.28, turn: 0, slope: 0 }); };
    const near = () => (Object.keys(body.want) as (keyof Pose)[]).every((k) => ["yaw", "pitch", "roll", "light", "iris", "dial"].includes(k) || Math.abs(body.want[k] - body.pose[k]) < 0.006) && Math.abs(wrap(body.heading - this.face)) < 0.02;
    this.gaze = b.centre.clone(); this.taking = b;
    if (!back) {
      offer(); await this.until(near);
      b.gone = true;
      await tween(0.95, (k) => shelves.shift(b, out * smooth(k)));
      this.tome.dress(binding); this.carrying = b; hold.tip = b.lean; hold.spin = 0; hold.free = null; this.tome.show(true); this.tome.at(this.lying()); shelves.shift(b, -(b.d + 0.07));
      const lean = b.lean, away = tween(0.35, () => {}).then(carry);
      await tween(lean > 1 ? 0.2 : 0.8, (k) => { hold.tip = mix(lean, Math.PI / 2, smooth(k)); });
      await away; await this.until(near);
    } else {
      offer(); await this.until(near);
      const from = hold.tip, spin = hold.spin;
      await tween(0.8, (k) => { hold.tip = mix(from, b.lean, smooth(k)); hold.spin = mix(spin, 0, smooth(k)); });
      this.tome.show(false); this.carrying = null;
      await tween(0.95, (k) => shelves.shift(b, out * (1 - smooth(k))));
      b.gone = false; body.want = { ...REST };
    }
    this.gaze = null; this.taking = null;
  }
  /** What a ray from the visitor's eye meets: the librarian themself, how far away. */
  touch(from: Vector3, dir: Vector3) { const { x, y, z } = this.body; return hitBox(move(x, y, z), [-0.27, 0, -0.27], [0.27, 1.62, 0.27], from, dir); }
  private settled() { this.hold = { tip: Math.PI / 2, spin: 0, free: null }; }

  // ---- Bearing ----

  async nod() { await tween(0.75, (k) => { this.bob.pitch = Math.sin(Math.PI * k) * 0.24; }); }
  /** A thing to weigh up: the lantern tips to one side. */
  async wonder() { await tween(1.4, (k) => { this.bob.roll = Math.sin(Math.PI * Math.min(1, k * 1.2)) * 0.16; }); }

  update(dt: number, who: Visitor) {
    const { body, service } = this, now = performance.now() / 1000;
    this.still = Math.hypot(who.x - this.who.x, who.z - this.who.z) < 0.01 ? this.still + dt : 0;
    this.who = who; service.update(dt, who, body, who.talking, Math.hypot(body.x, body.z) > 8.4 ? 6 : 14); body.room(body.z > WING.seam || (Math.hypot(body.x, body.z) > 8.4 && body.x > 1.5 && body.z > 1.5) ? ANNEXE : ROTUNDA);
    const far = Math.hypot(who.x, who.z), heard = spare.time ? service.heeds : who.talking, near = spare.time ? service.heeds : who.y < 1 && far < 4.6 && !who.seated, awake = near || heard || this.busy;
    this.quiet = awake || (who.seated && far < 13) ? 0 : this.quiet + dt;
    // On the way to the alcove, or in it: whoever speaks to them has their attention, and then they go on. The bell turns them back.
    const t_ = this.trip; this.listen(this.resting && service.attended && !service.wanted && !this.busy, this.asleep ? inward(DEN.alcoves[2][1]) : t_?.plain ? body.heading : null, service.wanted || this.busy);
    if (this.resting && !this.asleep && t_ && !t_.plain && !this.drowsy(0) && !this.paused) t_.halt = true;
    this.advance(dt);
    if (spare.time && !awake && !this.asleep && service.glance(dt, who, body)) this.up = 1.3 + Math.random() * 0.7; this.up = Math.max(0, this.up - dt);
    // At the desk, stand across it from the visitor, but not behind a lamp nor in the opening.
    const desk = !this.trip && !this.busy && !this.resting && body.y < 0.1 && Math.hypot(body.x, body.z) < 1.4; if (desk && this.drowsy(75)) this.rest();
    else if (desk) {
      const mine = Math.atan2(body.z, body.x);
      if ((near || heard) && far > 1.9 && this.still > 0.7) {
        const theirs = Math.atan2(who.z, who.x);
        if (Math.abs(wrap(theirs - mine)) > 0.42) {
          let best = mine, off = Infinity;
          for (let k = 0; k < 72; k++) { const a = (k / 72) * TAU, lamp = Math.min(...[1, 3, 5, 7, 11].map((n) => Math.abs(wrap(a - (n * Math.PI) / 6)))), gap = Math.abs(wrap(a - (DESK.gap[0] + 1) * (TAU / 24))); if (lamp > 0.24 && gap > 0.5 && Math.abs(wrap(a - theirs)) < off) { off = Math.abs(wrap(a - theirs)); best = a; } }
          if (Math.abs(wrap(best - mine)) > 0.12) void this.shuffle(best);
        }
      }
      if (near || heard) this.face = Math.atan2(who.x - body.x, who.z - body.z);
      // When nobody is there they go to another part of the desk from time to time, and look out from it.
      else if (!awake && !motion.still && spare.time && (this.roam -= dt) < 0) {
        this.roam = 35 + Math.random() * 60; const free = Array.from({ length: 36 }, (_, k) => (k / 36) * TAU).filter((a) => Math.min(...[1, 3, 5, 7, 11].map((n) => Math.abs(wrap(a - (n * Math.PI) / 6)))) > 0.24 && Math.abs(wrap(a - (DESK.gap[0] + 1) * (TAU / 24))) > 0.5 && Math.abs(wrap(a - mine)) > 0.6), a = free[Math.floor(Math.random() * free.length)];
        if (a !== undefined) { this.face = Math.atan2(Math.cos(a), Math.sin(a)); void this.shuffle(a); }
      }
    }
    this.turn(dt);
    // Where the lantern looks: at the work, at the visitor, along the way, or at whatever the desk has to offer.
    const t = this.trip, passing = Math.hypot(who.x - body.x, who.z - body.z) < 2.4 && Math.abs(who.y - body.y) < 1;
    let at = this.gaze;
    if (!at && t && t.way.length > 25) { const p = t.way[Math.min(t.way.length - 1, Math.floor(t.at) + 45)]; at = passing ? who.eye : new Vector3(p[0], body.y + 1.05, p[2]); }
    if (!at && (awake || this.up > 0)) at = who.eye;
    if (!at) {
      if (now > this.idle.next) { this.idle.next = now + 5 + Math.random() * 9; const a = body.heading + (Math.random() - 0.5) * 1.5, low = Math.random() < 0.7; this.idle.at.set(body.x + Math.sin(a) * (low ? 0.95 : 5), low ? 1.08 : 1 + Math.random() * 3.5, body.z + Math.cos(a) * (low ? 0.95 : 5)); }
      at = this.idle.at;
    }
    const aim = body.aim(at);
    body.want.yaw = aim.yaw; body.want.pitch = aim.pitch + this.bob.pitch; body.want.roll = this.bob.roll;
    const low = this.asleep && !this.paused;
    body.want.light = low ? 0.2 : this.searching ? 0.8 : this.gaze ? 1.15 : heard || near ? 0.46 : awake ? 0.8 : 0.36;       // softer when it is a face that they look at
    body.want.iris = low ? 0.25 : this.searching ? 0.3 : this.gaze ? 0.62 : awake ? 0.78 : 0.45;
    body.want.dial = this.searching ? DIAL.search + 0.1 * Math.sin(now * 5) : this.doing === "fetching" || this.carrying ? DIAL.fetch : this.doing === "guiding" ? DIAL.guide : awake ? DIAL.listen : DIAL.rest;
    body.update(dt);
    if (this.carrying && !this.hold.free) this.tome.at(this.lying());
    Object.assign(this.place, { x: body.x, y: body.y, z: body.z });
    this.settle(dt);
  }
  /** A few steps round the inside of the desk, still facing the visitor. */
  private async shuffle(angle: number) {
    const { body } = this, from = Math.atan2(body.z, body.x), turn = wrap(angle - from), n = Math.max(4, Math.ceil(Math.abs(turn) / 0.04));
    // Round the way that stays clear of the opening, or straight over it if that is shorter.
    const way = Array.from({ length: n + 1 }, (_, k): Point => { const r = mix(Math.hypot(body.x, body.z), 1.03, k / n), a = from + (turn * k) / n; return [Math.cos(a) * r, 0, Math.sin(a) * r]; });
    if (motion.still) { [body.x, , body.z] = way[n]; return; }
    await new Promise<void>((done) => { const trip: Trip = { way: rounded(way), at: 0, pace: 0, to: way[n], face: null, waited: 0, asked: false, plain: true, done: () => { if (this.trip === trip) this.trip = null; done(); } }; this.trip = trip; });
  }
}
