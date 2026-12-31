import { parentPort } from "node:worker_threads";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { dice } from "../src/build.ts";
import { among, BOUNCE, GRID, HOURS, rings, sky, stand } from "../src/light.ts";
import { LIFT } from "../src/plan.ts";
import { RISE, riseAt } from "../src/ring.ts";
import { bookProxy, buildRoom } from "../src/room.ts";

// One mesh of everything that blocks light, remembering each triangle's colour.
const rotunda: Record<string, { p: number[]; i: number[] }> = { ...buildRoom(), books: bookProxy() };
const solid = Object.keys(BOUNCE), position: number[] = [], index: number[] = [], owner: number[] = [];
for (const name of solid) {
  const part = rotunda[name], base = position.length / 3;
  if (!part) continue;
  for (const v of part.p) position.push(v);
  for (const v of part.i) index.push(v + base);
  for (let k = 0; k < part.i.length / 3; k++) owner.push(solid.indexOf(name));
}
const geometry = new BufferGeometry();
geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
geometry.setIndex(new BufferAttribute(new Uint32Array(index), 1));
const colour = Uint8Array.from(owner);
geometry.setAttribute("dummy", geometry.attributes.position);
const bvh = new MeshBVH(geometry, { indirect: true });
const albedo = solid.map((n) => BOUNCE[n]);
const lamps = HOURS.map((h) => rings(h.power, h.crown));

const [nx, ny] = GRID.n, ray = new Ray(), test = new Ray(), P = new Vector3(), N = new Vector3(), L = new Vector3(), H = HOURS.length;
const free = (from: Vector3, to: Vector3, far: number) => {
  test.origin.copy(from); test.direction.copy(to);
  return !bvh.raycastFirst(test, DoubleSide, 0, far);
};

/** Indirect light, over pi, falling on a surface: read from the previous pass. */
function indirect(data: Float32Array, p: Vector3, n: Vector3, h: number, out: number[]) {
  const f = among(p.x + n.x * 0.3, p.y + n.y * 0.3, p.z + n.z * 0.3);
  const [x, y, z] = f.map(Math.floor), [u, v, w] = [f[0] - x, f[1] - y, f[2] - z];
  out[0] = out[1] = out[2] = 0;
  for (let c = 0; c < 8; c++) {
    const a = c & 1, b = (c >> 1) & 1, d = c >> 2, k = (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
    const o = ((x + a + nx * (y + b + ny * (z + d))) * H + h) * 12;
    for (let ch = 0; ch < 3; ch++) {
      const m = data[o + ch * 4];
      out[ch] += k * Math.max(m * 0.1, m + 2 * (data[o + ch * 4 + 1] * n.x + data[o + ch * 4 + 2] * n.y + data[o + ch * 4 + 3] * n.z));
    }
  }
}

parentPort!.on("message", ({ from, to, rays, pass, before, after, valid }) => {
  const sum = new Float64Array(12 * H), light = Array.from({ length: H }, () => [0, 0, 0]), soft = [0, 0, 0];
  for (let i = from; i < to; i++) {
    ray.origin.set(...stand(i));
    const r = Math.hypot(ray.origin.x, ray.origin.z), slim = Math.min(Math.abs(ray.origin.x), Math.abs(ray.origin.z)), passage = (ray.origin.y < 3 && slim < 1.2) || (ray.origin.y < 5.85 && ray.origin.x < 0 && Math.max(Math.abs(ray.origin.x - LIFT.x), Math.abs(ray.origin.z - LIFT.z)) < 1.5) || (Math.abs(ray.origin.x) < 0.55 && ray.origin.z < 0 && r < RISE.to && ray.origin.y > Math.max(3.3, riseAt(r)) && ray.origin.y < 5.85);
    after.fill(0, i * 12 * H, (i + 1) * 12 * H);
    valid[i] = 0;
    if ((r > 8.4 && !passage) || ray.origin.y < 0) continue;
    const roll = dice(i + 1 + pass * 1e6), spin = roll(), shift = roll();
    let back = 0;
    sum.fill(0);
    for (let k = 0; k < rays; k++) {
      const c = 1 - (2 * (k + shift)) / rays, s = Math.sqrt(Math.max(0, 1 - c * c)), g = (k * 0.618034 + spin) * Math.PI * 2;
      ray.direction.set(Math.cos(g) * s, c, Math.sin(g) * s);
      const hit = bvh.raycastFirst(ray, DoubleSide);
      if (!hit) {
        for (let h = 0; h < H; h++) light[h] = ray.direction.y > -0.05 ? sky(HOURS[h], ray.direction.y).map((v) => v * 0.8) : [0, 0, 0];
      } else {
        N.copy(hit.face!.normal);
        if (N.dot(ray.direction) > 0) { back++; continue; }
        P.copy(hit.point).addScaledVector(N, 0.004);
        const tint = albedo[colour[hit.faceIndex!]];
        for (let h = 0; h < H; h++) {
          const hour = HOURS[h], out = light[h];
          out[0] = out[1] = out[2] = 0;
          L.set(hour.sun[0], hour.sun[1], hour.sun[2]);
          const facing = N.dot(L);
          if (facing > 0 && free(P, L, 60)) for (let ch = 0; ch < 3; ch++) out[ch] += hour.sunColour[ch] * facing * 0.85;
          if (pass) { indirect(before, P, N, h, soft); for (let ch = 0; ch < 3; ch++) out[ch] += soft[ch]; }
        }
        // Lamps hang in the same places at every hour, so their shadows are tested once.
        for (const [q, ring] of lamps[0].entries()) {
          const step = (Math.PI * 2) / ring.count, base = Math.floor(Math.atan2(P.z, P.x) / step);
          for (let j = 0; j < Math.min(2, ring.count); j++) {
            const b = (((base + j) % ring.count) + ring.count) % ring.count;
            if (!((ring.mask >>> b) & 1)) continue;
            L.set(Math.cos(b * step) * ring.r - P.x, ring.y - P.y, Math.sin(b * step) * ring.r - P.z);
            const d = L.length();
            if (d > ring.range) continue;
            L.divideScalar(d);
            const edge = 1 - Math.pow(d / ring.range, 4), cone = ring.down ? Math.max(0, Math.min(1, (L.y + 0.05) / 0.55)) : 1;
            const e = (Math.max(0, N.dot(L)) * edge * edge * cone * cone * (3 - 2 * cone)) / (d * d + 0.02);
            if (e > 1e-4 && free(P, L, Math.max(0, d - 0.15))) for (let h = 0; h < H; h++) for (let ch = 0; ch < 3; ch++) light[h][ch] += lamps[h][q].colour[ch] * e;
          }
        }
        for (let h = 0; h < H; h++) for (let ch = 0; ch < 3; ch++) light[h][ch] *= tint[ch];
      }
      for (let h = 0; h < H; h++) for (let ch = 0; ch < 3; ch++) {
        const v = light[h][ch], o = h * 12 + ch * 4;
        sum[o] += v; sum[o + 1] += v * ray.direction.x; sum[o + 2] += v * ray.direction.y; sum[o + 3] += v * ray.direction.z;
      }
    }
    if (back > rays * 0.2) continue;
    valid[i] = 1;
    for (let c = 0; c < 12 * H; c++) after[i * 12 * H + c] = sum[c] / rays;
  }
  parentPort!.postMessage(0);
});
