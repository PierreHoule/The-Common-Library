import assert from "node:assert/strict";
import { test } from "node:test";
import { ARCS, GRAVEL, grownIn, hedge, lane, LANES, MAZE, middle, SIGN, tale, TALES, Walk, words } from "../src/forkplan.ts";
import { land, offPath, outer, TREES } from "../src/ring.ts";
import { trek } from "../src/trek.ts";

const G = MAZE.gate, PI = Math.PI, side = (k: number, w: number) => (k % 2 ? [G, G + PI] : [G + PI / 2, G - PI / 2])[w], walks = (x: number, z: number) => typeof outer(x, z, land(x, z)) === "number";
/** The steps of somebody who takes these four ways. */
function route(ways: number[]) {
  const p: [number, number][] = []; let a = G; for (let r = 14; r > LANES[0]; r -= 0.1) p.push(middle(G, r));
  LANES.forEach((r, k) => { const d = Math.atan2(Math.sin(side(k, ways[k]) - a), Math.cos(side(k, ways[k]) - a)); for (let t = 0; t <= 1; t += 0.01) p.push(middle(a + d * t, r)); a += d; for (let q = r; q > (LANES[k + 1] ?? 1.5); q -= 0.1) p.push(middle(a, q)); }); return p;
}

test("every one of the sixteen ways can be walked, and tells its own tale", () => {
  const seen = new Set<string>(); for (let n = 0; n < TALES; n++) {
    const ways = [(n >> 3) & 1, (n >> 2) & 1, (n >> 1) & 1, n & 1], p = route(ways), w = new Walk(); let there = 0; for (const [x, z] of p) { assert.ok(walks(x, z), `tale ${n + 1}: the way is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`); if (w.step(x, z)) there++; }
    assert.equal(there, 1); assert.deepEqual(w.ways, ways); assert.equal(tale(ways).n, n); seen.add(tale(ways).lines.join(" "));
  } assert.equal(seen.size, TALES);
});

test("the words on the ground are the tale, in the order in which one comes to them, and none lies under a hedge", () => {
  const all = words(); for (let n = 0; n < TALES; n++) {
    const ways = [(n >> 3) & 1, (n >> 2) & 1, (n >> 1) & 1, n & 1], p = route(ways), read: string[] = []; let was: unknown = null;
    for (let k = 1; k < p.length; k++) { const [x, z] = p[k], fx = x - p[k - 1][0], fz = z - p[k - 1][1], l = Math.hypot(fx, fz), w = all.find((v) => Math.hypot(v.x - x, v.z - z) < 0.12 && (v.fx * fx + v.fz * fz) / l > 0.9); if (w && w !== was) read.push(w.text); if (w) was = w; }
    assert.equal(read.join(" "), tale(ways).lines.join(" "));
  }
  for (const w of all) { assert.ok(hedge(w.x - w.fz * 0.5, w.z + w.fx * 0.5) > 0.05 && hedge(w.x + w.fz * 0.5, w.z - w.fx * 0.5) > 0.05, w.text); assert.ok(offPath(w.x, w.z) < 0, `${w.text} lies in the grass`); }
});

test("nobody gets through the hedges, and whoever turns back takes the last way back", () => {
  for (const { r, from, to } of ARCS) for (let a = from + 0.1 / r; a < to; a += 0.02) { const [x, z] = middle(a, r); assert.ok(grownIn(x, z)); assert.ok(!walks(x, z)); } assert.ok(grownIn(MAZE.x, MAZE.z));
  const w = new Walk(), p = route([0, 1, 0, 1]), at = p.findIndex(([x, z]) => lane(x, z) === 3); for (const [x, z] of p.slice(0, at + 1)) w.step(x, z); assert.deepEqual(w.ways, [0, 1]); for (const [x, z] of p.slice(0, at).reverse()) w.step(x, z); assert.deepEqual(w.ways, []);
  const jump = new Walk(); assert.equal(jump.step(...middle(0, 1.5)), false, "whoever drops into the middle has not walked a tale");
});

test("the maze stands free and can be reached from the front door", () => {
  for (const t of TREES) assert.ok(Math.hypot(t.x - MAZE.x, t.z - MAZE.z) > 13); assert.ok(offPath(SIGN.x, SIGN.z) > 0.1); assert.ok(GRAVEL.length > 5);
  const [x, z] = middle(G, 13), [a, b] = middle(G, 1.6), gate: [number, number, number] = [x, land(x, z), z]; assert.ok(trek([-38, land(-38, 0), 0], gate)); assert.ok(trek(gate, [a, land(a, b), b]));
});
