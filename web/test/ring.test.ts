// The wings, the sun room, the turrets and the garden: where one can go, and that there is a way back from everywhere.

import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { shines, SHINES, stand, standAround, AROUND_PROBES } from "../src/light.ts";
import { GALLERY, LIFT } from "../src/plan.ts";
import { abroad, BENCHES, car, CEILING, DECK, DESKS, IN, lakeAt, land, neighbours, offPath, OUT, outlook, part, POSTS, RISE, riseAt, TEMPLE, templeFloor, TREES, climbed, TURRET, TURRETS, WINGS } from "../src/ring.ts";
import { plant } from "../src/cabinet.ts";
import { furnish } from "../src/lobby.ts";
import { Vector3 } from "three";
import { buildShell, frontAt, frontLeaf } from "../src/shell.ts";
import { dwell } from "../src/villa.ts";
import { buildWings } from "../src/wings.ts";
import { type Point } from "../src/route.ts";
import { homewards, trek } from "../src/trek.ts";
import { floor, step } from "../src/walk.ts";

const BEGIN: Point = [0, 0, 6.2], at = (a: number, r: number, y = 0): Point => [Math.cos(a) * r, y, Math.sin(a) * r], long = (p: Point[]) => p.slice(1).reduce((s, q, k) => s + Math.hypot(...q.map((v, i) => v - p[k][i])), 0);
afterEach(() => { car.y = 0; });
/** Every place of a way can be stood on, and none is a jump away from the one before. */
function sound(p: Point[] | null, name: string) {
  assert.ok(p, `no way from ${name}`); let y = p[0][1];
  for (const q of p) { const h = floor(q[0], q[2], q[1]); assert.ok(h !== null && Math.abs(h - q[1]) < 0.3, `${name}: ${q.map((v) => v.toFixed(2))} is ${h}`); assert.ok(Math.abs(q[1] - y) < 0.6, `${name}: a jump at ${q.map((v) => v.toFixed(2))}`); y = q[1]; }
}

test("from every wing, stair, terrace and turret there is a way back to the entrance", () => {
  for (const w of WINGS) for (const [name, p] of [["wing", at(w.angle + 0.45, w.name === "north" ? 22.6 : w.name === "south" ? 18.6 : 21)], ["wing", at(w.angle - 0.45, w.name === "south" ? 18.6 : 21)], ["sun room", at(w.angle + 0.3, 10.6, DECK)], ["terrace", at(w.angle + 0.3, 16.6, DECK)], ["stair", at(RISE.angle, 10, riseAt(10))]] as [string, Point][]) {
    if (floor(p[0], p[2], p[1]) === null) { assert.ok(name === "sun room" && w.name === "south", `${name} ${w.name}`); continue; }          // the lift stands there
    assert.equal(abroad(p[0], p[2], p[1]), !(name === "wing" && w.name === "south")); const way = homewards(p, BEGIN); sound(way, `${w.name} ${name}`); assert.ok(long(way!) < 75);
  }
});
test("and from every bench and the temple", () => {
  for (const [k, b] of BENCHES.entries()) { const x = b.x + Math.cos(b.look) * 0.72, z = b.z + Math.sin(b.look) * 0.72, y = floor(x, z, b.y); assert.ok(y !== null, `bench ${k}`); const way = homewards([x, y, z], BEGIN); sound(way, `bench ${k}`); assert.ok(long(way!) < 200); }
  sound(homewards([TEMPLE.x + Math.cos(TEMPLE.front) * 1.7, templeFloor, TEMPLE.z + Math.sin(TEMPLE.front) * 1.7], BEGIN), "temple");
});
test("whoever is in the garden can come up to the terrace by a turret", () => {
  for (const t of TURRETS) { const from = at(t.a, 32, 0); from[1] = floor(from[0], from[2], land(from[0], from[2]))!; const up = trek(from, at(t.a, 21, DECK)); sound(up, "garden"); const near = (p: Point) => Math.hypot(p[0] - t.x, p[2] - t.z) < 12; assert.ok(Math.abs(up!.at(-1)![1] - DECK) < 0.01 && up!.some((p) => p[1] > 2.5 && p[1] < 3.5) && up!.every(near), "by its own stair"); const down = trek(at(t.a, 21, DECK), from); sound(down, "terrace"); assert.ok(down!.every(near), "and down again"); }
});
test("every reading desk can be sat at", () => { for (const a of DESKS.angles) assert.equal(floor(Math.cos(a) * 10.78, Math.sin(a) * 10.78, DECK), DECK, `${a}`); });
test("walls are walls", () => {
  for (let k = 0; k < 720; k++) {
    const a = (k * Math.PI) / 360, q = Math.abs(((a / (Math.PI / 2)) % 1) - 0.5) * 90, [x, , z] = at(a, OUT - 0.35);
    if (q < 7 || (x < 0 && Math.abs(z) < 2)) continue;                                                                // a turret, or the front door
    const bay = WINGS.some((w) => w.name !== "west" && Math.abs(Math.atan2(Math.sin(a - w.angle), Math.cos(a - w.angle))) < 0.16); if (!bay) assert.equal(floor(x, z, 0), null, `the outer wall at ${a}`);
    const [u, , v] = at(a, 13.36), door = [0, 1, 2, 3].some((j) => Math.abs(Math.sin(a - (j * Math.PI) / 2)) * 13.36 < 0.9 && Math.cos(a - (j * Math.PI) / 2) > 0); const arch = Math.abs(a - Math.PI / 3) < 0.09 || Math.abs(a - (Math.PI * 2) / 3) < 0.04; if (!door && !arch) assert.equal(floor(u, v, 0), null, `the inner wall at ${a}`);
    const [s, , t] = at(a, OUT + 0.1, DECK); if (q > 7) assert.equal(floor(s, t, DECK), null, `the parapet at ${a}`);
  }
});
test("nobody walks into the water, through a tree or out of the park, however long they wander", () => {
  const far = { r: 0, low: 9 };
  for (let n = 0; n < 24; n++) {
    const p = { x: Math.cos(n) * 34, z: Math.sin(n) * 34, y: 0 }; p.y = floor(p.x, p.z, land(p.x, p.z)) ?? land(p.x, p.z); if (floor(p.x, p.z, p.y) === null) continue; let way = n * 1.7;
    for (let k = 0; k < 6000; k++) { if (k % 240 === 0) way += Math.sin(k * 3.1 + n) * 1.3; const y = p.y; step(p, Math.cos(way) * 0.06, Math.sin(way) * 0.06); assert.ok(floor(p.x, p.z, p.y) !== null); assert.ok(Math.abs(p.y - y) < 0.43); far.r = Math.max(far.r, Math.hypot(p.x, p.z)); if (part(p.x, p.z, p.y) === "garden") far.low = Math.min(far.low, lakeAt(p.x, p.z)); }
  }
  assert.ok(far.r < 128 && far.r > 60, `${far.r}`); assert.ok(far.low > -0.05, `${far.low}`);
});
test("nothing grows on the walks or in the house, and no lamp stands in the way", () => {
  for (const t of TREES) { assert.ok(Math.hypot(t.x, t.z) > OUT + 2.5, `${t.kind} at ${t.x}, ${t.z}`); assert.ok(offPath(t.x, t.z) > (t.kind === "willow" ? t.h * 0.55 : t.kind === "shrub" ? t.h * 0.7 - 0.4 : 1.2), `${t.kind} over a walk, at ${t.x}, ${t.z}`); }
  for (const p of POSTS) assert.ok(offPath(p.x, p.z) > 0 || Math.abs(p.z) > 6, `${p.x}, ${p.z}`);
});
test("the lift is where it is: on the floor it stands at one can walk in, and on the other its shaft is shut", () => {
  const { x, z } = LIFT;
  assert.equal(floor(x, z, 0), 0); assert.equal(floor(x, z, DECK), null); assert.equal(floor(x, z, GALLERY), null); assert.equal(floor(x - 1.4, z, DECK), null);
  car.y = DECK; assert.equal(floor(x, z, 0), null); assert.equal(floor(x, z, DECK), DECK); sound(trek([x, DECK, z], at(Math.PI * 0.75, 10.6, DECK)), "the lift");
  car.y = 2; for (const y of [0, 2, DECK]) assert.equal(floor(x, z, y), null);
});
test("one stair joins the gallery and the sun room, across from the lift, keeps head room, and leaves the way round free", () => {
  { let y: number | null = GALLERY; for (let d = 7.2; d < RISE.to + 0.4; d += 0.05) { y = floor(Math.cos(RISE.angle) * d, Math.sin(RISE.angle) * d, y!); assert.ok(y !== null, `at ${d}`); if (d < RISE.open) assert.ok(5.62 - y > 1.83, `head room at ${d}: ${5.62 - y}`); } assert.equal(y, DECK); }
  for (const w of WINGS) if (w.angle !== RISE.angle) assert.equal(floor(Math.cos(w.angle) * 7.8, Math.sin(w.angle) * 7.8, GALLERY), null, w.name);
  for (let k = 0; k < 360; k++) { const a = (k * Math.PI) / 180, lift = Math.abs(Math.atan2(Math.sin(a - (105 * Math.PI) / 180), Math.cos(a - (105 * Math.PI) / 180))) < 0.24; const free = [10.4, 10.7, 11.2, 12.4, 12.8].some((r) => floor(Math.cos(a) * r, Math.sin(a) * r, DECK) === DECK); assert.ok(free || lift, `the way round at ${k}`); }
});
test("each lamp belongs to one part, and those of a part follow one another", () => {
  for (const p of ["garden", "sun", "wing", "hall"] as const) { const [a, b] = shines(p); assert.ok(b > a && SHINES.slice(a, b).every((l) => l.part === p)); }
  const last = standAround(AROUND_PROBES - 1).at; assert.ok(last[1] > 10 && !standAround(AROUND_PROBES - 1).within); assert.ok(standAround(0).within && Math.abs(standAround(0).at[0]) > OUT + 5); assert.equal(stand(0).length, 3);
  assert.ok(CEILING < DECK && IN < OUT && TURRET.inner < TURRET.outer);
});
test("from within the wings the garden shows only where one looks through a door", () => {
  // From the middle of the lobby the front door, with the lake beyond it; from behind a bookcase nothing; from the east wing neither.
  const front = (x: number, z: number) => outlook(x, 1.65, z).find((o) => o.front); assert.ok(front(-19, 3.4)?.lake); assert.ok(front(-14.6, 0)); assert.equal(front(-20.55, 9.15), undefined); assert.equal(front(21, 0), undefined);
  // On the line through both doors of a turret one looks out, and to the side of it not.
  for (const t of TURRETS) { const at = (g: number, r: number) => [t.x + Math.cos(t.a + g) * r, t.z + Math.sin(t.a + g) * r], a = at(TURRET.wing, TURRET.outer), b = at(TURRET.garden, TURRET.outer), l = Math.hypot(a[0] - b[0], a[1] - b[1]), out = (k: number, side: number) => outlook(a[0] + ((a[0] - b[0]) / l) * k - ((a[1] - b[1]) / l) * side, 1.65, a[1] + ((a[1] - b[1]) / l) * k + ((a[0] - b[0]) / l) * side).filter((o) => !o.front && Math.hypot((o.lo[0] + o.hi[0]) / 2 - a[0], (o.lo[2] + o.hi[2]) / 2 - a[1]) < 0.1).length; assert.equal(out(1, 0), 1); assert.equal(out(1, 2.5), 0); assert.equal(out(1, -2.5), 0); }
});
test("from a wing one sees the next only through the door between them", () => {
  // East, south, west, north. Door k is between the wings k and k + 1.
  const see = (w: number, ...doors: number[]) => { const a = (w * Math.PI) / 2; return neighbours(Math.cos(a) * 19, Math.sin(a) * 19, (k) => doors.includes(k)).map(Number).join(""); };
  assert.equal(see(3), "0001"); assert.equal(see(3, 2), "0011"); assert.equal(see(3, 3), "1001"); assert.equal(see(3, 2, 3), "1011"); assert.equal(see(3, 1, 2), "0111"); assert.equal(see(0, 3), "1001"); assert.equal(see(0, 0), "1100"); assert.equal(see(2, 1, 2), "0111"); assert.equal(see(1, 2), "0100");
});
test("a sliver of garden is known for what it is", () => { const far = outlook(9.97, 1.7, -12.77), near = outlook(-22, 1.65, 0).find((o) => o.front)!; assert.ok(far.length && far.every((o) => o.wide < 0.06)); assert.ok(near.wide > 0.4); assert.deepEqual(outlook(0, 1.8, -25.2), []); });
test("a turret lets one in as well as out: from the garden into the wing, and back", () => {
  for (const [k, t] of TURRETS.entries()) {
    const at = (g: number, r: number): Point => { const x = t.x + Math.cos(t.a + g) * r, z = t.z + Math.sin(t.a + g) * r; return [x, 0, z]; }, out = at(0, 5.5), inside = at(TURRET.wing, 3.4); out[1] = floor(out[0], out[2], land(out[0], out[2]))!;
    for (let r = 2.2; r < 3.45; r += 0.1) { const p = at(TURRET.wing, r); assert.equal(floor(p[0], p[2], 0), 0, `turret ${k}: something stands ${(r - TURRET.outer).toFixed(1)} m before the door to the wing`); } for (const [a, b, name] of [[out, inside, "in"], [inside, out, "out"]] as const) { const way = trek(a, b); sound(way, `turret ${k}, ${name}`); assert.ok(long(way!) < 13, `turret ${k}, ${name}: ${long(way!)} m`); }
  }
});
test("nothing stands in the way inside a turret, neither to the wing nor up its stair", () => {
  // What is built is put together as in the room, and every step there is looked along, at the height of the knees, the chest and the eyes. A wall counts from both of its sides: one that can be seen from one side only is the worst kind.
  const { facade, crown } = buildShell(), { wings, hall, winter, villa, bay, north, panels } = buildWings(); furnish(hall); plant(winter, bay); const { pictures } = dwell(villa, north, panels), parts = [...[facade, crown, wings, hall, winter, villa].flatMap((k) => Object.entries(k)), ...pictures.map((p) => [p.art, p.part] as const)];
  type V = [number, number, number]; const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const meets = (o: V, d: V, [a, b, c]: V[]) => { const e = sub(b, a), f = sub(c, a), h = cross(d, f), k = dot(e, h); if (Math.abs(k) < 1e-12) return false; const s = sub(o, a), u = dot(s, h) / k, q = cross(s, e), v = dot(d, q) / k, t = dot(f, q) / k; return u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1; };
  for (const [k, t] of TURRETS.entries()) {
    const near: { kind: string; v: V[] }[] = []; for (const [kind, p] of parts) for (let i = 0; i < p.i.length; i += 3) { const v = [0, 1, 2].map((j): V => { const o = p.i[i + j] * 3; return [p.p[o] - t.x, p.p[o + 1], p.p[o + 2] - t.z]; }); if ([0, 2].every((c) => v.some((q) => q[c] < 3) && v.some((q) => q[c] > -3))) near.push({ kind, v }); }
    const at = (g: number, r: number, y: number): V => [Math.cos(t.a + g) * r, y, Math.sin(t.a + g) * r], some = (n: number, f: (k: number) => V) => Array.from({ length: n + 1 }, (_, j) => f(j / n)), W = TURRET.walk, TOP = TURRET.top;
    for (const [name, way] of [["to the wing", [at(0, 2.9, 0), at(0, 1.9, 0), ...some(20, (s) => at(s * TURRET.wing, W, 0)), at(TURRET.wing, 1.95, 0), at(TURRET.wing, 2.8, 0)]], ["up the stair", [...some(70, (s) => at(TURRET.foot + s * TURRET.climb, W, climbed(s * TURRET.climb) + 0.06)), at(TOP, 1.95, DECK + 0.02), at(TOP, 2.8, DECK + 0.02)]]] as const)
      for (const h of [0.5, 1.1, 1.65]) for (let j = 1; j < way.length; j++) { const a: V = [way[j - 1][0], way[j - 1][1] + h, way[j - 1][2]], d = sub(way[j], way[j - 1]), bar = near.find((q) => meets(a, d, q.v)); assert.equal(bar?.kind, undefined, `turret ${k}, ${name}, step ${j} at ${h} m`); }
  }
});

test("the front door opens wide, its leaves are solid where one sees them, and shut they fill the arch", () => {
  // Straight through the middle, and with a shoulder at either jamb.
  for (const z of [-0.7, 0, 0.7]) for (let x = -24; x > -30; x -= 0.05) assert.equal(floor(x, z, 0), 0, `something stands at ${x.toFixed(2)}, ${z}`);
  const all = (open: number) => [-1, 1].flatMap((s) => { const p = frontLeaf(s).oak.p, m = frontAt(s, open); return Array.from({ length: p.length / 3 }, (_, k) => new Vector3(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]).applyMatrix4(m)); }), leaves = all(1).map((v) => [v.x, v.z] as const), shut = all(0);
  assert.ok(Math.max(...shut.map((v) => Math.abs(v.z))) < 1.001 && Math.max(...shut.map((v) => Math.abs(v.z))) > 0.99 && Math.min(...shut.map((v) => Math.abs(v.z))) < 0.01 && Math.max(...shut.map((v) => v.y)) > 3.63 && Math.min(...shut.map((v) => v.y)) < 0.03);
  assert.ok(leaves.length > 100); for (const [x, z] of leaves) assert.equal(floor(x, z, 0), null, `one walks through the leaf at ${x.toFixed(2)}, ${z.toFixed(2)}`);
});
