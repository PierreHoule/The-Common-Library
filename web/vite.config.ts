import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** Character maps, spare fonts and image decoders that PDF.js fetches by name when a file needs them. */
const pdfData = (): Plugin => ({
  name: "pdf-data", apply: "build",
  closeBundle() {
    const from = new URL("./node_modules/pdfjs-dist/", import.meta.url), to = new URL("./dist/pdf/", import.meta.url);
    for (const [folder, keep] of [["cmaps", /\.bcmap$|LICENSE/], ["standard_fonts", /./], ["iccs", /./], ["wasm", /_fallback\.js$|LICENSE_(PDFJS_)?(JBIG2|OPENJPEG)$/]] as const) {
      mkdirSync(new URL(folder, to), { recursive: true });
      for (const f of readdirSync(new URL(folder, from))) if (keep.test(f)) cpSync(new URL(`${folder}/${f}`, from), new URL(`${folder}/${f}`, to));
    }
  },
});

export default defineConfig({
  plugins: [pdfData()],
  worker: { format: "es", rollupOptions: { output: { entryFileNames: "assets/[name].js" } } },
  build: { target: "es2022", modulePreload: { polyfill: false }, chunkSizeWarningLimit: 1500, assetsInlineLimit: 0,
    // Fixed names: the service serves a fixed list of files, and nothing is cached.
    rollupOptions: { output: { entryFileNames: "assets/[name].js", chunkFileNames: "assets/[name].js", assetFileNames: "assets/[name][extname]" } } },
});
