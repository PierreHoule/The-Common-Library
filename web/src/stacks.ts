// The panel of the Closed Stacks: find the place of any address in the crawl, choose a floor for the lift, and what the building is.

import type { Plan } from "./below.ts";
import { site } from "./below.ts";
import { any, domains, reach, written, type Where } from "./deep.ts";
import { bar, count, facts, field, line, more, Panel, plural, row, size, text, type Hall } from "./panel.ts";
import { ask, button, make } from "./volume.ts";

/** What the service found: a place for any address, whether or not the crawl has it. */
export interface Found { held: boolean; floor: number; aisle: number; row: number; place: string; copies: number; restricted: boolean }
/** What the panel needs of the building. */
export interface Deep { /** Have the building made, which takes a few seconds the first time. */ ready(): Promise<unknown>; take(w: Where, says?: string): Promise<unknown>; floor(n: number): Promise<unknown>; /** On foot, once the lift is there. */ walk(w: Where, says?: string): Promise<unknown>; up(): Promise<unknown>; /** Where the visitor is, if they are down there. */ where(): { floor: number; aisle: number | null; row: number | null } | null; /** Open the exact capture that stands at a place. */ read(w: Where): Promise<unknown> }

export class Stacks extends Panel {
  private plan: Plan | null = null; private deep: Deep; private sought = ""; private watching = 0;
  constructor(hall: Hall, deep: Deep) {
    super("stacks", "The Closed Stacks", [["find", "Find a place"], ["floors", "The lift"], ["about", "About the stacks"]], hall, ["grille", "Go to the lift"]);
    this.deep = deep;
    hall.wire.on((s, before) => { if (this.open && before?.task && !s.task && !s.shut) void this.draw(this.view); });
  }
  show(view = this.view) { super.show(view); void this.deep.ready().catch(() => {}); }
  protected closed() { clearInterval(this.watching); }
  protected async draw(view: string) {
    clearInterval(this.watching);
    try { this.plan = this.plan?.ready ? await this.plan : await ask<Plan>("/api/stacks"); } catch (e) { this.body.replaceChildren(line((e as Error).message, "warning")); return; }
    if (view !== this.view) return;
    if (!this.plan.ready) return this.unready(this.plan);
    const here = this.deep.where();
    this.say(here ? `You are on floor ${here.floor + 1}${here.aisle === null ? ", by the shaft" : `, in aisle ${here.aisle + 1}${here.row === null ? "" : `, near volume ${count(here.row + 1)}`}`}.` : `${count(this.plan.volumes)} volumes on ${count(this.plan.floors.length)} floors, in the order of their addresses.`);
    this.body.replaceChildren(...(view === "find" ? this.finding() : view === "floors" ? this.floors(here?.floor ?? null) : this.about(this.plan)));
    if (view === "find") this.body.querySelector("input")!.focus({ preventScroll: true });
  }

  /** Without the plan nobody knows which floor is which. It is drawn up once for a crawl. */
  private unready(plan: Plan) {
    this.say("The stacks cannot be entered yet.");
    const paper = make("div", { className: "paper" }, make("h3", { textContent: "Draw up the plan" }), line(`Before the first visit the library must learn where each part of the crawl begins and ends. That takes about ${size(plan.download)} from Common Crawl and a few minutes, once.`));
    const watch = () => { const t = this.hall.wire.status?.task; paper.querySelector(".doing")?.remove(); if (t) paper.append(make("div", { className: "doing" }, line(`${t.stage ?? t.said}…`), bar(t.total ? t.done / t.total : 0, t.said))); };
    paper.append(row(button("Draw it up", () => void this.attempt(paper, async () => { await ask("/api/upkeep", { kind: "plan" }); await this.hall.wire.now(); watch(); /* It may be done already, before anybody saw it at work. */ const s = this.hall.wire.status; if (s && !s.task && !s.shut && !s.waiting.length) void this.draw(this.view); }))));
    this.watching = setInterval(watch, 1000) as unknown as number; watch();
    this.body.replaceChildren(paper);
  }

  private go(box: HTMLElement, label: string, act: () => Promise<unknown>) { return button(label, () => void this.attempt(box, act)); }

  private finding() {
    const said = text("address", { value: this.sought, placeholder: "example.org/page, or 151-2-40000", maxLength: 2000 }), form = make("form", { className: "paper" }, field("An address, or a place as it is written on a card", said, "Every address has a place, even one that the crawl does not hold."), row(make("button", { textContent: "Find its place" }))), slot = make("div", {});
    form.addEventListener("submit", (e) => {
      e.preventDefault(); this.sought = said.value.trim(); if (!this.sought) return;
      void this.attempt(slot, async () => { slot.replaceChildren(line("Looking through the plan…", "quiet")); try { const f = await ask<Found>("/api/stacks/find", { address: this.sought }); slot.replaceChildren(this.card(f, this.sought)); slot.querySelector("button")?.focus({ preventScroll: true }); } catch (e) { slot.replaceChildren(); throw e; } });
    });
    const chance = make("div", { className: "paper" }, line("Or be taken to any one of them. Each volume is as likely as every other.")); chance.append(row(this.go(chance, "Any volume", () => this.deep.take(any(this.plan!.floors)))));
    return [form, slot, chance];
  }
  private card(f: Found, sought: string) {
    const [rows] = this.plan!.floors[f.floor][f.aisle], paper = make("div", { className: "paper" }, make("h3", { textContent: f.restricted ? "Restricted" : sought, dir: "ltr" }), line(f.restricted ? "This volume has its place, but its spine is blank and it cannot be opened: its address matched the filter for adult sites. The filter judges addresses, not contents, so it is sometimes wrong." : f.held ? `It stands here${f.copies > 1 ? `, in ${count(f.copies)} copies, taken on different days` : ""}.` : "It is not in this crawl. This is where it would stand."),
      facts([["Place", f.place], ["Floor", `${f.floor + 1} of ${this.plan!.floors.length}`], ["Aisle", `${f.aisle + 1}, which begins at ${site(this.plan!.floors[f.floor][f.aisle][1])}`], ["Volume", `${count(f.row + 1)} of ${count(rows)}`]]));
    paper.append(row(this.go(paper, "Take me there", () => this.deep.take(f, f.held ? "" : "It is not in this crawl. It would stand here.")), this.go(paper, "Walk there", () => this.deep.walk(f, f.held ? "" : "It is not in this crawl. It would stand here.")), f.held && !f.restricted ? this.go(paper, "Read it", () => this.deep.read(f)) : null));
    return paper;
  }

  private floors(now: number | null) {
    const { floors } = this.plan!, last = floors.length, paper = make("form", { className: "paper" }), n = make("input", { type: "number", name: "floor", min: "1", max: String(last), value: String((now ?? 0) + 1) }), begins = line("", "facts_");
    const say = () => { const f = floors[Number(n.value) - 1]; begins.textContent = f ? `It begins at ${site(f[0][1])} and has ${plural(f.length, "aisle")}.` : `The floors are numbered from 1 to ${last}.`; };
    n.addEventListener("input", say); say();
    paper.append(field(`Floor, from 1 at the top to ${last}`, n), begins, row(make("button", { textContent: "Take the lift there" })));
    paper.addEventListener("submit", (e) => { e.preventDefault(); const f = Number(n.value) - 1; if (floors[f]) void this.attempt(paper, () => this.deep.floor(f)); });
    const near = now === null ? [] : [["Up one", now - 1], ["Down one", now + 1], ["Up ten", now - 10], ["Down ten", now + 10]].filter(([, f]) => (f as number) >= 0 && (f as number) < last), quick = make("div", { className: "paper" });
    quick.append(row(...near.map(([label, f]) => this.go(quick, label as string, () => this.deep.floor(f as number))), this.go(quick, "First floor", () => this.deep.floor(0)), this.go(quick, "Lowest floor", () => this.deep.floor(last - 1)), now === null ? null : this.go(quick, "Up to the library", () => this.deep.up())));
    const all = domains(floors), entry = (d: (typeof all)[number]) => { const li = make("li", {}); li.append(this.go(li, `.${d.name}`, async () => this.deep.take(await ask<Found>("/api/stacks/find", { address: `http://0.${d.name}/` }), `Here begins .${d.name}.`)), ` ${d.from === d.to ? `floor ${d.from + 1}` : `floors ${d.from + 1} to ${d.to + 1}`}`); return li; };
    return [paper, quick, make("h3", { textContent: "Where the larger domains begin" }), make("ul", { className: "plain domains" }, ...all.slice(0, 24).map(entry)), more("The rest of them", make("ul", { className: "plain domains" }, ...all.slice(24).map(entry)))];
  }

  private about(plan: Plan) {
    const aisles = plan.floors.reduce((n, f) => n + f.length, 0), most = Math.max(...plan.floors.flatMap((f) => f.map((a) => a[0])));
    return [make("div", { className: "paper" }, line("The whole crawl stands here, one volume for every page that was kept. Nothing on these shelves is invented: the order is that of the crawl's own index, where addresses are read from the end of the site's name, so that all of a country's sites, and all of a site's pages, stand together."),
      facts([["Crawl", plan.crawl], ["Volumes", count(plan.volumes)], ["Floors", `${count(plan.floors.length)}, one for each file of the index`], ["Aisles", `${count(aisles)}, one for each part of a file`], ["Every aisle", "10 km from the shaft to its end"], ["Fullest aisle", `${count(most)} volumes, over ${reach(most)}`]])),
    make("div", { className: "paper" }, make("h3", { textContent: "What the spines tell" }), line("The spines stay blank until you come near and the entries for that bay have been read. Then each bears its address. A volume is as thick as its page was long. Cloth is for ordinary pages, leather for documents and stricter kinds of page, a paper label for everything else. Its colour comes from the site and the language."), line(`A place such as ${written({ floor: 150, aisle: 1, row: 39999 })} means the floor, the aisle, and the volume within it. It stays the same for as long as the library uses this crawl.`)),
    make("div", { className: "paper" }, make("h3", { textContent: "The sky over the first floor" }), line("The dome is painted, and nothing is above it but the library. Each star is one of the 1,500 largest sites of the crawl, and its surface grows with the number of times that site was fetched, counted roughly from the list of the index. The sites of one ending make up a constellation, and its brightest are joined. Point at a star from the first floor to read which site it is.")),
    make("div", { className: "paper" }, make("h3", { textContent: "Restricted volumes" }), line("A volume whose address matches the filter for adult sites keeps its place, but its spine says only that it is restricted, and it cannot be opened. The filter judges addresses, not contents. Some things it lets through do not belong here, and some that it stops are harmless."))];
  }
}
