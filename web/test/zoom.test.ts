import assert from "node:assert/strict";
import { test } from "node:test";
import { held, inmost, Notches, outmost, PLAIN_VIEW, viewAt, zoomAt } from "../src/zoom.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test("three steps in make everything three times larger, and three out show half as much again", () => {
  near(zoomAt(0), 1); near(zoomAt(inmost), 3); near(zoomAt(1), Math.cbrt(3)); near(zoomAt(-3), 1 / 1.5);
  near(viewAt(1), PLAIN_VIEW); assert.ok(viewAt(3) < 24 && viewAt(1 / 1.5) > 80);
});
test("the steps end somewhere, and a narrower screen has more of them outwards", () => {
  assert.equal(held(9, 2.4), 3); assert.equal(held(-9, 2.4), -3); assert.equal(held(-9, 16 / 9), outmost(16 / 9)); assert.ok(outmost(16 / 9) < -3);
});
test("a notch is one step, and a touchpad needs a short way for one", () => {
  const n = new Notches(); assert.equal(n.turn(-100, 0), 1); assert.equal(n.turn(-100, 20), 1); assert.equal(n.turn(120, 40), -1);
  const pad = new Notches(); let steps = 0; for (let k = 0; k < 30; k++) steps += pad.turn(-6, 1000 + k * 16); assert.equal(steps, 3);
  assert.equal(new Notches().turn(-20, 0), 0);
});
