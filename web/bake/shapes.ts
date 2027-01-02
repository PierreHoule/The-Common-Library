// Work out every shape that always comes out the same (see src/shapes.ts) and write them into one file, packed: node bake/shapes.ts KEY FILE.
// The build calls it (vite.config.ts), and only when something in src has changed since the last time.

import { renameSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import "../src/drone.ts";
import "../src/flora.ts";
import "../src/garden.ts";
import "../src/greenery.ts";
import "../src/house.ts";
import "../src/starlife.ts";
import { everything, pack } from "../src/shapes.ts";

const [key, file] = process.argv.slice(2); if (!key || !file) throw new Error("Which key, and into which file?");
const all = pack(key, [...everything()].map(([name, make]) => [name, make()] as [string, unknown])), small = gzipSync(all, { level: 1 });
writeFileSync(`${file}.part`, small); renameSync(`${file}.part`, file); console.log(`${everything().size} shapes: ${(all.length / 1e6).toFixed(0)} MB, packed ${(small.length / 1e6).toFixed(0)} MB`);
