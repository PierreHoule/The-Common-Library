// The upkeep panel: how full the disk is, back-ups, rebuilding what can be rebuilt, and moving the library's data elsewhere.

import { bar, count, day, facts, field, line, Panel, plural, radios, row, size, text, time, type Hall } from "./panel.ts";
import { ask, button, make } from "./volume.ts";
import type { Status } from "./wire.ts";

interface Account { used: number; limit: number; warn_at: number; warning: string | boolean | null; data_dir: string; data_counted: boolean; cache: number; cache_limit: number; parts: Record<string, number>; programs: number; backups: { name: string; bytes: number; made: string | null; volumes: number | null; sound: boolean }[]; volumes: number; bin: number }
const PARTS: Record<string, string> = { catalogue: "Catalogue, with every text and its index", maps: "Maps of the crawl", models: "Models", cache: "Records kept for a while", pinned: "Files you pinned", backups: "Back-ups" };
const WORK: [string, string, string][] = [["words", "Rebuild the word index", "If a search misses what is plainly there."], ["meaning", "Read every volume again for its meaning", "If searches by meaning have gone astray. It is slow."], ["twins", "Look for doubles", "Volumes whose text is much the same. Cataloguing, in the Sorting Hall, shows the pairs."]];

export class Upkeep extends Panel {
  private seen = "";
  constructor(hall: Hall) {
    super("upkeep", "Upkeep of the library", [["disk", "Disk"], ["work", "Indexes"], ["backups", "Back-ups"], ["move", "Move the data"]], hall, ["gauge", "Go to the gauge"]);
    hall.wire.on((s, before) => { if (!this.open) return; this.task(s); if (before?.task && !s.task && !s.shut) void this.draw(this.view); });
  }
  protected async draw(view: string) {
    this.seen = "";
    let a: Account;
    try { a = await ask<Account>("/api/upkeep"); } catch (e) { this.body.replaceChildren(line((e as Error).message, "warning")); if (this.hall.wire.status) this.task(this.hall.wire.status); return; }
    if (view !== this.view) return;
    this.say(`${size(a.used)} of ${size(a.limit)} used${a.used >= a.warn_at ? ". That is past the point where I warn you" : ""}.`);
    const task = make("div", { className: "task" }), rest = view === "disk" ? this.disk(a) : view === "work" ? this.work() : view === "backups" ? this.backups(a) : this.move(a);
    this.body.replaceChildren(task, ...rest);
    if (this.hall.wire.status) this.task(this.hall.wire.status);
  }
  /** What is being done now, and how the last things ended. */
  private task(s: Status) {
    const box = this.body.querySelector<HTMLElement>(":scope > .task") ?? this.body.appendChild(make("div", { className: "task" })), key = JSON.stringify([s.task, s.shut, s.waiting, s.past]);
    if (key === this.seen) return;
    this.seen = key;
    const out: HTMLElement[] = [], t = s.task;
    if (s.shut) out.push(line(s.shut, "warning"));
    if (t) { const paper = make("div", { className: "paper" }, line(`${t.stage ?? t.said}${t.total ? `: ${t.total > 1e6 ? `${size(t.done)} of ${size(t.total)}` : `${count(t.done)} of ${count(t.total)}`}` : "…"}`), bar(t.total ? t.done / t.total : 0, t.said)); if (!t.job) paper.append(row(button("Stop it", () => void this.attempt(paper, async () => { await ask("/api/upkeep", undefined, "DELETE"); await this.hall.wire.now(); })))); out.push(paper); }
    for (const w of s.waiting ?? []) out.push(line(`Next: ${w.toLowerCase()}.`, "quiet"));
    for (const p of (s.past ?? []).slice(0, 3)) out.push(line(`${day(p.at)}  ${p.said}${p.error ? `: ${p.error}` : ""}`, p.error ? "warning" : "quiet"));
    box.replaceChildren(...out);
  }
  private start(box: HTMLElement, what: object) { return this.attempt(box, async () => { await ask("/api/upkeep", what); await this.hall.wire.now(); }); }

  private disk(a: Account) {
    const all = Object.entries(a.parts).filter(([, n]) => n > 0).map(([k, n]) => [PARTS[k] ?? k, size(n)] as const), paper = make("div", { className: "paper" }, bar(a.used / a.limit, "Disk used"), facts([...all, ["Programs and libraries", size(a.programs)], ["Together", `${size(a.used)}, of ${size(a.limit)} allowed`]]));
    if (!a.data_counted) paper.append(line("The data lies outside the project folder, and does not count towards its limit.", "facts_"));
    paper.append(line(`${plural(a.volumes, "volume")} held${a.bin ? `, and ${count(a.bin)} in the bin, which take up space until it is emptied` : ""}.`, "facts_"));
    paper.append(row(button(`Clear the records kept for a while (${size(a.cache)})`, () => void this.attempt(paper, async () => { await ask("/api/upkeep/cache", undefined, "DELETE"); await this.draw("disk"); }), { disabled: !a.cache }), a.bin ? button("Look into the bin", () => this.hall.show("workshop", "bin")) : null));
    return [paper, line(`Books keep their text without these records. They are fetched again when a file is wanted, and never take more than ${size(a.cache_limit)}.`, "quiet")];
  }
  private work() {
    return WORK.map(([kind, name, why]) => {
      const box = make("form", { className: "paper" }, make("h3", { textContent: name }), line(why));
      if (kind === "meaning") box.append(make("fieldset", {}, ...radios("device", [["gpu", "on the graphics card: quick, but the room may slow down"], ["cpu", "on the processor: the room stays smooth, and it takes longer"]], "gpu")));
      box.append(row(make("button", { textContent: "Begin" })));
      box.addEventListener("submit", (e) => { e.preventDefault(); void this.start(box, { kind, device: String(new FormData(box).get("device") ?? "gpu") }); });
      return box;
    });
  }
  private backups(a: Account) {
    const first = make("div", { className: "paper" }, line("A back-up holds the whole catalogue: every text, your corrections, collections, bookmarks and notes. It is kept with the library's data; copy it elsewhere if you want it safe from a broken disk."));
    first.append(row(button("Make a back-up", () => void this.start(first, { kind: "backup" }))));
    const items = a.backups.map((b) => {
      const box = make("li", { className: "paper" }, line(b.sound ? `${day(b.made!)} · ${plural(b.volumes!, "volume")} · ${size(b.bytes)}` : `${b.name} cannot be read`, b.sound ? "" : "warning"), line(b.name, "facts_")), slot = make("div", {});
      const sure = (says: string, label: string, act: () => Promise<unknown>) => { const paper = make("div", {}, line(says, "warning")); paper.append(row(button(label, () => void this.attempt(paper, act)), button("Leave it", () => slot.replaceChildren()))); slot.replaceChildren(paper); paper.querySelector("button")!.focus({ preventScroll: true }); };
      box.append(row(b.sound ? button("Go back to it…", () => sure("The catalogue becomes what it was then. What it is now is kept as a back-up first. The library closes for a moment.", "Restore this back-up", async () => { await ask("/api/upkeep", { kind: "restore", name: b.name }); await this.hall.wire.now(); })) : null,
        button("Delete it…", () => sure("This back-up will be gone for good.", "Delete this back-up", async () => { await ask(`/api/upkeep/backup/${b.name}`, undefined, "DELETE"); await this.draw("backups"); }))), slot);
      return box;
    });
    return [first, make("h3", { textContent: "Back-ups" }), items.length ? make("ul", { className: "plain" }, ...items) : line("None yet.", "quiet")];
  }
  private move(a: Account) {
    const form = make("form", { className: "paper" }, line("Everything but the programs can live elsewhere, on another drive for example. It is copied and checked first, and only then removed here."), facts([["It is now in", a.data_dir]]), field("Folder to move it to", text("place", { placeholder: "E:\\Common Library", maxLength: 500 }), "An empty folder, or one that does not exist yet. Folders that are kept in step with a cloud are refused, because that can spoil the catalogue. No drive is ever formatted or repaired."), row(make("button", { textContent: "Look at that folder" }))), slot = make("div", {});
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = String(new FormData(form).get("place")).trim();
      void this.attempt(slot, async () => {
        const p = await ask<{ from: string; to: string; bytes: number }>("/api/upkeep/place", { name }), paper = make("div", { className: "paper" }, make("h3", { textContent: "Move the library's data" }), facts([["From", p.from], ["To", p.to], ["Size", size(p.bytes)], ["Time", `about ${time(p.bytes / 60e6 + 5)} on a common disk`]]), line("The library closes until it is done."));
        paper.append(row(button("Move it", () => void this.start(paper, { kind: "move", name })), button("Leave it", () => slot.replaceChildren())));
        slot.replaceChildren(paper);
      });
    });
    return [form, slot];
  }
}
