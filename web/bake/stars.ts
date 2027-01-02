// Works out how light bounces within the observatory: in the hall, where the lamps and the picture on the wall always shine, on the stair of
// the tower, and under the dome, where the day comes in by the slit. Everything is reckoned in the building's own measure, and only the
// directions are written down in the garden's. Writes stars-{hour}.bin next to the light of the other rooms.
//   node bake/stars.ts [rays]

import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { dice } from "../src/build.ts";
import { BOUNCE, HOURS, openSky } from "../src/light.ts";
import { insideObservatory, movers } from "../src/observatory.ts";
import { DOME_LIGHTS, HALL_LIGHTS, OBSERVATORY as O, STAR_LAYERS, STAR_PROBES, STARGRID as G } from "../src/observatoryplan.ts";
import { rotY, rotZ, type Kit } from "../src/shell.ts";

const H = HOURS.length, { nu, nv } = G, up = [0, 1, 2], D = Math.PI / 180;
/** The light that the wall with the oldest light gives on the average, and the small painted windows by day: see starshade.ts. */
const WALL = [0.062, 0.047, 0.039], WINDOW = [0.02, 0.012, 0.025];

if (isMainThread) {
  const started = performance.now(), passes = [48, 64, Number(process.argv[2]) || 384], make = () => new Float32Array(new SharedArrayBuffer(STAR_PROBES * 12 * H * 4)); let before = make(), after = make(); const valid = new Uint8Array(new SharedArrayBuffer(STAR_PROBES)), size = 12 * H;
  const workers = Array.from({ length: Math.max(1, Math.min(16, availableParallelism() - 6)) }, () => new Worker(new URL(import.meta.url)));
  const halls: [number, number][] = [[0, G.hall.n], [G.hall.n, STAR_LAYERS]];
  /** Places within a wall take their light from the open ones next to them, on the same floor. */
  const spread = (data: Float32Array, [first, last]: [number, number]) => { const ok = Uint8Array.from(valid); for (let round = 0; round < 4; round++) { const was = Uint8Array.from(ok); for (let y = first; y < last; y++) for (let z = 0; z < nv; z++) for (let x = 0; x < nu; x++) { const i = x + nu * (z + nv * y); if (was[i]) continue; let w = 0; const sum = new Float64Array(size); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const X = x + a, Y = y + b, Z = z + c; if (X < 0 || Z < 0 || Y < first || X >= nu || Z >= nv || Y >= last) continue; const j = X + nu * (Z + nv * Y); if (!was[j]) continue; const k = 1 / (a * a + c * c + b * b * 2); w += k; for (let e = 0; e < size; e++) sum[e] += data[j * size + e] * k; } if (w) { for (let e = 0; e < size; e++) data[i * size + e] = sum[e] / w; ok[i] = 1; } } } };
  for (const [pass, rays] of passes.entries()) {
    let next = 0, lost = 0; const chunk = nu * 2; await Promise.all(workers.map((w) => new Promise<void>((done, fail) => { const give = (n?: number) => { lost += n ?? 0; if (next >= STAR_PROBES) { w.off("message", give); w.off("error", fail); return done(); } w.postMessage({ from: next, to: Math.min(STAR_PROBES, next + chunk), rays, pass, before, after, valid }); next += chunk; }; w.on("message", give); w.on("error", fail); give(); })));
    for (const f of halls) spread(after, f); [before, after] = [after, before]; console.log(`pass ${pass + 1}: ${rays} rays, ${valid.reduce((s, v) => s + v, 0)} of ${STAR_PROBES} places in the open, ${lost} rays lost in the hall, ${((performance.now() - started) / 1000).toFixed(0)} s`);
  }
  // What is left of the grain: each takes a little from the open ones next to it.
  const was = before.slice(); for (const [first, last] of halls) for (let y = first; y < last; y++) for (let z = 0; z < nv; z++) for (let x = 0; x < nu; x++) { const i = x + nu * (z + nv * y); if (!valid[i]) continue; const near = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([a, b, c]) => [x + a, y + b, z + c]).filter(([a, b, c]) => a >= 0 && c >= 0 && a < nu && c < nv && b >= first && b < last && valid[a + nu * (c + nv * b)]); for (let c = 0; c < size; c++) { let s = was[i * size + c] * 3; for (const [a, b, d] of near) s += was[(a + nu * (d + nv * b)) * size + c]; before[i * size + c] = s / (3 + near.length); } }
  for (const f of halls) spread(before, f); for (const w of workers) void w.terminate();
  HOURS.forEach((hour, h) => { const out = new Float16Array(STAR_PROBES * 12); for (let i = 0; i < STAR_PROBES; i++) for (const ch of up) { const o = (i * H + h) * 12 + ch * 4, [m, a, b, c] = before.subarray(o, o + 4), q = Math.SQRT1_2; out.set([m, -q * (a + c), b, q * (a - c)], (ch * STAR_PROBES + i) * 4); } writeFileSync(new URL(`../public/light/stars-${hour.name}.bin`, import.meta.url), new Uint8Array(out.buffer)); });
  console.log(`done in ${((performance.now() - started) / 1000).toFixed(0)} s`);
} else {
  const position: number[] = [], index: number[] = [], tint: number[][] = [], shines: number[] = [], MANY = ["hue", "sheet", "metal"], V = new Vector3(), q = Math.SQRT1_2;
  const lay = (kit: Kit, m = rotY(0), not = ["bulb", "starglass", "hole"]) => { for (const [name, part] of Object.entries(kit)) { if (!part.p.length || not.includes(name)) continue; const base = position.length / 3; for (let k = 0; k < part.p.length; k += 3) { V.set(part.p[k], part.p[k + 1], part.p[k + 2]).applyMatrix4(m); position.push(V.x, V.y, V.z); } for (const v of part.i) index.push(v + base);
    for (let k = 0; k < part.i.length / 3; k++) { const c = Math.round(part.d[part.i[k * 3] * 4 + 2]), own = name === "starfloor" ? [0.02, 0.026, 0.05] : name === "starroof" ? [0.014, 0.026, 0.062] : name === "oldest" ? [0.02, 0.02, 0.02] : name === "stairtile" ? [0.38, 0.36, 0.3] : name === "night" ? [0.06, 0.035, 0.07] : name === "inked" ? [0.5, 0.42, 0.28] : MANY.includes(name) ? [Math.floor(c / 2048) / 31, (Math.floor(c / 32) % 64) / 63, (c % 32) / 31].map((v) => v * v * (0.3 * v + 0.7) * 0.94) : (BOUNCE as Record<string, number[]>)[name] ?? [0.3, 0.25, 0.2]; tint.push(own); shines.push(name === "oldest" ? 1 : name === "night" ? 2 : 0); } } };
  lay(insideObservatory()); const turned = rotY(62 * D); for (const { name, kit, at } of movers()) if (["inner", "fork", "tube", "door0", "door1", "upper", "hatch"].includes(name)) lay(kit, at.clone().multiply(name === "inner" || name === "fork" ? turned : name === "tube" ? turned.clone().multiply(rotZ(40 * D)) : rotY(0)));
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3)); g.setIndex(new BufferAttribute(new Uint32Array(index), 1)); const bvh = new MeshBVH(g, { indirect: true }), ray = new Ray(), test = new Ray(), P = new Vector3(), N = new Vector3(), L = new Vector3(), suns = HOURS.map((h) => new Vector3(q * (h.sun[2] - h.sun[0]), h.sun[1], -q * (h.sun[0] + h.sun[2])));
  const free = (from: Vector3, to: Vector3, far: number) => { test.origin.copy(from); test.direction.copy(to); return !bvh.raycastFirst(test, DoubleSide, 0, far); };
  const open = (u: number, y: number, v: number) => { const r = Math.hypot(u, v), t = Math.hypot(u - O.tower.u, v); return (t < O.tower.inner && y > 0 && y < O.tower.high) || (y > 0 && y < O.high && r < O.hall) || (y > O.deck && r < O.room && y < O.spring + Math.sqrt(Math.max(0, (O.dome - 0.14) ** 2 - r * r))); };
  const spot = (i: number): [number, number, number, boolean] => { const x = i % nu, z = Math.floor(i / nu) % nv, y = Math.floor(i / (nu * nv)), low = y < G.hall.n, F = low ? G.hall : G.dome, k = low ? y : y - G.hall.n; return [G.u + ((x + 0.5) / nu) * G.U, F.h + ((k + 0.5) / F.n) * F.high, G.v + ((z + 0.5) / nv) * G.V, low]; };
  const soft = (data: Float32Array, p: Vector3, n: Vector3, h: number, out: number[]) => { const u = p.x + n.x * 0.22, y = p.y + n.y * 0.22, v = p.z + n.z * 0.22, low = y < O.deck - 0.1, F = low ? G.hall : G.dome, a = Math.min(nu - 1.001, Math.max(0, ((u - G.u) / G.U) * nu - 0.5)), b = Math.min(nv - 1.001, Math.max(0, ((v - G.v) / G.V) * nv - 0.5)), c = Math.min(F.n - 1.001, Math.max(0, ((y - F.h) / F.high) * F.n - 0.5)), i = Math.floor(a), j = Math.floor(b), k = Math.floor(c); out[0] = out[1] = out[2] = 0;
    for (let e = 0; e < 8; e++) { const A = e & 1, B = (e >> 1) & 1, C = e >> 2, w = (A ? a - i : 1 - a + i) * (B ? b - j : 1 - b + j) * (C ? c - k : 1 - c + k), o = ((i + A + nu * (j + B + nv * ((low ? 0 : G.hall.n) + k + C))) * H + h) * 12; for (const ch of up) { const m = data[o + ch * 4]; out[ch] += w * Math.max(m * 0.1, m + 2 * (data[o + ch * 4 + 1] * n.x + data[o + ch * 4 + 2] * n.y + data[o + ch * 4 + 3] * n.z)); } } };
  const lamps = [...HALL_LIGHTS.map((l) => ({ ...l, red: false })), ...DOME_LIGHTS.map((l) => ({ ...l, red: true }))], ease = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  parentPort!.on("message", ({ from, to, rays, pass, before, after, valid }) => {
    const sum = new Float64Array(12 * H), light = Array.from({ length: H }, () => [0, 0, 0]), far = [0, 0, 0]; let lost = 0;
    for (let i = from; i < to; i++) {
      const [u, y, v, low] = spot(i); after.fill(0, i * 12 * H, (i + 1) * 12 * H); valid[i] = 0; if (!open(u, y, v)) continue; ray.origin.set(u, y, v); const roll = dice(i + 1 + pass * 1e6), spin = roll(), shift = roll(); let back = 0; sum.fill(0);
      for (let k = 0; k < rays; k++) {
        const c = 1 - (2 * (k + shift)) / rays, w = Math.sqrt(Math.max(0, 1 - c * c)), a = (k * 0.618034 + spin) * Math.PI * 2; ray.direction.set(Math.cos(a) * w, c, Math.sin(a) * w); const hit = bvh.raycastFirst(ray, DoubleSide);
        if (!hit) { if (low) lost++; for (let h = 0; h < H; h++) { const s = openSky(HOURS[h], Math.max(0, c)); for (const ch of up) light[h][ch] = low ? 0 : s[ch] * (c < 0 ? [0.1, 0.12, 0.05][ch] : 1); } }
        else {
          N.copy(hit.face!.normal); if (N.dot(ray.direction) > 0) { if (hit.distance < 0.35) back++; N.negate(); } P.copy(hit.point).addScaledVector(N, 0.004); const f = hit.faceIndex!, t = tint[f], s = shines[f];
          for (let h = 0; h < H; h++) { const out = light[h]; out[0] = out[1] = out[2] = 0; L.copy(suns[h]); const facing = N.dot(L); if (P.y > O.deck && facing > 0 && free(P, L, 40)) for (const ch of up) out[ch] += HOURS[h].sunColour[ch] * facing; if (pass) { soft(before, P, N, h, far); for (const ch of up) out[ch] += far[ch]; } }
          for (const l of lamps) { L.set(l.u - P.x, l.h - P.y, l.v - P.z); const d = L.length(); if (d > l.range) continue; L.divideScalar(d); const e = (l.power * Math.max(0, N.dot(L)) * (1 - (d / l.range) ** 4) ** 2 * (l.down ? ease(0.02, 0.62, L.y) : 1)) / (d * d + 0.03); if (e > 1e-3 && free(P, L, Math.max(0, d - 0.16))) for (let h = 0; h < H; h++) { const on = l.red ? HOURS[h].dark : 1; for (const ch of up) light[h][ch] += (l.red ? [0.42, 0.032, 0.01] : [1, 0.77, 0.52])[ch] * e * on; } }
          for (let h = 0; h < H; h++) for (const ch of up) light[h][ch] = light[h][ch] * t[ch] + (s === 1 ? WALL[ch] : s === 2 ? WINDOW[ch] * (1 - HOURS[h].dark) * 0.8 : 0);
        }
        for (let h = 0; h < H; h++) for (const ch of up) { const e = Math.min(light[h][ch], 30), o = h * 12 + ch * 4; sum[o] += e; sum[o + 1] += e * ray.direction.x; sum[o + 2] += e * ray.direction.y; sum[o + 3] += e * ray.direction.z; }
      }
      if (back > rays * 0.25) continue; valid[i] = 1; for (let c = 0; c < 12 * H; c++) after[i * 12 * H + c] = sum[c] / rays;
    }
    parentPort!.postMessage(lost);
  });
}
