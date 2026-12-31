import assert from "node:assert/strict";
import { test } from "node:test";
import { CASE, EYE, GALLERY, HOIST, slots, STATIONS, STEP, WING } from "../src/plan.ts";
import { before, detour, flight, route, spaced, type Point } from "../src/route.ts";
import { inDen, inHall } from "../src/sortingplan.ts";
import { floor, others, step } from "../src/walk.ts";

/** Walk a way as a visitor would, always heading for the next point. */
function follow(way: Point[]) {
  const p = { x: way[0][0], y: way[0][1], z: way[0][2] };
  for (const q of way.slice(1)) for (let k = 0; k < 900 && Math.hypot(q[0] - p.x, q[2] - p.z) > 0.12; k++) { const l = Math.hypot(q[0] - p.x, q[2] - p.z), d = Math.min(0.05, l); step(p, ((q[0] - p.x) / l) * d, ((q[2] - p.z) / l) * d); }
  return p;
}
const stands = [...new Map(slots().map((s) => [`${s.level}:${s.facet}`, s])).values()].flatMap((s) => [-0.8, 0, 0.8].map((across): Point => {
  const a = (s.facet + 0.5) * STEP; return before(Math.cos(a) * CASE - Math.sin(a) * across, s.y, Math.sin(a) * CASE + Math.cos(a) * across, a, s.level); }));

test("there is somewhere to stand before every bookcase", () => {
  assert.equal(stands.length, 32 * 3);
  for (const [x, y, z] of stands) assert.equal(floor(x, z, y), y);
});
test("every book can be reached on foot, from anywhere, stair included", () => {
  const starts: Point[] = [[0, 0, 6.2], [-3.9, 0, -0.9], [5.5, 0, -2], [0, 0, -5.5], stands[60], stands[90]];
  for (const from of starts) for (const to of stands) { const p = follow(route(from, to)); assert.ok(Math.hypot(p.x - to[0], p.z - to[2]) < 0.3 && Math.abs(p.y - to[1]) < 0.05, `${from} to ${to} ended at ${JSON.stringify(p)}`); }
});
test("and back down again", () => {
  for (const from of stands.filter((s) => s[1] > 1)) { const p = follow(route(from, [-3.9, 0, -0.9])); assert.ok(p.y < 0.05 && Math.hypot(p.x + 3.9, p.z + 0.9) < 0.3); }
});
test("lamps stand at even distances", () => {
  const way = spaced(route([0, 0, 6.2], stands[70]), 0.8);
  assert.ok(way.length > 8 && way.every((p) => p[1] >= 0 && p[1] <= GALLERY));
});
test("a flight begins and ends at eye level and keeps clear of the balustrade", () => {
  for (const to of stands) { const f = flight([0, 0, 6.2], to); assert.deepEqual(f[0], [0, 1.62, 6.2]); assert.ok(Math.abs(f[f.length - 1][1] - to[1] - 1.62) < 1e-9); if (to[1] > 1) assert.ok(f[f.length - 2][1] > GALLERY + 1.2); }
});
test("to the wing and back there is only its doorway, also from the gallery", () => {
  const up: Point = [Math.cos(0.4) * 7.12, GALLERY, Math.sin(0.4) * 7.12], places: Point[] = [[0, 0, 6.2], [-5, 0, -2], up];
  for (const [, [at]] of Object.entries(STATIONS)) for (const from of places) for (const [a, b] of [[from, at as unknown as Point], [at as unknown as Point, from]]) {
    const way = flight(a, b);
    assert.deepEqual([way[0][0], way[0][2], way.at(-1)![0], way.at(-1)![2]], [a[0], a[2], b[0], b[2]]);
    let through = false;
    for (let k = 1; k < way.length; k++) for (let t = 0; t <= 1; t += 0.02) {
      const x = way[k - 1][0] + (way[k][0] - way[k - 1][0]) * t, y = way[k - 1][1] + (way[k][1] - way[k - 1][1]) * t, z = way[k - 1][2] + (way[k][2] - way[k - 1][2]) * t;
      if (z > 8 && Math.hypot(x, z) < WING.z0 + 0.1 && !inDen(x, z)) { through = true; assert.ok(Math.abs(x) < 0.75 && Math.abs(y - EYE) < 0.05, `${x},${y},${z}`); }
      if (z >= WING.z0 + 0.3 && inHall(x, z)) assert.notEqual(floor(x, z, 0), null, `through the furniture at ${x},${z}`);
    }
    assert.ok(through);
  }
});
test("the librarian's platform stands clear on both floors", () => {
  const c = Math.cos(HOIST.angle), s = Math.sin(HOIST.angle), landing: Point = [c * 7.08, GALLERY, s * 7.08];
  for (const r of [HOIST.d - 0.1, HOIST.d, HOIST.d + 0.1]) assert.equal(floor(c * r, s * r, 0), 0);
  assert.equal(floor(...([landing[0], landing[2], GALLERY] as const)), GALLERY);
  for (const to of stands.filter((p) => p[1] > 1)) assert.ok(route(landing, to).every((p) => p[1] === GALLERY), "never by the stair");
});
test("the librarian goes round whoever stands in the way", () => {
  const desk: Point = [0, 0, 6.2], ends = stands.filter((p) => p[1] === 0);
  let round = 0;
  for (const to of ends) {
    const way = route(desk, to), who = way.length > 2 ? way[Math.floor(way.length / 2)] : [(desk[0] + to[0]) / 2, 0, (desk[2] + to[2]) / 2];
    if (Math.hypot(who[0] - to[0], who[2] - to[2]) < 1.3 || Math.hypot(who[0] - desk[0], who[2] - desk[2]) < 1.3) continue;
    const near = Math.min(...spaced(detour(desk, to, { x: who[0], z: who[2], r: 0.62 }), 0.05).map((p) => Math.hypot(p[0] - who[0], p[2] - who[2])));
    round += Number(near > 0.5);
    assert.ok(Math.hypot(...[0, 2].map((k) => detour(desk, to, { x: who[0], z: who[2], r: 0.62 }).at(-1)![k] - to[k])) < 1e-6, "still arrives");
  }
  assert.ok(round >= 30, `only ${round} went round`);
});
test("nobody walks through the librarian, but nobody is stuck to them either", () => {
  const them = { x: 0, y: 0, z: 4.4, r: 0.21 }, p = { x: 0, y: 0, z: 5.6 };
  others.push(them);
  for (let k = 0; k < 60; k++) { step(p, 0, -0.05); assert.ok(Math.hypot(p.x - them.x, p.z - them.z) > 0.44); }
  Object.assign(p, { x: 0.1, z: 4.45 }); step(p, 0.05, 0.02);
  assert.ok(p.x > 0.12); others.pop();
});
