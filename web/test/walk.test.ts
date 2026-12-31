// Run with: npm test. Floods the floor of the old rooms from the arrival point to see where a visitor can get to. The rest is in ring.test.ts.

import assert from "node:assert/strict";
import { test } from "node:test";
import { shelve, type Book } from "../src/books.ts";
import { ARCHES, CASE, depth, DESK, GALLERY, inLift, LIFT, STAIR, STAIR_X, STAIR_Z, STATIONS, STEP, WING } from "../src/plan.ts";
import { abroad } from "../src/ring.ts";
import { crammed, DEN, inDen, inHall, SORTING, spot, WAYS, type P2 } from "../src/sortingplan.ts";
import { floor, step } from "../src/walk.ts";

const seen = new Map<string, [number, number, number]>(), queue: [number, number, number][] = [[0, 6.2, 0]], G = 0.06;
const key = (x: number, z: number, y: number) => `${Math.round(x / G)},${Math.round(z / G)},${Math.round(y / 0.3)}`;
while (queue.length) {
  const [x, z, y] = queue.pop()!;
  for (const [dx, dz] of [[G, 0], [-G, 0], [0, G], [0, -G]]) {
    const h = floor(x + dx, z + dz, y), k = h === null ? "" : key(x + dx, z + dz, h);
    if (h === null || seen.has(k) || abroad(x + dx, z + dz, h)) continue;
    seen.set(k, [x + dx, z + dz, h]); queue.push([x + dx, z + dz, h]);
  }
}
const spots = [...seen.values()], near = (x: number, z: number, y: number) => spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 0.15 && Math.abs(s[2] - y) < 0.05);

test("the stair leads to the whole gallery", () => {
  for (let k = 0; k < 24; k++) { const a = (k + 0.5) * STEP; assert.ok(near(Math.cos(a) * 7.18, Math.sin(a) * 7.18, GALLERY), `gallery at facet ${k}`); }
});
test("every ground bookcase, passage and the inside of the desk can be reached", () => {
  for (let k = 0; k < 24; k++) if (k % 6 !== 0 && k % 6 !== 5) { const a = (k + 0.5) * STEP; assert.ok(near(Math.cos(a) * 7.2, Math.sin(a) * 7.2, 0), `case ${k}`); }
  for (const a of ARCHES) assert.ok(near(Math.cos(a.corner * STEP) * 11, Math.sin(a.corner * STEP) * 11, 0), a.name);
  assert.ok(near(0, 0, 0));
});
test("nobody walks through walls, the desk, or off the gallery", () => {
  for (const [x, z, y] of spots) {
    const d = depth(x, z), passage = ARCHES.some((a) => Math.abs(-x * Math.sin(a.corner * STEP) + z * Math.cos(a.corner * STEP)) < 0.8);
    if (inHall(x, z)) {                      // in the Sorting Hall or the androids' room: never in the furniture
      assert.ok(y === 0 && !crammed(x, z, 0.1), `${x},${z}`);
      continue;
    }
    if (z > 9 && x < -0.8) {                 // in the car of the lift, or its doorway
      assert.ok(y === 0 && (Math.hypot(x - LIFT.x, z - LIFT.z) < LIFT.car || (x > LIFT.x && Math.abs(z - LIFT.z) < LIFT.half)), `${x},${z}`);
      continue;
    }
    if (z > WING.door.z - 0.1) assert.ok(Math.abs(x) < WING.door.w / 2);
    assert.ok(d < CASE || (passage && y === 0), `${x},${z}`);
    const r = Math.hypot(x, z), a = Math.atan2(z, x) + (z < 0 ? Math.PI * 2 : 0);
    if (r > DESK.inner && r < DESK.outer) assert.ok(a > DESK.gap[0] * STEP && a < (DESK.gap[1] + 1) * STEP);
    if (y === GALLERY && Math.hypot(x - STAIR_X, z - STAIR_Z) > STAIR.outer + 0.16) assert.ok(d > 6.4);      // the top step is as high
  }
});
test("the car of the lift can be walked into from the passage, and only through its doorway", () => {
  assert.ok(near(LIFT.x, LIFT.z, 0) && near(-1.2, LIFT.z, 0));
  assert.equal(floor(-1.2, LIFT.z + LIFT.half, 0), null);
  assert.equal(floor(LIFT.x, LIFT.z, GALLERY), null);
});
test("every part of the Sorting Hall can be reached, and its androids have room to work", () => {
  const on = (x: number, z: number) => spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.12), at = (p: P2) => on(...p);
  for (const [name, [at]] of Object.entries(STATIONS)) { assert.equal(floor(at[0], at[2], 0), 0, name); assert.ok(on(at[0], at[2]), name); }
  for (const p of [SORTING.aquinas, SORTING.catalina]) assert.ok(at(spot(...p)));
  for (const [name, p] of Object.entries({ press: WAYS.press, shelves: WAYS.shelves, out: WAYS.out, before: WAYS.before })) assert.ok(at(p), name);
  for (const p of WAYS.goods) assert.ok(at(p), `the way of the cart: ${p}`);
  assert.equal(floor(0, 14, 3.3), null);                                                                          // nothing of it is upstairs
});
test("the androids' room is entered from the Sorting Hall, and one can stand before every alcove", () => {
  for (const [name, t] of DEN.alcoves) assert.ok(near(...spot(t, 11.9), 0), `the alcove of ${name || "nobody"}`);
  assert.ok(near(...spot(SORTING.arch.t, SORTING.inner), 0));
  for (const [x, z] of spots) if (inDen(x, z)) assert.ok(Math.hypot(x, z) > DEN.r0 && x > DEN.side && z > DEN.side);
  // One can go from the hall to the room only by its arch: not by the passages, nor through the winter garden.
  for (const [x, z, y] of spots) if (y === 0 && inDen(x, z)) for (const [a, b] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) if (floor(x + a, z + b, 0) !== null) assert.ok(inHall(x + a, z + b), `${x},${z}`);
});
test("the lift is only where the lift is", () => {
  let car = 0, wing = 0;
  for (const [x, z, y] of seen.values()) {
    if (y > 0.1) continue;
    const should = x < -0.9 && z > 9 && z < 12 && !inHall(x, z);                                 // all the floor there is in that part of the building
    assert.equal(inLift(x, z), should, `${x.toFixed(2)}, ${z.toFixed(2)}`);
    if (should) car++; if (inHall(x, z)) { wing++; assert.ok(!inLift(x, z)); }
  }
  assert.ok(car > 100 && wing > 2000, `${car}, ${wing}`);
});
test("sliding never leaves the floor", () => {
  const p = { x: 0, y: 0, z: 6.2 };
  for (let k = 0; k < 20000; k++) { step(p, Math.sin(k * 0.13 + Math.floor(k / 200)) * 0.07, Math.cos(k * 0.071 + Math.floor(k / 350)) * 0.07); assert.notEqual(floor(p.x, p.z, p.y), null); }
});
test("shelving places every book once, the same way each time, without overlap", () => {
  const make = (fat: number): Book[] => Array.from({ length: 4600 }, (_, k) => ({ id: k + 1, room: k < 1930 ? "S" : "C", level: k < 1930 ? 0 : 1, topic: "T" + (k % 9), format: k % 3 ? "Academic Writing" : "News Article", site: `s${k % 40}.org`, language: k % 2 ? "fra" : "eng", characters: k < 1930 ? 500 + ((k * 7919) % fat) : 200 + ((k * 104729) % 5000), title: "Title " + k, edition: null, captured: "20261201" }));
  const books = make(60000), a = shelve(books), b = shelve(books), over = shelve(make(400000));
  assert.ok(over.left > 0); assert.equal(over.books.length + over.left, 4600);        // what does not fit is counted, not lost
  assert.equal(a.left, 0); assert.equal(new Set(a.books.map((x) => x.id)).size, 4600);
  assert.deepEqual(a.books.map((x) => x.centre.toArray()), b.books.map((x) => x.centre.toArray()));
  const upright = a.books.filter((x) => x.lean === 0);
  for (let k = 1; k < upright.length; k++) {
    const p = upright[k - 1], q = upright[k];
    if (p.facet !== q.facet || p.level !== q.level || Math.abs((p.centre.y - p.h / 2) - (q.centre.y - q.h / 2)) > 1e-6) continue;
    const s = Math.sin(p.angle), c = Math.cos(p.angle), across = (v: typeof p) => -s * v.centre.x + c * v.centre.z;
    assert.ok(across(q) - across(p) >= (p.w + q.w) / 2 - 1e-6);
  }
});
