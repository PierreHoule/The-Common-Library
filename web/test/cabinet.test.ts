// The Cabinet of the Ordinary Web: its path and seats, what stands in the way, the pool, the butterflies, the seeds and the tree.

import { sown } from "../src/greenery.ts";
import { ivy } from "../src/ivy.ts";
import { afloat, Herbarium, NEAR, SPECIES } from "../src/species.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { dice } from "../src/build.ts";
import { BENCHES, CASES, plant, SEEDS } from "../src/cabinet.ts";
import { arch, bean, bedded, beside, BRANCH, CABINET, crossing, EDGES, grown, lay, MIDSPAN, offWay, spot, WALL, WAY } from "../src/cabinetplan.ts";
import { CRAWLS, RINGS } from "../src/crawls.ts";
import { BLOOMS, flight, FLOCK, KOI_COUNT, PADS, swim } from "../src/pondlife.ts";
import { OUT, WINGS } from "../src/ring.ts";
import { type Point } from "../src/route.ts";
import { buildShell } from "../src/shell.ts";
import { arrange, drawers, YEARS } from "../src/specimens.ts";
import { homewards, trek } from "../src/trek.ts";
import { floor, step } from "../src/walk.ts";
import { buildWings } from "../src/wings.ts";

const C = CABINET, BEGIN: Point = [0, 0, 6.2], at = (t: number, r: number): Point => { const [x, z] = spot(t, r); return [x, 0, z]; };
function sound(p: Point[] | null, name: string) { assert.ok(p, `no way: ${name}`); for (const q of p) assert.equal(floor(q[0], q[2], q[1]), q[1], `${name}: ${q.map((v) => v.toFixed(2))}`); }
const inside = (x: number, y: number, p: [number, number][]) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; };

test("the cabinet is the east wing", () => { assert.equal(WINGS.find((w) => w.name === "east")!.angle, 0); });
test("the path is free from one end to the other, and to the aquarium, a good stride wide", () => {
  for (const [name, way] of [["the path", WAY], ["the branch", BRANCH]] as const) for (const [k, [x, z]] of way.entries()) {
    if (Math.abs(Math.atan2(z, x)) > 0.74 || Math.hypot(x, z) < 13.9) continue; const [p, q] = way[Math.min(way.length - 1, k + 1)], [m, n] = way[Math.max(0, k - 1)], l = Math.hypot(p - m, q - n), u = -(q - n) / l, v = (p - m) / l;
    for (const s of name === "the branch" && x > 22.6 ? [0, 0.45] : [-0.45, 0, 0.45]) assert.equal(floor(x + u * s, z + v * s, 0), 0, `${name} at ${x.toFixed(2)}, ${z.toFixed(2)}, ${s}`);
  }
  sound(trek(at(41, 19), at(-41, 19)), "along the wing"); sound(trek(at(0, 14.4), at(0, 26.1)), "from the passage to the aquarium");
});
test("the flagstones keep to the path, and the pebbles to its edges", () => {
  const { stones, pebbles } = lay(); assert.ok(stones.length > 100 && pebbles.length > 200);
  for (const s of stones) for (const [x, z] of s.p) assert.ok(offWay(x, z) < 0.06, `${x}, ${z}`); for (const p of pebbles) assert.ok(Math.abs(offWay(p.x, p.z)) < 0.2, `${p.x}, ${p.z}`);
});
test("every bench can be reached, and left again", () => { assert.equal(BENCHES.length, 3); for (const b of BENCHES) { assert.equal(floor(b.at[0], b.at[2], 0), 0, b.says); sound(homewards(b.at, BEGIN), `${b.says}, home`); sound(trek(at(0, 15), b.at), `to ${b.says}`); } });
test("one can stand before everything there is to see", () => {
  for (const [name, p] of [["the aquarium", [26.2, 0, 0]], ["the seeds", at(C.seeds.t, 15)], ["the tree", at(-12, 18.6)], ["the web", at(17.5, 20.4)], ["the pool", at(C.pool.t, 19.9)], ["the first table", at(-25.5, 18.4)], ["the second table", at(34.3, 18.4)]] as [string, Point][]) { assert.equal(floor(p[0], p[2], 0), 0, name); sound(trek(at(0, 15), p), `to ${name}`); }
});
test("nobody walks through the pool, the aquarium, the cabinets, the tree or the beds", () => {
  for (const [t, r] of [[C.pool.t, C.pool.r], [C.seeds.t, C.seeds.r], [C.slice.t, C.slice.r], [0, C.tank.x], [20, 24.4], [-20, 24.4], ...C.tables.map((q) => [q.t, q.r]), ...C.wards.map((q) => [q.t, q.r]), ...C.spokes.flatMap((s) => C.rows.map((q) => [s, q]))]) { const p = at(t, r); assert.equal(floor(p[0], p[2], 0), null, `${t}, ${r}`); }
  for (let n = 0; n < 16; n++) { const [x, z] = spot(n * 5 - 38, 19.4), p = { x, z, y: 0 }; if (floor(x, z, 0) === null) continue; let way = n; for (let k = 0; k < 3000; k++) { if (k % 90 === 0) way += Math.sin(k * 1.7 + n) * 2; step(p, Math.cos(way) * 0.05, Math.sin(way) * 0.05); assert.ok(floor(p.x, p.z, p.y) !== null && !(p.x > 0 && Math.hypot(p.x, p.z) < OUT && p.y < 0.5 && grown(p.x, p.z, 0.1) && Math.abs(Math.atan2(p.z, p.x)) < 0.75), `${p.x}, ${p.z}`); } }
});
test("the beds reach to the bay and round the corner to the arch, and leave the ways free", () => {
  const free = (p: [number, number]) => floor(p[0], p[1], 0) === 0; for (const s of [-1, 1]) { assert.ok(bedded(24.5, s * 3.7) > 0.1, "beside the bay"); assert.ok(free([24.5, s * 2.9]), "before the bay"); }
  assert.ok(bedded(...beside(23, 0.5)) > 0.2 && bedded(...beside(21, 0.4)) > 0.2, "along the wall"); assert.ok(free(beside(20, 0.3)), "at the foot of the arch"); assert.ok(free(beside(21.78, 1.53)), "between the bed and the column");
  for (const e of EDGES) for (const [x, z] of e) assert.ok(offWay(x, z) > 0.4, `${x}, ${z}`);
});
test("whoever points at a plant is told its name, unless another hides it or it is far away", () => {
  const all = sown(), herbs = new Herbarium(all, ivy()), seen = new Set<string>(), eye = [0, 1.62, 0] as [number, number, number];
  for (const list of Object.values(all)) for (const g of list) for (const up of [0.15, 0.4, 0.62, 0.8, 1.4]) { const a = Math.atan2(g.z, g.x), r = Math.hypot(g.x, g.z), from: [number, number, number] = [g.x - Math.cos(a) * 1.4, eye[1], g.z - Math.sin(a) * 1.4], d = [g.x - from[0], g.y + up * g.size - from[1], g.z - from[2]], l = Math.hypot(...d); void r; const t = herbs.touch(from, [d[0] / l, d[1] / l, d[2] / l]); if (t) { assert.ok(t.far <= NEAR); seen.add(t.species.latin); } }
  for (const s of Object.values(SPECIES)) if (s !== SPECIES.giant && s !== SPECIES.waterlily && s !== SPECIES.ivy) assert.ok(seen.has(s!.latin), s!.name);
  const [ex, ez] = EDGES[1][60]; assert.ok(herbs.touch([ex, 1.6, ez], [0, 1, 0]) === null); let ivied = 0; for (const e of EDGES) for (const [x, z] of e) { const t = herbs.touch([x * 0.98, 1.5, z * 0.98], (() => { const v = [x * 0.02, -1.13, z * 0.02], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; })()); if (t?.species === SPECIES.ivy) ivied++; } assert.ok(ivied > 10, `${ivied}`);
  assert.equal(afloat(PADS[0][0], PADS[0][1]), SPECIES.giant); assert.equal(afloat(BLOOMS[0][0], BLOOMS[0][1]), SPECIES.waterlily); assert.equal(afloat(-0.4, 0.9), null);
});
test("the pool keeps clear of the path and the columns, and one can walk round it", () => {
  const p = { c: Math.cos((C.pool.t * Math.PI) / 180), s: Math.sin((C.pool.t * Math.PI) / 180) }, world = ([u, v]: [number, number]) => { const r = C.pool.r + v; return [p.c * r + p.s * u, p.s * r - p.c * u]; };
  for (const q of bean(0.03)) { const [x, z] = world(q); assert.ok(offWay(x, z) > 0.07, `${q}: ${offWay(x, z)}`); for (const t of C.spokes) assert.ok(Math.hypot(x - at(t, 16.5)[0], z - at(t, 16.5)[2]) > 0.3, `${q} at the column ${t}`); }
  sound(trek(at(5, 15.6), at(26, 16.4)), "behind the pool"); sound(trek(at(26, 16.4), at(27, 19.6)), "between the pool and the table"); sound(trek(at(24, 16), at(34, 21.2)), "to the chair");
});
test("the bridge can be walked over, from the path to the seeds and back, and nobody steps off its side", () => {
  const { u, v, foot } = C.bridge, c = Math.cos((C.pool.t * Math.PI) / 180), s = Math.sin((C.pool.t * Math.PI) / 180), on = (d: number, w = 0): Point => { const r = C.pool.r + v + d; return [c * r + s * (u + w), 0, s * r - c * (u + w)]; };
  sound(trek([on(foot + 0.5)[0], 0, on(foot + 0.5)[2]], MIDSPAN), "to the middle"); sound(trek(MIDSPAN, at(C.seeds.t, 15)), "down to the seeds");
  for (const way of [1, -1]) for (const w of [-0.2, 0, 0.2]) { const [x, , z] = on(way * (foot + 0.6), w), p = { x, y: 0, z }; let high = 0; for (let k = 0; k < 120; k++) { step(p, -way * c * 0.04, -way * s * 0.04); high = Math.max(high, p.y); } assert.ok(high > arch(0) - 0.01, `${way}, ${w}: ${high}`); const e = (p.x * c + p.z * s - C.pool.r - v) * way; assert.ok(p.y === 0 && e < -foot, `${way}, ${w}: ${e}`); }
  for (const way of [1, -1]) { const p = { x: MIDSPAN[0], y: MIDSPAN[1], z: MIDSPAN[2] }; for (let k = 0; k < 40; k++) step(p, way * s * 0.05, -way * c * 0.05); assert.ok(crossing(p.x, p.z) != null, "off the side"); }
});
test("the leaves lie within the pool and apart from one another, the koi keep to the water, and the butterflies to the room", () => {
  const edge = bean(-WALL - 0.02); for (const [k, [x, z, R]] of PADS.entries()) { for (let a = 0; a < 6.28; a += 0.2) assert.ok(inside(x + Math.cos(a) * R, z + Math.sin(a) * R, edge), `leaf ${k}`); for (const [p, q, S] of PADS.slice(k + 1)) assert.ok(Math.hypot(x - p, z - q) > R + S, `leaf ${k} on another`); for (const [p, q] of BLOOMS) assert.ok(Math.hypot(x - p, z - q) > R + 0.03, `a flower on leaf ${k}`); }
  for (const [x, z] of BLOOMS) assert.ok(inside(x, z, edge));
  for (let k = 0; k < KOI_COUNT; k++) for (let t = 0; t < 4000; t += 1.7) { const [x, z] = swim(k, t); assert.ok(inside(x, z, bean(-WALL - 0.08)), `koi ${k} at ${t}`); }
  for (let k = 0; k < FLOCK; k++) for (let t = 0; t < 900; t += 1.3) { const [x, y, z] = flight(k, t), r = Math.hypot(x, z); assert.ok(r > 14 && r < 25.1 && y > 0.6 && y < 3.4 && Math.abs(Math.atan2(z, x)) < 0.74, `butterfly ${k} at ${t}: ${r}, ${y}`); }
});
test("there is a place for the butterfly of every page, however many there are", () => {
  const sizes = CASES.map((c) => ({ w: c.w, h: c.h })); for (const n of [0, 1, 57, 2687, 4588, 9000]) { const cells = arrange(n, sizes); let first = 0; for (const c of cells) { assert.equal(c.first, first); assert.ok(c.count >= 0 && c.count <= c.cols * c.rows, `${n}: ${c.count} in ${c.cols} by ${c.rows}`); first += c.count; } assert.equal(first, n); }
});
test("no case of butterflies hangs behind a bracket or on another case", () => {
  const on = CASES.filter((c) => !c.flat).map((c) => { const m = c.m.elements, a = Math.atan2(m[14], m[12]); return { a, y: m[13], w: c.w / 2, h: c.h / 2, r: Math.hypot(m[12], m[14]) }; }); assert.ok(on.length > 40);
  for (const [k, p] of on.entries()) { for (const t of C.spokes) assert.ok(p.y + p.h < 3.26 || p.y - p.h > 3.62 || Math.abs(Math.sin(p.a - (t * Math.PI) / 180)) * p.r > p.w + 0.05, `case ${k} at ${((p.a * 180) / Math.PI).toFixed(1)}, ${p.y}, behind the bracket at ${t}`); for (const [j, q] of on.entries()) if (j > k) assert.ok(Math.abs(p.y - q.y) >= p.h + q.h || Math.abs(Math.sin(p.a - q.a)) * 13.4 > p.w + q.w + 0.02, `cases ${k} and ${j}`); }
});
test("each page is a seed in one drawer, and there are never more languages than drawers", () => {
  const room = SEEDS.cols * SEEDS.rows, pages = (n: number, more = 0) => [...Array.from({ length: n }, (_, k) => Array.from({ length: k % 7 + 1 }, () => ({ language: `q${String.fromCharCode(97 + (k % 26))}${String.fromCharCode(97 + Math.floor(k / 26))}` }))).flat(), ...Array.from({ length: more }, () => ({ language: "" }))];
  for (const [n, more] of [[0, 0], [5, 2], [room, 0], [room, 3], [room + 30, 9]]) { const p = pages(n, more), d = drawers(p, room); assert.ok(d.length <= room); assert.equal(d.reduce((s, q) => s + q.count, 0), p.length); assert.ok(!more || d.at(-1)!.code === ""); }
});
test("the tree has a ring for every crawl, from the heart to the bark", () => {
  assert.equal(CRAWLS.length, 131); assert.equal(RINGS.length, CRAWLS.length); assert.ok(Math.abs(RINGS.at(-1)! - 1) < 1e-9); for (const [k, r] of RINGS.entries()) assert.ok(r > (RINGS[k - 1] ?? 0)); for (const [k, c] of CRAWLS.entries()) assert.ok(!k || c.year >= CRAWLS[k - 1].year); for (const y of YEARS) assert.ok(CRAWLS.some((c) => c.year === y), `${y}`);
});
test("nothing of the outside of the house shows within", () => {
  // Rays from places where one may stand. The first thing they meet must belong to the room, to its windows or to what is seen through a door.
  const shell = buildShell(), { wings, hall, winter, bay } = buildWings(); plant(winter, bay); const p: number[] = [], index: number[] = [], owner: string[] = [];
  for (const [n, kit] of Object.entries({ facade: shell.facade, crown: shell.crown, wings, hall, winter })) for (const [name, part] of Object.entries(kit)) { const b = p.length / 3; for (const v of part.p) p.push(v); for (const v of part.i) index.push(v + b); for (let k = 0; k < part.i.length / 3; k++) owner.push(`${n}.${name}`); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setIndex(new BufferAttribute(new Uint32Array(index), 1)); const bvh = new MeshBVH(g, { indirect: true }), roll = dice(11), ray = new Ray(), wrong = new Map<string, number>(); let n = 0;
  for (let e = 0; e < 24; e++) { const [x, z] = e < 6 ? [24.3 + 0.35 * e, (e % 3 - 1) * 1.5] : spot((roll() - 0.5) * 70, 14.6 + roll() * 8); if (floor(x, z, 0) === null) continue; n++;
    for (let k = 0; k < 3000; k++) { const y = roll() * 2 - 1, a = roll() * Math.PI * 2, w = Math.sqrt(1 - y * y); ray.origin.set(x, 1.62, z); ray.direction.copy(new Vector3(Math.cos(a) * w, y, Math.sin(a) * w)); const hit = bvh.raycastFirst(ray, DoubleSide); if (!hit) continue; const q = hit.point, r = Math.hypot(q.x, q.z), who = owner[hit.faceIndex!], angle = Math.abs(Math.atan2(q.z, q.x));
      if (who.startsWith("winter.") || angle > 0.7 || r < 13.5 || q.y > 5.7) continue; if (/^facade\.(stained|outlook|iron|glow)$/.test(who)) continue; const s = `${who} at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)}`; wrong.set(s, (wrong.get(s) ?? 0) + 1); } }
  assert.ok(n > 12); assert.deepEqual([...wrong].slice(0, 8), []);
});
