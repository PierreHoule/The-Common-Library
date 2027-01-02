// The threads that the page may start: two that read and draw PDF files, the painters of the villa, and whoever letters the spines and leads the windows. Nothing else: see the policy
// in service.py.

import readerFile from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import drawerFile from "pdfjs-dist/build/pdf.renderer.min.mjs?url";
import lettererFile from "./letterer.ts?worker&url";
import painterFile from "./painter.ts?worker&url";

type Factory = { createPolicy(name: string, rules: { createScriptURL(u: string): string }): { createScriptURL(u: string): string } };
const OURS = [readerFile, drawerFile, painterFile, lettererFile], rules = { createScriptURL(u: string) { if (!OURS.includes(u)) throw new TypeError("Not one of our threads"); return u; } };
const policy = (globalThis as { trustedTypes?: Factory }).trustedTypes?.createPolicy("workers", rules) ?? rules;
const start = (file: string) => new Worker(policy.createScriptURL(file), { type: "module" });
export const reading = () => start(readerFile), drawing = () => start(drawerFile), painting = () => start(painterFile), lettering_ = () => start(lettererFile);
