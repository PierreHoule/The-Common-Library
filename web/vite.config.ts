import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { defineConfig, type Plugin } from "vite";

/** Character maps, spare fonts and image decoders that PDF.js fetches by name when a file needs them. */
let out = fileURLToPath(new URL("./dist", import.meta.url));
const pdfData = (): Plugin => ({
  name: "pdf-data", apply: "build", configResolved(c) { out = resolve(c.root, c.build.outDir); },
  closeBundle() {
    const from = new URL("./node_modules/pdfjs-dist/", import.meta.url), to = pathToFileURL(`${out}/pdf/`);
    for (const [folder, keep] of [["cmaps", /\.bcmap$|LICENSE/], ["standard_fonts", /./], ["iccs", /./], ["wasm", /_fallback\.js$|LICENSE_(PDFJS_)?(JBIG2|OPENJPEG)$/]] as const) {
      mkdirSync(new URL(folder, to), { recursive: true });
      for (const f of readdirSync(new URL(folder, from))) if (keep.test(f)) cpSync(new URL(`${folder}/${f}`, from), new URL(`${folder}/${f}`, to));
    }
  },
});

/** Which version of the builders this is: everything that the finished shapes could depend on. */
const here = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const version = () => { const h = createHash("sha256"); for (const f of [...readdirSync(here("src")).filter((f) => f.endsWith(".ts")).sort().map((f) => `src/${f}`), "bake/shapes.ts", "package-lock.json"]) h.update(f).update(readFileSync(here(f))); return h.digest("hex").slice(0, 20); };
/** The finished shapes of house and garden, in a file beside the page. They are worked out only if something has changed, and kept in .cache. Without them the page works too: it builds everything itself. */
const shapes = (key: string): Plugin => ({
  name: "shapes", apply: "build",
  closeBundle() {
    const store = here("../.cache/shapes/"), file = `${store}${key}.gz`, to = `${out}/shapes.gz`;
    try {
      if (!existsSync(file)) { mkdirSync(store, { recursive: true }); execFileSync(process.execPath, [here("bake/shapes.ts"), key, file], { stdio: ["ignore", "ignore", "inherit"] }); for (const f of readdirSync(store)) if (f !== `${key}.gz`) rmSync(store + f); }
      try { linkSync(file, to); } catch { cpSync(file, to); }          // the same file under a second name, where the disk can do that
    } catch (e) { this.warn(`The finished shapes could not be stored, so the room will take longer to open. ${(e as Error).message}`); }
  },
});
const key = version();

export default defineConfig({
  plugins: [pdfData(), shapes(key)],
  define: { __SHAPES__: JSON.stringify(key) },
  worker: { format: "es", rollupOptions: { output: { entryFileNames: "assets/[name].js" } } },
  build: { target: "es2022", modulePreload: { polyfill: false }, chunkSizeWarningLimit: 1500, assetsInlineLimit: 0,
    // Fixed names: the service serves a fixed list of files, and nothing is cached.
    rollupOptions: { output: { entryFileNames: "assets/[name].js", chunkFileNames: "assets/[name].js", assetFileNames: "assets/[name][extname]" } } },
});
