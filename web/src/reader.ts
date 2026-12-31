// Reading. What is asked for comes up in the lift, is laid on the lectern and opens by itself; afterwards it goes back.
// One thing is done at a time, and whatever was asked for last wins.

import { Vector3 } from "three";
import { dress, thickness, type Placed } from "./books.ts";
import { Flat } from "./flat.ts";
import type { Lectern } from "./lectern.ts";
import type { Binding } from "./tome.ts";
import { Pdf } from "./pdf.ts";
import { Text } from "./typeset.ts";
import { lean, seat } from "./visitor.ts";
import { Compare } from "./compare.ts";
import { ask, button, day, elsewhere, inParts, isPdf, make, particulars, Refusal, vetted, type Mark, type Slip, type Volume } from "./volume.ts";

export interface Order { id?: number; address?: string; /** Which capture of it, where any would not do. */ captured?: string; truncated?: boolean; mode?: "text" | "pages"; place?: number; /** Followed from the open book. */ follow?: boolean; back?: boolean;
  /** The librarian stands at the lectern with it. */ hand?: boolean; /** The visitor carries it. */ mine?: boolean; /** Only lay it down: the visitor is elsewhere. */ wait?: boolean; got?: Promise<Got> }
/** What came of asking: a volume, with the pages of its file if they are wanted, or the reason why not. */
export interface Got { v: Volume | null; pdf: Pdf | null; wrong: string; plain: string }
type Want = Order | "close" | "yield";
/** What reading needs of the room. */
export interface Surroundings { approach(): Promise<unknown>; shelved(id?: number): Placed | null; take(b: Placed, gone: boolean): void; settings: { text: number }; keep(): void; said(text: string): void; changed(): void;
  /** Something else is wanted than what the librarian may be bringing. False if they have that very book. */ asked(o: Order): boolean; /** The librarian lays down what they carry, or takes it back to its shelf. */ lay(): Promise<boolean>; /** The visitor lays down what they carry. */ given(): Promise<void>; unwanted(): void; /** Show two volumes as one text. */ compare(a: number, b: number): void }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const RATIO = 0.7, SMALL = 24, LARGE = 76;

export function binding(v: Pick<Volume, "title" | "site" | "url" | "captured" | "languages" | "characters">, b: Placed | null): Binding {
  const site = v.site ?? new URL(v.url).hostname, look = b ?? dress({ id: [...v.url].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7), room: "", level: 0, topic: "", format: "", site, language: v.languages ?? "", characters: 0, title: v.title, edition: null, captured: v.captured });
  const height = b ? b.h : (look as ReturnType<typeof dress>).height;
  return { title: v.title, site, colour: look.colour, hard: look.hard, foil: look.foil, wear: look.wear, seed: look.seed, height, width: b ? Math.max(b.d, height * 0.68) : height * 0.7, thick: b ? b.w : thickness(v.characters ?? 3000) };
}

export class Reader {
  volume: Volume | null = null; pages: Text | Pdf | null = null; mode: "text" | "pages" = "text"; flat = new Flat($("flat"));
  /** Leaning over an open book. */
  seated = false;
  /** A volume laid on the lectern, closed, for a visitor who had gone elsewhere. */
  laid: number | null = null;
  private lectern: Lectern; private room: Surroundings; private want: Want | null = null; private running: Promise<void> | null = null; private stop = new AbortController();
  private trail: { order: Order; title: string }[] = []; private order_: Order = {}; private marks: Mark[] = []; private hits: number[] = []; private hit = -1; private saving = 0; private panel = ""; private turning = false; private target = 0; private anchor = 0;

  constructor(lectern: Lectern, room: Surroundings) {
    this.lectern = lectern; this.room = room;
    const on = (id: string, press: () => void) => $(id).addEventListener("click", press);
    on("r-prev", () => this.turn(-1)); on("r-next", () => this.turn(1)); on("r-small", () => this.resize(-1)); on("r-large", () => this.resize(1));
    on("r-find", () => this.side("find")); on("r-mark", () => this.bookmark()); on("r-notes", () => this.side("notes")); on("r-about", () => this.side("about"));
    on("r-flat", () => this.toggleFlat()); on("r-form", () => this.toggleForm()); on("r-back", () => this.back()); on("r-close", () => this.close()); on("side-close", () => this.side(""));
    $("r-goto").addEventListener("submit", (e) => { e.preventDefault(); const n = parseInt($<HTMLInputElement>("r-page").value); if (n > 0) this.go(n); this.bar(); });
  }

  // ---- Asking ----

  /** Bring a volume to the lectern. */
  order(o: Order) { return o.hand || this.room.asked(o) ? this.ask(o) : Promise.resolve(); }
  /** Put the volume back, or call off what was asked for. */
  close() { return this.ask("close"); }
  /** Empty the lectern for a visitor who takes the volume along: it does not go back to its shelf. */
  yield() { return this.ask("yield"); }
  /** What lies there now, open or closed, as an order that would bring it again. */
  get lying(): Order | null { return this.volume ? this.again() : this.laid !== null ? { id: this.laid } : null; }
  private ask(w: Want) { this.want = w; this.stop.abort(); return (this.running ??= this.serve().finally(() => { this.running = null; this.room.changed(); })); }
  private async serve() { while (this.want) { const w = this.want; this.want = null; try { if (w === "close") await this.leave(true); else if (w === "yield") await this.leave(true, true); else await this.bring(w); } catch (e) { console.error(e); this.slip("Something went wrong while bringing the volume."); } } }
  get busy() { return this.running !== null; }

  /** Get a volume from the service, and its file if its pages are to be shown. */
  async get(o: Order, signal?: AbortSignal): Promise<Got> {
    let v: Volume | null = null, pdf: Pdf | null = null, plain = "";
    try {
      v = await (o.id ? ask<Volume>(`/api/volume/${o.id}`, undefined, "GET", signal) : ask<Volume>("/api/volume", { address: o.address, accept_truncated: !!o.truncated, ...(o.captured && { captured: o.captured }) }, "POST", signal));
      if (v.state === "held" && (o.mode ?? (isPdf(v) && vetted(v) && !v.truncated ? "pages" : "text")) === "pages") {
        try { pdf = await this.file(v, signal); } catch (e) { if (!signal?.aborted) plain = `${e instanceof Refusal ? e.message : "The pages of this file could not be drawn."} Here is its text.`; }
      }
      if (v.blocks) v.blocks = inParts(v.blocks);
      return { v, pdf, wrong: "", plain };
    } catch (e) { return { v: null, pdf: null, wrong: e instanceof Refusal ? e.message : "The library could not answer.", plain }; }
  }
  private async bring(o: Order): Promise<void> {
    const { lectern, room } = this, stop = (this.stop = new AbortController()), here = this.laid !== null && this.laid === o.id, lift = !o.hand && !o.mine && !here;
    this.slip(null); if (lift) room.said(o.address ? "A slip has gone down to the stacks." : "The lift has gone down for it.");
    const way = this.seated || o.wait ? Promise.resolve() : room.approach(), down = lift ? lectern.sendDown(!!o.address) : null, { v, pdf, wrong, plain } = await (o.got ?? this.get(o, stop.signal));
    await down;
    if (stop.signal.aborted || v?.state !== "held") {
      if (!o.mine) pdf?.close(); if (o.hand) room.unwanted();             // what they carry they go on carrying
      if (this.want && this.want !== "close") return;                      // something else is wanted now; the lift stays down for it
      if (lift) await lectern.callUp(); await way; room.said("");
      if (!stop.signal.aborted) this.refuse(v, wrong, o);
      return;
    }
    if (this.volume) {
      if (o.back) this.trail.pop(); else if (o.follow) this.trail.push({ order: this.again(), title: this.volume.title }); else this.trail = [];
      await this.leave(false);
    } else { this.trail = []; if (this.laid !== null && !here) await this.leave(false); }
    const b = room.shelved(v.id);
    if (lift) { if (b) room.take(b, true); lectern.load(binding(v, b)); }
    const [text, laid] = await Promise.all([pdf ?? Text.set(v, RATIO, room.settings.text), lift ? lectern.deliver() : o.hand ? room.lay() : o.mine ? way.then(() => room.given()) : null, way]);
    if (laid === false) { text.close(); return this.bring({ ...o, hand: false, wait: false, got: undefined }); }          // they have been called away, so the lift brings it
    if (o.wait) { text.close(); this.laid = v.id!; this.slip(`${v.shelfmark} is on the lectern.`, make("p", { className: "address", textContent: v.title, dir: "auto" }), button("Go and read it", () => this.order({ id: v.id }))); return; }
    this.laid = null;
    this.volume = v; this.order_ = { ...o, id: v.id };
    const known = await ask<{ last: { mode: string; place: number } | null; marks: Mark[] }>("/api/reading/about", this.at()).catch(() => ({ last: null, marks: [] }));
    this.marks = known.marks; this.mode = pdf ? "pages" : "text";
    const pages = this.dressed(text), page = pages.pageAt(o.place ?? (known.last?.mode === this.mode ? known.last.place : 0));
    this.target = page; this.anchor = pages.placeOf(page);
    room.said(""); this.seated = true; room.changed();
    await Promise.all([lean(true), lectern.open(pages, page)]);
    $("reader").hidden = false; this.bar(); this.log(0);
    if (!document.activeElement?.closest("input,textarea,#cards")) $("scene").focus({ preventScroll: true });
    if (plain) this.slip(plain); else if (v.truncated) this.slip("This volume is incomplete: the crawl cut the document short.", elsewhere(v.url));
  }
  private async file(v: Volume, signal?: AbortSignal) { const bytes = await ask<ArrayBuffer>("/api/file", v.id ? { volume: v.id } : { address: v.url }, "POST", signal); return Pdf.open(bytes, v); }
  private dressed<T extends Text | Pdf>(pages: T) { this.pages = pages; pages.marks = this.marks; this.hits = []; this.hit = -1; return pages; }
  /** An order that would bring back this volume, open at this place. */
  private again(): Order { return { ...(this.volume!.id ? { id: this.volume!.id } : { address: this.volume!.url, truncated: true, captured: this.volume!.captured }), mode: this.mode, place: this.place() }; }

  /** Say plainly why there is nothing to read, and where else to look. */
  refuse(v: Volume | null, wrong: string, o: Order) {
    if (!v) return this.slip(wrong);
    const asked = v.asked ?? o.address ?? "";
    if (v.state === "unsupported") this.slip(`This is in the crawl, but its format (${v.type || "unknown"}) cannot be read here.`, elsewhere(v.url));
    else if (v.state === "truncated_pdf") this.slip("This PDF was cut short by the crawl. It may be partly readable, or not at all.", button("Fetch what there is", () => this.order({ ...o, address: asked, truncated: true })), elsewhere(asked));
    else if (v.state === "redirect") this.slip("This address only forwarded to another:", button(v.target!, () => this.order({ ...o, address: v.target })), elsewhere(asked));
    else this.slip(`Not in this crawl (${v.crawl}).${v.statuses?.length ? ` The crawler tried it and received HTTP ${v.statuses.join(", ")}.` : ""}`, make("p", { className: "address", textContent: asked }), elsewhere(asked));
  }
  /** A paper slip on the desk. */
  slip(text: string | null, ...more: HTMLElement[]) {
    const slip = $("slip");
    slip.hidden = !text;
    if (text) { slip.replaceChildren(make("p", { textContent: text }), ...more, button("Close", () => { this.slip(null); this.room.changed(); $("scene").focus({ preventScroll: true }); }, { className: "quiet" })); }
  }

  private async leave(stand: boolean, along = false) {
    const b = this.room.shelved(this.volume?.id ?? this.laid ?? undefined);
    if (this.volume) this.log(0);
    this.laid = null;
    this.slip(null); this.side(""); this.flat.close(); this.seated = !stand && this.seated;
    if (stand) { $("reader").hidden = true; this.trail = []; }
    await Promise.all([stand ? lean(false) : null, this.lectern.putBack(along)]);
    if (b && !along) this.room.take(b, false);
    this.volume = null; this.pages = null; this.marks = [];
  }
  back() { const last = this.trail[this.trail.length - 1]; if (last) void this.order({ ...last.order, back: true }); }

  // ---- Pages ----

  /** The page being read: the first real one of the open pair. */
  get page() { return this.flat.open ? this.flat.page : Math.max(1, this.lectern.left); }
  /** The place being read. It stays put while its page is open, so that changing the size of the text many times does not drift. */
  private place() {
    const p = this.pages;
    if (!p) return 0;
    const at = p.pageAt(this.anchor);
    if (this.flat.open ? at !== this.page : (at & ~1) !== this.lectern.left) this.anchor = p.placeOf(this.page);
    return this.anchor;
  }
  async go(page: number) {
    if (!this.pages) return;
    this.target = Math.min(this.pages.count, Math.max(0, page));
    if (this.flat.open) { this.flat.go(Math.max(1, this.target)); return this.bar(); }
    if (this.turning) return;
    this.turning = true;
    try { while (this.seated && (this.target & ~1) !== this.lectern.left && this.lectern.state === "open") if (!await this.lectern.go(this.target)) break; } finally { this.turning = false; }
    this.bar(); this.log();
  }
  turn(way: number) { return this.flat.open ? this.go(this.flat.page + way) : this.go((this.turning ? this.target & ~1 : this.lectern.left) + way * 2); }

  async resize(way: number) {
    if (this.pages instanceof Pdf) { if (this.flat.open) this.flat.scale(way > 0 ? 1.2 : 1 / 1.2); else { seat.zoom = Math.min(3.5, Math.max(1, seat.zoom * (way > 0 ? 1.25 : 0.8))); this.sharpen(); } return; }
    const s = this.room.settings, size = Math.min(LARGE, Math.max(SMALL, Math.round(s.text * (way > 0 ? 1.12 : 1 / 1.12))));
    if (size === s.text || !this.volume || this.lectern.state !== "open") return;
    const v = this.volume, place = this.place();
    s.text = size; this.room.keep();
    const text = await Text.set(v, RATIO, size);
    if (this.volume !== v || s.text !== size || this.mode !== "text" || this.lectern.state !== "open") return text.close();
    this.lectern.exchange(this.dressed(text), text.pageAt(place));
    this.flat.size(size); this.bar();
  }
  private sharp = 0;
  /** Paint the pages finer when looking closely. */
  sharpen() { clearTimeout(this.sharp); this.sharp = window.setTimeout(() => { const h = seat.zoom > 1.35 ? 2700 : 1700; if (this.lectern.height !== h && this.lectern.state === "open") { this.lectern.height = h; this.lectern.refresh(); } }, 180); }

  toggleFlat() {
    if (!this.volume || !this.pages) return;
    if (this.flat.open) { const page = this.flat.page; this.flat.close(); void this.go(page); document.getElementById("scene")!.focus({ preventScroll: true }); }
    else { this.side(""); this.flat.show(this.volume, this.pages, this.page, this.room.settings.text, this.request); }
    this.bar(); this.room.changed();
  }
  /** Text or page images, for a PDF. */
  async toggleForm() {
    const v = this.volume;
    if (!v || !isPdf(v) || this.lectern.state !== "open") return;
    const flat = this.flat.open;
    if (this.mode === "text") {
      this.slip("The file is on its way.");
      let pdf: Pdf;
      try { pdf = await this.file(v); } catch (e) { if (this.volume === v) this.slip(e instanceof Refusal ? e.message : "The pages of this file could not be drawn.", elsewhere(v.url)); return; }
      if (this.volume !== v || this.lectern.state !== "open") return pdf.close();
      this.slip(v.truncated ? "This file is incomplete: the crawl cut it short. These pages could be recovered." : null);
      const page = this.pageNumber(); this.flat.close(); this.mode = "pages"; this.anchor = pdf.pageAt(page); await this.lectern.swap(this.dressed(pdf), this.anchor);
    } else { const page = this.page; this.flat.close(); this.mode = "text"; const text = this.dressed(await Text.set(v, RATIO, this.room.settings.text)); const at = text.pageOf(this.blockOf(page)); this.anchor = text.placeOf(at); await this.lectern.swap(text, at); }
    if (flat) this.flat.show(v, this.pages!, this.page, this.room.settings.text, this.request);
    this.bar(); this.log(0); this.room.changed();
  }
  /** The page of the file that the text being read came from, and the other way round. */
  private pageNumber() { const t = this.pages as Text, at = t.blockAt(this.page) - 1; let n = 1; this.volume!.blocks.forEach((b, k) => { if (b.kind === "page" && k <= at) n = b.number ?? n; }); return n; }
  private blockOf(page: number) { const k = this.volume!.blocks.findIndex((b) => b.kind === "page" && (b.number ?? 0) >= page); return k < 0 ? 0 : k + 1; }

  /** Links in a text are request slips. */
  private request: Slip = (label, url) => button(label, () => this.order({ address: url, follow: true }), { className: "slip", title: `Request ${url}` });

  // ---- Remembering ----

  private at(place = 0) { const v = this.volume!; return { url: v.url, captured: v.captured, volume: v.id ?? null, title: v.title.slice(0, 1000), mode: this.mode, place }; }
  private log(wait = 1500) { clearTimeout(this.saving); const save = () => { if (this.volume && this.pages) ask("/api/reading", this.at(this.place()), "PUT").catch(() => {}); }; if (wait) this.saving = window.setTimeout(save, wait); else save(); }
  /** Marks on the pages that are open. */
  private here() { const p = this.page, pages = this.pages!; return this.marks.filter((m) => { if (m.mode !== this.mode) return false; const n = pages.pageAt(m.place); return this.flat.open ? n === p : (n & ~1) === (this.lectern.left & ~1); }); }
  async bookmark(note = false) {
    if (!this.volume || !this.pages) return;
    const old = this.here().filter((m) => !m.note);
    try {
      if (old.length && !note) { for (const m of old) { await ask(`/api/marks/${m.id}`, undefined, "DELETE"); this.marks.splice(this.marks.indexOf(m), 1); } }
      else { const place = this.place(); this.marks.push(await ask<Mark>("/api/marks", { ...this.at(place), quote: this.pages.quote(place), note: "" })); this.marks.sort((a, b) => a.place - b.place); }
    } catch (e) { this.slip((e as Error).message); }
    this.lectern.refresh(); this.bar(); if (this.panel === "notes") this.side("notes", true);
  }

  // ---- What the page around the scene shows ----

  bar() {
    const { volume: v, pages } = this;
    if (!v || !pages) return;
    const n = this.page, last = pages.count, pair = !this.flat.open && this.lectern.left > 0 && n + 1 <= last;
    $<HTMLInputElement>("r-page").value = pair ? `${n}–${n + 1}` : String(n); $("r-count").textContent = `of ${last}`;
    $<HTMLButtonElement>("r-prev").disabled = this.flat.open ? n <= 1 : this.lectern.left === 0; $<HTMLButtonElement>("r-next").disabled = this.flat.open ? n >= last : this.lectern.left >= this.lectern.last;
    $("r-mark").setAttribute("aria-pressed", String(this.here().some((m) => !m.note)));
    $("r-form").hidden = !isPdf(v); $("r-form").textContent = this.mode === "text" ? "Show the pages" : "Show the text";
    $("r-form").title = this.mode === "text" && !vetted(v) ? "Nobody has looked at what is on these pages." : "";
    $("r-flat").setAttribute("aria-pressed", String(this.flat.open));
    const back = this.trail[this.trail.length - 1]; $("r-back").hidden = !back;
    if (back) $("r-back").title = `Back to ${back.title}`;
    for (const id of ["find", "notes", "about"]) $(`r-${id}`).setAttribute("aria-expanded", String(this.panel === id));
  }
  side(which: string, again = false) {
    if (this.panel === which && !again) which = "";
    if (this.panel === "find" && which !== "find" && this.hits.length) { this.hits = []; this.hit = -1; void this.pages?.find(""); this.lectern.refresh(); }
    this.panel = which; $("side").hidden = !which; seat.wantAside = which && !this.flat.open ? 1 : 0;
    const body = $("side-body"), v = this.volume, pages = this.pages;
    if (!which || !v || !pages) { this.bar(); return this.room.changed(); }
    $("side").setAttribute("aria-label", $("side-title").textContent = { find: "Find in this volume", notes: "Bookmarks and notes", about: "About this copy" }[which] ?? "");
    if (which === "find") {
      const words = make("input", { type: "search", autocomplete: "off", spellcheck: false }), said = make("p", { className: "quiet" }), form = make("form", {}, words, make("button", { textContent: "Find" }));
      words.setAttribute("aria-label", "Words to find"); said.setAttribute("role", "status");
      const step = (by: number) => { if (this.hits.length) void this.showHit((this.hit + by + this.hits.length) % this.hits.length, said); };
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (this.hits.length && words.value === words.dataset.last) return step(1);
        words.dataset.last = words.value; said.textContent = "Looking…";
        const hits = await pages.find(words.value);
        if (this.pages !== pages) return;
        this.hits = hits; this.hit = -1;
        if (!hits.length) { said.textContent = "Not in this volume."; return this.lectern.refresh(); }
        const from = this.page, first = hits.findIndex((p) => p >= from);
        void this.showHit(Math.max(0, first), said);
      });
      body.replaceChildren(form, said, make("p", { className: "row" }, button("Previous", () => step(-1)), button("Next", () => step(1))));
      words.focus();
    } else if (which === "notes") {
      const list = this.marks.map((m) => {
        const note = make("textarea", { value: m.note, rows: m.note ? 3 : 1, placeholder: "Write a note" });
        note.setAttribute("aria-label", "Note");
        note.addEventListener("change", async () => { try { await ask(`/api/marks/${m.id}`, { note: note.value }, "PUT"); m.note = note.value; this.lectern.refresh(); this.bar(); } catch (e) { this.slip((e as Error).message); } });
        const here = m.mode === this.mode, where = here ? `Page ${pages.pageAt(m.place)}` : m.mode === "pages" ? `Page ${m.place} of the file` : "In the text";
        return make("li", {}, button(where, () => { if (here) void this.go(pages.pageAt(m.place)); }, { className: "slip", disabled: !here }), make("p", { className: "quiet", textContent: m.quote.slice(0, 110) }), note,
          button("Remove", async () => { try { await ask(`/api/marks/${m.id}`, undefined, "DELETE"); this.marks.splice(this.marks.indexOf(m), 1); this.lectern.refresh(); this.side("notes", true); } catch (e) { this.slip((e as Error).message); } }, { className: "quiet" }));
      });
      body.replaceChildren(make("p", {}, button("Add a note here", async () => { await this.bookmark(true); [...body.querySelectorAll("textarea")].find((t) => !t.value)?.focus(); })), list.length ? make("ul", {}, ...list) : make("p", { className: "quiet", textContent: "Nothing marked in this volume yet." }));
    } else {
      const { rows, warnings } = particulars(v), more: HTMLElement[] = [];
      if (isPdf(v) && v.id) {
        const pin = make("input", { type: "checkbox", checked: !!v.pinned }), said = make("span", { className: "quiet" });
        pin.addEventListener("change", async () => { pin.disabled = true; try { await ask(`/api/volume/${v.id}/pin`, { pinned: pin.checked }); v.pinned = Number(pin.checked); said.textContent = ""; } catch (e) { pin.checked = !pin.checked; said.textContent = (e as Error).message; } pin.disabled = false; });
        more.push(make("p", {}, make("label", {}, pin, " Keep the file")), make("p", { className: "quiet" }, "Files are otherwise cleared from the cache when it fills, and fetched again when needed. Kept files count towards the 12 GB limit. ", said));
      }
      body.replaceChildren(make("h3", { textContent: v.title, dir: "auto" }), make("dl", {}, ...rows.flatMap(([k, t]) => [make("dt", { textContent: k }), make("dd", { textContent: t })])), ...warnings.map((t) => make("p", { className: "warning", textContent: t })), elsewhere(v.url), ...more);
      // Other captures of the same page, from this crawl or another.
      if (v.id) void Compare.editions(v.id).then((all) => {
        const rest = all.filter((e) => e.id !== v.id);
        if (!rest.length || this.volume !== v || this.panel !== "about") return;
        body.append(make("h3", { textContent: "Other editions" }), make("ul", {}, ...rest.map((e) => make("li", {}, make("p", { textContent: `${e.shelfmark}, ${e.edition ?? `captured ${day(e.captured)}`}${e.crawl === v.crawl ? "" : `, ${e.crawl}`}` }), button("Read this one", () => void this.order({ id: e.id })), " ", button("Compare", () => this.room.compare(v.id!, e.id!))))));
      }).catch(() => {});
    }
    this.bar(); this.room.changed();
  }
  private async showHit(k: number, said: HTMLElement) {
    this.hit = k; this.pages!.show(k); said.textContent = `${k + 1} of ${this.hits.length}, page ${this.hits[k]}`;
    await this.go(this.hits[k]); this.lectern.refresh();
  }

  // ---- Hands off the keyboard and mouse: called by the room while reading ----

  /** True if the key was used. */
  key(e: KeyboardEvent): boolean {
    if (e.code === "Escape") {
      if (!$("slip").hidden) this.slip(null); else if (this.panel) this.side(""); else if (this.flat.open) this.toggleFlat(); else void this.close();
      this.room.changed(); return true;
    }
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyF") { if (this.flat.open) this.toggleFlat(); if (this.panel !== "find") this.side("find"); else $("side-body").querySelector("input")?.focus(); return true; }
    const on = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || on.closest("input,textarea,select") || (e.code === "Space" && on.closest("button,a"))) return false;
    const act: Record<string, () => void> = this.flat.open ? {} : { ArrowRight: () => this.turn(1), PageDown: () => this.turn(1), ArrowLeft: () => this.turn(-1), PageUp: () => this.turn(-1), Space: () => this.turn(e.shiftKey ? -1 : 1), Home: () => this.go(0), End: () => this.go(this.pages?.count ?? 1) };
    const by: Record<string, () => void> = { "+": () => this.resize(1), "=": () => this.resize(1), "-": () => this.resize(-1), b: () => this.bookmark(), n: () => this.side("notes"), f: () => this.side("find"), i: () => this.side("about"), v: () => this.toggleFlat() };
    const f = act[e.code] ?? by[e.key];
    f?.();
    return !!f;
  }
  /** What is under the pointer. */
  under(from: Vector3, dir: Vector3) {
    const at = this.lectern.touch(from, dir);
    if (!at || typeof at === "string" || !this.pages) return null;
    const link = this.pages.links(at.page).find((l) => at.u > l.x - 0.004 && at.u < l.x + l.w + 0.004 && at.v > l.y - 0.003 && at.v < l.y + l.h + 0.003);
    return { ...at, link };
  }
  click(from: Vector3, dir: Vector3) {
    const at = this.under(from, dir);
    if (!at) return;
    if (at.link?.url) void this.order({ address: at.link.url, follow: true });
    else if (at.link?.page) void this.go(at.link.page);
    else void this.turn(at.page & 1 ? 1 : -1);
  }
  wheel(amount: number, x: number, y: number) {
    const old = seat.zoom, b = this.lectern.bounds;
    seat.zoom = Math.min(3.5, Math.max(1, old * Math.exp(-amount * 0.0013)));
    const k = (1 / old - 1 / seat.zoom);                                    // towards the pointer
    this.pan(x * b.x * 1.6 * k, y * b.y * 1.1 * k); this.sharpen();
  }
  pan(x: number, y: number) { const b = this.lectern.bounds, k = Math.max(0, 1 - 1 / seat.zoom); seat.pan = { x: Math.max(-b.x * k * 1.1, Math.min(b.x * k * 1.1, seat.pan.x + x)), y: Math.max(-b.y * k * 1.15, Math.min(b.y * k * 1.15, seat.pan.y + y)) }; }
}
