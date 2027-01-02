// Run with: npm test. The Sorting Hall and the androids' room: what they are made of, their lamps, and the four alcoves.

import assert from "node:assert/strict";
import { test } from "node:test";
import { BOUNCE, SHINES, shines } from "../src/light.ts";
import { inTurret, part, TURRET } from "../src/ring.ts";
import { OUTLOOKS } from "../src/outshade.ts";
import { kit } from "../src/shell.ts";
import { pipes, rail, sort } from "../src/sorting.ts";
import { DEN, inHall, placeOf, SORTING, spot, WAYS } from "../src/sortingplan.ts";
import { SORT } from "../src/sortshade.ts";

const hall = kit(), den = kit(), labels = sort(hall, den), all = [...Object.entries(hall), ...Object.entries(den)].filter(([, p]) => p.p.length);

test("everything in both rooms has a surface, and sends its light on when the light is calculated", () => {
  for (const [kind] of all) { assert.ok(kind in SORT || kind in OUTLOOKS || ["leads", "pipe"].includes(kind) || kind in BOUNCE, kind); if (!["bulb", "globe", "jade", "leads", "pipe"].includes(kind) && !(kind in OUTLOOKS)) assert.ok(kind in BOUNCE, `${kind} throws back no light`); }
  for (const [kind, p] of all) assert.ok(p.p.every(Number.isFinite) && p.n.every(Number.isFinite), kind);
  assert.ok(labels.length > 12);
});
test("nothing of the hall reaches into the turrets beside it, whose stairs go up past its ceiling", () => {   // its floor goes on under theirs, which hides it
  for (const [kind, p] of Object.entries(hall)) for (let k = 0; k < p.i.length; k += 3) for (let i = 0; i <= 12; i++) for (let j = 0; i + j <= 12; j++) {
    const u = i / 12, v = j / 12, on = (c: number) => p.p[p.i[k] * 3 + c] * (1 - u - v) + p.p[p.i[k + 1] * 3 + c] * u + p.p[p.i[k + 2] * 3 + c] * v, x = on(0), y = on(1), z = on(2);
    if (y > 0.004 && Math.hypot(x, z) > 23 && Math.hypot(x, z) < 30) assert.ok(inTurret(x, z).r > TURRET.inner, `${kind} at ${x}, ${y}, ${z}`);
  }
});
test("the androids' room keeps to its own walls", () => {
  for (const [kind, p] of Object.entries(den)) for (let k = 0; k < p.p.length; k += 3) { const r = Math.hypot(p.p[k], p.p[k + 2]); assert.ok(r > 8.4 && r < 13.6 && p.p[k] > 1.2 && p.p[k + 2] > 1.2, `${kind} at ${p.p.slice(k, k + 3)}`); }
});
test("four alcoves stand in one row along the hollow wall, so that nobody has their back to the others", () => {
  assert.deepEqual(DEN.alcoves.map(([n]) => n), ["AQUINAS", "CATALINA", "LIBERACE", ""]);
  const at = DEN.alcoves.map(([, t]) => spot(t, DEN.alcove.stand)), look = DEN.alcoves.map(([, t]) => { const [x, z] = spot(t, 1); return [-x, -z]; });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) { const dx = at[j][0] - at[i][0], dz = at[j][1] - at[i][1]; assert.ok(dx * look[i][0] + dz * look[i][1] > 0, "each stands before the others, not behind them"); assert.ok(Math.hypot(dx, dz) > DEN.alcove.w + 0.8); }
});
test("lamps, rail and tubes hang within the hall", () => {
  // One lamp hangs in the lift for goods, which lies between the hall and the Rotunda.
  const lift = (x: number, z: number) => Math.hypot(x - WAYS.hatch[0], z - WAYS.hatch[1]) < 0.1; assert.equal(SHINES.slice(...shines("sorting")).filter((l) => lift(l.x, l.z)).length, 1);
  for (const l of [...SHINES.slice(...shines("sorting")), ...SHINES.slice(...shines("den"))]) assert.ok((lift(l.x, l.z) || (inHall(l.x, l.z) && part(l.x, l.z, 0) === "wing")) && l.y > 1.3 && l.y < 4, `${l.x},${l.z}`);
  for (const p of rail.getSpacedPoints(200)) assert.ok(inHall(p.x, p.z) && Math.abs(placeOf(p.x, p.z)[0]) < 43);
  assert.equal(pipes.length, 4); for (const p of pipes.flat()) assert.ok(inHall(p.x, p.z) || Math.hypot(p.x, p.z) > SORTING.inner - 0.5, `${p.x},${p.z}`);
});
