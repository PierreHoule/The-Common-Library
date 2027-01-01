// What is shown in the niches of the lobby and of the sun room, in the windows of the lobby, and on the walls of the painted turret: that it
// fits where it stands, covers no door or window, and has its words.

import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { CRAWLS } from "../src/crawls.ts";
import { HUNG, PLACES, WALLS } from "../src/frieze.ts";
import { CHARTED, INSTRUMENTS, instruments, SKYLIT, SKYWARD } from "../src/instruments.ts";
import { SHEET } from "../src/joiner.ts";
import { KEEPSAKES, KEPT, NICHE } from "../src/keepsakes.ts";
import { furnish, NICHES } from "../src/lobby.ts";
import { DECK, DRUM, PALM, PALMS, TURRET } from "../src/ring.ts";
import { kit, lights, TURRET_DOORS, WEST, type Kit } from "../src/shell.ts";
import { laid, OTHERS, SIGNS } from "../src/stars.ts";
import { TOLD, TRADES } from "../src/trades.ts";
import { floor } from "../src/walk.ts";

type Box = [number, number, number, number]; const apart = (all: [string, Box][]) => { for (const [i, [a, p]] of all.entries()) for (const [b, q] of all.slice(i + 1)) assert.ok(p[0] + p[2] <= q[0] || q[0] + q[2] <= p[0] || p[1] + p[3] <= q[1] || q[1] + q[3] <= p[1], `${a} lies on ${b}`); };
/** Every corner of some parts, in the frame of the nearest of some places. */
function corners(K: Kit, kinds: string[], frames: Matrix4[], see: (p: Vector3, k: number, kind: string) => void) {
  const back = frames.map((m) => m.clone().invert()), mid = frames.map((m) => new Vector3().setFromMatrixPosition(m)), p = new Vector3();
  for (const kind of kinds) for (let i = 0; i < K[kind].p.length; i += 3) { p.fromArray(K[kind].p, i); let k = 0, least = 1e9; mid.forEach((q, n) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < least) { least = d; k = n; } }); see(p.clone().applyMatrix4(back[k]), k, kind); }
}
const SMALL = ["hue", "metal", "inked"];

test("each of the lobby's twelve niches holds one thing, which stays within it and has its words", () => {
  assert.equal(NICHES.length, 12); assert.equal(KEEPSAKES.length, 12); const K = kit(), labels = furnish(K), seen = new Set<number>();
  corners(K, SMALL, NICHES.map((n) => n.m), (p, k, kind) => { seen.add(k); assert.ok(p.z > -NICHE.deep - 0.001 && p.z < 0.13 && Math.abs(p.x) < NICHES[k].w / 2 + 0.01 && p.y > -0.001 && p.y < 2, `${KEEPSAKES[k][0]}: ${kind} at ${p.toArray().map((v) => v.toFixed(3))}`); });
  assert.equal(seen.size, 12); for (const [name, plate, tells] of KEEPSAKES) { assert.ok(tells.length > 80 && tells.length < 330, name); assert.ok(labels.some((l) => l.words === plate), plate); }
  apart([...Object.entries(KEPT.at).map(([n, b]): [string, Box] => [n, b]), ...labels.map((l): [string, Box] => [l.words, [l.x, l.y, l.w, l.h]])]); for (const [, [x, y, w, h]] of Object.entries(KEPT.at).map(([n, b]): [string, Box] => [n, b])) assert.ok(x + w <= SHEET.w && y + h <= KEPT.below);
});
test("the quipu has a cord for every year of Common Crawl, and no number on it is too large for its knots", () => {
  const years = new Map<number, number>(); for (const c of CRAWLS) years.set(c.year, (years.get(c.year) ?? 0) + c.pages); for (const [y, n] of years) assert.ok(n > 0 && n / 100 < 999, `${y}: ${n}`);
});
test("six windows of the lobby show the trades of whoever makes, spreads and keeps the written word", () => {
  const shown = lights().filter((l) => l.design >= WEST[5]); assert.deepEqual(shown.map((l) => l.design).sort(), [...WEST].sort()); assert.equal(TRADES.length, 6); for (const t of TRADES) assert.ok(TOLD[t].length > 60, t);
});
test("the pictures in the turret cover no door, no window and not each other", () => {
  const wide = 2 * TURRET.inner * Math.tan(Math.PI / 8); apart(HUNG.map(([name, k, x, y, w, h]) => [name, [k * 10 + x - w / 2, y - h / 2, w, h]])); apart(Object.entries(PLACES).map(([n, b]) => [n, b as unknown as Box]));
  for (const [name, k, x, y, w, h] of HUNG) { assert.ok(Math.abs(x) + w / 2 < wide / 2 - 0.02, name); assert.ok(y + h / 2 < 8.5, name); const [X, Y, W, H] = PLACES[name]; assert.ok(X + W <= WALLS.w && Y + H <= WALLS.h); assert.ok(Math.abs(W / H / (w / h) - 1) < 0.02, `${name} is stretched`);
    for (const d of TURRET_DOORS[k] ?? []) { const top = d.spring + d.w / 2, at = d.x ?? 0; assert.ok(x + w / 2 < at - d.w / 2 || x - w / 2 > at + d.w / 2 || y - h / 2 > top || y + h / 2 < d.sill, `${name} covers an opening on side ${k}`); } }
});
test("each of the sun room's twelve niches holds an instrument, and one can stand before it", () => {
  assert.equal(SKYWARD.length, 12); assert.equal(INSTRUMENTS.length, 12); assert.equal(SIGNS.length, 12); const K = kit(), labels = instruments(K), seen = new Set<number>();
  corners(K, [...SMALL, "dressed"], SKYWARD, (p, k, kind) => { if (p.y > SKYLIT.shelf) seen.add(k); const over = p.y > SKYLIT.spring ? Math.hypot(p.x, p.y - SKYLIT.spring) : Math.abs(p.x); assert.ok(p.z > -SKYLIT.deep - 0.001 && p.z < 0.32 && over < SKYLIT.w / 2 + 0.011, `${INSTRUMENTS[k][0]}: ${kind} at ${p.toArray().map((v) => v.toFixed(3))}`); if (kind !== "inked") assert.ok(p.y < SKYLIT.shelf + 0.66, `${INSTRUMENTS[k][0]} hides the stars`); });
  assert.equal(seen.size, 12); for (const [name, plate, tells] of INSTRUMENTS) { assert.ok(tells.length > 80 && tells.length < 330, name); assert.ok(labels.some((l) => l.words === plate), plate); }
  for (const [k, m] of SKYWARD.entries()) { const q = new Vector3(0, DECK, 1.3).applyMatrix4(m); /* Before the kamal the lift leaves less room. */ assert.ok([1.3, 0.9].some((d) => { const s = new Vector3(0, DECK, d).applyMatrix4(m); return floor(s.x, s.z, DECK) === DECK; }), INSTRUMENTS[k][0]); for (const a of PALMS) assert.ok(Math.hypot(Math.cos(a) * PALM - q.x, Math.sin(a) * PALM - q.z) > 1.6, `a palm before ${INSTRUMENTS[k][0]}`); }
  apart([...CHARTED.sky.map((b, k): [string, Box] => [`sky ${k}`, b]), ...Object.entries(CHARTED.at).map(([n, b]): [string, Box] => [n, b as unknown as Box]), ...labels.map((l): [string, Box] => [l.words, [l.x, l.y, l.w, l.h]])]); assert.ok(DRUM > 8);
});
test("the figures of the sky are the right way round, and every line joins two stars", () => {
  for (const f of [...SIGNS.map((s) => s[1]), ...OTHERS]) for (const l of f.lines) for (const i of l) assert.ok(f.stars[i], "a line to nowhere");
  // East is on the left: the Lion looks to the right, with its tail on the left. The Scorpion's claws are at the top right.
  const lion = laid(SIGNS[4][1], 300, 380), scorpion = laid(SIGNS[7][1], 300, 380); assert.equal(SIGNS[4][0], "Lion"); assert.ok(lion[0][0] > lion[6][0]); assert.ok(scorpion[1][0] > scorpion[13][0] && scorpion[1][1] < scorpion[13][1]); for (const [, f] of SIGNS) for (const [x, y] of laid(f, 300, 380)) assert.ok(Math.abs(x) < 150.1 && Math.abs(y) < 190.1);
});
