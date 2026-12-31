// Works out how light bounces round the ring: within the four wings and the turrets, in the sun room, on the terrace and before the
// walls. Writes ring-{hour}.bin next to the light of the Rotunda.
//   node bake/ring.ts [rays]

import { writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { AROUND, AROUND_PROBES as probes, HOURS, LAYERS } from "../src/light.ts";

const { n } = AROUND, started = performance.now(), finalRays = Number(process.argv[2]) || 384, passes = [48, 64, finalRays];
const make = () => new Float32Array(new SharedArrayBuffer(probes * 12 * HOURS.length * 4));
let before = make(), after = make(); const valid = new Uint8Array(new SharedArrayBuffer(probes));
const workers = Array.from({ length: Math.max(1, Math.min(16, availableParallelism() - 6)) }, () => new Worker(new URL("./ringworker.ts", import.meta.url)));

/** Probes inside walls take their light from their open neighbours, but never from the other side of the roof or the wall. */
function spread(data: Float32Array, first: number, last: number) {
  const ok = Uint8Array.from(valid), size = 12 * HOURS.length;
  for (let round = 0; round < 4; round++) {
    const was = Uint8Array.from(ok);
    for (let y = first; y < last; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const i = x + n * (z + n * y); if (was[i]) continue; let w = 0; const sum = new Float64Array(size);
      for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < 0 || Z < 0 || Y < first || X >= n || Z >= n || Y >= last) continue; const j = X + n * (Z + n * Y); if (!was[j]) continue; const k = 1 / (dx * dx + dz * dz + dy * dy * 3); w += k; for (let c = 0; c < size; c++) sum[c] += data[j * size + c] * k; }
      if (w) { for (let c = 0; c < size; c++) data[i * size + c] = sum[c] / w; ok[i] = 1; }
    }
  }
}
for (const [pass, rays] of passes.entries()) {
  let next = 0; const chunk = n * 4;
  await Promise.all(workers.map((w) => new Promise<void>((done, fail) => { const give = () => { if (next >= probes) { w.off("message", give); w.off("error", fail); return done(); } w.postMessage({ from: next, to: Math.min(probes, next + chunk), rays, pass, before, after, valid }); next += chunk; }; w.on("message", give); w.on("error", fail); give(); })));
  spread(after, 0, AROUND.within.n); spread(after, AROUND.within.n, LAYERS); [before, after] = [after, before];
  console.log(`pass ${pass + 1}: ${rays} rays, ${valid.reduce((s, v) => s + v, 0)} of ${probes} probes in the open, ${((performance.now() - started) / 1000).toFixed(0)} s`);
}
/** What is left of the grain: each probe takes a little from the six next to it that also stand in the open. */
{
  const size = 12 * HOURS.length, was = before.slice();
  for (const [first, last] of [[0, AROUND.within.n], [AROUND.within.n, LAYERS]]) for (let y = first; y < last; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = x + n * (z + n * y); if (!valid[i]) continue; const near = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([a, b, c]) => [x + a, y + b, z + c]).filter(([a, b, c]) => a >= 0 && c >= 0 && a < n && c < n && b >= first && b < last && valid[a + n * (c + n * b)]);
    for (let c = 0; c < size; c++) { let s = was[i * size + c] * 3; for (const [a, b, d] of near) s += was[(a + n * (d + n * b)) * size + c]; before[i * size + c] = s / (3 + near.length); }
  }
  spread(before, 0, AROUND.within.n); spread(before, AROUND.within.n, LAYERS);
}
for (const w of workers) void w.terminate();
HOURS.forEach((hour, h) => { const out = new Float16Array(probes * 12); for (let i = 0; i < probes; i++) for (let ch = 0; ch < 3; ch++) for (let k = 0; k < 4; k++) out[(ch * probes + i) * 4 + k] = before[(i * HOURS.length + h) * 12 + ch * 4 + k]; writeFileSync(new URL(`../public/light/ring-${hour.name}.bin`, import.meta.url), new Uint8Array(out.buffer)); });
console.log(`done in ${((performance.now() - started) / 1000).toFixed(0)} s`);
