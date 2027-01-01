import assert from "node:assert/strict";
import { test } from "node:test";
import { along, arms, GALAXY, HERE, LABEL, pale, PLANETS, SCALE, SEATS, stars, STONES, whitebed } from "../src/hillgarden.ts";
import { HILL, outOf } from "../src/observatoryplan.ts";
import { land, offPath, outer } from "../src/ring.ts";

const walks = (x: number, z: number) => outer(x, z, land(x, z));

test("the planets stand at their true distances, beside the path and not on it", () => {
  const [sun, ...rest] = STONES; assert.equal(rest.length, 8);
  rest.forEach((p, k) => { assert.equal(p.name, PLANETS[k].name); assert.ok(Math.abs(Math.hypot(p.x - sun.x, p.z - sun.z) * SCALE - PLANETS[k].far) < 0.01, p.name); });
  for (const p of STONES) { assert.ok(offPath(p.x, p.z) > 0.1, `${p.name} stands on a path`); assert.equal(walks(p.x, p.z), null, p.name); }
  for (let r = 31; r < 67; r += 0.25) { const [x, z] = along(r, 0); assert.ok(typeof walks(x, z) === "number", `the way is blocked ${r} m from the house`); }
});

test("the galaxy has two arms that trail, and the sun lies between them", () => {
  for (const d of [18, 24, 30, 36]) { let up = 0, was = arms(HILL.x + d, HILL.z).crest > 0.5; for (let k = 1; k <= 720; k++) { const a = (k / 720) * Math.PI * 2, on = arms(HILL.x + Math.cos(a) * d, HILL.z + Math.sin(a) * d).crest > 0.5; if (on && !was) up++; was = on; } assert.equal(up, 2); }
  assert.ok(Math.abs(Math.hypot(HERE.x - HILL.x, HERE.z - HILL.z) * GALAXY.years - 26000) < 150); assert.ok(Math.abs(arms(HERE.x, HERE.z).crest) < 0.4); assert.ok(offPath(HERE.x, HERE.z) > 0.2);
  // Seen from above the crest goes against the clock as one follows it outwards: in this garden the angle grows with the clock.
  const crest = (d: number, near: number) => { let best = near, most = -2; for (let a = near - 0.6; a < near + 0.6; a += 0.002) { const c = arms(HILL.x + Math.cos(a) * d, HILL.z + Math.sin(a) * d).crest; if (c > most) { most = c; best = a; } } return best; };
  assert.ok(crest(22, crest(20, GALAXY.turn - 0.76)) < crest(20, GALAXY.turn - 0.76));
});

test("flowers keep to the arms and the beds, and the walks between them are free", () => {
  const all = stars((x, z) => offPath(x, z) > 1.5), beds = pale(); assert.ok(all.length > 1200 && all.length < 4200, `${all.length}`); assert.ok(beds.length > 500 && beds.length < 1600, `${beds.length}`);
  for (const p of all) { const { d, crest } = arms(p.x, p.z); assert.ok(crest > 0 && d > GALAXY.from && d < GALAXY.to + 1.1); } for (const p of beds) { assert.ok(whitebed(p.x, p.z) > 0); assert.ok(offPath(p.x, p.z) > -0.05, `${offPath(p.x, p.z)}`); }
  const mean = (n: string) => { const l = all.filter((p) => p.name === n).map((p) => arms(p.x, p.z).d); return l.reduce((a, b) => a + b, 0) / l.length; }; assert.ok(mean("buttercup") < mean("daisy") && mean("daisy") < mean("cornflower"));
  assert.equal(walks(...outOf(0, 12.1 + 0.2)) === undefined, false); const [x, z] = outOf(Math.cos(0.9) * 12, Math.sin(0.9) * 12); assert.equal(walks(x, z), null);
});

test("one can sit on the two benches, and read the plates", () => {
  for (const b of SEATS) { const x = b.x + Math.cos(b.look) * 0.72, z = b.z + Math.sin(b.look) * 0.72; assert.ok(typeof walks(x, z) === "number"); }
  for (const p of [HERE, LABEL]) assert.ok([0, 1, 2, 3, 4, 5, 6, 7].some((k) => typeof walks(p.x + Math.cos(k * 0.785) * 0.8, p.z + Math.sin(k * 0.785) * 0.8) === "number"));
});
