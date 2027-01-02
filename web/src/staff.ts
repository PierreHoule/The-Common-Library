// Who works in the Sorting Hall. Aquinas, the registrar, stands behind the counter, and brings in the cart when an order has arrived.
// Catalina, the cataloguer, stands at the long table over against it. What they say is in lines.ts.

import { Vector3 } from "three";
import { Automaton, REST, type Fittings } from "./automaton.ts";
import { MAT, PARKED, type Cart, type GoodsDoor } from "./fittings.ts";
import { Mover, wrap, type Visitor } from "./mover.ts";
import { CART } from "./plan.ts";
import { at as set } from "./posts.ts";
import type { Point } from "./route.ts";
import { inWorks } from "./liftplan.ts";
import { inHall, inward, outwardly, SORTING, spot, WAYS, type P2 } from "./sortingplan.ts";
import { ANNEXE, hitBox, mix, motion, smooth, tween } from "./stage.ts";
import { others } from "./walk.ts";

const foot = ([x, z]: P2): Point => [x, 0, z];

const OXBLOOD: Fittings = { enamel: [0.03, 0.0035, 0.004], name: "ACQUISITIONS", called: "AQUINAS", index: 1, layer: ANNEXE, eyeshade: true, board: true, garters: true,
  words: [["REPOS", "AT REST"], ["À L’ÉCOUTE", "LISTENING"], ["DEVIS", "QUOTING"], ["EN COURS", "UNDER WAY"], ["ARRIVAGE", "ARRIVED"]] };
const BOTTLE: Fittings = { enamel: [0.0022, 0.0125, 0.0062], name: "CATALOGAGE", called: "CATALINA", index: 2, layer: ANNEXE, loupe: true,
  words: [["REPOS", "AT REST"], ["À L’ÉCOUTE", "LISTENING"], ["EXAMEN", "EXAMINING"], ["CLASSEMENT", "FILING"], ["ÉLAGAGE", "WEEDING"]] };

/** What the two have in common: a post, somebody to look up for, and work to look down at. */
abstract class Clerk extends Mover {
  /** Where the hand of the dial points when nobody is there. */
  mood = 0;
  protected gaze: Vector3 | null = null; protected tail: Promise<unknown> = Promise.resolve(); protected busy = 0;
  protected post: Point; /** The way they face at their post. */ protected front: number; private place = { x: 0, y: 0, z: 0, r: 0.21 }; private bob = { pitch: 0 }; private glance = { next: 0, at: new Vector3() };

  constructor(f: Fittings, [t, r]: P2) {
    super(new Automaton(f));
    this.post = foot(spot(t, r)); this.front = inward(t);
    Object.assign(this.body, { x: this.post[0], z: this.post[2], heading: this.front }); this.face = this.front;
    this.body.set(); others.push(this.place);
  }
  /** Things to look at when nobody is there: how likely, and where. */
  protected abstract work(): Vector3;
  /** One errand after another. */
  protected run(errand: () => Promise<unknown>) { this.busy++; const all = this.tail.then(errand).catch(console.error).finally(() => { this.busy--; }); this.tail = all; return all; }
  protected home() { return this.glide(this.post, this.front, () => true); }
  async nod() { await tween(0.75, (k) => { this.bob.pitch = Math.sin(Math.PI * k) * 0.24; }); }
  touch(from: Vector3, dir: Vector3) { const { x, z } = this.body; return hitBox(set(x, 0, z), [-0.27, 0, -0.27], [0.27, 1.62, 0.27], from, dir); }
  /** Somebody is here. */
  protected get met() { const { who, body } = this; return inHall(who.x, who.z) && !inWorks(who.x, who.z) && who.y < 1 && !who.seated && Math.hypot(who.x - body.x, who.z - body.z) < 5.2; }

  /** Out of the house, and led by somebody else: see film.ts. */
  away = false;
  /** So many seconds more they look up from their work, at whoever is there. */
  protected up = 0;
  /** Look up for a moment, with the head alone, and go on with the work. */
  look(seconds: number) { this.up = seconds; }

  update(dt: number, who: Visitor) {
    if (this.away) return; const { body } = this, now = performance.now() / 1000, t = this.trip, { met } = this;
    this.who = who;
    this.advance(dt);
    if (!t && !this.busy) { const to = met ? wrap(Math.atan2(who.x - body.x, who.z - body.z) - this.front) : 0; this.face = this.front + Math.max(-1.1, Math.min(1.1, to)); }
    this.turn(dt);
    const gaze = (this.up = Math.max(0, this.up - dt)) > 0 ? null : this.gaze;
    let at = gaze ?? (this.up > 0 ? who.eye : null);
    if (!at && t && t.way.length > 25) { const p = t.way[Math.min(t.way.length - 1, Math.floor(t.at) + 45)]; at = new Vector3(p[0], 1.05, p[2]); }
    if (!at && met) at = who.eye;
    if (!at) { if (now > this.glance.next) { this.glance.next = now + 4 + Math.random() * 8; this.glance.at.copy(this.work()); } at = this.glance.at; }
    const aim = body.aim(at);
    body.want.yaw = aim.yaw; body.want.pitch = aim.pitch + this.bob.pitch; body.want.light = gaze ? 1.05 : met ? 0.46 : 0.75; body.want.iris = gaze ? 0.6 : met ? 0.78 : 0.55;
    body.want.dial = met && !this.mood ? 1 : this.mood;
    body.update(dt);
    Object.assign(this.place, { x: body.x, y: 0, z: body.z });
    this.settle(dt);
  }
}

/** How far from the middle of the cart one stands to push it along, and to draw it out sideways. */
const REACH = CART.w / 2 + 0.36, ASIDE = CART.d / 2 + 0.38, QUARTER = Math.PI / 2;
export class Registrar extends Clerk {
  private cart: Cart; private door: GoodsDoor; private towing: { /** Before the one who pushes it, or drawn along beside them as it stands. */ dx: number; dz: number; turn: number | null; end: number } | null = null;
  constructor(cart: Cart, door: GoodsDoor) { super(OXBLOOD, SORTING.aquinas); this.cart = cart; this.door = door; }
  protected work() { const { x, z } = this.body, a = this.body.heading; return Math.random() < 0.7 ? new Vector3(x + Math.sin(a) * 0.34, 0.95, z + Math.cos(a) * 0.34) : new Vector3(x + Math.sin(a) * 0.9 - Math.cos(a) * (Math.random() * 2.4 - 1.2), 1.05, z + Math.cos(a) * 0.9 + Math.sin(a) * (Math.random() * 2.4 - 1.2)); }

  /** A slip was signed: look at it, stamp it, and look up again. */
  stamp() {
    return this.run(async () => {
      const { body } = this, a = body.heading;
      this.gaze = new Vector3(body.x + Math.sin(a) * 0.36, 0.96, body.z + Math.cos(a) * 0.36);
      await tween(0.55, () => {});
      body.want.y = REST.y - 0.07; await tween(0.22, () => {}); body.want.y = REST.y; await tween(0.5, () => {});
      this.gaze = null; await this.nod();
    });
  }
  /** Hands on the cart, facing it; then along the way, and let go. `turn`: how the cart stands if it is drawn along sideways and does not turn with them. If it is pushed, the way is that of the cart. */
  private async tow(way: Point[], face: number, turn: number | null) {
    const { body, cart } = this;
    body.want = { ...body.want, y: CART.h + 0.03, z: 0.38, bow: 0.14 };
    this.gaze = new Vector3(cart.x, 1.0, cart.z);
    this.face = face; await this.until(() => Math.abs(wrap(body.heading - face)) < 0.06 || motion.still); await tween(0.3, () => {});
    // It may be pushed from either end, and is not turned about for that.
    this.towing = { dx: cart.x - body.x, dz: cart.z - body.z, turn, end: Math.cos(cart.turn - face + QUARTER) > 0 ? -QUARTER : QUARTER };
    if (turn !== null) await this.follow(way, face, true);
    else {
      // The last finger's breadth to the exact place behind it, while it stands still. Then it goes, and they go with it.
      const from = { x: body.x, z: body.z, h: body.heading }, to = { x: cart.x - Math.sin(face) * REACH, z: cart.z - Math.cos(face) * REACH }, held = this.towing; this.towing = null;
      await tween(0.4, (k) => { body.x = mix(from.x, to.x, smooth(k)); body.z = mix(from.z, to.z, smooth(k)); this.face = body.heading = from.h + wrap(face - from.h) * smooth(k); });
      this.towing = held; await this.push(way, REACH);
    }
    this.lead();
    this.towing = null; this.gaze = null; body.want = { ...body.want, y: REST.y, z: REST.z, bow: 0 };
    await tween(0.35, () => {});
  }
  /** With the cart there is no going round anybody: wait until they step aside. */
  protected wide() { const { body, cart } = this; return [{ x: body.x, z: body.z, r: 0.85 }, ...(this.towing ? [{ x: cart.x, z: cart.z, r: CART.w / 2 + 0.75 }] : [])]; }
  /** The cart goes where the body leads it. */
  private lead() {
    const { body, cart, towing: w } = this; if (!w) return; const s = Math.sin(body.heading), c = Math.cos(body.heading);
    if (w.turn === null) Object.assign(cart, { x: body.x + s * REACH, z: body.z + c * REACH, turn: body.heading + w.end }); else Object.assign(cart, { x: body.x + w.dx, z: body.z + w.dz, turn: w.turn });
    cart.set(); this.gaze?.set(cart.x, 1.0, cart.z);
  }
  /** The cart rides on the platform of the hatch. */
  private ride = () => { this.cart.low = this.door.depth; this.cart.set(); };
  /** The cart comes up behind the gate; draw it out, and push it to where it can be looked over. */
  bring(load: () => void) {
    return this.run(async () => {
      const { cart, door } = this, t = SORTING.hatch.t, [hx, hz] = WAYS.hatch, [ox, oz] = WAYS.out, turn = inward(t), out = outwardly(t), [ux, uz] = [Math.sin(out), Math.cos(out)];
      const before: Point = [hx + ux * ASIDE, 0, hz + uz * ASIDE], drawn: Point = [ox + ux * ASIDE, 0, oz + uz * ASIDE];
      await Promise.all([this.glide([ox, 0, oz], turn, () => true), door.sink(true, () => {})]);
      cart.here = false; load(); Object.assign(cart, { x: hx, z: hz, turn, here: true }); this.ride();
      await door.sink(false, this.ride); await door.slide(true);
      await this.glide(before, turn, () => true, true);
      await this.tow([before, drawn], turn, turn);
      void door.slide(false);
      // Round to its western end, to push it along.
      const east = turn - QUARTER, side: Point = [ox - Math.sin(east) * REACH, 0, oz - Math.cos(east) * REACH], corner: Point = [side[0] + ux * ASIDE, 0, side[2] + uz * ASIDE];
      for (const p of [corner, side]) await this.glide(p, east, () => true, true);
      // Straight on at first, so that it turns while it rolls.
      await this.tow([[ox, 0, oz], [ox + Math.sin(east) * 1.15, 0, oz + Math.cos(east) * 1.15], ...WAYS.goods.map(foot), [PARKED.x, 0, PARKED.z]], east, null); this.stop();
      await this.home(); await this.nod();
    });
  }
  /** Leave the cart exactly where it belongs. */
  private stop() { const { cart } = this; Object.assign(cart, { ...PARKED, low: 0, here: true }); cart.set(); }
  /** It has been here all the while. */
  park(load: () => void) { return this.run(async () => { load(); this.stop(); }); }
  /** Push the cart back to the hatch, and let it down to the stacks. */
  take() {
    return this.run(async () => {
      const { cart, door } = this, t = SORTING.hatch.t, [hx, hz] = WAYS.hatch, [ox, oz] = WAYS.out, turn = inward(t), out = outwardly(t), [ux, uz] = [Math.sin(out), Math.cos(out)], west = turn + QUARTER, away = PARKED.turn - QUARTER;
      if (!cart.here) return;
      const behind: Point = [cart.x + Math.sin(away) * REACH, 0, cart.z + Math.cos(away) * REACH], last: Point = [ox - Math.sin(west) * REACH, 0, oz - Math.cos(west) * REACH], straight: Point = [ox - Math.sin(west) * 1.9, 0, oz - Math.cos(west) * 1.9];
      await this.glide(behind, away + Math.PI, () => true);
      void door.slide(true);
      await this.tow([[cart.x, 0, cart.z], ...WAYS.goods.slice(1).reverse().map(foot), foot(spot(0, 17)), straight, [ox, 0, oz]], away + Math.PI, null); Object.assign(cart, { x: ox, z: oz, turn }); cart.set();
      const drawn: Point = [ox + ux * ASIDE, 0, oz + uz * ASIDE], before: Point = [hx + ux * ASIDE, 0, hz + uz * ASIDE];
      for (const p of [[last[0] + ux * ASIDE, 0, last[2] + uz * ASIDE] as Point, drawn]) await this.glide(p, turn, () => true, true);
      await this.tow([drawn, before], turn, turn);
      await this.glide([ox, 0, oz], turn, () => true, true);
      await door.slide(false); await door.sink(true, this.ride);
      cart.here = false; cart.load([]); cart.low = 0; void door.sink(false, () => {});
      await this.home();
    });
  }
  update(dt: number, who: Visitor) { super.update(dt, who); if (!this.away) this.lead(); }
}

/** Catalina at work, for the film: when, how far to her left or right along the table (degrees), where on it she looks (degrees, and how far out), how much the tray is lifted and turned, and how far she bends. */
const TENDING = [[0, 0, 0.4, 21.45, 0, 0, 0.05], [1.8, 0.75, 1.9, 21.5, -0.03, 0.16, 0.1], [4.2, 0.9, 2.5, 21.6, 0.035, 0.05, 0.05], [6.4, -0.1, 0.3, 21.42, -0.035, -0.06, 0.11], [8.8, -0.85, -2.2, 21.5, 0.02, -0.18, 0.08], [10.8, -0.7, -1.1, 21.6, -0.03, -0.05, 0.1]];
export class Cataloguer extends Clerk {
  private next = 40; private tending = false;
  /** See to what lies on the table for so many seconds, moving a little from side to side; then stop, and look up at whoever is there. */
  tend(seconds: number) {
    return this.run(async () => {
      const { body } = this, T = SORTING.catalina, round = 12.6; let t = 0; this.tending = true; this.gaze = new Vector3(MAT.x, 0.96, MAT.z);
      await this.until((dt) => {
        t += dt; const u = t % round, n = TENDING.length; let k = 0; while (k < n - 1 && u >= TENDING[k + 1][0]) k++; const a = TENDING[k], b = TENDING[(k + 1) % n], w = Math.min(1, (u - a[0]) / (((k + 1 < n ? b[0] : round) - a[0]) * 0.72)), s = w * w * (3 - 2 * w);
        // Back to her place at the end, before she looks up.
        const out = Math.min(1, Math.max(0, (seconds - t) / 1.1)), last = out * out * (3 - 2 * out), v = (i: number) => a[i] + (b[i] - a[i]) * s, [x, z] = spot(T[0] + v(1) * last, T[1]), [gx, gz] = spot(T[0] + v(1) * last * 0.5 + v(2), v(3));
        body.x = x; body.z = z; this.gaze!.set(gx, 0.96, gz); this.face = this.front + wrap(Math.atan2(gx - x, gz - z) - this.front) * 0.55; Object.assign(body.want, { y: REST.y + v(4) * last, turn: v(5) * last, bow: v(6) * last });
        return t >= seconds;
      });
      Object.assign(body.want, { y: REST.y, turn: REST.turn, bow: 0 }); this.gaze = null; this.tending = false;
    });
  }
  constructor() { super(BOTTLE, SORTING.catalina); }
  protected work() { return MAT.clone().add(new Vector3((Math.random() - 0.5) * 0.12, 0.03, (Math.random() - 0.5) * 0.08)); }
  /** From time to time they see to something else: a shelf of work in hand, or the press. */
  private round() {
    return this.run(async () => {
      const press = Math.random() < 0.5, to = foot(press ? WAYS.press : WAYS.shelves), face = press ? outwardly(24.5) : Math.atan2(-Math.SQRT1_2, -Math.SQRT1_2);
      if (!await this.glide(to, face, () => true)) return;
      this.gaze = new Vector3(to[0] + Math.sin(face) * 0.9, press ? 1.25 : 1.35, to[2] + Math.cos(face) * 0.9);
      let left = 5 + Math.random() * 4; await this.until((dt) => { left -= dt; return left < 0 || this.met; });
      this.gaze = null; await this.home();
    });
  }
  update(dt: number, who: Visitor) {
    super.update(dt, who);
    const work = !this.met && !this.trip && !this.busy;
    this.body.loupe += ((work || (this.tending && !this.up) ? 1 : 0) - this.body.loupe) * (motion.still ? 1 : 1 - Math.exp(-dt * 3.5));
    if (work && !motion.still && (this.next -= dt) < 0) { this.next = 45 + Math.random() * 60; void this.round(); }
  }
}
