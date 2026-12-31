// Cataloguing, the other service of the Sorting Hall, as a panel: find volumes, change what the catalogue says of them, make collections, settle doubles, and
// look into the bin. Every change goes by a slip, and everything but emptying the bin can be undone.

import type { Lists } from "./office.ts";
import { count, day, field, line, list, Panel, plural, row, select, text, tick, type Hall } from "./panel.ts";
import { ask, button, day as date, make, opinion, type Volume } from "./volume.ts";

type Place = "open" | "basement" | "bin" | "cart";
interface Asked { place: Place; collection: number | null; topic: string | null; format: string | null; site: string | null; language: string | null; words: string; doubtful: boolean; skip: number }
interface Slip { slip: string; count: number; said: string; final: boolean; marks: number; some: string[] }
interface Done { act: number | null; count: number; said: string }
const PLACES: [Place, string][] = [["open", "on the shelves"], ["cart", "on the cart"], ["basement", "in the Cellar"], ["bin", "in the bin"]];
const NOTHING: Asked = { place: "open", collection: null, topic: null, format: null, site: null, language: null, words: "", doubtful: false, skip: 0 };

export class Workshop extends Panel {
  private lists: Lists | null = null; private asked: Asked = { ...NOTHING }; private marked = new Set<number>(); private all = false; private turn = 0;

  constructor(hall: Hall) { super("workshop", "Sorting Hall: cataloguing", [["find", "Find"], ["collections", "Collections"], ["twins", "Doubles"], ["log", "Bin and log"]], hall, ["table", "Go to the Sorting Hall"]); }
  private get clerk() { return this.hall.lines().cataloguer; }
  /** `cart`, `basement` and `bin` open the list of what is there. */
  show(view = this.view) { if (["cart", "basement", "bin"].includes(view)) { this.asked = { ...NOTHING, place: view as Place }; view = "find"; } super.show(view); }
  protected async draw(view: string) {
    const turn = ++this.turn;
    this.body.replaceChildren(line("One moment…", "quiet"));
    try { this.lists = await ask<Lists>("/api/collections"); } catch (e) { return this.body.replaceChildren(line((e as Error).message, "warning")); }
    if (turn !== this.turn) return;
    return view === "find" ? this.find() : view === "collections" ? this.collections() : view === "twins" ? this.twins() : this.log();
  }

  // ---- Finding volumes and changing them ----

  private find() {
    const { collections, topics, formats, languages } = this.lists!, a = this.asked, form = make("form", {}), out = make("div", {});
    this.say(a.place === "basement" ? this.clerk.basement() : a.place === "bin" ? this.clerk.bin() : this.clerk.hello());
    const any = (what: string) => ["", `any ${what}`] as const, more = make("details", {}, make("summary", { textContent: "Narrow it down" }),
      make("div", { className: "pair" }, field("Collection", select("collection", [any("collection"), ...collections.map((c) => [String(c.id), `${c.name} (${c.prefix})`] as const)], String(a.collection ?? ""))), field("Topic", select("topic", [any("topic"), ["Unclassified", "Unclassified"], ...topics.map((t) => [t, t] as const)], a.topic ?? ""))),
      make("div", { className: "pair" }, field("Kind of text", select("format", [any("kind"), ...formats.map((t) => [t, t] as const)], a.format ?? "")), field("Language", select("language", [any("language"), ...Object.entries(languages)], a.language ?? ""))),
      field("Site", text("site", { value: a.site ?? "", placeholder: "aeon.co", maxLength: 253 })), tick("Only where the classifier was unsure of the topic", "doubtful", a.doubtful));
    more.open = !!(a.collection || a.topic || a.format || a.language || a.site || a.doubtful);
    const words = text("words", { type: "search", value: a.words, placeholder: "Words in them", maxLength: 300 }); words.setAttribute("aria-label", "Words in the volumes");
    const place = select("place", PLACES, a.place); place.setAttribute("aria-label", "Where to look");
    form.append(make("p", { className: "row" }, words, place, make("button", { textContent: "Find" })), more);
    const read = (skip = 0) => {
      const d = new FormData(form), s = (k: string) => String(d.get(k) ?? "").trim();
      this.asked = { place: s("place") as Place, collection: s("collection") ? Number(s("collection")) : null, topic: s("topic") || null, format: s("format") || null, site: s("site").toLowerCase().replace(/^https?:\/\//, "").split("/")[0] || null, language: s("language") || null, words: s("words"), doubtful: d.has("doubtful"), skip };
      void this.lay(out);
    };
    form.addEventListener("submit", (e) => { e.preventDefault(); read(); }); form.addEventListener("change", (e) => { if ((e.target as HTMLElement).tagName === "SELECT" || (e.target as HTMLInputElement).name === "doubtful") read(); });
    this.body.replaceChildren(form, out);
    void this.lay(out);
  }
  private async lay(out: HTMLElement) {
    const turn = ++this.turn, a = this.asked;
    this.marked.clear(); this.all = false;
    await this.attempt(out, async () => {
      const found = await ask<{ count: number; volumes: Volume[] }>("/api/workshop", a);
      if (turn !== this.turn) return;
      if (a.words || a.topic || a.site || a.collection || a.doubtful || a.format || a.language) this.say(this.clerk.found(found.count));
      const head = make("p", { className: "marks" }), tools = make("div", {}), rows = make("ul", { className: "plain volumes" }), slot = make("div", {});
      const some = () => (this.all ? found.count : this.marked.size), told = make("span", { className: "quiet" }), every = make("input", { type: "checkbox" });
      const settle = () => { const n = some(); told.textContent = n ? `${plural(n, "volume")} chosen` : `${plural(found.count, "volume")}${found.count > found.volumes.length ? `, ${count(a.skip + 1)} to ${count(a.skip + found.volumes.length)} shown` : ""}`; every.checked = this.all || (this.marked.size > 0 && this.marked.size === found.volumes.length); every.indeterminate = !every.checked && this.marked.size > 0; whole.hidden = this.all || found.count <= found.volumes.length || this.marked.size < found.volumes.length; tools.inert = !n; tools.classList.toggle("off", !n); rows.querySelectorAll("input").forEach((b) => { b.checked = this.all || this.marked.has(Number(b.value)); }); slot.replaceChildren(); };
      const whole = button(`Choose all ${count(found.count)}`, () => { this.all = true; settle(); });
      every.setAttribute("aria-label", "Choose every volume shown"); every.addEventListener("change", () => { this.all = false; this.marked = new Set(every.checked ? found.volumes.map((v) => v.id!) : []); settle(); });
      head.append(every, told, whole);
      for (const v of found.volumes) {
        const box = make("input", { type: "checkbox", value: String(v.id) }), b = this.hall.shelved(v.id);
        box.setAttribute("aria-label", v.title); box.addEventListener("change", () => { if (this.all) { this.all = false; this.marked = new Set(found.volumes.map((x) => x.id!)); } if (box.checked) this.marked.add(v.id!); else this.marked.delete(v.id!); settle(); });
        const about = [v.shelfmark ?? "", v.site ?? "", v.topic ? `${v.topic}, ${v.format} (${opinion(v)})` : "not classified yet", date(v.captured), a.place === "bin" ? v.merged ? "merged into another" : "withdrawn" : ""].filter(Boolean).join(" · ");
        rows.append(make("li", {}, box, make("div", {}, button(v.title, () => this.hall.order({ id: v.id }), { className: "slip", dir: "auto", title: "Read it at the lectern" }), line(about, "facts_"), ...(b ? [row(button("Take me there", () => this.hall.take(b)))] : []))));
      }
      tools.append(...this.tools(a, () => (this.all ? { asked: { ...a, skip: 0 } } : { volumes: [...this.marked] }), slot, out));
      out.replaceChildren(...(found.count ? [head, tools, slot, rows, row(a.skip ? button("Before these", () => { this.asked = { ...a, skip: Math.max(0, a.skip - 40) }; void this.lay(out); }) : null, a.skip + found.volumes.length < found.count ? button("After these", () => { this.asked = { ...a, skip: a.skip + 40 }; void this.lay(out); }) : null)] : [line(a.place === "cart" ? "The cart is empty." : a.place === "bin" ? "The bin is empty." : "Nothing here.", "quiet")]));
      if (found.count) settle();
    });
  }
  /** What can be done to the volumes chosen, which depends on where they are. */
  private tools(a: Asked, which: () => object, slot: HTMLElement, out: HTMLElement): HTMLElement[] {
    const { collections, topics, formats } = this.lists!, draw = (change: string, to: string | number | null = null) => () => void this.attempt(slot, () => this.slip(slot, { change, to, ...which() }, () => void this.lay(out)));
    if (a.place === "bin") return [row(button("Take them out of the bin", draw("restore")), button("Empty the bin…", () => void this.attempt(slot, () => this.slip(slot, { change: "empty" }, () => void this.lay(out)))))];
    const to = make("span", { className: "to" }), go = button("Write the slip", () => { const s = to.querySelector("select"); draw(what.value, s ? (what.value === "collection" ? Number(s.value) : s.value || null) : a.place === "basement" ? "open" : "basement")(); });
    const what = select("change", [["topic", "Correct the topic"], ["format", "Correct the kind of text"], ["collection", "Move to a collection"], ["place", a.place === "basement" ? "Bring up from the Cellar" : "Send to the Cellar"], ["withdraw", "Withdraw"]]);
    const set = () => { const asIs = ["", "as the classifier has it"] as const, s = what.value === "topic" ? select("to", [...topics.map((t) => [t, t] as const), asIs], topics[0]) : what.value === "format" ? select("to", [...formats.map((t) => [t, t] as const), asIs], formats[0]) : what.value === "collection" ? select("to", collections.map((c) => [String(c.id), `${c.name} (${c.prefix})`] as const)) : null; s?.setAttribute("aria-label", "To"); to.replaceChildren(...(s ? [" to ", s] : [])); };
    what.setAttribute("aria-label", "What to do"); what.addEventListener("change", set); set();
    return [make("p", { className: "row change" }, what, to, go)];
  }
  /** What would happen, to how many, and a place to sign. */
  private async slip(slot: HTMLElement, change: object, after: () => void) {
    const s = await ask<Slip>("/api/workshop/slip", change), paper = make("div", { className: "paper" });
    this.say(this.clerk.slip(s.final));
    paper.append(make("h3", { textContent: s.said }), list(s.some), ...(s.count > s.some.length ? [line(`and ${count(s.count - s.some.length)} more`, "facts_")] : []));
    if (s.marks && (s.final || /bin$/.test(s.said))) paper.append(line(`${count(s.marks)} of your bookmarks and notes ${s.marks === 1 ? "points" : "point"}` + (s.final ? " to them. They stay, but the pages will have to be fetched again." : " to them, and stay."), "facts_"));
    if (s.final) paper.append(line("The pages leave this computer. Only what is still in the crawl can be ordered again.", "warning"));
    paper.append(row(button(s.final ? "Remove them for good" : "Sign", () => void this.attempt(paper, async () => { this.did(slot, await ask<Done>(`/api/workshop/slip/${s.slip}`, {}), after); })), button("Leave it", () => { slot.replaceChildren(); this.say(this.clerk.left()); })));
    slot.replaceChildren(paper); paper.scrollIntoView({ block: "nearest" }); paper.querySelector("button")!.focus({ preventScroll: true });
  }
  /** It was done: say so, and offer to undo it. */
  private did(slot: HTMLElement, d: Done, after: () => void) {
    this.hall.stale(); after();
    this.say(d.act ? this.clerk.done() : d.count ? this.clerk.gone() : this.clerk.left());
    const paper = make("div", { className: "paper done" }, line(`${d.said}.`));
    if (d.act) paper.append(row(button("Undo", () => void this.attempt(paper, async () => { await ask(`/api/workshop/acts/${d.act}/undo`, {}); paper.remove(); this.hall.stale(); after(); this.say(this.clerk.undone()); }))));
    this.body.querySelector(":scope > .done")?.remove(); slot.replaceChildren(); this.body.prepend(paper);
  }

  // ---- Collections ----

  private collections() {
    this.say(this.clerk.collections());
    const again = () => void this.draw("collections"), items = this.lists!.collections.map((c) => {
      const box = make("li", { className: "paper" }, make("h3", { textContent: `${c.name} (${c.prefix})` }), line(`${plural(c.shelved, "volume")} ${c.level ? "in the gallery" : "on the ground floor"}${c.held > c.shelved ? `, ${count(c.held - c.shelved)} on the cart or in the Cellar` : ""}${c.wild ? " · pages nobody has looked at" : ""}`, "facts_"));
      for (const r of (c.rule ?? "").split("\n").filter(Boolean).slice(0, 12)) box.append(line(r, "rule"));
      const own = c.prefix !== "S" && c.prefix !== "C", does = [button("See its volumes", () => { this.asked = { ...NOTHING, collection: c.id }; this.show("find"); })];
      if (own) {
        does.push(button("Rename or move", () => {
          const form = make("form", {}, field("Name", text("name", { value: c.name, maxLength: 60 })), field("Shelved", select("level", [["0", "on the ground floor"], ["1", "in the gallery"]], String(c.level))), row(make("button", { textContent: "Keep it so" }), button("Leave it", () => form.remove())));
          form.addEventListener("submit", (e) => { e.preventDefault(); const d = new FormData(form); void this.attempt(form, async () => { await ask(`/api/collections/${c.id}`, { name: String(d.get("name")), level: Number(d.get("level")) }, "PUT"); this.hall.stale(); again(); }); });
          box.querySelector("form")?.remove(); box.append(form); form.querySelector("input")!.focus();
        }));
        if (!c.held) does.push(button("Dissolve", () => void this.attempt(box, async () => { await ask(`/api/collections/${c.id}`, undefined, "DELETE"); again(); })));
      }
      box.append(row(...does));
      return box;
    });
    const form = make("form", { className: "terms" }, make("h3", { textContent: "A new collection" }), field("Name", text("name", { maxLength: 60, placeholder: "Night reading" })), field("Shelved", select("level", [["0", "on the ground floor"], ["1", "in the gallery"]])), row(make("button", { textContent: "Make it" })));
    form.addEventListener("submit", (e) => { e.preventDefault(); const d = new FormData(form); void this.attempt(form, async () => { await ask("/api/collections", { name: String(d.get("name")).trim(), level: Number(d.get("level")) }); again(); }); });
    this.body.replaceChildren(make("ul", { className: "plain" }, ...items), form, line("Move volumes into it from “Find”, or choose it when you order.", "quiet"));
  }

  // ---- Volumes that say the same ----

  private async twins() {
    const t = await ask<{ count: number; pairs: { a: Volume; b: Volume; likeness: number }[] }>("/api/twins").catch((e) => { this.body.replaceChildren(line((e as Error).message, "warning")); return null; });
    if (!t || this.view !== "twins") return;
    this.say(this.clerk.twins(t.count));
    const again = () => void this.twins(), scan = row(button("Look for doubles now", () => void this.attempt(this.body, async () => { await ask("/api/upkeep", { kind: "twins" }); await this.hall.wire.now(); this.hall.show("upkeep", "work"); })));
    const pairs = t.pairs.map((p) => {
      const box = make("li", { className: "paper" }, line(`${Math.floor(p.likeness * 100)}% of the text is the same`, "facts_")), settle = (keep: number | null) => () => void this.attempt(box, async () => { const d = await ask<Done>("/api/twins", { a: p.a.id, b: p.b.id, keep }); if (keep) this.did(make("div", {}), d, again); else { this.say(this.clerk.left()); again(); } });
      for (const v of [p.a, p.b]) box.append(make("div", { className: "twin" }, button(v.title, () => this.hall.order({ id: v.id }), { className: "slip", dir: "auto" }), line(`${v.shelfmark} · ${v.url} · ${date(v.captured)} · ${count(v.characters ?? 0)} characters`, "facts_"), row(button("Keep this one", settle(v.id!)))));
      box.append(row(button("Keep both", settle(null)), button("Compare them", () => this.hall.compare(p.a.id!, p.b.id!))));
      return box;
    });
    this.body.querySelectorAll(":scope > :not(.done)").forEach((e) => e.remove());
    this.body.append(make("ul", { className: "plain" }, ...pairs), ...(t.count > pairs.length ? [line(`${count(t.count - pairs.length)} more after these.`, "quiet")] : []), scan, line("The one that you do not keep goes to the bin, and your bookmarks move to the other.", "quiet"));
  }

  // ---- The bin, and what was done ----

  private async log() {
    this.say(this.clerk.bin());
    try {
      const [{ acts }, bin] = await Promise.all([ask<{ acts: { id: number; made: string; said: string; undone: string | null; count: number }[] }>("/api/workshop/acts"), ask<{ count: number }>("/api/workshop", { ...NOTHING, place: "bin" })]);
      if (this.view !== "log") return;
      const paper = make("div", { className: "paper" }, line(bin.count ? `${plural(bin.count, "volume")} in the bin.` : "The bin is empty.")), slot = make("div", {});
      if (bin.count) paper.append(row(button("Look into it", () => this.show("bin")), button("Empty it…", () => void this.attempt(slot, () => this.slip(slot, { change: "empty" }, () => void this.log())))));
      const items = acts.map((a) => { const box = make("li", {}, line(a.said), line(`${day(a.made)}${a.undone ? " · undone" : ""}`, "facts_")); if (!a.undone) box.append(row(button("Undo", () => void this.attempt(box, async () => { await ask(`/api/workshop/acts/${a.id}/undo`, {}); this.hall.stale(); this.say(this.clerk.undone()); void this.log(); })))); return box; });
      this.body.querySelectorAll(":scope > :not(.done)").forEach((e) => e.remove());
      this.body.append(paper, slot, make("h3", { textContent: "What was changed" }), items.length ? make("ul", { className: "plain acts" }, ...items) : line("Nothing yet.", "quiet"));
    } catch (e) { this.body.replaceChildren(line((e as Error).message, "warning")); }
  }
}
