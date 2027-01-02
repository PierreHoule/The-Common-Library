import assert from "node:assert/strict";
import test from "node:test";
import { COUNTERS, Service, STAY, WAIT } from "../src/service.ts";

const eye = {} as never, who = (x: number, z: number, way?: [number, number], more = {}) => ({ x, y: 0, z, eye, seated: false, talking: false, ...(way && { way: { x: way[0], z: way[1] } }), ...more });
const { registrar, librarian, cataloguer } = COUNTERS, [px, pz] = registrar.at, r = Math.hypot(px, pz), before = [px / r * 19.75, pz / r * 19.75] as const, to: [number, number] = [px, pz], far = { x: 0, y: 0, z: 26 }, home = { x: px, y: 0, z: pz };
const pass = (s: Service, seconds: number, w: ReturnType<typeof who>, body = far, menu = false) => { for (let t = 0; t < seconds; t += 0.05) s.update(0.05, w, body, menu); };

test("whoever stands before a counter for ten seconds is waiting, and whoever walks by is not", () => {
  const s = new Service(registrar); pass(s, WAIT - 1, who(...before, to)); assert.equal(s.wanted, false); pass(s, 2, who(...before, to)); assert.equal(s.wanted, true);
  const by = new Service(registrar); for (let k = 0; k < 400; k++) by.update(0.05, who(before[0] - Math.sin(k / 9) * 1.5, before[1], to), far, false); assert.equal(by.wanted, false);
});
test("they may look about, but with their back to the counter they only look on", () => {
  const s = new Service(registrar); for (let k = 0; k < 20; k++) pass(s, 1, who(...before, k % 4 === 3 ? [-px, -pz] : to)); assert.equal(s.wanted, true);
  const back = new Service(registrar); pass(back, 60, who(...before, [-px, -pz])); assert.equal(back.wanted, false);
});
test("after the bell they stay until whoever rang has gone", () => {
  const s = new Service(registrar), aside = who(before[0] - 3, before[1] - 3); s.ring(); pass(s, 40, aside); assert.equal(s.wanted, true, "expected until the android has come");
  pass(s, STAY + 1, aside, home); assert.equal(s.wanted, false); s.ring(); pass(s, STAY + 1, who(0, -5)); assert.equal(s.wanted, false);
});
test("an open menu holds whoever is near, and nobody else", () => {
  const s = new Service(registrar), body = { x: 2, y: 0, z: 24 }; pass(s, 0.1, who(0, 21), body, true); assert.deepEqual([s.attended, s.wanted], [true, false]);
  pass(s, 0.1, who(0, 21), body); assert.equal(s.attended, false); pass(s, 0.1, who(0, 14), body, true); assert.equal(s.attended, false);
  pass(s, 0.1, who(...before), body, true); assert.equal(s.wanted, true, "before the counter it is as good as a bell");
});
test("a glance when they come near, and then only now and then", () => {
  const s = new Service(registrar), body = { x: 2, y: 0, z: 24 }; let n = 0; for (let t = 0; t < 120; t += 0.05) { s.update(0.05, who(0, 21), body, false); if (s.glance(0.05, who(0, 21), body)) n++; } assert.ok(n >= 3 && n <= 6, String(n));
});
test("the places where one waits lie before the counters", () => {
  assert.ok(librarian.before(0, 3) && !librarian.before(0, 1) && !librarian.before(0, 4.2)); const q = Math.hypot(...cataloguer.at); assert.ok(cataloguer.before(cataloguer.at[0] / q * 19.7, cataloguer.at[1] / q * 19.7)); assert.ok(!registrar.before(0, 22) && !registrar.before(...registrar.at as [number, number]));
});
