// The lobby: its aisles, its seats, its vault, and the volumes of the General Catalogue on their shelves.

import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, FrontSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { dice } from "../src/build.ts";
import { plainly, stand, type Aisle } from "../src/catalogue.ts";
import { furnish, rows, SEATS, SHELF } from "../src/lobby.ts";
import { inLobby, inTurret, LOBBY, TURRET, wallsAt, WINGS } from "../src/ring.ts";
import { type Point } from "../src/route.ts";
import { buildShell } from "../src/shell.ts";
import { homewards, trek } from "../src/trek.ts";
import { BAYS_OVER, vaultAt } from "../src/vault.ts";
import { floor, step } from "../src/walk.ts";
import { buildWings } from "../src/wings.ts";

const BEGIN: Point = [0, 0, 6.2], D = Math.PI / 180, at = (g: number, r: number): Point => { const [x, z] = inLobby(g * D, r); return [x, 0, z]; };
function sound(p: Point[] | null, name: string) { assert.ok(p, `no way: ${name}`); for (const [k, q] of p.entries()) { assert.equal(floor(q[0], q[2], q[1]), q[1], `${name}: ${q.map((v) => v.toFixed(2))}`); if (k) assert.ok(Math.hypot(q[0] - p[k - 1][0], q[2] - p[k - 1][2]) < 40); } }

test("every seat of the lobby can be reached, and left again", () => {
  assert.ok(SEATS.length > 25);
  for (const [k, s] of SEATS.entries()) { assert.equal(floor(s.at[0], s.at[2], 0), 0, `${s.says} ${k}`); sound(homewards(s.at, BEGIN), `${s.says} ${k} home`); sound(trek(at(0, 16), s.at), `to ${s.says} ${k}`); }
});
test("one can walk through the lobby from one end to the other, by the middle and by either side", () => {
  const ends = [at(-41, 19.2), at(41, 19.2)]; sound(trek(ends[0], ends[1]), "along the hall"); sound(trek(at(0, 14.6), at(0, 24.6)), "from the passage to the front door");
  for (const r of [14.9, 17.9]) for (let g = -38; g <= 38; g += 0.5) { if (r > 16 && Math.abs(g) < 7) continue; /* the model */ const p = at(g, r); const free = [-0.5, -0.25, 0, 0.25, 0.5].some((d) => { const q = at(g, r + d); return floor(q[0], q[2], 0) === 0; }); assert.ok(free, `${p.map((v) => v.toFixed(1))} at ${g}, ${r}`); }
});
test("nobody walks through a pier, a bookcase, a table or the model", () => {
  for (const [g, r] of [[0, LOBBY.model.r], ...LOBBY.cases.map((t) => [t / D, 23.8]), ...LOBBY.stands.map((t) => [t / D, LOBBY.model.r])]) { const p = at(g, r); assert.equal(floor(p[0], p[2], 0), null, `${g}, ${r}`); }
  const inside = (x: number, z: number) => Math.hypot(x, z);
  for (let n = 0; n < 16; n++) { const p = { x: at(n * 5 - 40, 17.9)[0], z: at(n * 5 - 40, 17.9)[2], y: 0 }; if (floor(p.x, p.z, 0) === null) continue; let way = n; for (let k = 0; k < 3000; k++) { if (k % 90 === 0) way += Math.sin(k * 1.7 + n) * 2; step(p, Math.cos(way) * 0.05, Math.sin(way) * 0.05); assert.ok(floor(p.x, p.z, p.y) !== null, `${p.x}, ${p.z}`); } assert.ok(inside(p.x, p.z) < 140); }
});
test("the vault is as high as it should be over the whole hall", () => {
  let low = 9, high = 0; for (let g = -44; g <= 44; g += 0.5) for (let r = 13.7; r < 25; r += 0.2) { const [x, , z] = at(g, r), y = vaultAt(x, z); if (!Number.isFinite(y)) continue; low = Math.min(low, y); high = Math.max(high, y); }
  assert.ok(low >= LOBBY.spring - 0.01 && high <= LOBBY.crown + 0.35 && high > LOBBY.crown - 0.2, `${low} to ${high}`);
});
test("the volumes fill the shelves in order, side by side, and none is left over", () => {
  // As many as there are in the crawl of 2026-51, of all sizes.
  const floors: Aisle[][] = Array.from({ length: 300 }, (_, f) => Array.from({ length: f < 77 ? 6 : 5 }, (_, a): Aisle => [Math.round(685 + 2169000 * Math.abs(Math.sin(f * 7.1 + a * 2.3)) ** 0.5), `com,a${f}`, null])), n = floors.flat().length, shelves = rows(), all = stand(floors, shelves);
  assert.equal(n, 1577); assert.equal(all.length, n); assert.equal(shelves.length, 96);
  for (const [k, t] of all.entries()) { const s = shelves[t.row], next = all[k + 1]; assert.equal(t.n, k + 1); assert.ok(t.w >= 0.02 && t.h < SHELF.pitch - SHELF.board, `${t.w}`); assert.ok(t.x - t.w / 2 > -s.half - 0.001 && t.x + t.w / 2 < s.half + 0.001); if (next?.row === t.row) assert.ok(next.x - t.x >= (next.w + t.w) / 2); else if (next) assert.equal(next.row, t.row + 1); }
  assert.ok(all.at(-1)!.row >= 94, `${all.at(-1)!.row}`); assert.deepEqual(stand([], shelves), []);
});
test("an address of the index is written as people write it", () => {
  assert.equal(plainly("com,example,www"), "www.example.com"); assert.equal(plainly("org,example:8080"), "example.org:8080"); assert.equal(plainly(null), "a restricted address");
});
test("the lobby is the west wing", () => { assert.equal(WINGS.find((w) => w.name === "west")!.angle, Math.PI); });
test("nowhere can one see through the vaults", () => {
  // Rays from places where one may stand to every seam overhead. Only the sides of the stone that are drawn count, as on the screen.
  const shell = buildShell(), { wings, hall } = buildWings(); furnish(hall); const at: number[] = [], index: number[] = [];
  for (const kit of [shell.facade, shell.crown, wings, hall]) for (const p of Object.values(kit)) { const b = at.length / 3; for (const v of p.p) at.push(v); for (const v of p.i) index.push(v + b); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setIndex(new BufferAttribute(new Uint32Array(index), 1)); const bvh = new MeshBVH(g), roll = dice(7), ray = new Ray();
  const eyes: Vector3[] = [new Vector3(-14.68, 1.65, -7.55), new Vector3(-17.45, 1.65, 16.25), new Vector3(-14.6, 1.65, -5.6)];
  while (eyes.length < 14) { const t = (roll() - 0.5) * 1.5, r = 13.9 + roll() * 8, [x, z] = inLobby(t, r); if (Math.abs(t) < Math.PI / 4 - 0.5 / r && inTurret(x, z).r > TURRET.outer + 0.3 && LOBBY.spokes.every((q) => LOBBY.rows.every((d) => { const [a, b] = inLobby(q, d); return Math.hypot(a - x, b - z) > 0.5; }))) eyes.push(new Vector3(x, 1.65, z)); }
  const aims: Vector3[] = [], eye = (x: number, z: number) => BAYS_OVER.some((b) => { const [p, q] = inLobby(b.mid, 19.2); return b.eye && Math.hypot(x - p, z - q) < 1.7; });
  for (const b of BAYS_OVER) for (let e = 0; e < 4; e++) for (let k = 0; k <= 40; k++) for (const off of [0.02, 0.06, 0.1, 0.14, 0.18]) {
    let r = b.r0 + ((b.r1 - b.r0) * k) / 40, t = e === 2 ? b.from(r) + off / r : b.to(r) - off / r; if (e < 2) { const d = e ? b.r1 : b.r0; t = b.from(d) + ((b.to(d) - b.from(d)) * k) / 40; const w = wallsAt(t); r = e ? (b.kind === "outer" ? w[1] : d) - off : (b.kind === "inner" ? w[0] : d) + off; }
    const [x, z] = inLobby(t, r); if (inTurret(x, z).r > TURRET.outer + 0.05 && !eye(x, z)) aims.push(new Vector3(x, vaultAt(x, z), z));
  }
  const open: string[] = []; for (const o of eyes) for (const a of aims) { ray.origin.copy(o); ray.direction.subVectors(a, o); const far = ray.direction.length(); ray.direction.normalize(); const hit = bvh.raycastFirst(ray, FrontSide); if (!hit || (hit.distance > far + 0.7 && hit.point.y > 5.55)) open.push(`${o.toArray().map((v) => v.toFixed(2))} to ${a.toArray().map((v) => v.toFixed(2))}`); }
  assert.deepEqual(open.slice(0, 5), []); assert.ok(aims.length > 15000);
});
