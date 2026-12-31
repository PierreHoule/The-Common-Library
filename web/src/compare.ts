// Two captures of a page, or two volumes that say much the same, side by side in one text: what went, what came, what stayed.

import { plural } from "./panel.ts";
import { ask, button, day, make, type Volume } from "./volume.ts";

type Part = { same: number; last: string } | { pieces: [string, string][] };
const $ = (id: string) => document.getElementById(id)!;

export class Compare {
  open = false; private changed: () => void; private from: HTMLElement | null = null;
  constructor(changed: () => void) { this.changed = changed; }
  /** Other captures of the page that a volume holds. */
  static editions(id: number) { return ask<{ editions: Volume[] }>(`/api/volume/${id}/editions`).then((r) => r.editions); }
  async show(a: number, b: number) {
    const box = $("compare"), close = button("Close", () => this.hide()), body = make("div", { className: "typeset" }, make("p", { className: "none", textContent: "Comparing…" }));
    this.from = document.activeElement as HTMLElement | null;
    this.open = true; box.hidden = false; box.replaceChildren(make("p", { className: "tabs" }, make("strong", { textContent: "Side by side" }), close), body); close.focus({ preventScroll: true }); this.changed();
    try {
      const [r, x, y] = await Promise.all([ask<{ same: number; gone: number; come: number; parts: Part[]; short: boolean }>(`/api/volume/${a}/compare/${b}`), ask<Volume>(`/api/volume/${a}`), ask<Volume>(`/api/volume/${b}`)]), [old, late] = x.captured <= y.captured ? [x, y] : [y, x];
      const name = (v: Volume) => `${v.shelfmark}, ${v.edition ?? day(v.captured)}`;
      body.replaceChildren(make("header", {}, make("h1", { textContent: late.title, dir: "auto" }), make("p", { className: "from" }, make("del", { textContent: name(old) }), " · ", make("ins", { textContent: name(late) }))),
        make("p", { className: "none", textContent: !r.gone && !r.come ? "The two say the same, word for word." : `${plural(r.same, "paragraph")} the same. ${plural(r.gone, "paragraph")} changed or gone, ${r.come} changed or new.${r.short ? " Only the first part of them was compared." : ""}` }));
      for (const p of r.parts) body.append("same" in p ? make("p", { className: "skipped", textContent: p.same > 1 ? `… ${p.same} paragraphs the same …` : p.last.slice(0, 160) + (p.last.length > 160 ? "…" : ""), dir: "auto" }) : make("p", { className: "part", dir: "auto" }, ...p.pieces.map(([sign, words]) => sign === "-" ? make("del", { textContent: words }) : sign === "+" ? make("ins", { textContent: words }) : words)));
    } catch (e) { body.replaceChildren(make("p", { className: "none", textContent: (e as Error).message })); }
  }
  hide() { if (!this.open) return; this.open = false; $("compare").hidden = true; this.changed(); if (this.from?.isConnected) this.from.focus({ preventScroll: true }); }
}
