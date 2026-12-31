// Carves the bronzes of the villa and writes them to public/light/bronzes.bin: node bake/bronzes.ts

import { writeFileSync } from "node:fs";
import { FIGURES, pack } from "../src/sculpt.ts";

const t = performance.now(), all = Object.entries(FIGURES).map(([name, make]) => { const f = make(); console.log(name.padEnd(8), (f.p.length / 3).toLocaleString("en"), "corners,", (f.i.length / 3).toLocaleString("en"), "triangles"); return f; }), bytes = pack(all);
writeFileSync(new URL("../public/light/bronzes.bin", import.meta.url), bytes); console.log(`${(bytes.length / 1e6).toFixed(1)} MB in ${((performance.now() - t) / 1000).toFixed(1)} s`);
