import assert from "node:assert/strict";
import { test } from "node:test";
import { DOT, keyed, lit, TALK } from "../src/morse.ts";

test("the lanterns keep to the rules of Morse code", () => {
  assert.deepEqual(keyed("E"), [1]); assert.deepEqual(keyed("N"), [3, 1, 1]); assert.deepEqual(keyed("ET E"), [1, 3, 3, 7, 1]); assert.throws(() => keyed("É"), /no sign/);
  const keys = keyed("PAX"); assert.equal(keys.length % 2, 1); assert.equal(keys.reduce((a, b) => a + b), 33); assert.equal(lit(keys, 0), true); assert.equal(lit(keys, DOT * 1.5), false); assert.equal(lit(keys, DOT * 33.5), null);
  // Nobody has to stand there for a minute.
  for (const [q, r] of TALK) for (const t of [q, r]) assert.ok(keyed(t).reduce((a, b) => a + b) * DOT < 16, t);
});
