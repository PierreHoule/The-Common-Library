// Who works in the Sorting Hall. Aquinas, the registrar, stands behind the counter, and brings in the cart when an order has arrived.
// Catalina, the cataloguer, stands at the long table over against it. What they say is in lines.ts.

import { Vector3 } from "three";
import { Automaton, REST, type Fittings } from "./automaton.ts";
import { MAT, PARKED, type Cart, type GoodsDoor } from "./fittings.ts";
import { Mover, night, spare, wrap, type Visitor } from "./mover.ts";
import { CART } from "./plan.ts";
import { keyed, lit, TALK } from "./morse.ts";
import { at as set } from "./posts.ts";
import type { Point } from "./route.ts";
import { COUNTERS, Service, type Counter } from "./service.ts";
import { inWorks } from "./liftplan.ts";
import { DEN, inDen, inHall, inward, outwardly, placeOf, SORTING, spot, STANDS, WAYS, type P2 } from "./sortingplan.ts";
import { ANNEXE, hitBox, mix, motion, smooth, tween, U } from "./stage.ts";
import { others } from "./walk.ts";

const foot = ([x, z]: P2): Point => [x, 0, z];

const OXBLOOD: Fittings = { enamel: [0.03, 0.0035, 0.004], name: "ACQUISITIONS", called: "AQUINAS", index: 1, layer: ANNEXE, eyeshade: true, board: true, garters: true,
  words: [["REPOS", "AT REST"], ["À L’ÉCOUTE", "LISTENING"], ["DEVIS", "QUOTING"], ["EN COURS", "UNDER WAY"], ["ARRIVAGE", "ARRIVED"]] };
const BOTTLE: Fittings = { enamel: [0.0022, 0.0125, 0.0062], name: "CATALOGAGE", called: "CATALINA", index: 2, layer: ANNEXE, loupe: true,
  words: [["REPOS", "AT REST"], ["À L’ÉCOUTE", "LISTENING"], ["EXAMEN", "EXAMINING"], ["CLASSEMENT", "FILING"], ["ÉLAGAGE", "WEEDING"]] };

const some = (from: number, to: number) => from + Math.random() * (to - from);

/** What the two have in common: a post, somebody to look up for, and work to look down at. */
abstract class Clerk extends Mover {
  /** Where the hand of the dial points when nobody is there. */
  mood = 0;
  protected gaze: Vector3 | null = null; protected tail: Promise<unknown> = Promise.resolve(); protected busy = 0;
  /** When they come to their counter, and when they attend to somebody where they are. */ readonly service: Service;
  protected post: Point; /** The way they face at their post. */ protected front: number; private place = { x: 0, y: 0, z: 0, r: 0.21 }; private bob = { pitch: 0 }; private glance = { next: 0, at: new Vector3() };

  constructor(f: Fittings, [t, r]: P2, counter: Counter) {
    super(new Automaton(f)); this.service = new Service(counter);
    this.post = foot(spot(t, r)); this.front = inward(t);
    Object.assign(this.body, { x: this.post[0], z: this.post[2], heading: this.front }); this.face = this.front;
    this.body.set(); others.push(this.place);
  }
  /** Things to look at when nobody is there: how likely, and where. */
  protected abstract work(): Vector3;
  /** What they do of their own accord can be called off at any time: by whoever needs them at the counter, or by something that really has to be done. */
  private idling = false; private homeward = false; /** Seconds since anybody wanted anything. */ private quiet = 0; /** Resting in their alcove. */ protected asleep = false; /** Seconds until they find themselves something to do. */ protected later = some(20, 45);
  protected abstract berth: number;
  protected get called() { return this.service.wanted || this.busy > 1; }
  /** Nothing to do, and nobody who wants anything. */
  get idle() { return !motion.still && spare.time && !this.away && !this.busy && !this.trip && !this.service.heeds; }
  protected own(errand: () => Promise<unknown>) { this.idling = true; return this.run(errand).finally(() => { this.idling = false; }); }
  /** Go somewhere and look at something there; false if they were called back before. */
  protected async see(to: Point, at: Vector3) { const ok = await this.glide(to, Math.atan2(at.x - to[0], at.z - to[2]), () => !this.called); if (ok) this.gaze = at; return ok && !this.called; }
  /** So many seconds of something, unless they are called: `each` is given the time since it began. */
  protected async spend(seconds: number, each: (t: number) => void = () => {}) { let t = 0; await this.until((dt) => { t += dt; if (t < seconds) each(t); return t >= seconds || this.called; }); return !this.called; }
  /** A job waits that begins somewhere else, so there is no need to go back to their place first. */ protected sent = false;
  /** Back to their place, looking where they go. */
  protected async back() { this.gaze = null; Object.assign(this.body.want, { y: REST.y, turn: REST.turn, bow: 0 }); this.homeward = true; if (!this.sent) await this.home(); this.homeward = false; }
  /** Say something with the lantern alone. */
  protected async signal(text: string, stop: () => boolean) { const keys = keyed(text); let t = 0; await this.until((dt) => { t += dt; const on = lit(keys, t); this.body.spoken = on === null ? 0 : on ? 2.4 : -0.85; return on === null || stop(); }); this.body.spoken = 0; }
  /** Their half of a talk at the round table: see `Meeting`. */
  confer(other: Clerk, at: Point, words: string, first: boolean, talk: { here: number; said: number; off: boolean }) {
    return this.own(async () => {
      const off = () => (talk.off ||= this.called), on = new Vector3(0, 0.9, SORTING.wheel.r);
      if (await this.see(at, on)) {
        talk.here++; await this.until(() => talk.here > 1 || off()); await this.spend(0.9);
        const eye = new Vector3(other.body.x, 1.42, other.body.z); this.gaze = eye;
        if (!first) await this.until(() => talk.said > 0 || off());
        // Whoever speaks looks out over the table, so that the other sees the light, and so does anybody in the hall.
        if (!off()) { await this.spend(0.8); await this.nod(); this.gaze = new Vector3(at[0] * 0.25, 1.2, 24.6); await this.spend(0.9); await this.signal(words, off); await this.spend(0.5); this.gaze = eye; } talk.said++;
        if (first) { await this.until(() => talk.said > 1 || off()); if (!off()) await this.nod(); }
        this.gaze = on; await this.spend(2.2);
      } else talk.off = true;
      await this.back();
    });
  }
  /** At night, when nobody has wanted anything for a while, they go to their alcoves. The bell brings them out again, or something that has to be done. */
  protected rest() {
    return this.own(async () => {
      const t = this.berth, before = foot(spot(t, 11.35)), within = foot(spot(t, DEN.alcove.stand));
      if (await this.glide(before, inward(t), () => !this.called) && !this.called) {
        this.homeward = true; await this.follow([before, within], inward(t), true); this.asleep = true; this.gaze = new Vector3(...foot(spot(t, 11.6))).setY(0.5);
        await this.until(() => !this.sleepy(0)); this.asleep = false; this.gaze = null;
        if (Math.hypot(this.body.x - within[0], this.body.z - within[2]) < 0.1) await this.follow([within, before], inward(t), true); this.homeward = false;
      }
      await this.back();
    });
  }
  /** Whether it is a time to rest: at night, and nobody has wanted anything for so many seconds. */
  private sleepy(seconds: number) { return night() && this.quiet >= seconds && !this.called && !motion.still && spare.time; }
  protected abstract hobby(): void;
  /** One errand after another. */
  protected run(errand: () => Promise<unknown>) { this.busy++; const all = this.tail.then(errand).catch(console.error).finally(() => { this.busy--; }); this.tail = all; return all; }
  protected home() { return this.glide(this.post, this.front, () => true); }
  async nod() { await tween(0.75, (k) => { this.bob.pitch = Math.sin(Math.PI * k) * 0.24; }); }
  touch(from: Vector3, dir: Vector3) { const { x, z } = this.body; return hitBox(set(x, 0, z), [-0.27, 0, -0.27], [0.27, 1.62, 0.27], from, dir); }
  /** Somebody is to be looked at. In the film that is whoever comes near: all is settled there beforehand. */
  protected get met() { const { who, body } = this; return spare.time ? this.service.heeds : inHall(who.x, who.z) && !inWorks(who.x, who.z) && who.y < 1 && !who.seated && Math.hypot(who.x - body.x, who.z - body.z) < 5.2; }

  /** Out of the house, and led by somebody else: see film.ts. */
  away = false;
  /** So many seconds more they look up from their work, at whoever is there. */
  protected up = 0;
  /** Look up for a moment, with the head alone, and go on with the work. */
  look(seconds: number) { this.up = seconds; }

  /** `menu`: whether the menu of this one is open. */
  update(dt: number, who: Visitor, menu = false) {
    if (this.away) return; const { body, service } = this, now = performance.now() / 1000, t = this.trip; service.update(dt, who, body, menu); const { met } = this;
    this.who = who; this.quiet = service.heeds || this.busy > (this.idling ? 1 : 0) ? 0 : this.quiet + dt;
    // Whoever only looks on gets a glance now and then, but not while the lanterns talk.
    if (spare.time && !this.asleep && !body.spoken && service.glance(dt, who, body)) this.look(some(1.3, 2));
    // Whoever speaks to them in the middle of something has their attention, and then they go on with it.
    this.listen(this.idling && service.attended && !this.called, this.asleep ? inward(this.berth) : t?.plain ? body.heading : null, this.called);
    if (this.idling && this.trip && (this.homeward ? this.sent && !this.trip.plain : this.called)) this.trip.halt = true;
    if (this.idle && (this.later -= dt) < 0) { this.later = some(35, 75); if (this.sleepy(75)) void this.rest(); else this.hobby(); }
    this.advance(dt);
    if (!t && !this.busy) this.face = this.front + (met ? Math.max(-1.1, Math.min(1.1, wrap(Math.atan2(who.x - body.x, who.z - body.z) - this.front))) : 0);
    this.turn(dt);
    const gaze = (this.up = Math.max(0, this.up - dt)) > 0 || this.paused ? null : this.gaze; if (this.paused) body.spoken = 0;
    let at = gaze ?? (this.up > 0 || this.paused ? who.eye : null);
    if (!at && t && t.way.length > 25) { const p = t.way[Math.min(t.way.length - 1, Math.floor(t.at) + 45)]; at = new Vector3(p[0], 1.05, p[2]); }
    if (!at && met) at = who.eye;
    if (!at) { if (now > this.glance.next) { this.glance.next = now + 4 + Math.random() * 8; this.glance.at.copy(this.work()); } at = this.glance.at; }
    const aim = body.aim(at);
    body.want.yaw = aim.yaw; body.want.pitch = aim.pitch + this.bob.pitch; const low = this.asleep && !this.paused; body.want.light = low ? 0.2 : gaze ? 1.05 : met ? 0.46 : 0.75; body.want.iris = low ? 0.25 : gaze ? 0.6 : met ? 0.78 : 0.55;
    body.want.dial = low ? 0 : met && !this.mood ? 1 : this.mood;
    body.update(dt);
    Object.assign(this.place, { x: body.x, y: 0, z: body.z });
    this.settle(this.paused ? 0 : dt);
  }
}

/** How far from the middle of the cart one stands to push it along, and to draw it out sideways. */
const REACH = CART.w / 2 + 0.36, ASIDE = CART.d / 2 + 0.38, QUARTER = Math.PI / 2;
export class Registrar extends Clerk {
  protected berth = DEN.alcoves[0][1]; private cart: Cart; private door: GoodsDoor; private towing: { /** Before the one who pushes it, or drawn along beside them as it stands. */ dx: number; dz: number; turn: number | null; end: number } | null = null;
  constructor(cart: Cart, door: GoodsDoor) { super(OXBLOOD, SORTING.aquinas, COUNTERS.registrar); this.cart = cart; this.door = door; }
  protected work() { const { x, z } = this.body, a = this.body.heading; return Math.random() < 0.7 ? new Vector3(x + Math.sin(a) * 0.34, 0.95, z + Math.cos(a) * 0.34) : new Vector3(x + Math.sin(a) * 0.9 - Math.cos(a) * (Math.random() * 2.4 - 1.2), 1.05, z + Math.cos(a) * 0.9 + Math.sin(a) * (Math.random() * 2.4 - 1.2)); }

  /** Something to do when nobody is there: slips to stamp, the gauge, the register, or the cart, if it has come in. */
  protected hobby() {
    const n = Math.random(), { body, cart } = this, look = (s: readonly [readonly number[], readonly number[]]) => [[...s[0]] as Point, new Vector3(...(s[1] as [number, number, number]))] as const;
    if (n < 0.45) void this.own(async () => {
      const a = body.heading; for (let k = 2 + Math.floor(Math.random() * 3); k > 0 && !this.called; k--) { const s = some(-0.2, 0.2); this.gaze = new Vector3(body.x + Math.sin(a) * 0.36 + Math.cos(a) * s, 0.96, body.z + Math.cos(a) * 0.36 - Math.sin(a) * s); if (!await this.spend(some(0.7, 1.3))) break; Object.assign(body.want, { y: REST.y - 0.07, bow: 0.05 }); await this.spend(0.24); Object.assign(body.want, { y: REST.y, bow: 0 }); await this.spend(0.5); }
      this.gaze = null; Object.assign(body.want, { y: REST.y, bow: 0 });
    });
    else if (n < 0.65) void this.own(async () => {
      const [to, dial] = look(STANDS.gauge); if (await this.see(to, dial) && await this.spend(3)) { const a = body.heading; this.gaze = new Vector3(body.x + Math.sin(a) * 0.34, 0.95, body.z + Math.cos(a) * 0.34); if (await this.spend(2.4, (t) => { body.want.turn = 0.06 * Math.sin(t * 7); })) { body.want.turn = REST.turn; this.gaze = dial; await this.spend(1.6); } }
      await this.back();
    });
    else if (n < 0.85 || !cart.here) void this.own(async () => {
      // The eye runs along three lines of the book.
      const [to, book] = look(STANDS.register); if (await this.see(to, book.clone())) { const a = body.heading, at = this.gaze!; await this.spend(7.5, (t) => { const u = (t % 2.5) / 2.5, s = u < 0.86 ? u / 0.86 - 0.5 : 0.5 - (u - 0.86) / 0.14; at.set(book.x - Math.cos(a) * s * 0.34, book.y - Math.floor(t / 2.5) * 0.03, book.z + Math.sin(a) * s * 0.34); }); }
      await this.back();
    });
    else void this.own(async () => {
      const [to, load] = look(STANDS.cart); if (await this.see(to, load.clone())) { const at = this.gaze!, a = cart.turn; await this.spend(7, (t) => { const s = 0.42 * Math.sin(t * 0.9 - 1.5); at.set(cart.x + Math.cos(a) * s, t < 3.5 ? 0.9 : 0.5, cart.z - Math.sin(a) * s); }); }
      await this.back();
    });
  }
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
    this.sent = true; return this.run(async () => {
      this.sent = false;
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
    this.sent = true; return this.run(async () => {
      this.sent = false;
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
  update(dt: number, who: Visitor, menu = false) { super.update(dt, who, menu); if (!this.away) this.lead(); }
}

/** Catalina at work, for the film: when, how far to her left or right along the table (degrees), where on it she looks (degrees, and how far out), how much the tray is lifted and turned, and how far she bends. */
const TENDING = [[0, 0, 0.4, 21.45, 0, 0, 0.05], [1.8, 0.75, 1.9, 21.5, -0.03, 0.16, 0.1], [4.2, 0.9, 2.5, 21.6, 0.035, 0.05, 0.05], [6.4, -0.1, 0.3, 21.42, -0.035, -0.06, 0.11], [8.8, -0.85, -2.2, 21.5, 0.02, -0.18, 0.08], [10.8, -0.7, -1.1, 21.6, -0.03, -0.05, 0.1]];
export class Cataloguer extends Clerk {
  protected berth = DEN.alcoves[1][1]; private tending = false;
  /** See to what lies on the table for so many seconds, moving a little from side to side; then stop, and look up at whoever is there. */
  tend(seconds: number, own = false) {
    return (own ? this.own.bind(this) : this.run.bind(this))(async () => {
      const { body } = this, T = SORTING.catalina, round = 12.6; let t = 0; this.tending = true; this.gaze = new Vector3(MAT.x, 0.96, MAT.z);
      await this.until((dt) => {
        t += dt; if (own && this.called) seconds = Math.min(seconds, t + 1.1); const u = t % round, n = TENDING.length; let k = 0; while (k < n - 1 && u >= TENDING[k + 1][0]) k++; const a = TENDING[k], b = TENDING[(k + 1) % n], w = Math.min(1, (u - a[0]) / (((k + 1 < n ? b[0] : round) - a[0]) * 0.72)), s = w * w * (3 - 2 * w);
        // Back to her place at the end, before she looks up.
        const out = Math.min(1, Math.max(0, (seconds - t) / 1.1)), last = out * out * (3 - 2 * out), v = (i: number) => a[i] + (b[i] - a[i]) * s, [x, z] = spot(T[0] + v(1) * last, T[1]), [gx, gz] = spot(T[0] + v(1) * last * 0.5 + v(2), v(3));
        body.x = x; body.z = z; this.gaze!.set(gx, 0.96, gz); this.face = this.front + wrap(Math.atan2(gx - x, gz - z) - this.front) * 0.55; Object.assign(body.want, { y: REST.y + v(4) * last, turn: v(5) * last, bow: v(6) * last });
        return t >= seconds;
      });
      Object.assign(body.want, { y: REST.y, turn: REST.turn, bow: 0 }); this.gaze = null; this.tending = false;
    });
  }
  constructor() { super(BOTTLE, SORTING.catalina, COUNTERS.cataloguer); }
  protected work() { return MAT.clone().add(new Vector3((Math.random() - 0.5) * 0.12, 0.03, (Math.random() - 0.5) * 0.08)); }
  /** When nobody is there, she sees to what lies on the table, or to something else: a shelf of work in hand, or the press. */
  protected hobby() { if (Math.random() < 0.45) void this.tend(some(9, 20), true); else void this.round(); }
  private round() {
    return this.own(async () => {
      const press = Math.random() < 0.5, to = foot(press ? WAYS.press : WAYS.shelves), face = press ? outwardly(24.5) : Math.atan2(-Math.SQRT1_2, -Math.SQRT1_2);
      const { body } = this; if (await this.see(to, new Vector3(to[0] + Math.sin(face) * 0.9, press ? 1.25 : 1.35, to[2] + Math.cos(face) * 0.9))) {
        // The screw of the press is turned a little tighter; along the shelf the eye goes from back to back.
        const at = this.gaze!, [x, z] = [at.x, at.z]; await this.spend(some(6, 10), (t) => { if (press) Object.assign(body.want, { turn: 0.24 * Math.sin(t * 2.1), bow: 0.06 }); else { const s = 0.45 * Math.sin(t * 0.8); at.set(x + Math.cos(face) * s, 1.35 - 0.3 * Math.floor(t / 4), z - Math.sin(face) * s); } });
      }
      await this.back();
    });
  }
  update(dt: number, who: Visitor, menu = false) {
    super.update(dt, who, menu);
    const work = !this.met && !this.trip && !this.busy;
    this.body.loupe += ((work || (this.tending && !this.up && !this.paused) ? 1 : 0) - this.body.loupe) * (motion.still ? 1 : 1 - Math.exp(-dt * 3.5));
  }
}

/** From time to time the two leave their places, meet at the round table in the bay, and tell each other something with their lanterns. */
export class Meeting {
  private next = some(70, 130); private a: Registrar; private b: Cataloguer;
  constructor(a: Registrar, b: Cataloguer) { this.a = a; this.b = b; }
  update(dt: number) {
    if ((this.next -= dt) > 0 || !this.a.idle || !this.b.idle) return; this.next = some(170, 320); void this.hold();
  }
  /** `which`: what they say, if it is not left to chance. */
  hold(which = Math.floor(Math.random() * TALK.length)) { const talk = { here: 0, said: 0, off: false }, [ask, answer] = TALK[which]; return Promise.all([this.a.confer(this.b, [1.45, 0, 26.4], ask, true, talk), this.b.confer(this.a, [-1.45, 0, 26.4], answer, false, talk)]); }
}
