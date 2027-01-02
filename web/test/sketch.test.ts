import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { plan, type Key, type Shot } from "../src/filmplan.ts";
import { calm, fit, Sketch, type Sight } from "../src/sketch.ts";

const DT = 1 / 60, near = (a: number, b: number, by: number, what = "") => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not ${b}`);
const sight = (at: number[], deg = 0, more: Partial<Sight> = {}): Sight => { const a = (deg * Math.PI) / 180; return { at, way: [Math.cos(a), 0, Math.sin(a)], fov: 62, hour: "night", portals: true, flying: false, ...more }; };
/** Somebody who walks round a circle of 4 metres at 1.9 metres a second and looks ahead. */
const round = (t: number) => { const a = (1.9 * t) / 4; return sight([4 * Math.cos(a), 1.62, 4 * Math.sin(a)], (a * 180) / Math.PI + 90); };

test("a path that was walked comes back as it was, from a few places", () => {
  const s = new Sketch(); for (let k = 0; k <= 20 / DT; k++) s.add(DT, round(k * DT)); const [shot, ...more] = s.paths("Round and round"); assert.equal(more.length, 0); assert.equal(shot.about, "Round and round"); near(shot.seconds, 20, 0.06);
  assert.ok(shot.eye!.length < 60, `${shot.eye!.length} places`); assert.deepEqual(shot.under_way, [true, true]); const p = plan(JSON.parse(JSON.stringify(shot)) as Shot);
  for (let t = 0.5; t < 19.5; t += 0.13) {
    const e = p.eye(t)!, l = p.look(t), want = round(t); e.forEach((v, c) => near(v, want.at[c], 0.12, `place at ${t}`));
    // More than one turn round: the camera never spins back.
    const way = l.map((v, c) => (v - e[c]) / 10); near(way[0] * want.way[0] + way[1] * want.way[1] + way[2] * want.way[2], 1, 0.001, `view at ${t}`);
  }
  for (let k = 1; k < shot.turn!.length; k++) assert.ok(shot.turn![k][1] >= shot.turn![k - 1][1] - 1);
});

test("whoever is put somewhere else begins another path, and so does another hour; what is too short is left out", () => {
  const s = new Sketch(), go = (n: number, x: number, more: Partial<Sight> = {}) => { for (let k = 0; k < n / DT; k++) s.add(DT, sight([x + k * DT, 1.62, 0], 0, more)); };
  go(3, 0); go(2, 50); go(0.4, 90); go(2, 120, { hour: "dusk" }); go(2, 122, { hour: "dusk", car: [-8.7, 1] });
  const all = s.paths(); assert.deepEqual(all.map((p) => [p.hour, Math.round(p.seconds), Math.round(p.eye![0][1])]), [["night", 3, 0], ["night", 2, 50], ["dusk", 2, 120], ["dusk", 2, 122]]);
  assert.equal(all[2].stacks, undefined); assert.deepEqual(all[3].stacks, { doors: 3, car: [[0, -8.7, 1]] }); assert.deepEqual(new Sketch().paths(), []);
});

test("a flight is marked as one, and somebody who stands still needs one place only", () => {
  const s = new Sketch(); for (let k = 0; k < 300; k++) s.add(DT, sight([0, 1.62, 0], 30, { portals: false })); for (let k = 0; k < 300; k++) s.add(DT, sight([k * 0.1, 1.62, 0], 30, { flying: true, portals: false }));
  const [shot] = s.paths(); assert.equal(shot.portals, false); assert.equal(shot.flown!.length, 1); near(shot.flown![0][0], 5, 0.2); near(shot.flown![0][1], 10, 0.2); assert.equal(shot.turn!.length, 1);
});

test("a line keeps close to what it stands for, and a trembling hand is calmed", () => {
  const all: Key[] = Array.from({ length: 400 }, (_, k) => [k * 0.05, Math.sin(k * 0.05) * 5, Math.cos(k * 0.11)]), few = fit(all, () => 0.05), f = plan({ hour: "night", seconds: 20, seed: 1, eye: few.map((k) => [...k, 0] as Key), look: [[0, 0, 0, 0]] });
  assert.ok(few.length < 80); for (const [t, x, y] of all) near(Math.hypot(f.eye(t)![0] - x, f.eye(t)![1] - y), 0, 0.05 + 1e-9);
  const shaky: Key[] = Array.from({ length: 100 }, (_, k) => [k * 0.05, k % 2 ? 1 : -1]), still = calm(shaky, 0.3); still.slice(10, -10).forEach(([, v]) => near(v, 0, 0.1)); assert.equal(still[0][1], -1); assert.equal(still.at(-1)![1], 1);
});

test("the path that comes with the library stays above the ground and in the park", () => {
  const shot = JSON.parse(readFileSync(new URL("../../paths/Round the house at night.json", import.meta.url), "utf8")) as Shot, p = plan(shot); let was = p.eye(0)!;
  for (let t = 0; t <= shot.seconds; t += 0.1) { const e = p.eye(t)!; assert.ok(e[1] > 2 && e[1] < 46 && Math.hypot(e[0], e[2]) < 150); assert.ok(Math.hypot(...e.map((v, c) => v - was[c])) < 1.2); was = e; }
});
