// The panels of the working rooms, and the pieces they are made of. Each can be used from anywhere with the keyboard alone.

import type { Placed } from "./books.ts";
import type { Order as Wanted } from "./reader.ts";
import type { lines } from "./lines.ts";
import type { Station } from "./plan.ts";
import { button, make } from "./volume.ts";
import type { Wire } from "./wire.ts";

/** What the panels need of the room. */
export interface Hall {
  wire: Wire; /** What the two say, in the language last spoken. */ lines(): ReturnType<typeof lines>; changed(p: Panel | null): void; shelved(id?: number): Placed | null; order(o: Wanted): void; guide(b: Placed): void; take(b: Placed): void;
  /** The shelves no longer show what the catalogue says. */ stale(): void; /** The registrar stamps a slip and sends it off. */ signed(): void; /** The cart is put away and its books stand on the shelves. */ shelve(): Promise<number>;
  visit(place: Station): void; /** Whether the visitor stands there already. */ at(place: Station): boolean; /** Show two volumes as one text. */ compare(a: number, b: number): void; /** Open another of the panels. */ show(panel: "office" | "workshop" | "upkeep" | "stacks", view?: string): void;
}

export const size = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(n < 100 * 1024 ** 3 ? 1 : 0)} GB` : n >= 1024 ** 2 * 10 ? `${Math.round(n / 1024 ** 2)} MB` : n >= 1024 ** 2 / 20 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const time = (s: number) => (s < 90 ? `${Math.max(5, Math.ceil(s / 5) * 5)} seconds` : s < 5400 ? `${Math.round(s / 60)} minutes` : `${(s / 3600).toFixed(1)} hours`);
export const count = (n: number) => n.toLocaleString("en");
export const plural = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
/** Date and time by the clock on the wall. The service gives either seconds or an ISO time. */
export function day(t: string | number) { const d = new Date(typeof t === "number" ? t * 1000 : t), two = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; }

/** A field under its name. */
export const field = (label: string, input: HTMLElement, hint = "") => make("label", { className: "field" }, make("span", { textContent: label }), input, ...(hint ? [make("small", { textContent: hint })] : []));
export const tick = (label: string, name: string, checked = false) => make("label", { className: "tick" }, make("input", { type: "checkbox", name, checked }), " " + label);
export const radios = (name: string, options: readonly (readonly [string, string])[], value: string) => options.map(([v, label]) => make("label", { className: "tick" }, make("input", { type: "radio", name, value: v, checked: v === value }), " " + label));
export function select(name: string, options: readonly (readonly [string, string])[], value = "") { const s = make("select", { name }, ...options.map(([v, label]) => make("option", { value: v, textContent: label }))); s.value = options.some((o) => o[0] === value) ? value : options[0]?.[0] ?? ""; return s; }
export const text = (name: string, more: { value?: string; placeholder?: string; type?: string; maxLength?: number } = {}) => make("input", { type: "text", name, autocomplete: "off", spellcheck: false, ...more });
export const facts = (rows: (readonly [string, string])[]) => make("dl", {}, ...rows.flatMap(([k, v]) => [make("dt", { textContent: k }), make("dd", { textContent: v })]));
export const line = (textContent: string, className = "") => make("p", { textContent, className });
export const row = (...does: (HTMLElement | null)[]) => make("p", { className: "row" }, ...does.filter((d) => d !== null));
export function bar(share: number, label: string) { const p = make("progress", { max: 1, value: Math.max(0, Math.min(1, share)) }); p.setAttribute("aria-label", label); return p; }
/** Something longer that opens on request. */
export const more = (label: string, ...inside: (Node | string)[]) => make("details", {}, make("summary", { textContent: label }), ...inside);
export const list = (items: string[]) => make("ul", { className: "plain" }, ...items.map((t) => make("li", { textContent: t, dir: "auto" })));

export abstract class Panel {
  open = false; view: string;
  protected hall: Hall; protected body: HTMLElement; private section: HTMLElement; private voice: HTMLElement; private tabs = new Map<string, HTMLButtonElement>(); private way: HTMLButtonElement; private station: Station;
  readonly id: string;

  constructor(id: string, label: string, tabs: [string, string][], hall: Hall, station: [Station, string]) {
    this.id = id; this.hall = hall; this.view = tabs[0][0]; this.station = station[0];
    this.voice = make("p", { className: "voice" }); this.voice.setAttribute("role", "status");
    this.body = make("div", { className: "body" });
    for (const [key, name] of tabs) { const b = button(name, () => this.show(key)); b.setAttribute("aria-pressed", "false"); this.tabs.set(key, b); }
    this.way = button(station[1], () => this.hall.visit(station[0]), { className: "way" });
    this.section = make("section", { className: "panel", id }, make("p", { className: "tabs" }, ...this.tabs.values(), button("Close", () => this.hide(true))), this.voice, this.body, make("p", { className: "row" }, this.way));
    this.section.setAttribute("aria-label", label); this.section.hidden = true;
    document.getElementById("slip")!.before(this.section);
  }
  /** Open, or go to another of its tabs. */
  show(view = this.view) {
    const was = this.open;
    this.open = true; this.section.hidden = false; this.view = view; this.settle();
    for (const [key, b] of this.tabs) b.setAttribute("aria-pressed", String(key === view));
    if (!was) this.hall.changed(this);
    this.section.scrollTop = 0;
    void this.draw(view);
    this.tabs.get(view)!.focus({ preventScroll: true });
  }
  /** The visitor has come to where this panel belongs, or left. */
  settle() { this.way.hidden = this.hall.at(this.station); }
  hide(back = false) { if (!this.open) return; this.open = false; this.section.hidden = true; this.closed(); this.hall.changed(null); if (back) document.getElementById("scene")!.focus({ preventScroll: true }); }
  protected closed() {}
  protected abstract draw(view: string): void | Promise<void>;
  protected say(words: string) { this.voice.textContent = words; }
  protected note(key: string, words: string) { this.tabs.get(key)!.textContent = words; }
  /** Do something, and show in `box` why it could not be done. The buttons there wait meanwhile. */
  protected async attempt(box: HTMLElement, work: () => Promise<unknown>) {
    const buttons = [...box.querySelectorAll("button")].filter((b) => !b.disabled);
    for (const b of buttons) b.disabled = true;
    box.querySelector(":scope > .wrong")?.remove();
    try { await work(); return true; }
    catch (e) { const p = line((e as Error).message, "wrong warning"); p.setAttribute("role", "alert"); box.append(p); return false; }
    finally { for (const b of buttons) b.disabled = false; }
  }
}
