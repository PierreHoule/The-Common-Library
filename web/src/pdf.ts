// PDF pages, drawn by PDF.js. It works in two threads of its own, one to read the file and one to draw, so the room
// never waits. Scripts, forms, attachments and requests to the outside are off, and links come back as request slips.

import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { drawing, reading } from "./threads.ts";
import type { Link, Pages } from "./lectern.ts";
import { bookplate, ribbon, sheet, TALL } from "./typeset.ts";
import { fold, type Mark, type Volume } from "./volume.ts";

/** Two opposite corners of a box in the file, as dots on the page. */
function corners(view: { convertToViewportPoint(x: number, y: number): unknown }, r: number[]) { return [...view.convertToViewportPoint(r[0], r[1]) as number[], ...view.convertToViewportPoint(r[2], r[3]) as number[]]; }

interface Hit { page: number; item: number; from: number; to: number }
interface Words { text: string; folded: string; items: { at: number; long: number; box: number[] }[] }

export class Pdf implements Pages {
  count = 1; ratio = 0.7; paper: [number, number, number] = [0.9, 0.87, 0.81];
  marks: Mark[] = [];
  private doc!: PDFDocumentProxy; private threads: Worker[] = []; private end = async () => {};
  private found = new Map<number, Link[]>(); private words = new Map<number, Words>(); private hits: Hit[] = []; private hit = -1;
  private v: Volume; lib!: typeof import("pdfjs-dist");
  private constructor(v: Volume) { this.v = v; }

  static async open(file: ArrayBuffer, v: Volume) {
    const pdf = new Pdf(v), lib = (pdf.lib = await import("pdfjs-dist"));
    // Fresh threads for each file. If they were shared, one bad file could leave the drawing to the page's own thread.
    pdf.threads = [reading(), drawing()];
    lib.GlobalWorkerOptions.workerPort = pdf.threads[0]; lib.GlobalWorkerOptions.rendererPorts = [pdf.threads[1]];
    const task = lib.getDocument({ data: new Uint8Array(file), useWasm: false, wasmUrl: "/pdf/wasm/", cMapUrl: "/pdf/cmaps/", standardFontDataUrl: "/pdf/standard_fonts/", iccUrl: "/pdf/iccs/",
      enableXfa: false, disableAutoFetch: true, disableRange: true, disableStream: true, maxImageSize: 60e6, verbosity: lib.VerbosityLevel.ERRORS });
    pdf.end = async () => { await task.destroy().catch(() => {}); for (const t of pdf.threads) t.terminate(); };
    try {
      pdf.doc = await task.promise;
      const first = (await pdf.doc.getPage(1)).getViewport({ scale: 1 });
      pdf.count = pdf.doc.numPages; pdf.ratio = Math.min(2.2, Math.max(0.4, first.width / first.height));
      return pdf;
    } catch (e) { await pdf.end(); throw e; }
  }
  close() { void this.end(); }

  page(n: number) { return this.doc.getPage(n); }
  /** Where a page of its own shape goes on a page of the book. */
  private fit(page: PDFPageProxy, w: number, h: number) {
    const one = page.getViewport({ scale: 1 }), scale = Math.min(w / one.width, h / one.height);
    return { view: page.getViewport({ scale }), x: Math.round((w - one.width * scale) / 2), y: Math.round((h - one.height * scale) / 2) };
  }
  async draw(n: number, view: ReturnType<PDFPageProxy["getViewport"]>, cancel?: AbortSignal) {
    const page = await this.doc.getPage(n), canvas = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(view.width)), height: Math.max(1, Math.round(view.height)) });
    const task = page.render({ canvas, viewport: view, annotationMode: this.lib.AnnotationMode.DISABLE });
    cancel?.addEventListener("abort", () => task.cancel());
    await task.promise;
    return canvas;
  }
  async paint(n: number, w: number, h: number) {
    if (n === 0) return bookplate(this.v, w, h);
    const c = sheet(w, h), page = await this.doc.getPage(n), { view, x, y } = this.fit(page, w, h), [picture] = await Promise.all([this.draw(n, view), this.connect(n, page, w, h)]);
    c.drawImage(picture, x, y);
    c.globalCompositeOperation = "multiply";
    for (const [k, hit] of this.hits.entries()) if (hit.page === n) {
      const { box, long } = this.words.get(n)!.items[hit.item], [a, b, wide, tall] = box, k0 = (hit.from / long) * wide, k1 = (Math.min(long, hit.to) / long) * wide, [x0, y0, x1, y1] = corners(view, [a + k0, b - tall * 0.2, a + k1, b + tall * 0.95]);
      c.fillStyle = k === this.hit ? "#f0b64a" : "#f3dfa8"; c.fillRect(x + Math.min(x0, x1), y + Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    }
    c.globalCompositeOperation = "source-over";
    const mine = this.marks.filter((m) => m.mode === "pages" && m.place === n);
    if (mine.length) { c.save(); c.scale(h / TALL, h / TALL); ribbon(c, TALL * this.ratio, n % 2 === 1, mine.some((m) => m.note)); c.restore(); }
    return c.canvas;
  }
  /** Find the links of a page without painting it. */
  async paintLinks(n: number) { if (!this.found.has(n)) await this.connect(n, await this.doc.getPage(n), Math.round(TALL * this.ratio), TALL); }
  /** Links to other pages of the web, or of this file. Everything else that a PDF can ask for is left out. */
  private async connect(n: number, page: PDFPageProxy, w: number, h: number) {
    const { view, x, y } = this.fit(page, w, h), out: Link[] = [];
    for (const a of await page.getAnnotations().catch(() => [])) {
      if (a.subtype !== "Link") continue;
      const [x0, y0, x1, y1] = corners(view, a.rect), at = { x: (x + Math.min(x0, x1)) / w, y: (y + Math.min(y0, y1)) / h, w: Math.abs(x1 - x0) / w, h: Math.abs(y1 - y0) / h };
      if (/^https?:\/\//i.test(a.url ?? "")) out.push({ ...at, url: a.url });
      else if (a.dest) { const to = await this.target(a.dest); if (to) out.push({ ...at, page: to }); }
    }
    this.found.set(n, out);
  }
  private async target(dest: unknown) {
    try { const to = typeof dest === "string" ? await this.doc.getDestination(dest) : dest as unknown[]; return to?.[0] && typeof to[0] === "object" ? await this.doc.getPageIndex(to[0] as never) + 1 : null; } catch { return null; }
  }
  links(n: number) { return this.found.get(n) ?? []; }

  private async read(n: number) {
    let w = this.words.get(n);
    if (!w) {
      const content = await (await this.doc.getPage(n)).getTextContent().catch(() => null), items: Words["items"] = [];
      let text = "";
      for (const i of content?.items ?? []) if ("str" in i) { items.push({ at: text.length, long: i.str.length || 1, box: [i.transform[4], i.transform[5], i.width, i.height || Math.abs(i.transform[3])] }); text += i.str + (i.hasEOL ? " " : ""); }
      this.words.set(n, (w = { text, folded: fold(text), items }));
    }
    return w;
  }
  async find(words: string) {
    const want = fold(words.trim()).replace(/\s+/g, " ");
    this.hits = []; this.hit = -1;
    if (want.length < 2) return [];
    const hits: Hit[] = [];
    for (let n = 1; n <= this.count && hits.length < 2000; n++) {
      const { folded, items } = await this.read(n);
      for (let k = folded.indexOf(want); k >= 0; k = folded.indexOf(want, k + want.length)) { let item = items.length - 1; while (item > 0 && items[item].at > k) item--; hits.push({ page: n, item, from: k - items[item].at, to: k - items[item].at + want.length }); }
    }
    this.hits = hits;
    return hits.map((x) => x.page);
  }
  show(hit: number) { this.hit = hit; }
  pageAt(place: number) { return Math.min(this.count, Math.max(1, place)); }
  placeOf(page: number) { return Math.max(1, page); }
  quote(place: number) { return this.words.get(place)?.text.slice(0, 160).trim() ?? ""; }
}
