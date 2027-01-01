// What a visitor can point at in the observatory, what they are told there, and what happens when they click.

import { Matrix4, Vector3 } from "three";
import { dated, LASTS, NORTON, RINGS, seenThere, tonight } from "./foretell.ts";
import { AT, GLASS, SITE } from "./observatory.ts";
import { into, OBSERVATORY as O } from "./observatoryplan.ts";
import { LAID, pointedOn, pointedWay, timeAt, type Stars } from "./starlife.ts";
import { TIMES } from "./starpaint.ts";
import type { Point } from "./route.ts";

/** What the room lends to whoever asks here. */
export interface Hands {
  say(text: string, ms: number): void; stroll(at: Point, look: Vector3): Promise<unknown>; sit(at: Point, look: number, deep: number, down: number): Promise<unknown>; night(): Promise<unknown>; peer(): void;
}
type Thing = (says: string, act: () => unknown) => void;
const SUN = "The sun, thrown on a white card. One must never look at it through a telescope.";

/** Gather what lies in the direction `d` from `p`. `add` takes a shape, how far it counts, and what it says and does; `at` takes something that was found by other means. */
export function ask(s: Stars, p: Vector3, d: Vector3, add: (m: Matrix4, lo: number[], hi: number[], most: number, says: string, act: () => unknown) => void, at: (far: number, says: string, act: () => unknown) => void, h: Hands) {
  const high = p.y > O.floor + O.deck + 0.6, place = (name: keyof typeof AT) => SITE.clone().multiply(AT[name]), tell = (text: string, ms = 12000) => () => h.say(text, ms);
  if (high) {
    const l = pointedOn(LAID.list, 0.74, 0.46, p, d, true); if (l && l.far < 4.5) {
      const r = s.row(l.y); if (!r) at(l.far, "What the telescope can be turned to", tell("Choose a line, and the telescope turns there. The dome goes with it.", 7000));
      else if (!r.name) at(l.far, "Wait here until night", h.night); else if (r.off) at(l.far, r.night ? `${r.called}: only at night` : `${r.called}: only by day, when it shines`, tell(r.night ? "That can be seen at night only. The last line lets you wait for it." : "The sun does not shine now.", 7000));
      else { const t = r.name; at(l.far, `${r.called}: turn the telescope`, () => { s.turnTo(t); h.say(t === "sun" ? "The telescope turns to the sun, and the dome goes with it. Look at the card behind the eyepiece." : "The telescope turns, and the dome goes with it. When it stands still, click it to look through.", 8000); }); }
    }
    const peep = async () => { const c = s.eyepiece(); if (Math.hypot(c.before.x - p.x, c.before.z - p.z) > 0.9) await h.stroll([c.before.x, c.before.y, c.before.z], c.at); h.peer(); }, ready = !!s.target && !s.turning && s.target !== "sun";
    const e = s.eyepiece(), k = e.at.clone().sub(p), near = k.dot(d); if (near > 0 && near < 5 && k.addScaledVector(d, -near).length() < 0.17) {
      if (s.turning) at(near, "The eyepiece: wait until the telescope stands still", () => undefined); else if (!s.target) at(near, "The eyepiece", tell("It is dark in there. The list on the desk turns the telescope to something.", 7000)); else if (s.target === "sun") at(near, "The sun on its card", tell(SUN));
      else at(near, "Look through the telescope", peep);
    }
    const axis = s.axis(), m = axis.mid.clone().sub(p), c = d.dot(axis.along), q = 1 - c * c; if (q > 1e-3) { const a = (m.dot(d) - c * m.dot(axis.along)) / q, b = (c * m.dot(d) - m.dot(axis.along)) / q; if (a > 0 && a < 7 && b > -O.tail + 0.2 && b < O.front && p.clone().addScaledVector(d, a).distanceTo(axis.mid.clone().addScaledVector(axis.along, b)) < 0.24) at(a, ready ? "Look through the telescope" : s.turning ? "The telescope is turning" : "The telescope", ready ? peep : tell("A telescope with a lens of 30 centimetres, as observatories had them about 1880. A clock with a weight turns it as slowly as the earth turns, so that a star stays in view. Choose something from the list on the desk; then you can look through it.")); }
    return;
  }
  // The dome of Norton: the ring of directions, the board with the times, and the ball itself.
  const N = place("norton"), ball = new Vector3(0, O.norton.top + NORTON.ball, 0).applyMatrix4(N).sub(p), far = ball.dot(d), rests = s.rests;
  const way = pointedWay(N, p, d); if (way && way.far < 4.5) at(way.far, rests === "top" ? "Choose which way the ball will roll" : "The way the ball rolls", () => { if (rests === "top") s.aim(way.way); else h.say("The ball is on its way already.", 4000); });
  const t = pointedOn(LAID.times, 0.66, 0.24, p, d), k = t ? timeAt(t.x, t.y) : -1; if (t && k >= 0 && t.far < 4.5) at(t.far, TIMES[k].wait === Infinity ? "Let it never set off" : `Let it set off in ${TIMES[k].says}`, async () => { if (s.rests === "rim") await s.back(); if (s.rests === "rolls") return h.say("The ball is on its way already.", 4000); s.start(k); h.say(TIMES[k].wait === Infinity ? "Then it lies there for ever. That agrees with Newton's laws as well as anything else it might do." : `In ${TIMES[k].says} it will set off. Nothing will push it, pull it or blow at it. Watch.`, 9000); });
  if (far > 0 && far < 4.5 && ball.addScaledVector(d, -far).length() < 0.07) at(far - 0.05, rests === "top" ? "The ball" : "The ball", tell("It lies on the very top, and nothing pushes it. Newton's laws allow it to lie there for ever. They also allow it to set off by itself, at any moment and in any direction."));
  add(N, [-O.norton.R, 0, -O.norton.R], [O.norton.R, O.norton.top, O.norton.R], 5, rests === "rim" ? "Put the ball back on the top" : "A dome on which a ball can set off without a cause", rests === "rim" ? () => void s.back() : tell("The dome of John Norton, a philosopher, who described it in 2003. Its shape is such that a ball on the very top can set off by itself, without any push. At no moment does it break Newton's laws. Choose a direction on the ring and a time on the board.", 16000));
  // The eclipses.
  const E = place("eclipse"), b = pointedOn(LAID.date, 0.66, 0.24, p, d), turn = (on: 1 | -1) => async () => { const e = await s.onward(on); if (e) h.say(`${dated(e.jd)}: ${e.kind === "total" ? "a total eclipse. Somewhere on the earth it is dark by day for a few minutes" : e.kind === "ring-shaped" ? "a ring-shaped eclipse. The moon is too far away to cover the whole sun" : "a partial eclipse. The middle of the shadow misses the earth"}.`, 9000); };
  if (b && b.far < 4.5) at(b.far, b.x < 0.3 ? "Back to the eclipse before" : "On to the next eclipse", turn(b.x < 0.3 ? -1 : 1));
  add(E, [-0.78, 0, -0.78], [0.78, 1.5, 0.78], 5, "A machine that foretells eclipses", tell("The lamp is the sun. The moon goes round the earth on a tilted ring, and only when the line of the three is straight does its shadow fall on us. That can be worked out for thousands of years. The tilt is drawn nearly four times too large, so that one sees it.", 16000));
  // The black hole.
  add(place("hole"), [-O.hole.R, -O.hole.R, -O.hole.R], [O.hole.R, O.hole.R, O.hole.R], 6, s.state.gas > 0.5 ? "A black hole: put out the gas round it" : "A black hole: light the gas round it", async () => { const on = await s.glow(); h.say(on ? "Hot gas goes round it, faster than anything on earth. The side that comes towards you is brighter. Above and below one sees the part of the ring that lies behind the hole: its light is bent round." : "Only the hole is left, and what it does to the light of this room. Walk round it, and watch the lamps behind it bend.", 13000); });
  // The two ends of a star.
  const g = pointedOn(place("ends").multiply(new Matrix4().makeTranslation(0, GLASS.y, 0)), GLASS.w, GLASS.h, p, d, true); if (g && g.far < 6) at(g.far, g.x < 0.5 ? "Let the star on the left fall in" : "Let the star on the right fall in", () => { void s.collapse(g.x < 0.5 ? 0 : 1); h.say(g.x < 0.5 ? "A star falls in on itself. Time runs upwards here. Where the jagged line begins, space and time end, but a horizon hides that from us, and the almanac stays full." : "The same, but without a horizon. The place where the laws of nature end lies open. Anything might come out of it, and nobody can work out what. So the almanac has nothing more to say.", 15000); });
  add(SITE.clone().multiply(AT.ends), [-0.45, 0.8, 0.65], [0.45, 1.25, 1.25], 5, "An almanac, and what physicists say of it", tell(CENSOR, 20000));
  // The pier, the benches, the wall, and the rings on the floor.
  add(SITE, [-O.pier * 0.72, 0, -O.pier * 0.72], [O.pier * 0.72, O.high, O.pier * 0.72], 7, "The pier that carries the telescope", tell("This pillar goes down into the hill and touches neither the floor nor the roof, so that no step shakes the telescope. On the map in the floor it is the earth."));
  for (const a of O.benches) { const m = SITE.clone().multiply(new Matrix4().makeRotationY(-a)).multiply(new Matrix4().makeTranslation(O.bench.r, 0, 0)); add(m, [-O.bench.deep, 0, -O.bench.half], [O.bench.deep, 0.5, O.bench.half], 6, "A bench: sit down", () => { const at_ = new Vector3(-0.62, 0, 0).applyMatrix4(m), to = new Vector3(0, 0, 0).applyMatrix4(SITE); return h.sit([at_.x, O.floor, at_.z], Math.atan2(to.z - at_.z, to.x - at_.x), 0.62, 0.44); }); }
  const down = d.y < -1e-3 ? (O.floor - p.y) / d.y : 99, [u, v] = into(p.x + d.x * down, p.z + d.z * down), r = Math.hypot(u, v); if (r < 7.9) { const k = RINGS.reduce((a, q, i) => (Math.abs(s.ring(i) - r) < Math.abs(s.ring(a) - r) ? i : a), 0); if (Math.abs(s.ring(k) - r) < 0.11) at(down + 0.02, `${RINGS[k][0]} · its light takes ${RINGS[k][2]}`, async () => { h.say(RINGS[k][3], 9000); const x = p.x + d.x * down, z = p.z + d.z * down; await h.stroll([x, O.floor, z], new Vector3(x + (x - p.x), O.floor + 0.6, z + (z - p.z))); }); }
  const flat = Math.hypot(d.x, d.z), [pu, pv] = into(p.x, p.z), [qu, qv] = [(d.z - d.x) * Math.SQRT1_2, -(d.x + d.z) * Math.SQRT1_2], B = pu * qu + pv * qv, C = pu * pu + pv * pv - 64, hit = (-B + Math.sqrt(Math.max(0, B * B - flat * flat * C))) / (flat * flat), y = p.y + d.y * hit - O.floor, [hu, hv] = [pu + qu * hit, pv + qv * hit]; if (y > 0.5 && y < 3.8 && Math.abs(hv) > 1.1 && hit < 15) at(hit, "The oldest light there is", tell(OLDEST, 15000)); void hu;
}
/** How long the ball is on its way, as it is told when it sets off. */
export const GOES = `There it goes. No force set it off, and at no moment did it break Newton's laws. In truth it takes ${LASTS.toFixed(1).replace(".0", "")} seconds to the edge. Here it is slowed down ${NORTON.slow} times.`;
const OLDEST = "The oldest light there is. It set out 380,000 years after the beginning and has been on its way for 13.8 billion years. It comes from every side alike. The patches are warmer and cooler by a hundred-thousandth part. This map is made up: it has patches of the right size, not the real ones.";
/** What was known on the first day of 2027. */
const CENSOR = "An almanac can foretell the sky because the laws of nature hold everywhere it looks. In 1969 Roger Penrose guessed that nature always hides the places where they end. In December 2026 OpenAI published proofs, worked out by a computer, that gravity alone can leave such a place in the open. When this sign was written, on 1 January 2027, nobody else had checked them yet.";
export const peered = (s: Stars, now: number) => (s.target ? seenThere(s.target, tonight(s.target, now).ms) : "");
