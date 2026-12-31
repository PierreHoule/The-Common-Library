import assert from "node:assert/strict";
import { test } from "node:test";
import { any, domains, lasts, progress, type Listed } from "../src/deep.ts";

test("the lift starts and stops gently, never exceeds its pace, and arrives", () => {
  for (const far of [0.4, 2.9, 7.5, 17.6, 17.7, 46, 300]) {
    const long = lasts(far), n = 4000;
    assert.equal(progress(0, far), 0);
    assert.ok(Math.abs(progress(long, far) - far) < 1e-9, `${far}`);
    let before = 0, pace = 0;
    for (let k = 1; k <= n; k++) {
      const now = progress((long * k) / n, far), v = ((now - before) * n) / long;
      assert.ok(v >= -1e-6 && v < 8.45, `${v} m/s on ${far} m`);
      assert.ok(Math.abs(v - pace) < 0.05, `a jolt at ${k} of ${far} m`);
      before = now; pace = v;
    }
  }
});

const FLOORS: Listed = [[[10, "0,0,1)", "at,a)"], [20, "at,b)", "com,a)"]], [[30, "com,b)", "com,m)"], [40, "com,n)", "com,z)"]], [[5, "com,zz)", "de,a)"]]];
test("a chance volume can be any one, and only one that exists", () => {
  const seen = new Set<string>();
  for (let k = 0; k < 105; k++) { const w = any(FLOORS, (k + 0.5) / 105); seen.add(`${w.floor}-${w.aisle}-${w.row}`); assert.ok(w.row < [[10, 20], [30, 40], [5]][w.floor][w.aisle]); }
  assert.equal(seen.size, 105);
});
test("the directory names the domains from the largest down, with their floors, and no bare numbers", () => {
  const [com, ...rest] = domains(FLOORS);
  assert.deepEqual([com.name, com.from, com.to], ["com", 0, 2]);
  assert.ok(rest.every((d) => /^[a-z]+$/.test(d.name)));
});
