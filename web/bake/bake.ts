// Works out how light bounces round the room and saves it as a grid of probes, one file per hour of day.
//   npm run bake [-- rays]        Run again after changing the room, its lights or its materials.

import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
import { GRID, HOURS, PROBES as probes } from "../src/light.ts";

const [nx, ny] = GRID.n, started = performance.now();
const finalRays = Number(process.argv[2]) || 512, passes = [64, 64, finalRays];
const make = () => new Float32Array(new SharedArrayBuffer(probes * 12 * HOURS.length * 4));
let before = make(), after = make();
const valid = new Uint8Array(new SharedArrayBuffer(probes));
const workers = Array.from({ length: Math.max(1, Math.min(16, availableParallelism() - 6)) }, () => new Worker(new URL("./worker.ts", import.meta.url)));

/** Fill probes that sit inside walls from their open neighbours, in some layers that belong together. */
function spread(data: Float32Array, first: number, last: number) {
  const ok = Uint8Array.from(valid), size = 12 * HOURS.length;
  for (let round = 0; round < 3; round++) {
    const was = Uint8Array.from(ok);
    for (let z = first; z < last; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = x + nx * (y + ny * z);
      if (was[i]) continue;
      let n = 0;
      const sum = new Float64Array(size);
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, Z = z + dz;
        if (X < 0 || Y < 0 || Z < first || X >= nx || Y >= ny || Z >= last) continue;
        const j = X + nx * (Y + ny * Z);
        if (!was[j]) continue;
        const w = 1 / (dx * dx + dy * dy * 3 + dz * dz);
        n += w;
        for (let c = 0; c < size; c++) sum[c] += data[j * size + c] * w;
      }
      if (n) { for (let c = 0; c < size; c++) data[i * size + c] = sum[c] / n; ok[i] = 1; }
    }
  }
}

for (const [pass, rays] of passes.entries()) {
  let next = 0;
  const chunk = nx * 8;
  await Promise.all(workers.map((w) => new Promise<void>((done, fail) => {
    const give = () => {
      if (next >= probes) { w.off("message", give); w.off("error", fail); return done(); }
      w.postMessage({ from: next, to: Math.min(probes, next + chunk), rays, pass, before, after, valid });
      next += chunk;
    };
    w.on("message", give); w.on("error", fail);
    give();
  })));
  spread(after, 0, GRID.n[2]);
  [before, after] = [after, before];
  console.log(`pass ${pass + 1}: ${rays} rays, ${valid.reduce((s, v) => s + v, 0)} of ${probes} probes in the open, ${((performance.now() - started) / 1000).toFixed(0)} s`);
}
for (const w of workers) void w.terminate();
const folder = new URL("../public/light/", import.meta.url);
mkdirSync(folder, { recursive: true });
HOURS.forEach((hour, h) => {                     // three blocks (red, green, blue) of (mean, x, y, z)
  const out = new Float16Array(probes * 12);
  for (let i = 0; i < probes; i++) for (let ch = 0; ch < 3; ch++) for (let k = 0; k < 4; k++)
    out[(ch * probes + i) * 4 + k] = before[(i * HOURS.length + h) * 12 + ch * 4 + k];
  writeFileSync(new URL(hour.name + ".bin", folder), new Uint8Array(out.buffer));
});
console.log(`done in ${((performance.now() - started) / 1000).toFixed(0)} s`);
