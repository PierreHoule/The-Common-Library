// Acquisitions, one of the two services of the Sorting Hall, as a panel: what does the crawl have, what would it cost, a slip to sign, how far it has come, and the cart.

import { bar, count, day, facts, field, line, list, more, Panel, plural, radios, row, select, size, text, tick, time, type Hall } from "./panel.ts";
import { ask, button, make } from "./volume.ts";
import { share, type Order, type Status } from "./wire.ts";

type Kind = "site" | "list" | "query" | "random" | "update";
interface Wish { kind: Kind; site: string; subdomains: boolean; addresses: string[]; domain: string; held: number | null; contains: string; without: string; language: string | null; types: string; least: number; queries: boolean; order: string; cap: number; thorough: boolean; crawl: string | null }
interface Report { state: "reading" | "done" | "failed" | "cancelled" | "none"; error: string | null; read: number; of: number; total: number; bytes: number; crawl: string; about: boolean; share: number; verdict: "absent" | "barred" | "refused" | "empty" | "thin" | "good";
  captures: number; html: number; pdf: number; pdf_cut: number; html_cut: number; held: number; refused: number; statuses: [number, number][]; languages: [string, number][]; sections: [string, number][]; hosts: [string, number][]; lost: string[] }
export interface Collection { id: number; name: string; prefix: string; rule: string | null; level: number; wild: number; held: number; shelved: number }
export interface Lists { collections: Collection[]; topics: string[]; formats: string[]; languages: Record<string, string> }
interface Crawls { current: string; held: { id: string; bytes: number }[]; known: { id: string; name?: string }[]; asked: number; newer: { id: string } | null; bytes: number; error: string | null }

const KINDS: [Kind, string][] = [["site", "A site"], ["list", "A list of addresses"], ["query", "A filtered search"], ["random", "Pages at random"], ["update", "Newer editions"]];
const STATES: Record<Order["state"], string> = { planned: "waits for your signature", queued: "in the queue", running: "under way", cataloguing: "being catalogued", done: "filled", stopped: "stopped", cancelled: "cancelled" };
const NEW = "new", percent = (v: number) => (v > 0 && v < 0.01 ? "under 1%" : `${Math.round(v * 100)}%`);

export class Office extends Panel {
  private lists: Lists | null = null; private kind: Kind = "site"; private wish: Wish | null = null; private report: Report | null = null; private quoted: Order | null = null; private seen = ""; private turn = 0; private newest: string | null = null; private opened = new Set<number>();

  constructor(hall: Hall) {
    super("office", "Sorting Hall: acquisitions", [["order", "New order"], ["slips", "Slips"], ["crawls", "Crawls"]], hall, ["counter", "Go to the Sorting Hall"]);
    hall.wire.on((s, before) => { this.count(s); if (this.open && this.view === "slips") this.slips(s, before); });
  }
  private get clerk() { return this.hall.lines().registrar; }
  private count(s: Status) { const n = (s.orders ?? []).filter((o) => o.state !== "done" && o.state !== "cancelled").length; this.note("slips", n ? `Slips (${n})` : "Slips"); }
  protected draw(view: string) {
    this.seen = "";
    if (view === "order") return this.order();
    if (view === "slips") { this.say(this.hall.wire.status?.orders?.length ? this.clerk.slips(this.hall.wire.status.orders.length) + "." : this.clerk.none()); this.body.replaceChildren(); if (this.hall.wire.status) this.slips(this.hall.wire.status, null); return void this.hall.wire.now(); }
    return this.crawls();
  }
  /** Start from a site that was named in conversation. */
  about(site: string) { this.kind = "site"; this.report = null; this.wish = { ...this.empty(), site }; this.quoted = null; this.show("order"); }

  // ---- What does the crawl have? ----

  private empty(): Wish { return { kind: this.kind, site: "", subdomains: false, addresses: [], domain: "", held: null, contains: "", without: "", language: null, types: "html", least: 0, queries: false, order: "random", cap: 100, thorough: false, crawl: null }; }
  private async order() {
    this.say(this.clerk.hello());
    if (!this.lists) { this.body.replaceChildren(line("One moment…", "quiet")); }
    if (!await this.attempt(this.body, async () => { this.lists = await ask<Lists>("/api/collections"); })) return;
    if (this.view !== "order") return;
    const w = this.wish ?? this.empty(), form = make("form", {}), found = make("div", { className: "found" }), own = make("div", {});
    const fields = () => {
      const k = this.kind;
      own.replaceChildren(...(k === "site" ? [field("Site, or part of one", text("site", { value: w.site, placeholder: "aeon.co, or aeon.co/essays", maxLength: 1000 })), tick("Its subdomains as well", "subdomains", w.subdomains)]
        : k === "list" ? [field("Addresses, one to a line", Object.assign(make("textarea", { rows: 6, name: "addresses", spellcheck: false, placeholder: "https://…" }), { value: w.addresses.join("\n") }))]
        : k === "query" ? [field("Sites whose name ends in", text("domain", { value: w.domain, placeholder: "qc.ca", maxLength: 253 }), "Leave it empty to search the whole crawl. You choose words, language and length once the index has been read.")]
        : k === "random" ? [field("How many", make("input", { type: "number", name: "cap", min: "1", max: 5000, value: w.cap })), line("Any page of the crawl may turn up. They go to the Cabinet, and nobody has looked at them first.", "quiet")]
        : [field("Newer captures of", select("held", [["", "every collection"], ...this.lists!.collections.filter((c) => c.held).map((c) => [String(c.id), c.name] as const)], String(w.held ?? ""))), line("Books from an older crawl keep their place. The new editions stand beside them, and the two can be compared.", "quiet")]));
    };
    form.append(make("fieldset", { className: "kinds" }, make("legend", { textContent: "What to order" }), ...radios("kind", KINDS, this.kind)), own, row(make("button", { textContent: "What does the crawl have?" })));
    fields();
    form.addEventListener("change", (e) => { const f = e.target as HTMLInputElement; if (f.name !== "kind") return; Object.assign(w, this.subject(form, w)); this.kind = f.value as Kind; fields(); found.replaceChildren(); this.report = null; });
    form.addEventListener("submit", (e) => { e.preventDefault(); this.wish = this.subject(form, this.empty()); void this.reach(found); });
    this.body.replaceChildren(form, found);
    if (this.report && this.wish) this.found(found, this.report);
    else if (this.wish?.site) void this.reach(found); else form.querySelector<HTMLElement>("input[type=text],textarea")?.focus({ preventScroll: true });
  }
  /** What the first form says. */
  private subject(form: HTMLFormElement, w: Wish): Wish {
    const d = new FormData(form), s = (k: string) => String(d.get(k) ?? "").trim();
    return { ...w, kind: this.kind, ...(d.has("site") && { site: s("site"), subdomains: d.has("subdomains") }), ...(d.has("addresses") && { addresses: s("addresses").split(/\r?\n/).map((l) => l.trim()).filter(Boolean) }), ...(d.has("domain") && { domain: s("domain") }), ...(d.has("cap") && { cap: Math.max(1, Math.min(5000, Math.round(Number(s("cap")) || 100))) }), ...(d.has("held") && { held: s("held") ? Number(s("held")) : null }) };
  }
  /** The map alone tells how much of the index has to be read. Reading it is a download, and waits for a button. */
  private async reach(box: HTMLElement) {
    const turn = ++this.turn, w = this.wish!;
    this.report = null; box.replaceChildren();
    await this.attempt(box, async () => {
      const r = await ask<{ blocks: number; total: number; bytes: number; least: number; most: number }>("/api/orders/reach", w);
      if (turn !== this.turn) return;
      this.say(this.clerk.reach());
      const known = w.kind === "site" || w.kind === "query" ? r.least ? `Between ${count(r.least)} and ${count(r.most)} captures fall in that part of the index. ` : `At most ${count(r.most)} captures fall in that part of the index, and perhaps none. ` : "";
      const slip = make("div", { className: "paper" }, line(known + (r.blocks < r.total ? `I would read ${count(r.blocks)} of its ${count(r.total)} blocks and estimate from them: ` : `To know more I would read ${plural(r.blocks, "block")} of it: `) + `a download of ${size(r.bytes)}, which is not kept beyond the cache.`));
      slip.append(row(button("Read the index", () => void this.attempt(slip, () => this.survey(box))), button("Never mind", () => { box.replaceChildren(); this.say(this.clerk.torn()); })));
      box.replaceChildren(slip); slip.scrollIntoView({ block: "nearest" });
    });
  }
  private async survey(box: HTMLElement) {
    const turn = ++this.turn;
    await ask("/api/orders/survey", this.wish);
    this.say(this.clerk.reading());
    const slip = make("div", { className: "paper" }), p = bar(0, "Reading the index"), said = line("");
    slip.append(p, said, row(button("Stop reading", () => { ++this.turn; box.replaceChildren(); this.say(this.clerk.torn()); void ask("/api/orders/survey", undefined, "DELETE").catch(() => {}); })));
    box.replaceChildren(slip);
    for (;;) {
      const r = await ask<Report>("/api/orders/survey");
      if (turn !== this.turn) return;
      if (r.state === "reading") { p.value = r.of ? r.read / r.of : 0; said.textContent = `${count(r.read)} of ${plural(r.of, "block")} read.`; await new Promise((f) => setTimeout(f, 350)); if (turn !== this.turn) return; continue; }
      if (r.state !== "done") throw new Error(r.error ?? "The reading was stopped.");
      this.report = r;
      return this.found(box, r);
    }
  }
  /** What was found, and what to choose from it. */
  private found(box: HTMLElement, r: Report) {
    const w = this.wish!, ab = r.about ? "about " : "", sites = w.kind === "query" || w.subdomains, names = this.lists!.languages;
    this.say(this.clerk[r.verdict]());
    const rows: [string, string][] = [["Crawl", r.crawl], ["Captures", ab + count(r.captures)]];
    if (r.html || r.pdf) rows.push(["Pages that can be read", ab + count(r.html) + (r.html_cut >= 0.005 ? `, ${percent(r.html_cut)} of them cut short` : "")], ["PDF files", r.pdf ? `${ab}${count(r.pdf)}, ${percent(r.pdf_cut)} of them cut short` : "none"]);
    if (r.held) rows.push(["Held already", count(r.held)]);
    if (r.refused >= 0.005) rows.push(["Refused by the site", percent(r.refused)]);
    if (r.languages.length) rows.push(["Languages", r.languages.slice(0, 5).map(([l, n]) => `${names[l] ?? (l === "?" ? "unknown" : l)} ${count(n)}`).join(", ")]);
    const card = make("div", { className: "paper" }, facts(rows));
    if (r.about) card.append(line(`Estimated from ${percent(r.share)} of that part of the index.`, "facts_"));
    if (r.sections.length && w.kind === "site") card.append(more("Its largest parts", list(r.sections.map(([s, n]) => `${s}  ${count(n)}`))));
    if (r.hosts.length > 1 && sites) card.append(more("The sites with most pages", list(r.hosts.map(([h, n]) => `${h}  ${count(n)}`))));
    if (r.statuses.length) card.append(more("What the crawler was told", list(r.statuses.map(([s, n]) => `HTTP ${s}  ${count(n)}`))));
    if (r.lost.length) card.append(more(`${r.lost.length === 1 ? "One address is" : `${count(r.lost.length)} addresses are`} not in this crawl`, list(r.lost)));
    if (r.about && !w.thorough && (w.kind === "site" || w.kind === "query")) card.append(row(button("Read more of it", () => { this.wish = { ...w, thorough: true }; void this.reach(box); })));
    box.replaceChildren(card);
    if (r.html || r.pdf) box.append(this.terms(box, w)); else card.append(row(button("Look at the live page instead", () => this.hall.order({ address: w.kind === "site" ? w.site : undefined }), { disabled: w.kind !== "site" })));
    card.scrollIntoView({ block: "nearest" });
  }

  // ---- Which of them, how many, and where they go ----

  private terms(box: HTMLElement, w: Wish) {
    const { collections, languages } = this.lists!, wild = w.kind === "random" || w.kind === "query", free = w.kind === "list" || w.kind === "update", form = make("form", { className: "terms" }), said = make("div", {});
    const homes = collections.filter((c) => !wild || c.wild), first = w.kind === "update" && w.held ? w.held : homes.find((c) => (wild ? c.prefix === "C" : c.prefix === "S"))?.id;
    const own = field("Its name", text("new", { maxLength: 60, value: w.kind === "site" ? w.site.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : "" })), home = select("collection", [...homes.map((c) => [String(c.id), `${c.name} (${c.prefix})`] as const), [NEW, "A new collection…"]], String(first ?? NEW));
    own.hidden = home.value !== NEW; home.addEventListener("change", () => { own.hidden = home.value !== NEW; });
    form.append(make("h3", { textContent: "Which of them" }));
    if (!free) form.append(
      make("div", { className: "pair" }, field("Language", select("language", [["", "any"], ...Object.entries(languages)], w.language ?? "")), field("Kind", select("types", [["html", "web pages"], ["pdf", "complete PDFs"], ["both", "both"]], w.types))),
      ...(w.kind === "random" ? [] : [field("Address contains any of", text("contains", { value: w.contains, placeholder: "essay article", maxLength: 300 })), field("Address contains none of", text("without", { value: w.without, placeholder: "tag login page", maxLength: 300 })),
        make("div", { className: "pair" }, field("At least, in KB", make("input", { type: "number", name: "least", min: "0", max: 100000, value: w.least }), "Compressed. Ten or more tends to leave out empty pages."), field("At most", make("input", { type: "number", name: "cap", min: "1", max: 5000, value: w.cap }), "Books in one order, up to 5,000.")),
        make("div", { className: "ticks" }, make("span", { className: "quiet", textContent: "If there are more:" }), ...radios("order", [["random", "choose at random"], ["longest", "take the longest"]], w.order)), tick("Include addresses with a question mark", "queries", w.queries)]));
    form.append(field("Shelve them in", home), own, row(make("button", { textContent: "Ask for a quote" })), said);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const d = new FormData(form), s = (k: string) => String(d.get(k) ?? "").trim();
      const wish: Wish = this.wish = { ...w, ...(!free && { language: s("language") || null, types: s("types") }), ...(d.has("least") && { contains: s("contains"), without: s("without"), least: Math.max(0, Number(s("least")) || 0), cap: Math.max(1, Math.min(5000, Math.round(Number(s("cap")) || 100))), order: s("order"), queries: d.has("queries") }) };
      void this.attempt(said, async () => {
        said.replaceChildren(line("Drawing up the quote…", "quiet"));
        try {
          // A quote that was drawn up here and never signed gives way to the next.
          const old = this.quoted; this.quoted = null; if (old) await ask(`/api/orders/${old.id}`, undefined, "DELETE").catch(() => {});
          const o = this.quoted = await ask<Order>("/api/orders", { wish, ...(home.value === NEW ? { new: s("new") } : { collection: Number(home.value) }) });
          if (home.value === NEW) { this.lists = await ask<Lists>("/api/collections"); const made = this.lists.collections.find((c) => c.name === o.collection); if (made) { home.prepend(make("option", { value: String(made.id), textContent: `${made.name} (${made.prefix})` })); home.value = String(made.id); own.hidden = true; } }
          this.say(this.clerk.quote());
          said.replaceChildren(this.slip(o, () => { this.quoted = null; said.replaceChildren(); })); said.scrollIntoView({ block: "nearest" });
          void this.hall.wire.now();
        } catch (x) { said.replaceChildren(); throw x; }
      });
    });
    return form;
  }

  /** The slip to sign: how many, how large, how long, by what rule. */
  private slip(o: Order, gone: () => void) {
    const e = o.estimate, form = make("form", { className: "paper quote" }), sign = make("button", { textContent: "Sign the order", disabled: !!o.refused });
    form.append(make("h3", { textContent: `Order ${o.id}: ${o.name}`, dir: "auto" }), line(o.rule ?? ""), facts([["Books", count(e.books)], ["To download", size(e.download)], ["On disk afterwards", size(e.disk)], ["Time", `about ${time(e.seconds)}`], ["Shelved in", `${o.collection} (${o.prefix})`]]));
    if (o.sample?.length) form.append(more(e.books > o.sample.length ? `The first ${o.sample.length} addresses` : "The addresses", list(o.sample)));
    if (o.refused) form.append(line(o.refused, "warning"));
    else {
      form.append(make("fieldset", {}, make("legend", { textContent: "Reading them for the catalogue" }), ...radios("device", [["gpu", "on the graphics card: quick, but the room may slow down"], ["cpu", "on the processor: the room stays smooth, and it takes longer"]], o.device ?? "gpu")), tick("Only when I have left the library", "away", o.away));
      if (o.large) form.append(tick(`Yes, download ${size(e.download)}`, "large"));
    }
    form.append(row(sign, button("Tear it up", () => void this.attempt(form, async () => { await ask(`/api/orders/${o.id}`, undefined, "DELETE"); this.say(this.clerk.torn()); gone(); void this.hall.wire.now(); }))));
    form.addEventListener("submit", (x) => {
      x.preventDefault();
      const d = new FormData(form), away = d.has("away");
      void this.attempt(form, async () => { await ask(`/api/orders/${o.id}/sign`, { device: String(d.get("device") ?? "gpu"), away, large: d.has("large") }); this.quoted = null; this.report = null; this.wish = null; this.hall.signed(); this.show("slips"); this.say(away ? this.clerk.waits() : this.clerk.signed()); });
    });
    return form;
  }

  // ---- Orders under way, and those that are over ----

  private slips(s: Status, before: Status | null) {
    const key = JSON.stringify([s.orders, s.cart, s.task?.job, s.task?.stage, s.task?.done, s.trouble, s.shut]);
    if (key === this.seen || this.body.querySelector("form.quote")) return;       // never take a slip away from under a pen
    this.seen = key;
    if (s.shut) return this.body.replaceChildren(line(s.shut, "warning"));
    if (before && s.cart > (before.cart ?? 0)) this.say(this.clerk.cart(s.cart));
    const had = document.activeElement instanceof HTMLButtonElement && this.body.contains(document.activeElement) ? document.activeElement.dataset.key : undefined, keyed = (b: HTMLButtonElement, k: string) => { b.dataset.key = k; return b; };
    const out: HTMLElement[] = [];
    if (s.trouble) out.push(line(s.trouble, "warning"));
    if (s.cart) { const box = make("div", { className: "paper" }, line(`${plural(s.cart, "volume")} on the cart, catalogued and ready.`)); box.append(row(keyed(button("Shelve them", () => void this.attempt(box, async () => { this.say(this.clerk.shelving()); await this.hall.shelve(); })), "shelve"), keyed(button("Look them over first", () => this.hall.show("workshop", "cart")), "look"))); out.push(box); }
    for (const o of s.orders) {
      const box = make("div", { className: "paper order" }), done = share(o), e = o.estimate, got = o.progress.done ?? 0, all = Object.values(o.progress).reduce((a, b) => a + b, 0);
      box.append(make("h3", { textContent: o.name, dir: "auto" }), line(`Order ${o.id} · ${STATES[o.state]}${o.state === "queued" && o.away ? ", until you leave the library" : ""} · ${o.collection ?? "no collection"} · ${day(o.updated)}`, "facts_"));
      const does: (HTMLElement | null)[] = [];
      if (["running", "cataloguing", "queued"].includes(o.state)) {
        const t = s.task?.job === o.id ? s.task : null, at = o.state === "cataloguing" && t?.total ? t.done / t.total : done;
        if (o.state !== "queued") box.append(bar(at, `Order ${o.id}`), line(o.state === "cataloguing" ? t?.total ? `Reading them for the catalogue: ${count(t.done)} of ${count(t.total)}.` : "Reading them for the catalogue." : `${count(all - (o.progress.pending ?? 0))} of ${count(all)} seen to, ${plural(got, "book")} so far.`));
        if (o.state !== "cataloguing") does.push(keyed(button("Stop it", () => void this.attempt(box, async () => { await ask(`/api/orders/${o.id}/cancel`, {}); this.say(this.clerk.cancelled()); await this.hall.wire.now(); })), "stop" + o.id));
      } else if (o.state === "planned") does.push(keyed(button("Read and sign", () => void this.attempt(box, async () => { const full = await ask<Order>(`/api/orders/${o.id}`); box.replaceWith(this.slip(full, () => { this.seen = ""; this.slips(this.hall.wire.status!, null); })); this.say(this.clerk.quote()); })), "sign" + o.id), this.tear(o, box, keyed));
      else {
        box.append(line(`${plural(got, "book")} of ${count(all)}${all > got ? `; ${count(all - got)} left out or not reached` : ""}. ${size(e.download)} estimated.`));
        if (o.error) box.append(line(o.error, "warning"));
        if (o.state !== "done" && (o.progress.pending ?? 0)) does.push(keyed(button("Go on with it", () => void this.attempt(box, async () => { const full = await ask<Order>(`/api/orders/${o.id}`); box.replaceWith(this.slip(full, () => { this.seen = ""; this.slips(this.hall.wire.status!, null); })); })), "go" + o.id));
        does.push(this.tear(o, box, keyed));
      }
      const extra = make("div", {}), open = async () => { this.opened.add(o.id); const full = await ask<Order>(`/api/orders/${o.id}`), notes = Object.entries(full.notes ?? {}).sort((a, b) => b[1] - a[1]); extra.replaceChildren(line(o.rule ?? ""), ...(notes.length ? [line("Left out, and why:"), list(notes.map(([k, v]) => `${count(v)}  ${k}`))] : [])); };
      const b = keyed(button("Particulars", () => { if (this.opened.delete(o.id)) extra.replaceChildren(); else void this.attempt(box, open); }), "more" + o.id);
      if (this.opened.has(o.id)) void open().catch(() => {});
      box.append(row(...does, b), extra); out.push(box);
    }
    if (!s.orders.length && !s.cart) out.push(line("Nothing has been ordered yet.", "quiet"));
    this.body.replaceChildren(...out);
    if (had) this.body.querySelector<HTMLElement>(`[data-key="${had}"]`)?.focus({ preventScroll: true });
  }
  private tear(o: Order, box: HTMLElement, keyed: (b: HTMLButtonElement, k: string) => HTMLButtonElement) {
    return keyed(button(o.state === "planned" ? "Tear it up" : "Clear this slip", () => void this.attempt(box, async () => { await ask(`/api/orders/${o.id}`, undefined, "DELETE"); if (o.state === "planned") this.say(this.clerk.torn()); await this.hall.wire.now(); }), { title: o.state === "planned" ? "" : "The books stay. Only the note of the order goes." }), "tear" + o.id);
  }

  // ---- Which crawl ----

  private async crawls() {
    this.body.replaceChildren(line("Asking which crawls there are…", "quiet"));
    let c: Crawls;
    try { c = await ask<Crawls>("/api/crawls"); } catch (e) { return this.body.replaceChildren(line((e as Error).message, "warning")); }
    if (this.view !== "crawls") return;
    this.newest = c.newer?.id ?? null;
    this.say(this.clerk.crawls(this.newest));
    const now = make("div", { className: "paper" }, facts([["Orders come from", c.current], ["Newest known", c.known.map((k) => k.id).sort().at(-1) ?? "unknown"], ["Last asked", c.asked ? day(c.asked) : "never"]]));
    if (c.error) now.append(line(c.error, "warning"));
    if (this.newest) now.append(line(`Its map has to be here before anything can be ordered from ${this.newest}: a download of about ${size(c.bytes)}.`), row(button(`Fetch the map of ${this.newest}`, () => void this.attempt(now, async () => { await ask("/api/crawls/use", { name: this.newest }); await this.hall.wire.now(); this.hall.show("upkeep", "work"); }))));
    now.append(row(button("Look for newer editions of what I hold", () => { this.kind = "update"; this.report = this.wish = null; this.show("order"); })));
    const held = c.held.map((h) => { const box = make("li", { className: "paper" }, line(`${h.id} · map of ${size(h.bytes)}${h.id === c.current ? " · in use" : ""}`)); if (h.id !== c.current) box.append(row(button("Order from this one", () => void this.attempt(box, async () => { await ask("/api/crawls/use", { name: h.id }); await this.crawls(); })), button("Discard its map", () => void this.attempt(box, async () => { await ask(`/api/crawls/${h.id}`, undefined, "DELETE"); await this.crawls(); })))); return box; });
    this.body.replaceChildren(now, make("h3", { textContent: "Maps on this computer" }), make("ul", { className: "plain" }, ...held), line("Volumes stay when a map is discarded. The map only tells where pages lie in the crawl.", "quiet"));
  }
}
