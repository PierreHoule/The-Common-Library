// The flat reading view: the same volume as an ordinary page, with text that can be selected and links that can be reached with Tab.

import { Pdf } from "./pdf.ts";
import type { Text } from "./typeset.ts";
import { button, day, element, language, make, type Slip, type Volume } from "./volume.ts";

interface Leaf { box: HTMLElement; n: number; drawn: number; stop?: AbortController }

export class Flat {
  readonly root: HTMLElement; open = false;
  private leaves: Leaf[] = []; private near: IntersectionObserver | null = null; private zoom = 1; private pages: Text | Pdf | null = null;
  constructor(root: HTMLElement) { this.root = root; }

  show(v: Volume, pages: Text | Pdf, page: number, size: number, slip: Slip) {
    this.close();
    this.open = true; this.root.hidden = false; this.pages = pages; this.root.lang = language(v); this.root.dir = pages instanceof Pdf ? "ltr" : "auto"; this.root.classList.toggle("images", pages instanceof Pdf);
    if (pages instanceof Pdf) this.file(pages, page, slip);
    else {
      const head = make("header", {}, make("h1", { textContent: v.title }), make("p", { className: "from", textContent: `${v.site ?? new URL(v.url).hostname} · captured ${day(v.captured)}${v.edition ? ` · ${v.edition}` : ""}` }));
      const none = v.blocks.length ? [] : [make("p", { className: "none", textContent: v.note || "No readable text could be extracted from this page." })];
      this.root.append(make("article", { className: "typeset" }, head, ...none, ...v.blocks.map((b) => element(b, slip))));
      this.size(size);
      const at = pages.blockAt(page);
      if (at > 1) this.root.firstElementChild!.children[at]?.scrollIntoView();
    }
    this.root.focus({ preventScroll: true });
  }
  close() { this.near?.disconnect(); this.near = null; for (const l of this.leaves) l.stop?.abort(); this.leaves = []; this.root.replaceChildren(); this.root.hidden = true; this.root.scrollTop = 0; this.open = false; this.pages = null; }
  /** The page of the book that is at the top of the view. */
  get page() {
    const top = this.root.getBoundingClientRect().top + 40;
    if (this.pages instanceof Pdf) return (this.leaves.find((l) => l.box.getBoundingClientRect().bottom > top) ?? this.leaves[0]).n;
    const all = [...this.root.firstElementChild!.children], k = all.findIndex((e) => e.getBoundingClientRect().bottom > top);
    return (this.pages as Text).pageOf(Math.max(0, k));
  }
  go(page: number) { if (this.pages instanceof Pdf) this.leaves[page - 1]?.box.scrollIntoView(); else this.root.firstElementChild!.children[(this.pages as Text).blockAt(page)]?.scrollIntoView(); }
  /** Size of the letters in a text, in the same units as the pages of the book. */
  size(dots: number) { if (this.root.firstElementChild instanceof HTMLElement && !(this.pages instanceof Pdf)) this.root.firstElementChild.style.fontSize = `${dots / 36 * 1.18}rem`; }
  scale(by: number) {
    if (!(this.pages instanceof Pdf)) return;
    const page = this.page;
    this.zoom = Math.min(4, Math.max(0.4, this.zoom * by));
    for (const l of this.leaves) { l.box.style.width = `${this.wide(this.pages)}px`; l.stop?.abort(); l.drawn = 0; }
    this.go(page); this.near?.disconnect(); this.watch(this.pages);
  }

  private slip!: Slip;
  private wide(pdf: Pdf) { return Math.round(Math.min(this.root.clientWidth - 48, (this.root.clientHeight - 40) * pdf.ratio * 1.5) * this.zoom); }
  private file(pdf: Pdf, page: number, slip: Slip) {
    this.slip = slip; this.zoom = 1;
    this.leaves = Array.from({ length: pdf.count }, (_, k) => { const box = make("div", { className: "leaf" }); box.style.width = `${this.wide(pdf)}px`; box.style.aspectRatio = String(pdf.ratio); box.dataset.page = String(k + 1); box.setAttribute("aria-label", `Page ${k + 1}`); return { box, n: k + 1, drawn: 0 }; });
    this.root.append(...this.leaves.map((l) => l.box));
    this.watch(pdf);
    this.go(page);
  }
  /** Draw only the pages near the one being read, and let the others go. */
  private watch(pdf: Pdf) {
    this.near = new IntersectionObserver((seen) => {
      for (const e of seen) {
        const l = this.leaves[Number((e.target as HTMLElement).dataset.page) - 1];
        if (!l) continue;
        if (e.isIntersecting) void this.draw(pdf, l); else { l.stop?.abort(); l.drawn = 0; l.box.replaceChildren(); }
      }
    }, { root: this.root, rootMargin: "80% 0px" });
    for (const l of this.leaves) this.near.observe(l.box);
  }
  private async draw(pdf: Pdf, l: Leaf) {
    if (l.drawn === this.zoom) return;
    l.drawn = this.zoom;
    const stop = (l.stop = new AbortController());
    try {
      const page = await pdf.page(l.n), one = page.getViewport({ scale: 1 }), wide = this.wide(pdf), scale = wide / one.width, dots = Math.min(devicePixelRatio, 2);
      l.box.style.aspectRatio = String(one.width / one.height);
      const canvas = await pdf.draw(l.n, page.getViewport({ scale: Math.min(scale * dots, 5000 / Math.max(one.width, one.height)) }), stop.signal);
      if (stop.signal.aborted) return;
      const view = page.getViewport({ scale }), words = make("div", { className: "textLayer" });
      l.box.style.setProperty("--total-scale-factor", String(scale)); l.box.style.setProperty("--scale-round-x", "1px"); l.box.style.setProperty("--scale-round-y", "1px");
      l.box.replaceChildren(canvas, words);
      await new pdf.lib.TextLayer({ textContentSource: await page.getTextContent(), container: words, viewport: view }).render();
      await pdf.paintLinks(l.n);
      if (stop.signal.aborted) return;
      for (const k of pdf.links(l.n)) {
        const b = k.url ? this.slip(k.url, k.url) : button(`Page ${k.page}`, () => this.go(k.page!));
        b.classList.add("spot"); b.setAttribute("aria-label", k.url ? `Request ${k.url}` : `Go to page ${k.page}`); b.textContent = "";
        const [w, h] = [1, pdf.ratio / (one.width / one.height)];               // links are kept as fractions of a page of the book
        Object.assign(b.style, { left: `${k.x * 100 * w}%`, top: `${((k.y - (1 - 1 / h) / 2) * h) * 100}%`, width: `${k.w * 100}%`, height: `${k.h * h * 100}%` });
        l.box.append(b);
      }
    } catch (e) { if (!stop.signal.aborted && this.open) { console.error(e); l.box.replaceChildren(make("p", { textContent: `Page ${l.n} could not be drawn.` })); } }
  }
}
