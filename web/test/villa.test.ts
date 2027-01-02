// The Villa of the Papyri: its ways and seats, what stands in them, the scrolls, the islands, the bronzes and the sky machine.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { dice } from "../src/build.ts";
import { plant } from "../src/cabinet.ts";
import { furnish } from "../src/lobby.ts";
import { about, arrange, girth, islands } from "../src/papyri.ts";
import { WINGS } from "../src/ring.ts";
import { type Point } from "../src/route.ts";
import { CASTS, FIGURES, unpack } from "../src/sculpt.ts";
import { buildShell } from "../src/shell.ts";
import { egyptian, egyptianDate, julian, phase, sign, WANDERERS, wanderers } from "../src/skies.ts";
import type { Page } from "../src/specimens.ts";
import { THINKERS } from "../src/thinkers.ts";
import { homewards, trek } from "../src/trek.ts";
import { COUCHES, dwell, EMBLEMS, lying, PLACES, WHEELS } from "../src/villa.ts";
import { ashore } from "../src/villapaint.ts";
import { HELD, HOLES, IN_BASKET, spot, VILLA as V } from "../src/villaplan.ts";
import { floor } from "../src/walk.ts";
import { buildWings } from "../src/wings.ts";

const BEGIN: Point = [0, 0, 6.2], at = (t: number, r: number): Point => { const [x, z] = spot(t, r); return [x, 0, z]; };
function sound(p: Point[] | null, name: string) { assert.ok(p, `no way: ${name}`); for (const q of p) assert.equal(floor(q[0], q[2], q[1]), q[1], `${name}: ${q.map((v) => v.toFixed(2))}`); }
const page = (id: number, site: string, title = `Page ${id}`, topic = "Philosophy"): Page => ({ id, site, title, topic, language: "eng", characters: 200 * id, edition: null, captured: "20260601" });
const SITES: [string, number][] = [["plato.stanford.edu", 600], ["quantamagazine.org", 230], ["sciencepresse.qc.ca", 230], ["erudit.org", 220], ["iep.utm.edu", 150], ["fr.wikipedia.org", 120], ["sceptiques.qc.ca", 116], ["ndpr.nd.edu", 100], ["classiques.uqam.ca", 84], ["en.wikipedia.org", 80]];
const PAGES = SITES.flatMap(([s, n], k) => Array.from({ length: n }, (_, i) => page(k * 1000 + i + 1, s)));

test("the villa is the north wing", () => { assert.ok(Math.abs(WINGS.find((w) => w.name === "north")!.angle - 1.5 * Math.PI) < 1e-9); });
test("one can walk through it on both sides of the pools, into the bay, round the case, and to everything there is to see", () => {
  sound(trek(at(44, 18.6), at(-44, 18.6)), "from the winter garden to the lobby"); sound(trek(at(0, 14.2), at(0, 24.6)), "from the Rotunda to the bay"); sound(trek(at(0, 24.7), at(0, 26.8)), "round the case");
  for (const [name, p] of [["the left cabinet", at(-15, 14.4)], ["the right cabinet", at(15, 14.4)], ["the small cabinet in the west", at(-40, 14.5)], ["the small cabinet in the east", at(40, 14.5)], ["the machine", at(-25.4, 19.4)], ["the mosaic", at(0, 19.6)], ["the piglet", at(-3.7, 22.9)]] as [string, Point][]) { assert.equal(floor(p[0], p[2], 0), 0, name); sound(trek(at(0, 15), p), `to ${name}`); }
});
test("nobody walks through the columns, the pools, the bronzes, the machine or the couches", () => {
  for (const [t, r] of [...V.spokes.flatMap((s) => V.rows.map((r) => [s, r])), ...V.pools.map((t) => [t, 19.6]), ...V.herms.map((h) => h.at), ...V.lamps, ...V.deer, V.piglet, [V.machine.t, V.machine.r], [V.table.t, V.table.r], [V.basket.t, V.basket.r], [0, V.glass.r]]) { const p = at(t, r); assert.equal(floor(p[0], p[2], 0), null, `${t}, ${r}`); }
});
test("every couch and the bench can be reached, and left again", () => { assert.equal(COUCHES.length, 6); for (const [k, b] of COUCHES.entries()) { assert.equal(floor(b.at[0], b.at[2], 0), 0, `${b.says} ${k}`); sound(trek(at(0, 15), b.at), `to ${b.says} ${k}`); sound(homewards(b.at, BEGIN), `${b.says} ${k}, home`); } });

test("there is a roll for every page of the collection, three to a hole, and no two in one place", () => {
  assert.equal(PLACES.length, HELD); assert.equal(HELD, 3 * HOLES); assert.equal(new Set(PLACES.map((p) => `${p.c}/${p.i}/${p.j}/${p.s}`)).size, HELD); assert.ok(HELD + IN_BASKET >= 1930);
  const { laid, taken } = arrange(PAGES); assert.equal(laid.length + taken.length, 1930); assert.equal(taken.length, IN_BASKET); assert.equal(new Set([...laid.map((l) => l.page.id), ...taken.map((p) => p.id)]).size, 1930); assert.ok(new Set(taken.map((p) => p.site)).size > 4);
  const { laid: many, taken: few } = arrange([...PAGES, ...Array.from({ length: 400 }, (_, k) => page(90000 + k, "more.org"))]); assert.equal(many.length + few.length, HELD + IN_BASKET); assert.deepEqual(arrange([]).laid, []); assert.equal(arrange(PAGES.slice(0, 7)).laid.length, 7);
  const order = laid.map((l) => l.page.site); assert.equal(order.filter((s, k) => k && s !== order[k - 1]).length, SITES.length - 1, "the pages of a site lie together");
});
test("the rolls of a hole lie on its floor and on one another, and within it", () => {
  for (const chars of [0, 500, 20000, 4e6]) { const R = girth(chars), [a, b, c] = [0, 1, 2].map((s) => lying({ c: 1, i: 0, j: 0, s }, R)), foot = V.low; assert.ok(a[1] - R > foot && c[1] + R < foot + V.hole - 0.004, `${chars}`); assert.ok(b[0] - a[0] >= 2 * R - 1e-9); for (const p of [a, b]) assert.ok(Math.hypot(p[0] - c[0], p[1] - c[1]) >= 2 * R - 1e-9); const w = V.cabinets[1][2] * V.hole; assert.ok(a[0] - R > -w / 2 + 0.004 && b[0] + R < -w / 2 + V.hole - 0.004); }
});
test("each of the ten largest sites is an island of its own, and none lies on another or on the shore", () => {
  for (const list of [PAGES, PAGES.filter((p) => p.site !== "erudit.org").concat(Array.from({ length: 300 }, (_, k) => page(50000 + k, "gutenberg.org"))), PAGES.slice(0, 700)]) {
    const { sites, isles } = islands(list); assert.equal(isles.length, Math.min(10, sites.length)); for (const [k, i] of isles.entries()) { assert.ok(i.name && Math.hypot(i.x, i.y) + ashore(i.pages) < 0.815, i.name); assert.equal(i.pages, sites[k][1]); for (const j of isles.slice(k + 1)) assert.ok(Math.hypot((i.x - j.x) / 1.25, i.y - j.y) > (ashore(i.pages) + ashore(j.pages)) * 0.9, `${i.name} and ${j.name}`); }
  }
  assert.equal(islands(PAGES).isles[0].name, "STANFORD"); assert.equal(islands([{ site: "gutenberg.org" }]).isles[0].name, "GVTENBERG");
});
test("a thinker has the page that is named after them, and not one that only sounds like it", () => {
  const p = [page(1, "a", "The Church-Turing Thesis"), page(2, "a", "Plato's Ethics: An Overview"), page(3, "b", "Plato"), page(4, "b", "Platonism in Metaphysics"), page(5, "b", "Hume and Kant on Causality"), page(6, "b", "Kant's Moral Philosophy"), page(7, "b", "Zenobia")];
  assert.equal(about("Plato", p)!.id, 3); assert.equal(about("Turing", p)!.id, 1); assert.equal(about("Kant", p)!.id, 6); assert.equal(about("Zeno", p), null); assert.equal(THINKERS.length, 21);
});

test("the planets, the sun and the moon stand where they did on known days", () => {
  // Noon in Greenwich on 1 January 2000, from published tables.
  const s = wanderers(2451545), known = { sun: 280.37, moon: 223.32, mercury: 271.89, venus: 241.57, mars: 327.96, jupiter: 25.25, saturn: 40.4 }; for (const w of WANDERERS) assert.ok(Math.abs(((s[w] - known[w] + 540) % 360) - 180) < 0.6, `${w}: ${s[w]}`);
  assert.equal(sign(s.sun), "Capricorn"); assert.equal(phase(s), "a waning crescent"); const june = wanderers(julian(Date.UTC(2026, 5, 21, 8, 25))); assert.ok(Math.abs(june.sun - 90) < 0.05, "midsummer 2026");
});
test("the Egyptian year has 365 days and begins with Nabonassar", () => { assert.equal(egyptian(1448638), 0); assert.equal(egyptian(1448638 + 365), 0); assert.equal(egyptianDate(1448638), "1 Thoth"); assert.equal(egyptianDate(1448638 + 364), "the fifth of the five days after the last month"); assert.equal(egyptianDate(1448638 + 359), "30 Mesore"); });
test("the wheels of the machine come back to where they were after a year", () => { for (const [R, teeth, , , , rounds] of WHEELS) { assert.ok(Number.isInteger(rounds) && R > 0.1 && teeth > 20); } });

test("the bronzes are the ones that the workshop carves", () => {
  const b = readFileSync(new URL("../public/light/bronzes.bin", import.meta.url)), all = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); assert.deepEqual(Object.keys(all), Object.keys(FIGURES)); for (const [n, f] of Object.entries(all)) { assert.ok(f.p.length > 9000 && f.i.length > 9000, n); assert.ok(f.i.every((v) => v * 3 < f.p.length), n); assert.ok(f.p.every((v) => Math.abs(v) < 1.7), n); }
});

test("the scanned portraits are all there, stand on their feet, and Epicurus and Zeno look at each other", () => {
  const b = readFileSync(new URL("../public/light/casts.bin", import.meta.url)), all = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, CASTS); assert.deepEqual(Object.keys(all), CASTS);
  for (const [n, f] of Object.entries(all)) { assert.ok(f.i.length > 45000 && f.i.every((v) => v * 3 < f.p.length), n); let low = 9, high = -9; for (let k = 1; k < f.p.length; k += 3) { low = Math.min(low, f.p[k]); high = Math.max(high, f.p[k]); } assert.ok(Math.abs(low + 0.385) < 1e-3 && Math.abs(high - 0.135) < 1e-3, n); }
  const who = (n: string) => V.herms.find((h) => h.name === n)!, looks = ({ at: [t], turn }: { at: [number, number]; turn: number }) => { const a = Math.PI - (t * Math.PI) / 180 + turn; return [Math.sin(a), Math.cos(a)]; }, [e, z] = [who("Epicurus"), who("Zeno")], [a, b2] = [spot(...e.at), spot(...z.at)], far = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
  for (const [h, s] of [[e, 1], [z, -1]] as const) { const [x, y] = looks(h); assert.ok((x * (b2[0] - a[0]) + y * (b2[1] - a[1])) * s / far > 0.999); }
  assert.deepEqual([...new Set(V.herms.map((h) => h.head))].sort(), [0, 1, 2, 3, 4, 5]);
});

const built = () => { const shell = buildShell(), { wings, hall, winter, villa, bay, north, panels } = buildWings(); furnish(hall); plant(winter, bay); return { shell, wings, hall, winter, villa, ...dwell(villa, north, panels) }; };
test("an emblem hangs for each thinker, and each statue has its plinth", () => { const { statues, pictures } = built(); assert.deepEqual(EMBLEMS.map((e) => e.name).sort(), [...THINKERS].sort()); assert.equal(statues.length, 11); for (const s of statues) assert.ok(FIGURES[s.figure] || CASTS.includes(s.figure), s.figure); for (const n of ["sea", "pool", "garden", "vines", "dial", "page", "cure", "label", "names", ...[-2, -1, 0, 1, 2].map((k) => `inner${k}`)]) assert.ok(pictures.some((p) => p.art === n && p.part.i.length), n); });
test("nothing of the outside of the house shows within", () => {
  const { shell, wings, hall, winter, villa, pictures } = built(), p: number[] = [], index: number[] = [], owner: string[] = [];
  for (const [n, kit] of Object.entries({ facade: shell.facade, crown: shell.crown, wings, hall, winter, villa, art: Object.fromEntries(pictures.map((q) => [q.art, q.part])) })) for (const [name, part] of Object.entries(kit)) { if (name === "lattice" || name === "still" || !part.p.length) continue; const b = p.length / 3; for (const v of part.p) p.push(v); for (const v of part.i) index.push(v + b); for (let k = 0; k < part.i.length / 3; k++) owner.push(`${n}.${name}`); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setIndex(new BufferAttribute(new Uint32Array(index), 1)); const bvh = new MeshBVH(g, { indirect: true }), roll = dice(12), ray = new Ray(), wrong = new Map<string, number>(); let n = 0;
  for (let e = 0; e < 40; e++) { const [x, z] = e < 6 ? spot((e % 3 - 1) * 2, 24.2 + 0.4 * e) : spot((roll() - 0.5) * 80, 14.6 + roll() * 9.6); if (floor(x, z, 0) === null) continue; n++;
    for (let k = 0; k < 3000; k++) { const y = roll() * 2 - 1, a = roll() * Math.PI * 2, w = Math.sqrt(1 - y * y); ray.origin.set(x, 1.62, z); ray.direction.copy(new Vector3(Math.cos(a) * w, y, Math.sin(a) * w)); const hit = bvh.raycastFirst(ray, DoubleSide); if (!hit) continue; const q = hit.point, r = Math.hypot(q.x, q.z), who = owner[hit.faceIndex!], angle = Math.abs(Math.atan2(q.x, -q.z));
      if (/^(villa|art)\./.test(who) || angle > 0.7 || r < 13.5 || q.y > 5.7) continue; if (/^facade\.(northlook|glow)$/.test(who)) continue; const s = `${who} at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)}`; wrong.set(s, (wrong.get(s) ?? 0) + 1); } }
  assert.ok(n > 16); assert.deepEqual([...wrong].slice(0, 12), []);
});
