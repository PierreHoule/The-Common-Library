import assert from "node:assert/strict";
import { test } from "node:test";
import { dialled, engined, FLOORS, gone, inWorks, journey, LOWEST, pointedAt, RIG, rigged, shown, STAND, STOPS, swung, tangent, unrigged, WORKS, WORKS_GLOBES } from "../src/liftplan.ts";
import { spot } from "../src/sortingplan.ts";
import { trek } from "../src/trek.ts";
import { floor } from "../src/walk.ts";

test("every place on the telegraph is where it is written, and its hand moves evenly down the dial", () => {
  STOPS.forEach(({ depth: d }, k) => { assert.equal(pointedAt(dialled(k)), k); assert.ok(Math.abs(shown(d) - dialled(k)) < 1e-9); });
  assert.equal(pointedAt(Math.PI), -1);                                                  // where it asks "where to?"
  for (let d = -5.9, was = -9; d < LOWEST; d += 3) { const a = shown(d); assert.ok(a > was); was = a; }
  assert.equal(STOPS.at(-1)!.depth, LOWEST); assert.match(STOPS.at(-1)!.sign, new RegExp(String(FLOORS)));
});
test("a rope leaves the great wheel and meets the small ones without a kink", () => {
  for (const k of [0, 1]) {
    const { from, to, at } = tangent(k), along = [to[0] - from[0], to[1] - from[1]], l = Math.hypot(...along), a = [from[0], from[1] - WORKS.wheel.y], b = [to[0] - at[0], to[1] - at[1]];
    assert.ok(Math.abs(Math.hypot(...a) - WORKS.wheel.rope) < 1e-9 && Math.abs(Math.hypot(...b) - WORKS.sheave) < 1e-9);
    assert.ok(Math.abs(a[0] * along[0] + a[1] * along[1]) / l < 1e-9 && Math.abs(b[0] * along[0] + b[1] * along[1]) / l < 1e-9);
  }
  for (const [x, z] of [[-7, 9], [-10, 3]]) { const [l, s] = rigged(x, z), [u, v] = unrigged(l, s); assert.ok(Math.hypot(u - x, v - z) < 1e-9); }
});
test("a journey ends where it should, and the governor swings out with the speed", () => {
  for (const { depth: d } of STOPS) for (const from of [0, 300]) if (Math.abs(d - from) > 7) assert.ok(Math.abs(gone(from, d, journey(from, d)) - d) < 1e-6);
  assert.ok(swung(0) < swung(3) && swung(3) < swung(8.4) && swung(-8.4) === swung(8.4) && swung(20) === swung(8.4));
});
test("one can walk from the Sorting Hall to everything in the machine room, and not into the machine or the shaft", () => {
  const from: [number, number, number] = [0, 0, 18], to: [string, [number, number]][] = [["the door", spot(30, 12.4)], ["the stand", [STAND.x + Math.sin(STAND.turn) * 0.5, STAND.z + Math.cos(STAND.turn) * 0.5]], ["the switchboard", [-11.5, 2.7]], ["the workbench", spot(58, 12.15)], ["the seat", spot(77, 11.9)], ["the motor", [-10.4, 3.1]], ["the window", [-5.0, 10.9]]];
  for (const [name, [x, z]] of to) {
    assert.equal(floor(x, z, 0), 0, name); const way = trek(from, [x, 0, z]); assert.ok(way, `no way to ${name}`); const end = way.at(-1)!; assert.ok(Math.hypot(end[0] - x, end[2] - z) < 0.45, `${name}: ends at ${end}`);
    for (let k = 1; k < way.length; k++) for (let i = 0; i <= 20; i++) { const u = i / 20, p: number[] = way[k - 1].map((v: number, c: number) => v + (way[k][c] - v) * u); assert.ok([[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]].some(([a, b]) => floor(p[0] + a, p[2] + b, 0) !== null), `${name}: through something at ${p}`); }
  }
  for (const [x, z] of [[RIG.x, RIG.z], unrigged(1.2, 0), unrigged(0, -1.2), [-4.3, 10.5], [STAND.x, STAND.z]]) assert.ok(floor(x, z, 0) === null || !inWorks(x, z), `${x}, ${z}`);
  assert.ok(engined(RIG.x, RIG.z, 0.24)); for (const [t, r, y] of WORKS_GLOBES) { assert.ok(inWorks(...spot(t, r), 0.2)); assert.ok(y > 3.4 && y < WORKS.high - 0.6); }
});
