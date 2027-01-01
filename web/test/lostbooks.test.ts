import assert from "node:assert/strict";
import { test } from "node:test";
import { desk, LOST, lost } from "../src/lostbooks.ts";
import { land, outer, TEMPLE, templeFloor } from "../src/ring.ts";
import { trek } from "../src/trek.ts";

const D = Math.PI / 180, spot = (r: number, a: number): [number, number, number] => [TEMPLE.x + Math.cos(a * D) * r, templeFloor, TEMPLE.z + Math.sin(a * D) * r];

test("eight desks stand before the eight columns, and all but one have a name", () => {
  assert.equal(LOST.length, 7); assert.equal(new Set(Array.from({ length: 8 }, (_, k) => desk(k))).size, 8);
  const all = lost(); assert.equal(all.length, 8); all.forEach((t, k) => { const [x, , z] = spot(TEMPLE.desks, desk(k)); assert.ok(Math.hypot(t.m.elements[12] - x, t.m.elements[14] - z) < 1e-9); assert.ok(t.tells.length > 60 && t.tells.length < 420, t.says); });
  // The side with the words looks to the middle.
  for (const t of all) assert.ok(t.m.elements[8] * (TEMPLE.x - t.m.elements[12]) + t.m.elements[10] * (TEMPLE.z - t.m.elements[14]) > 2);
});

test("nobody walks through a desk, and one can stand before each of them and leave between any two columns", () => {
  const middle = spot(0, 0); for (let k = 0; k < 8; k++) {
    const [x, y, z] = spot(TEMPLE.desks, desk(k)); assert.notEqual(typeof outer(x, z, y), "number");
    const [a, , b] = spot(1.4, desk(k)); assert.equal(typeof outer(a, b, y), "number");
    const out = spot(4.4, desk(k) + 22.5); out[1] = land(out[0], out[2]); assert.ok(trek(middle, out), `there is no way out beside desk ${k + 1}`);
  }
});
