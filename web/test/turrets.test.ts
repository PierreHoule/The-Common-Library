// The three turrets that are worlds of their own: the painted garden, the Alphabet line and the card catalogue with the red thread. That
// nothing stands in a door or a window or in the way, that the lines and the thread lead where they should, and that all have their words.

import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { middle, stairAt, wall, wallAt, WIDE, type Told } from "../src/climb.ts";
import { CARD, cardAt, COLUMNS, DRAWER, FILED, filing, filingTold, MAZE, ROWS, SHEET as FILES, shut, tab, TAB } from "../src/filing.ts";
import { way } from "../src/filingpaint.ts";
import { BAND, BELOW, FLOORED, GARDEN, grove, groveTold, PLANTS, tagAt } from "../src/grove.ts";
import { LETTERS } from "../src/letters.ts";
import { BOARD, BOARDED, BUTTONS, metro, metroTold, PLATE, RUNS, SHEET, SHUT, SHUT_AT, SPOTS, stop, STOPS, wayTo } from "../src/metro.ts";
import { GARDENED, LETTERED, opens, THREADED, TURRET, TURRETS } from "../src/ring.ts";
import { move } from "../src/room.ts";
import { kit, rotY, TURRET_DOORS, turretSide } from "../src/shell.ts";

type Box = [number, number, number, number];
const apart = (all: [string, Box][]) => { for (const [i, [a, p]] of all.entries()) for (const [b, q] of all.slice(i + 1)) assert.ok(p[0] + p[2] <= q[0] || q[0] + q[2] <= p[0] || p[1] + p[3] <= q[1] || q[1] + q[3] <= p[1], `${a} lies on ${b}`); };
/** Something on a wall, seen from inside: its middle, how wide and how high. It must not reach into an opening or round a corner. */
const clear = (name: string, k: number, x: number, y: number, w: number, h: number) => { assert.ok(Math.abs(x) + w / 2 <= WIDE / 2 + 1e-6, `${name} goes round a corner`); for (const d of TURRET_DOORS[k]) { const at = -(d.x ?? 0), top = d.spring + d.w / 2; assert.ok(x + w / 2 <= at - d.w / 2 || x - w / 2 >= at + d.w / 2 || y - h / 2 >= top || y + h / 2 <= d.sill, `${name} covers an opening on side ${k}`); } };
const spoken = (all: Told[], n: number) => { assert.equal(all.length, n); for (const t of all) { assert.ok(t.says.length > 2, t.says); assert.ok(t.tells.length >= 80 && t.tells.length < 330, `${t.says}: ${t.tells.length} letters`); assert.ok(t.hi.every((v, i) => v > t.lo[i]), t.says); } };

test("every plant of the painted garden has its name beside the stairs, where no window is", () => {
  spoken(groveTold(), groveTold().length); assert.ok(PLANTS.every((p) => groveTold().some((t) => t.says === p.name)) && BELOW.every((b) => groveTold().some((t) => t.says === b.name))); for (const p of PLANTS) { const y = tagAt(p); clear(p.name, p.k, p.x, y, 0.2, 0.12); const e = y - stairAt(middle(p.k) + p.x); assert.ok(e > 0.5 && e < 2.2, `${p.name}: ${e.toFixed(2)} above the steps`); }
  for (const [name, f] of Object.entries(FLOORED)) { clear(name, f.k, f.x, f.y + f.h / 2, f.w, f.h); const px = [f.at[0], f.at[1]]; assert.ok(px[0] < GARDEN.w && px[1] < GARDEN.h); } assert.ok(BAND.w <= 8192);
});
test("the signs of the Alphabet line lie on no opening, no corner and not on each other", () => {
  const all: [string, Box][] = []; for (const s of STOPS) { const c = middle((s.n + 4) % 8) + s.x, y = stairAt(c) + s.e, big = s.name === "Unicode", r = big ? 0.174 : 0.09, [w, h, below] = big ? [0.46, 0.11, -0.236] : [PLATE.w, PLATE.h, 0.136], at = wallAt(c); clear(s.name, at.k, at.x, y, r * 2, r * 2); clear(`the plate of ${s.name}`, at.k, at.x, y - below, w, h); all.push([s.name, [c - r, y - r, r * 2, r * 2]], [`the plate of ${s.name}`, [c - w / 2, y - below - h / 2, w, h]]); } apart(all);
  for (const s of SHUT) clear(s.name, SHUT_AT, s.x, s.y, PLATE.w, 0.3); clear("the map", BOARDED, 0, BOARD.y, BOARD.w, BOARD.h);
});
test("every line goes from one station to the next, and every letter comes from Egypt or stands alone", () => {
  for (const [i, s] of STOPS.entries()) { const w = wayTo(i); assert.equal(w[w.length - 1], i); assert.equal(new Set(w).size, w.length, `${s.name} goes in a circle`); assert.ok(!STOPS[w[0]].after); if (s.after) assert.ok(stop(s.after) >= 0, `${s.name} comes after ${s.after}, which is no station`); if (s.letter) assert.ok(LETTERS[s.letter], s.name); }
  assert.equal(STOPS[wayTo(stop("Latin"))[0]].name, "Hieroglyphs"); assert.ok(STOPS.every((s) => !s.early || s.after)); for (const r of RUNS) { assert.ok(r.way.length > 1); const s = STOPS[r.to], end = r.way[r.way.length - 1]; assert.ok(Math.hypot(end[0] - middle((s.n + 4) % 8) - s.x, end[1] - s.e) < (s.name === "Unicode" ? 0.2 : 0.02), `the line to ${s.name} ends elsewhere`); for (const [a, e] of r.way) { const { k, x } = wallAt(a), y = stairAt(a) + e; for (const d of TURRET_DOORS[k]) assert.ok(Math.abs(x + (d.x ?? 0)) > d.w / 2 || y < d.sill || y > d.spring + d.w / 2, `the line to ${s.name} crosses an opening`); } }
  spoken(metroTold(), metroTold().length); for (const t of metroTold()) if (t.lights !== undefined) assert.ok(STOPS[t.lights]); assert.equal(new Set(BUTTONS.map((b) => b[0])).size, BUTTONS.length);
  apart(Object.entries(SPOTS).map(([n, s]) => [n, [s.x, s.y, s.w, s.h]])); for (const s of Object.values(SPOTS)) assert.ok(s.x + s.w <= SHEET.w && s.y + s.h <= SHEET.h);
});
test("the open drawers stand in no window, over no step, and can be read from the stairs", () => {
  spoken(filingTold(), FILED.length + 1); for (const d of FILED) { const x = (d.col + d.wide / 2) * DRAWER.w - WIDE / 2, y = d.row * DRAWER.h, e = y + 0.3 - stairAt(middle(d.k) + x); clear(d.name, d.k, x, y + 0.24, Math.max(CARD.w, d.wide * DRAWER.w), 0.5); if (d.row > 7) assert.ok(e > 1.1 && e < 1.7, `${d.name}: ${e.toFixed(2)} above the steps`); for (const l of d.lines) assert.ok(l.length <= 29, l); for (let c = d.col; c < d.col + d.wide; c++) assert.ok(!shut(d.k, c, d.row), `a knob on the card of ${d.name}`); }
  apart(FILED.map((d) => [d.name, [d.k * 10 + d.col, d.row * DRAWER.h, d.wide, 0.5]])); assert.ok(TURRET.inner - 0.19 > TURRET.walk + 0.3);
});
test("the labels go through the alphabet on the way up, and the sheet holds all of them", () => {
  let last = -1; for (let n = 0; n < 8; n++) for (let c = 0; c < COLUMNS; c++) { const t = tab((n + 4) % 8, c, 0); assert.ok(t >= last); last = t; } assert.ok(last > TAB.n - 5 && ROWS * DRAWER.h < 9.1);
  const rows = Math.ceil(TAB.n / TAB.across), all: [string, Box][] = [["the maze", [MAZE.x, MAZE.y, MAZE.px, MAZE.px]], ["the labels", [TAB.x, TAB.y, TAB.across * TAB.w, rows * TAB.h]], ...FILED.map((d, i): [string, Box] => [d.name, [...cardAt(i), CARD.px, CARD.py]])]; apart(all); for (const [n, [x, y, w, h]] of all) assert.ok(x + w <= FILES.w && y + h <= FILES.h, n);
});
test("the maze has one way, which never touches itself and ends in the middle", () => {
  const w = way(), width = 0.146; assert.ok(Math.hypot(...w[0]) > 1.7 && Math.hypot(...w[w.length - 1]) < 0.34); const fine: [number, number, number][] = []; let far = 0; for (let i = 1; i < w.length; i++) { const [a, b] = [w[i - 1], w[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.03)); for (let k = 0; k < n; k++) fine.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, far + (l * k) / n]); far += l; }
  for (let i = 0; i < fine.length; i++) for (let j = i + 1; j < fine.length; j++) if (fine[j][2] - fine[i][2] > 0.6) assert.ok(Math.hypot(fine[i][0] - fine[j][0], fine[i][1] - fine[j][1]) > width, `the way touches itself at ${fine[i].map((v) => v.toFixed(2))} and ${fine[j].map((v) => v.toFixed(2))}`);
});
test("the red thread crosses no door and no window, and hangs in nobody's way", () => {
  const P = kit(), t = TURRETS[THREADED], back = Array.from({ length: 8 }, (_, k) => wall(THREADED, k).invert()), p = new Vector3(); filing(P); const { thread } = P; let n = 0;
  for (let i = 0; i < thread.p.length; i += 3) { p.fromArray(thread.p, i); n++; const d = Math.hypot(p.x - t.x, p.z - t.z); if (p.y > 8.9) continue; assert.ok(d > TURRET.walk + 0.3, `the thread is in the way at ${p.y.toFixed(2)}`); const k = Array.from({ length: 8 }, (_, j) => j).reduce((b, j) => (p.clone().applyMatrix4(back[j]).z < p.clone().applyMatrix4(back[b]).z ? j : b), 0), q = p.clone().applyMatrix4(back[k]); assert.ok(q.z > -0.001, `the thread is in the wall on side ${k} at ${q.toArray().map((v) => v.toFixed(3))}`); for (const o of TURRET_DOORS[k]) { const x = Math.abs(q.x + (o.x ?? 0)), top = o.spring + Math.sqrt(Math.max(0, (o.w / 2) ** 2 - x * x)); assert.ok(x > o.w / 2 || q.y < o.sill || q.y > top, `the thread crosses an opening on side ${k} at ${q.toArray().map((v) => v.toFixed(2))}`); } }
  assert.ok(n > 1000);
});
test("nothing stands where the doors on the ground swing", () => {
  const hits = new Map<string, number>(), p = new Vector3(), names = { [LETTERED]: metro, [THREADED]: filing, [GARDENED]: grove };
  for (const [turret, build] of Object.entries(names)) { const P = kit(); build(P); const t = TURRETS[+turret];
    for (const [k, w] of [[0, 0.98], [3, 0.82]]) { const hinge = turretSide(t.a, k, TURRET.inner).multiply(move((TURRET_DOORS[k][0].x ?? 0) + w / 2, 0, 0.03)), back = Array.from({ length: 56 }, (_, i) => hinge.clone().multiply(rotY((-opens(+turret, k) * (i + 1)) / 56)).invert());
      for (const [kind, part] of Object.entries(P)) for (let i = 0; i < part.i.length; i += 3) for (const mix of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3]]) { p.set(0, 0, 0); for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) p.setComponent(d, p.getComponent(d) + part.p[part.i[i + c] * 3 + d] * mix[c]); if (p.y < 0.02 || p.y > 2.3) continue;
        for (const m of back) { const q = p.clone().applyMatrix4(m), x = Math.abs(q.x + w / 2); if (/* The frame is beside the hinge itself. */ q.x < -0.07 && x < w / 2 && Math.abs(q.z) < 0.03 && /* An arch grazes its frame by a few millimetres. */ q.y < 1.735 + Math.sqrt((w / 2) ** 2 - x * x)) { const n = `${kind} in turret ${turret}, door ${k}, at height ${p.y.toFixed(1)}`; hits.set(n, (hits.get(n) ?? 0) + 1); break; } } } } }
  assert.deepEqual([...hits.keys()], []);
});
