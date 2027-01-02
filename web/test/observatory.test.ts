import { insideObservatory } from "../src/observatory.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { away, dated, eclipses, far, jovians, LASTS, NORTON, PROFILE, pull, RINGS, rolled, slid, stands, TARGETS, tonight } from "../src/foretell.ts";
import { julian } from "../src/skies.ts";
import { chamber, into, OBSERVATORY as O, outOf, round } from "../src/observatoryplan.ts";
import { land } from "../src/ring.ts";
import { trek } from "../src/trek.ts";
import { floor } from "../src/walk.ts";
import { wholeWay } from "../src/ways.ts";

const flat = (p: [number, number, number]): [number, number] => [p[0], p[2]];

test("the rings of the floor lie in order, ten times farther with each step, and the oldest light is at the wall", () => {
  const r = RINGS.map((v) => far(v[1])); for (let k = 1; k < r.length; k++) assert.ok(r[k] > r[k - 1] + 0.08); assert.ok(r[0] > 1.5 && r.at(-1)! < 7.6); assert.ok(Math.abs(far(10 * away(3)) - 3.3469) < 1e-9); assert.ok(Math.abs(far(13.8e9 * 9.46e15) - 7.85) < 0.25);
});
test("the ball on Norton's dome obeys Newton at every moment, whenever it sets off", () => {
  const h = 1e-4; for (const t of [0.05, 0.2, 0.5, 0.9]) { const a = (slid(t + h) - 2 * slid(t) + slid(t - h)) / (h * h); assert.ok(Math.abs(a - pull(slid(t))) < 1e-3 * Math.max(1, a)); }
  assert.equal(slid(-1), 0); assert.equal(pull(0), 0); assert.ok(Math.abs(slid(LASTS) - NORTON.end) < 1e-9 && LASTS > 0.9 && LASTS < 0.96);
  // The pull is that of gravity on a slope like the dome's.
  for (const k of [10, 30, 60]) assert.ok(Math.abs(9.81 * Math.sin(PROFILE[k][2]) - pull(k / 100)) < 1e-6);
  let was = rolled(0); for (let s = 0.01; s < 2; s += 0.01) { const p = rolled(s); assert.ok(p[0] >= was[0] - 1e-9 && Math.hypot(p[0] - was[0], p[1] - was[1]) < 0.02); was = p; }
});
test("the eclipse machine finds the eclipses of the sun that are to come", () => {
  // From the lists of NASA. Partial ones are left out of both.
  const known = ["6 February 2027 ring-shaped", "2 August 2027 total", "26 January 2028 ring-shaped", "22 July 2028 total", "1 June 2030 ring-shaped", "25 November 2030 total", "21 May 2031 ring-shaped", "9 May 2032 ring-shaped", "30 March 2033 total", "20 March 2034 total", "12 September 2034 ring-shaped", "9 March 2035 ring-shaped", "2 September 2035 total"];
  const found = eclipses(julian(Date.UTC(2027, 0, 1)), 24).filter((e) => e.kind !== "partial").map((e) => `${dated(e.jd)} ${e.kind}`); for (const k of known) assert.ok(found.includes(k), `${k} is missing among ${found.join("; ")}`);
  const back = eclipses(julian(Date.UTC(2027, 0, 1)), 2, -1).map((e) => dated(e.jd)); assert.deepEqual(back, ["12 August 2026", "17 February 2026"]);
});
test("Jupiter's moons stand where the almanac has them", () => {
  // The example in Meeus's book, for 16 December 1992.
  [-3.44, 7.44, 1.24, 7.08].forEach((x, k) => assert.ok(Math.abs(jovians(2448972.50068)[k].x - x) < 0.06));
});
test("whatever the day, the telescope finds its targets neither too low nor too high", () => {
  for (const { name, night } of TARGETS) if (night && name !== "moon") for (const m of [0, 3, 6, 9]) { const t = tonight(name, Date.UTC(2027, m, 1, 15)); assert.ok(t.up > 0.36 && t.up < 1.12, `${name} in month ${m}`); assert.ok(t.when.startsWith("at ") || t.when.startsWith("in ")); }
  // At noon in June the sun stands in the south, which is along z, 68 degrees high.
  const noon = Date.UTC(2027, 5, 21, 12) + new Date(2027, 5, 21).getTimezoneOffset() * 60000, s = stands("sun", noon); assert.ok(Math.abs(s.a - Math.PI / 2) < 0.06 && Math.abs((s.up * 180) / Math.PI - 68.4) < 0.5);
});

test("one walks from the path up the steps into the hall, up the tower, over the terrace and under the dome, and back down", () => {
  const F = O.floor, q = (u: number, v: number, h = 0): [number, number, number] => { const [x, z] = outOf(u, v); return [x, F + h, z]; }, sound = (p: [number, number, number][], most = 0.32) => { for (let k = 1; k < p.length; k++) { const [a, b] = [p[k - 1], p[k]], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.05) || 1; for (let j = 0; j <= n; j++) { const x = a[0] + ((b[0] - a[0]) * j) / n, y = a[1] + ((b[1] - a[1]) * j) / n, z = a[2] + ((b[2] - a[2]) * j) / n, h = floor(x, z, y); assert.ok(h !== null && Math.abs(h - y) < most, `${into(x, z)} at ${y - F}: ${h}`); } } };
  const path = q(17, 0), before: [number, number, number] = [path[0], land(path[0], path[2]), path[2]], inn = trek(before, q(6.5, 0)); assert.ok(inn); sound(inn); assert.equal(chamber(q(6.5, 0)[0], q(6.5, 0)[2], F + 0.1), "hall");
  for (const e of [O.norton, O.eclipse, O.hole, O.ends]) { const [u, v] = round(e.a, e.r); assert.equal(floor(...flat(q(u, v)), F), null); }
  const up = wholeWay(q(-6.5, 0), true); let high = F; for (let s = 0; s < up.long; s += 0.1) { const p = up.place(s); assert.ok(p[1] > high - 0.02); high = Math.max(high, p[1]); const h = floor(p[0], p[2], p[1]); assert.ok(h !== null && Math.abs(h - p[1]) < 0.2, `${s}: ${into(p[0], p[2])} ${p[1] - F} ${h}`); } const top = up.place(up.long); assert.ok(Math.abs(top[1] - F - O.deck) < 0.02); assert.equal(chamber(top[0], top[2], top[1] + 0.1), "terrace");
  const dome = trek(top, q(2, 2, O.deck)); assert.ok(dome); sound(dome); assert.equal(chamber(q(2, 2)[0], q(2, 2)[2], F + O.deck + 0.1), "dome");
  const down = wholeWay(top, false); assert.ok(Math.abs(down.place(down.long)[1] - F) < 0.02); const out = trek(q(-6, 0), before); assert.ok(out); sound(out);
  // Nobody walks through its walls, off its terrace or up its plinth.
  for (let a = 0; a < 360; a += 3) { const g = (a * Math.PI) / 180, [u, v] = round(g, 8.4); if (Math.abs(v) > 1 || Math.abs(u) < 7) assert.equal(floor(...flat(q(u, v)), F), null); const [s, t] = round(g, 8.9); if (s > -8.3) assert.equal(floor(...flat(q(s, t)), F + O.deck), null); }
});

test("the wall between the stair and the building is whole but for its two doorways", () => {
  const { p, i } = insideObservatory().stairtile, u = -10.3 + 1.6 * Math.cos(24 * (Math.PI / 180)); let area = 0;
  for (let k = 0; k < i.length; k += 3) { const t = [0, 1, 2].map((j) => [0, 1, 2].map((e) => p[i[k + j] * 3 + e])); if (t.some((q) => Math.abs(q[0] - u) > 1e-3)) continue; const [a, b, c] = t; /* Seen from the stair, or it counts against it. */ area -= ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) / 2; }
  const wide = 2 * 1.6 * Math.sin(24 * (Math.PI / 180)), doorway = 1.5 + Math.PI / 8; assert.ok(Math.abs(area - (wide * 7.75 - 2 * doorway)) < 0.05, `${area}`);
});
