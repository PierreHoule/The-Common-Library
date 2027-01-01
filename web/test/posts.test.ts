import assert from "node:assert/strict";
import { test } from "node:test";
import { marks } from "../src/posts.ts";

test("the dial never holds more than twelve numbers, whatever the size of the drive", () => {
  assert.deepEqual([1, 12, 13, 60, 142, 5100, 18_000].map(marks), [1, 1, 2, 5, 20, 500, 2000]);
});
