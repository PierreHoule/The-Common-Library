import assert from "node:assert/strict";
import { test } from "node:test";
import { LOST, lost, side } from "../src/lostbooks.ts";
import { land, outer, TEMPLE, templeFloor } from "../src/ring.ts";
import { trek } from "../src/trek.ts";

const D = Math.PI / 180, spot = (r: number, a: number): [number, number, number] => [TEMPLE.x + Math.cos(a * D) * r, templeFloor, TEMPLE.z + Math.sin(a * D) * r];

test("the column has eight sides, and all but one have a name", () => {
  assert.equal(LOST.length, 7); assert.equal(new Set(Array.from({ length: 8 }, (_, k) => ((side(k) % 360) + 360) % 360)).size, 8);
  const all = lost(); assert.equal(all.length, 8); all.forEach((t, k) => { const [x, , z] = spot(TEMPLE.pillar, side(k)); assert.ok(Math.hypot(t.m.elements[12] - x, t.m.elements[14] - z) < 1e-9); assert.ok(t.tells.length > 60 && t.tells.length < 420, t.says); });
  // The side with the words looks away from the middle.
  for (const t of all) assert.ok(t.m.elements[8] * (t.m.elements[12] - TEMPLE.x) + t.m.elements[10] * (t.m.elements[14] - TEMPLE.z) > 0.7);
});

test("nobody walks into the column, and one can go all the way round it and leave between any two of the others", () => {
  assert.notEqual(typeof outer(...([TEMPLE.x, TEMPLE.z, templeFloor] as const)), "number"); for (let a = 0; a < 360; a += 5) for (const r of [1.25, 1.8, 2.4]) { const [x, y, z] = spot(r, a); assert.equal(typeof outer(x, z, y), "number", `one cannot stand ${r} m from the middle at ${a} degrees`); }
  for (let k = 0; k < 8; k++) { const out = spot(4.4, side(k)); out[1] = land(out[0], out[2]); assert.ok(trek(spot(1.6, side(0)), out), `there is no way out before side ${k + 1}`); }
});
