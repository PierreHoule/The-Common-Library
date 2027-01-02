// When an android is at somebody's service, and when it goes on with what it is about. The same for all of them, whatever else they may learn to do.
//
// They come to their counter for whoever rings, or stands before it for a while. Whoever opens their menu near them is attended to on the spot.
// Everybody else gets a glance now and then. Plain arithmetic, tested without a browser.

import type { Visitor } from "./mover.ts";
import { DESK } from "./plan.ts";
import { placeOf, SORTING, spot } from "./sortingplan.ts";

/** How long somebody stands before a counter until it is clear that they wait, and how long an android stays when they have gone, in seconds. */
export const WAIT = 10, STAY = 12;
/** From how near one can speak to them, in metres. */
export const NEAR = 4;
/** Where an android serves. */
export interface Counter { /** Its place behind the counter. */ at: readonly [number, number]; /** Whether somebody stands where one waits for it. */ before(x: number, z: number): boolean }
/** A strip two metres deep, which follows the curve of a counter. */
const along = (q: { from: number; to: number; r0: number }, at: readonly [number, number]): Counter => ({ at: spot(...at as [number, number]), before(x, z) { const [t, r] = placeOf(x, z); return t > q.from - 0.5 && t < q.to + 0.5 && r < q.r0 && r > q.r0 - 2.1; } });
export const COUNTERS = {
  librarian: { at: [0, 0], before: (x, z) => { const r = Math.hypot(x, z); return r > DESK.outer - 0.1 && r < DESK.outer + 1.3; } } as Counter,
  registrar: along(SORTING.counter, SORTING.aquinas), cataloguer: along(SORTING.table, SORTING.catalina),
};

export class Service {
  /** Somebody rang or waits: the android comes to its counter and stays there as long as it is needed. */
  wanted = false;
  /** Somebody nearby has opened its menu: it stops where it is and turns to them. */
  attended = false;
  private counter: Counter; private stood = 0; private left = 0; private mark = { x: Infinity, z: 0 }; private next = 0; private near = false;
  constructor(counter: Counter) { this.counter = counter; }

  /** The bell. */
  ring() { this.wanted = true; this.left = STAY; }
  /** Somebody is at its service, or may well want something. */
  get heeds() { return this.wanted || this.attended; }
  /** `body`: where the android is. `menu`: whether its menu is open. `reach`: from how far off it attends to whoever has opened that. */
  update(dt: number, who: Visitor, body: { x: number; y: number; z: number }, menu: boolean, reach = 6) {
    const { at, before } = this.counter, far = Math.hypot(who.x - at[0], who.z - at[1]), ground = Math.abs(who.y) < 1, inside = ground && !who.seated && before(who.x, who.z);
    if (!(Math.hypot(who.x - this.mark.x, who.z - this.mark.z) < 0.25)) { this.mark = { x: who.x, z: who.z }; this.stood = 0; }
    this.stood = inside ? Math.max(0, this.stood + (this.faced(who) ? dt : -dt)) : 0;
    if (this.stood >= WAIT || (inside && menu)) this.ring();
    // Whoever rang and stepped back is still expected until the android has come.
    else if (this.wanted && (inside || (ground && far < 9 && (menu || Math.hypot(body.x - at[0], body.z - at[1]) > 1.5)))) this.left = STAY;
    else if (this.wanted && (this.left -= dt) <= 0) this.wanted = false;
    this.attended = menu && Math.hypot(who.x - body.x, who.z - body.z, (who.y - body.y) / 2) < reach * (this.attended ? 1.25 : 1);
  }
  /** Whether they look towards the counter, as somebody does who waits. They may look about. */
  private faced({ x, z, way }: Visitor) { const u = this.counter.at[0] - x, v = this.counter.at[1] - z; return !way || u * way.x + v * way.z > 0.34 * Math.hypot(u, v) * Math.hypot(way.x, way.z); }
  /** Whether it is time for a glance at somebody who only looks on: when they come near, and then every half a minute or so. */
  glance(dt: number, who: Visitor, body: { x: number; y: number; z: number }) {
    this.near = Math.abs(who.y - body.y) < 1.5 && Math.hypot(who.x - body.x, who.z - body.z) < (this.near ? 6 : 5); this.next -= this.near ? dt : dt * 2;
    if (!this.near || this.next > 0 || this.heeds) return false;
    this.next = 24 + Math.random() * 16; return true;
  }
}
