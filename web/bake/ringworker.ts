import { parentPort } from "node:worker_threads";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { dice, Part } from "../src/build.ts";
import { AROUND, BOUNCE, burning, colourOf, GLASS_TINT, HOURS, openAir, openSky, SHINES, standAround } from "../src/light.ts";
import { BAYS, border, DECK, inTurret, land, offPath, OUT, TURRET } from "../src/ring.ts";
import { buildShell, kit, type Kit } from "../src/shell.ts";
import { buildWings, WALLS_HIGH } from "../src/wings.ts";
import { instruments } from "../src/instruments.ts";
import { furnish } from "../src/lobby.ts";
import { plant } from "../src/cabinet.ts";
import { dwell } from "../src/villa.ts";
import { sort } from "../src/sorting.ts";
import { inDen } from "../src/sortingplan.ts";
import { inWorks, WORKS } from "../src/liftplan.ts";
import { assemble, resting } from "../src/machine.ts";
import { vaultAt } from "../src/vault.ts";
import { Matrix4 } from "three";

/** Paint, cloth and metal of the Sorting Hall come in many colours, which are packed into a number: see `hue` in sortshade.ts. They follow the kinds. */
const MANY = ["hue", "sheet", "metal"], KINDS = Object.keys(BOUNCE).length, colours = new Map<number, number>();
/** A mesh that remembers what each of its triangles is made of. */
function mesh(kits: Kit[], take: (name: string) => boolean) {
  const names = Object.keys(BOUNCE), position: number[] = [], index: number[] = [], owner: number[] = [];
  for (const kit of kits) for (const [name, part] of Object.entries(kit)) { if (!take(name)) continue; const base = position.length / 3; for (const v of part.p) position.push(v); for (const v of part.i) index.push(v + base); for (let k = 0; k < part.i.length / 3; k++) { const v = part.i[k * 3] * 4; let own = name === "stained" ? Math.round(part.d[v]) : Math.max(0, names.indexOf(name)); if (MANY.includes(name)) { const c = Math.round(part.d[v + 2]); if (!colours.has(c)) colours.set(c, KINDS + colours.size); own = colours.get(c)!; } owner.push(own); } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3)); g.setIndex(new BufferAttribute(new Uint32Array(index), 1)); return { bvh: new MeshBVH(g, { indirect: true }), owner: Uint16Array.from(owner) };
}
// The Rotunda is only something dark in the middle, so that no light goes through it. It leaves room for the androids and for the machinery
// of the lift, and the shaft beside that is a box of stone.
const heart: Kit = { stone: new Part() }; for (const [from, to] of [[84, 107], [177, 366]]) heart.stone.lathe([[13.0, 0], [13.0, WALLS_HIGH]], Math.ceil((to - from) / 6), new Matrix4().makeRotationY((-from * Math.PI) / 180), {}, ((to - from) * Math.PI) / 180);
{ const [a, b, c, d, e, f] = [WORKS.x + 0.02, -1.2, 8.92, 12.16, -6, 9], I = new Matrix4(), s = heart.stone; s.poly([[b, e, c], [b, e, d], [b, f, d], [b, f, c]], [-1, 0, 0], I); for (const z of [c, d]) s.poly([[a, e, z], [b, e, z], [b, f, z], [a, f, z]], [0, 0, z === c ? 1 : -1], I); for (const y of [e, f]) s.poly([[a, y, c], [b, y, c], [b, y, d], [a, y, d]], [0, y === e ? 1 : -1, 0], I); }
heart.shell = new Part(); heart.shell.lathe([[7.9, DECK - 0.1], [7.9, 17], [0, 17.2]], 32, new Matrix4());
const shell = buildShell(); instruments(shell.crown); const { wings, hall, winter, villa, sorting, bay, north, panels } = buildWings(), den = kit(); sort(sorting, den); furnish(hall); plant(winter, bay); const { pictures } = dwell(villa, north, panels), engine = assemble();
const solid = mesh([shell.facade, shell.crown, wings, hall, winter, villa, sorting, den, engine.still, ...resting(engine.moving), ...pictures.map((p) => ({ [p.tone]: p.part })), heart], (k) => k in BOUNCE && k !== "leather"), glass = mesh([shell.facade], (k) => k === "stained"), albedo = [...Object.values(BOUNCE), ...[...colours.keys()].map((n) => [Math.floor(n / 2048) / 31, (Math.floor(n / 32) % 64) / 63, (n % 32) / 31].map((c) => c * c * (0.3 * c + 0.7) * 0.94))];
const H = HOURS.length, air = HOURS.map((h) => openAir(h)), up = [0, 1, 2], ray = new Ray(), test = new Ray(), P = new Vector3(), N = new Vector3(), L = new Vector3(), { n, min, size, within: W, open: O } = AROUND, lawn = BOUNCE.lawn, LAWN = -0.62, GRAVEL = BOUNCE.gravel, BED = BOUNCE.bed;
const free = (from: Vector3, to: Vector3, far: number) => { test.origin.copy(from); test.direction.copy(to); return !solid.bvh.raycastFirst(test, DoubleSide, 0, far); };
/** The window that lies on the way, if there is one: its design, or -1. */
const through = (from: Vector3, to: Vector3, far: number) => { test.origin.copy(from); test.direction.copy(to); const hit = glass.bvh.raycastFirst(test, DoubleSide, 0, far); return hit ? glass.owner[hit.faceIndex!] : -1; };
/** Whether a place is in a wing or a turret (1), in the open or the sun room (2), or in the thickness of something (0). */
function side(x: number, y: number, z: number) {
  const r = Math.hypot(x, z), t = inTurret(x, z); if (t.r < TURRET.outer + 0.02 && y < 9.3) return t.r < TURRET.inner ? 1 : 0;
  const a = Math.round(Math.atan2(z, x) / (Math.PI / 2)) * (Math.PI / 2), bay = Math.hypot(x - Math.cos(a) * BAYS.at, z - Math.sin(a) * BAYS.at), west = Math.abs(Math.abs(a) - Math.PI) < 0.1;
  if (inDen(x, z)) return y > -0.02 && y < 3.2 ? 1 : y < DECK ? 0 : 2;
  if (inWorks(x, z)) return y > -0.02 && y < 5.2 ? 1 : y < DECK ? 0 : 2;
  if (y < DECK) { if (r < 13.36) return 0; if (r < OUT - 0.7 || (!west && bay < BAYS.r - 0.6)) return y < 5.6 && y > -0.02 && (x > 0 || Math.abs(z) > -x || y < vaultAt(x, z)) ? 1 : 0; return r > OUT + 0.02 && (west || bay > BAYS.r + 0.02) && y > land(x, z) + 0.05 ? 2 : 0; }
  return r > 8.5 || y > 26 ? 2 : 0;
}
/** Light from all round, over pi, that falls on a surface: read from the pass before. */
function indirect(data: Float32Array, p: Vector3, q: Vector3, h: number, out: number[]) {
  const x_ = p.x + q.x * 0.45, y_ = p.y + q.y * 0.45, z_ = p.z + q.z * 0.45, inside = side(x_, y_, z_) === 1, fx = ((x_ - min) / size) * n - 0.5, fz = ((z_ - min) / size) * n - 0.5, fy = inside ? W.y : O.y, layers = inside ? W.n : O.n, high = inside ? W.high : O.high, f = Math.min(layers - 1.001, Math.max(0, ((y_ - fy) / high) * layers - 0.5));
  if (fx < 0 || fz < 0 || fx >= n - 1 || fz >= n - 1) { for (const c of up) { const m = air[h][c * 4]; out[c] = Math.max(m * 0.1, m + 2 * (air[h][c * 4 + 1] * q.x + air[h][c * 4 + 2] * q.y + air[h][c * 4 + 3] * q.z)); } return; }
  const x = Math.floor(fx), y = Math.floor(f), z = Math.floor(fz), u = fx - x, v = f - y, w = fz - z, first = inside ? 0 : W.n; out[0] = out[1] = out[2] = 0;
  for (let c = 0; c < 8; c++) { const a = c & 1, b = (c >> 1) & 1, d = c >> 2, k = (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w), o = ((x + a + n * (z + d + n * (first + y + b))) * H + h) * 12; for (const ch of up) { const m = data[o + ch * 4]; out[ch] += k * Math.max(m * 0.1, m + 2 * (data[o + ch * 4 + 1] * q.x + data[o + ch * 4 + 2] * q.y + data[o + ch * 4 + 3] * q.z)); } }
}
const burn = (part: (typeof SHINES)[number]["part"], h: number) => burning(part, HOURS[h].dark);

parentPort!.on("message", ({ from, to, rays, pass, before, after, valid }) => {
  const sum = new Float64Array(12 * H), light = Array.from({ length: H }, () => [0, 0, 0]), soft = [0, 0, 0];
  for (let i = from; i < to; i++) {
    const s = standAround(i), [x, y, z] = s.at; after.fill(0, i * 12 * H, (i + 1) * 12 * H); valid[i] = 0; if (side(x, y, z) !== (s.within ? 1 : 2)) continue;
    ray.origin.set(x, y, z); const roll = dice(i + 1 + pass * 1e6), spin = roll(), shift = roll(); let back = 0; sum.fill(0);
    for (let k = 0; k < rays; k++) {
      const c = 1 - (2 * (k + shift)) / rays, w = Math.sqrt(Math.max(0, 1 - c * c)), g = (k * 0.618034 + spin) * Math.PI * 2; ray.direction.set(Math.cos(g) * w, c, Math.sin(g) * w);
      const hit = solid.bvh.raycastFirst(ray, DoubleSide); let far = hit ? hit.distance : 1e3, tint: number[] | null = null;
      if (hit) { N.copy(hit.face!.normal); if (N.dot(ray.direction) > 0) { if (hit.distance < 0.5) back++; N.negate(); } P.copy(hit.point).addScaledVector(N, 0.004); tint = albedo[solid.owner[hit.faceIndex!]]; }
      else if (c < 0) { far = (LAWN - y) / c; P.copy(ray.origin).addScaledVector(ray.direction, far); N.set(0, 1, 0); tint = offPath(P.x, P.z) < 0.15 ? GRAVEL : border(P.x, P.z) > 0 ? BED : lawn; }
      if (!tint) for (let h = 0; h < H; h++) { const v = openSky(HOURS[h], c); for (const ch of up) light[h][ch] = v[ch]; }
      else {
        for (let h = 0; h < H; h++) {
          const hour = HOURS[h], out = light[h]; out[0] = out[1] = out[2] = 0; L.set(hour.sun[0], hour.sun[1], hour.sun[2]); const facing = N.dot(L);
          if (facing > 0 && Math.hypot(P.x, P.z) < 90 && free(P, L, 90)) { const g2 = through(P, L, 60); for (const ch of up) out[ch] += hour.sunColour[ch] * facing * (g2 < 0 ? 1 : GLASS_TINT[g2][ch]); }
          if (pass) { indirect(before, P, N, h, soft); for (const ch of up) out[ch] += soft[ch]; }
        }
        for (const l of SHINES) { L.set(l.x - P.x, l.y - P.y, l.z - P.z); const d = L.length(); if (d > l.range) continue; L.divideScalar(d); const edge = 1 - (d / l.range) ** 4, cone = l.down ? Math.max(0, Math.min(1, (L.y + 0.05) / 0.55)) : 1, e = (l.power * Math.max(0, N.dot(L)) * edge * edge * cone * cone * (3 - 2 * cone)) / (d * d + 0.03); if (e > 1e-3 && free(P, L, Math.max(0, d - 0.3))) for (let h = 0; h < H; h++) for (const ch of up) light[h][ch] += colourOf(l.part, HOURS[h].clouded)[ch] * e * burn(l.part, h); }
        for (let h = 0; h < H; h++) for (const ch of up) light[h][ch] *= tint[ch];
      }
      // Seen through a stained window, everything has its colour.
      const pane = through(ray.origin, ray.direction, far); if (pane >= 0) for (let h = 0; h < H; h++) for (const ch of up) light[h][ch] *= GLASS_TINT[pane][ch];
      for (let h = 0; h < H; h++) for (const ch of up) { const v = Math.min(light[h][ch], 30), o = h * 12 + ch * 4; sum[o] += v; sum[o + 1] += v * ray.direction.x; sum[o + 2] += v * ray.direction.y; sum[o + 3] += v * ray.direction.z; }
    }
    if (back > rays * 0.25) continue; valid[i] = 1; for (let c = 0; c < 12 * H; c++) after[i * 12 * H + c] = sum[c] / rays;
  }
  parentPort!.postMessage(0);
});
