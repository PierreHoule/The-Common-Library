import assert from "node:assert/strict";
import { test } from "node:test";
import type { Part } from "../src/build.ts";
import { plant } from "../src/cabinet.ts";
import { furnish } from "../src/lobby.ts";
import { assemble } from "../src/machine.ts";
import { inLift } from "../src/plan.ts";
import { buildRoom } from "../src/room.ts";
import { buildShell, kit } from "../src/shell.ts";
import { sort } from "../src/sorting.ts";
import { dwell } from "../src/villa.ts";
import { floor } from "../src/walk.ts";
import { buildWings } from "../src/wings.ts";

/** Everything flat that lies on the ground, by the squares of a grid it touches. */
function laid() {
  const shell = buildShell(), { wings, hall, winter, villa, sorting, bay, north, panels } = buildWings(), den = kit(); sort(sorting, den); furnish(hall); plant(winter, bay); const { pictures } = dwell(villa, north, panels);
  const kits: Record<string, Record<string, Part>> = { rotunda: buildRoom(), ...shell, wings, hall, winter, villa, sorting, den, works: assemble().still }; pictures.forEach((p, k) => { kits[`picture${k}`] = { [p.art]: p.part }; });
  const cells = new Map<string, { name: string; t: number[] }[]>();
  for (const [where, k] of Object.entries(kits)) for (const [kind, { p, i, n: up }] of Object.entries(k)) for (let n = 0; n < i.length; n += 3) {
    if (up[i[n] * 3 + 1] < 0.9) continue;                                                // the undersides of things are never seen
    const t = [0, 1, 2].flatMap((c) => { const v = i[n + c] * 3; return [p[v], p[v + 1], p[v + 2]]; }); if (Math.max(t[1], t[4], t[7]) > 0.03 || Math.min(t[1], t[4], t[7]) < -0.03) continue;
    const x = [t[0], t[3], t[6]], z = [t[2], t[5], t[8]]; if (Math.max(t[1], t[4], t[7]) - Math.min(t[1], t[4], t[7]) > 1e-4 || Math.abs((x[1] - x[0]) * (z[2] - z[0]) - (x[2] - x[0]) * (z[1] - z[0])) < 1e-7) continue;
    for (let a = Math.floor(Math.min(...x)); a <= Math.max(...x); a++) for (let b = Math.floor(Math.min(...z)); b <= Math.max(...z); b++) { const c = `${a},${b}`; (cells.get(c) ?? cells.set(c, []).get(c)!).push({ name: `${where}.${kind}`, t }); }
  }
  return cells;
}
const over = (t: number[], x: number, z: number) => { const s = [0, 3, 6].map((k) => { const n = (k + 3) % 9; return (t[n] - t[k]) * (z - t[k + 2]) - (t[n + 2] - t[k + 2]) * (x - t[k]); }); return s.every((v) => v >= 0) || s.every((v) => v <= 0); };

/** What it is made of. The boards of the Sorting Hall go on in the room of the androids. */
const kind = (name: string) => name.split(".")[1];
const cells = laid();

test("no two floors lie at the same height where one can walk: they would flicker", () => { // a hand's breadth in the foot of a wall is no matter
  const found = new Map<string, { n: number; at: number[] }>(), D = 0.047;
  for (let x = -26; x < 26; x += D) for (let z = -26; z < 26; z += D) {
    const here = cells.get(`${Math.floor(x)},${Math.floor(z)}`); if (!here) continue; const top = here.filter((q) => over(q.t, x, z)).map((q) => ({ name: q.name, y: q.t[1] })).sort((a, b) => b.y - a.y); if (top.length < 2 || top[0].y - top[1].y > 0.0004) continue;
    const other = top.find((q) => top[0].y - q.y < 0.0004 && q.name !== top[0].name && kind(q.name) !== kind(top[0].name)); if (!other || ![[0, 0], [0.26, 0], [-0.26, 0], [0, 0.26], [0, -0.26]].some(([a, b]) => floor(x + a, z + b, 0) === 0)) continue;
    const key = [top[0].name, other.name].sort().join(" and ") + ` near ${Math.round((Math.atan2(-x, z) * 180) / Math.PI / 5) * 5} degrees`, f = found.get(key) ?? found.set(key, { n: 0, at: [x, z, top[0].y, other.y] }).get(key)!; f.n++;
  }
  assert.deepEqual([...found].filter(([, { n }]) => n * D * D > 0.01).map(([k, { n, at }]) => `${k}: ${(n * D * D * 1e4).toFixed(0)} cm2 at ${at.map((v) => v.toFixed(3))}`), []);
});

/** Whether there is a floor at a place. */
const under = (x: number, z: number) => (cells.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []).some((q) => over(q.t, x, z));
test("there is a floor wherever one can walk", () => {
  const missing: string[] = []; for (let x = -26; x < 26; x += 0.047) for (let z = -26; z < 26; z += 0.047) if (floor(x, z, 0) === 0 && !inLift(x, z) && Math.hypot(x, z) < 26 && !under(x, z) && !under(x + 0.003, z + 0.002) && !under(x - 0.002, z - 0.003)) missing.push(`${x.toFixed(2)},${z.toFixed(2)}`);
  assert.deepEqual(missing.slice(0, 40), [], `${missing.length} places`);
});
