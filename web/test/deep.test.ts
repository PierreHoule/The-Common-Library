import assert from "node:assert/strict";
import test from "node:test";
import { abroad, along, BAY, bays, CROSS, EACH, END, facingIt, firstOf, FRONT, ground, heading, LEVEL, spot, SPIRAL, START, towards, within, type Aisle } from "../src/deep.ts";
import { step, world } from "../src/walk.ts";

const aisle = (rows: number): Aisle => ({ rows, first: "a", last: "b" });
const PLAN = [[685, 1_590_100, 2_170_100, 30_000, 24_001], [1_000_000, 240, 1, 480, 481, 9_999], [5000, 5000, 5000, 5000]].map((f) => f.map(aisle));

test("every row has a place of its own, and a bay knows its first row", () => {
  for (const rows of [1, 240, 241, 685, 9_999, 24_001]) {
    const seen = new Set<string>();
    for (let r = 0; r < rows; r++) {
      const s = spot(rows, r);
      assert.ok(s.bay >= 0 && s.bay < bays(rows) && s.shelf < 6 && s.slot < 40);
      assert.equal(firstOf(rows, s.side, s.bay) + s.shelf * 40 + s.slot, r);
      seen.add([s.side, s.bay, s.shelf, s.slot].join());
    }
    assert.equal(seen.size, rows);
  }
});

test("rows go out along the left wall and come back along the right", () => {
  const rows = EACH * 10, v = (r: number) => along(spot(rows, r));
  assert.ok(v(0) < v(1) && v(0) < v(EACH) && v(EACH * 9) < v(EACH * 5) && v(EACH * 5 + 1) < v(EACH * 5));
  assert.equal(spot(rows, EACH * 4).bay, spot(rows, EACH * 5).bay);
});

test("frames agree with each other", () => {
  for (let w = 0; w < 6; w++) { const [x, z] = abroad(w, 1.5, 40), [u, v] = within(w, x, z); assert.ok(Math.abs(u - 1.5) + Math.abs(v - 40) < 1e-9); assert.equal(towards(x, z), w); }
});

test("somebody can stand before any volume of any aisle", () => {
  PLAN.forEach((floor, f) => floor.forEach((a, w) => {
    for (let k = 0; k < 400; k++) {
      const row = k < 5 ? Math.min(k, a.rows - 1) : k < 10 ? Math.max(0, a.rows - k) : Math.floor((a.rows * k) / 400), p = facingIt(f, w, spot(a.rows, row));
      assert.equal(ground(PLAN, p.at[0], p.at[2], p.at[1]), p.at[1] + 0, `${f}-${w}-${row}`);
    }
  }));
});

test("one can walk from the shaft along an aisle, over its last bridge, round to the next aisle, and down a stair", () => {
  world.ground = (x, z, y) => ground(PLAN, x, z, y);
  try {
    const p = { x: 0, y: 0, z: 0 }, walk = (x: number, z: number) => { for (let k = 0; k < 400000 && Math.hypot(x - p.x, z - p.z) > 0.06; k++) { const d = Math.hypot(x - p.x, z - p.z), s = Math.min(0.05, d); if (!step(p, ((x - p.x) / d) * s, ((z - p.z) / d) * s)) break; } assert.ok(Math.hypot(x - p.x, z - p.z) < 0.1, `stuck at ${within(towards(p.x, p.z), p.x, p.z)}, height ${p.y}`); };
    const to = (w: number, u: number, v: number) => walk(...abroad(w, u, v)), end = END;
    [p.x, p.z] = abroad(0, 0, 2.1);
    to(0, 0, 14); to(1, -3.5, 14.2); to(2, -3.5, 14.2); to(3, -3.5, 14.2); to(3, -3.5, end + 0.5); to(3, 3.5, end + 0.5); to(3, 3.5, START + CROSS * BAY); to(3, -3.5, START + CROSS * BAY); to(3, 3.5, START + CROSS * BAY); to(3, 3.5, 14.2);
    // Then the stair at the corner beyond it, once round, and out on the floor below.
    const c = heading(3) + Math.PI / 6, at = (a: number, r: number): [number, number] => [Math.cos(c) * SPIRAL.at + Math.cos(c + Math.PI + a) * r, Math.sin(c) * SPIRAL.at + Math.sin(c + Math.PI + a) * r];
    walk(...at(0, 2.2)); walk(...at(0, 0.7));
    for (let k = 1; k <= 24; k++) walk(...at((-k / 24) * Math.PI * 2, 0.62));
    assert.ok(Math.abs(p.y + LEVEL) < 0.01, `came to ${p.y}`);
    walk(...at(0, 2.2)); to(4, -3.5, 14.2);
    assert.equal(p.y, -LEVEL);
  } finally { world.ground = null; }
});

test("nobody can walk into the open", () => {
  const [mid] = [START + 6 * BAY];
  for (const [u, v] of [[0, 14.9], [0, mid], [FRONT, mid], [-1, mid], [0, 8]]) assert.equal(ground(PLAN, ...abroad(1, u, v), 0), null, `${u}, ${v}`);
  assert.equal(ground(PLAN, ...abroad(5, 3.5, 20), 0), 0, "every floor has six aisles, whether or not anything stands in them");
  assert.equal(ground(PLAN, ...abroad(0, 3.5, 14.2), LEVEL), null);
  assert.equal(ground(PLAN, ...abroad(0, 3.5, 14.2), -3 * LEVEL), null);
});
