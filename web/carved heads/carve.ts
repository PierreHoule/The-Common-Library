// Carves the six philosophers that stood in the villa until 2 January 2027, and everything else that was carved with them:
// node "carved heads/carve.ts" [file]. Without a file it only counts.

import { writeFileSync } from "node:fs";
import { FIGURES, pack } from "./sculpt.ts";

const all = Object.entries(FIGURES).map(([name, make]) => { const f = make(); console.log(name.padEnd(8), (f.p.length / 3).toLocaleString("en"), "corners,", (f.i.length / 3).toLocaleString("en"), "triangles"); return f; });
const bytes = pack(all); console.log(`${(bytes.length / 1e6).toFixed(1)} MB`); if (process.argv[2]) writeFileSync(process.argv[2], bytes);
