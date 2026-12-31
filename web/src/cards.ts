// The card catalogue: a drawer that opens in the room, and a panel of cards beside it for asking and choosing.

import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, Vector3, type Mesh } from "three";
import { frame, Part } from "./build.ts";
import type { Placed } from "./books.ts";
import { CABINETS, DRAWER } from "./plan.ts";
import type { Order } from "./reader.ts";
import type { Point } from "./route.ts";
import { hitBox, mix, place, put, smooth, surface, tex, tween } from "./stage.ts";
import { ADDRESS, ask, button, elsewhere, indexCard, make, type Found, type Mark, type Volume } from "./volume.ts";
import { floor } from "./walk.ts";

/** What the catalogue can ask of the room. */
export interface Desk { order(o: Order): void; guide(b: Placed): void; take(b: Placed): void; shelved(id?: number): Placed | null; changed(): void; here(): Point }
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const OUT = 0.235, CARDS = 8, W = 0.19, H = 0.092;

export class Cards {
  open = false;
  private desk: Desk; private drawers: { base: Matrix4; meshes: Mesh[]; out: number }[] = []; private active = 0; private cards: { mesh: Mesh; up: number }[] = []; private sheet: CanvasTexture; private turn = 0; private view: "look" | "read" = "look";

  constructor(desk: Desk) {
    this.desk = desk;
    this.sheet = new CanvasTexture(Object.assign(document.createElement("canvas"), { width: 1024, height: 1024 }));
    Object.assign(this.sheet, { colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
    // One working drawer on each side of each cabinet. Its origin is the middle of its front; it runs back along -z.
    const I = new Matrix4(), oak = new Part(), brass = new Part(), label = new Part(), stack = new Part(), { w, h, deep } = DRAWER;
    oak.box(0, 0, 0, w, h, 0.024, I, { seed: 0.42, bevel: 0.004 });
    oak.box(0, -h / 2 + 0.014, -deep / 2, w - 0.02, 0.008, deep - 0.02, I, { seed: 0.7 });
    for (const s of [-1, 1]) oak.box(s * (w / 2 - 0.014), -0.022, -deep / 2, 0.008, h * 0.6, deep - 0.02, I, { grain: 1, seed: 0.6 });
    oak.box(0, -0.022, -deep + 0.014, w - 0.02, h * 0.6, 0.008, I, { seed: 0.65 });
    brass.box(0, 0.022, 0.0135, 0.085, 0.045, 0.003, I, { bevel: 0.001 });
    brass.lathe([[0.005, 0], [0.005, 0.012], [0.011, 0.017], [0.01, 0.024], [0, 0.027]], 10, new Matrix4().makeTranslation(0, -0.026, 0.012).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
    label.poly([[-0.036, 0.007, 0.0156], [0.036, 0.007, 0.0156], [0.036, 0.037, 0.0156], [-0.036, 0.037, 0.0156]], [0, 0, 1], I, { extra: [2, 0] });
    // Cards packed on edge: lines run across the drawer.
    const top = -h / 2 + 0.018 + H, block = (x0: number, x1: number, y: number, z0: number, z1: number) => {
      const v = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].map((p) => stack.vertex(p as Point, [0, 1, 0], [p[0], p[2] * 0.5], { seed: 0.4, ao: 0.8 })); stack.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
      stack.poly([[x0, y - 0.05, z0], [x1, y - 0.05, z0], [x1, y, z0], [x0, y, z0]], [0, 0, 1], I, { ao: 0.7 });
    };
    block(-W / 2, W / 2, top - 0.006, -0.022, -deep + 0.03);
    for (const [k, z] of [-0.06, -0.115, -0.17, -0.215].entries()) stack.poly([[-W / 2 + k * 0.047, top - 0.02, z], [-W / 2 + k * 0.047 + 0.045, top - 0.02, z], [-W / 2 + k * 0.047 + 0.043, top + 0.006, z], [-W / 2 + k * 0.047 + 0.002, top + 0.006, z]], [0, 0, 1], I, { ao: 0.95, seed: 0.9 });
    const wood = surface("oak", [tex.oak]), metal = surface("brass", [tex.stone]), paper = surface("edge", []), shade = surface("shade", []), geometries = [oak.geometry(), brass.geometry(), label.geometry(), stack.geometry()], kinds = [wood, metal, shade, paper];
    paper.side = 2;
    for (const c of CABINETS) for (const s of [0, 1]) {
      const base = frame(c.angle, c.d).multiply(new Matrix4().makeRotationY(s ? Math.PI : 0)).multiply(new Matrix4().makeTranslation(DRAWER.x, DRAWER.y, DRAWER.z));
      this.drawers.push({ base, out: 0, meshes: geometries.map((g, k) => put(g, kinds[k])) });
    }
    const card = surface("page", [tex.stone, this.sheet], { uTint: { value: new Vector3(0.84, 0.79, 0.67) }, uInk: { value: 1 } });
    for (let k = 0; k < CARDS; k++) {
      const p = new Part(), u = (k % 2) / 2, v = 1 - (Math.floor(k / 2) + 1) / 4, at = [[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]].map(([x, y], j) => p.vertex([x, y, 0], [0, 0.25, 1], [u + (j === 1 || j === 2 ? 0.5 : 0), v + (j > 1 ? 0.25 : 0)], { seed: 0.3 + k * 0.05 }, [1, 0]));
      p.i.push(at[0], at[1], at[2], at[0], at[2], at[3]);
      this.cards.push({ up: 0, mesh: put(p.geometry(), card) });
    }
    this.settle();
    this.panel();
  }

  // ---- In the room ----

  private settle() {
    for (const d of this.drawers) for (const m of d.meshes) place(m, d.base.clone().multiply(new Matrix4().makeTranslation(0, 0, d.out * OUT)));
    const d = this.drawers[this.active];
    this.cards.forEach((c, k) => { c.mesh.visible = c.up > 0.001; place(c.mesh, d.base.clone().multiply(new Matrix4().makeTranslation(0, -DRAWER.h / 2 + 0.018 + c.up * 0.056, d.out * OUT - 0.052 - k * 0.0225)).multiply(new Matrix4().makeRotationX(-0.1))); });
  }
  private slide(k: number, to: number) { const d = this.drawers[k], from = d.out; if (from !== to) void tween(0.55, (t) => { d.out = mix(from, to, smooth(t)); this.settle(); }); }
  /** Cards rise for what was found. */
  private raise(found: Volume[]) {
    const c = (this.sheet.image as HTMLCanvasElement).getContext("2d")!, serif = '"Palatino Linotype",Palatino,Georgia,serif';
    c.fillStyle = "#fff"; c.fillRect(0, 0, 1024, 1024);
    found.slice(0, CARDS).forEach((v, k) => {
      c.save(); c.translate((k % 2) * 512, Math.floor(k / 2) * 256); c.beginPath(); c.rect(0, 0, 512, 256); c.clip();
      c.fillStyle = "#1b1510"; c.font = `600 40px ${serif}`; c.fillText(v.title, 24, 52, 1400); c.font = `400 32px ${serif}`; c.fillText(`${v.shelfmark ?? ""}  ${v.site ?? ""}`, 24, 100);
      c.fillStyle = "#a8402f"; c.fillRect(0, 118, 512, 3); c.fillStyle = "#8fa5b5"; for (let y = 150; y < 256; y += 32) c.fillRect(0, y, 512, 2);
      c.restore();
    });
    this.sheet.needsUpdate = true;
    const from = this.cards.map((x) => x.up);
    void tween(0.7, (t) => { this.cards.forEach((x, k) => { x.up = mix(from[k], k < found.length ? 1 : 0, smooth(t * 1.8 - k * 0.1)); }); this.settle(); });
  }
  /** Distance to the cabinet a ray meets, and which one. */
  touch(from: Vector3, dir: Vector3) {
    let best = { cabinet: -1, distance: Infinity };
    CABINETS.forEach((c, cabinet) => { const distance = hitBox(frame(c.angle, c.d), [-1.05, 0, -0.36], [1.05, 1.28, 0.36], from, dir); if (distance < best.distance) best = { cabinet, distance }; });
    return best.cabinet < 0 ? null : best;
  }
  /** Where to stand to use a cabinet, on the visitor's side of it, and what to look at. */
  stand(cabinet: number): { at: Point; look: Vector3 } {
    const c = CABINETS[cabinet], m = frame(c.angle, c.d), [x, , z] = this.desk.here(), mine = new Vector3(x, 0, z).applyMatrix4(m.clone().invert()).z >= 0 ? 0 : 1;
    for (const side of [mine, 1 - mine]) {
      const s = m.clone().multiply(new Matrix4().makeRotationY(side ? Math.PI : 0));
      for (const [px, pz] of [[-0.3, 1.02], [-0.2, 0.92], [-0.5, 0.92], [0, 0.95]]) { const p = new Vector3(px, 0, pz).applyMatrix4(s); if (floor(p.x, p.z, 0) === 0) { this.use(cabinet * 2 + side); return { at: [p.x, 0, p.z], look: new Vector3(-0.22, 0.86, 0.34).applyMatrix4(s) }; } }
    }
    return { at: this.desk.here(), look: new Vector3(0, 0.9, 0).applyMatrix4(m) };
  }
  private use(k: number) { if (k === this.active) return; if (this.open) { this.slide(this.active, 0); this.slide(k, 1); } this.active = k; this.settle(); }

  // ---- The panel ----

  show(view: "look" | "read" = "look") {
    if (!this.open) { this.open = true; $("cards").hidden = false; this.slide(this.active, 1); }
    this.view = view; $("c-look").setAttribute("aria-pressed", String(view === "look")); $("c-read").setAttribute("aria-pressed", String(view === "read")); $("asking").hidden = $("c-found").hidden = view !== "look"; $("c-log").hidden = view !== "read";
    if (view === "look") $<HTMLInputElement>("c-query").focus({ preventScroll: true }); else { void this.log(); $("c-read").focus({ preventScroll: true }); }
    this.desk.changed();
  }
  hide() { if (!this.open) return; this.open = false; $("cards").hidden = true; this.slide(this.active, 0); this.raise([]); this.desk.changed(); }

  private panel() {
    $("asking").addEventListener("submit", (e) => { e.preventDefault(); void this.look(); });
    $("asking").addEventListener("change", (e) => { if ((e.target as HTMLInputElement).name === "where" && $<HTMLInputElement>("c-query").value.trim()) void this.look(); });
    $("c-look").addEventListener("click", () => this.show("look")); $("c-read").addEventListener("click", () => this.show("read")); $("c-close").addEventListener("click", () => { this.hide(); $("scene").focus({ preventScroll: true }); });
  }
  private async look() {
    const text = $<HTMLInputElement>("c-query").value.trim(), said = $("c-said"), turn = ++this.turn, list = $("c-list");
    if (!text) return;
    const address = ADDRESS.test(text), where = new FormData($<HTMLFormElement>("asking")).get("where") as string;
    said.textContent = address ? "Looking in the index of the crawl…" : "Looking through the cards…";
    try {
      if (address) {
        const v = await ask<Volume>("/api/volume", { address: text });
        if (turn !== this.turn) return;
        said.textContent = { held: "This page is in the crawl.", absent: `Not in this crawl (${v.crawl}).${v.statuses?.length ? ` The crawler tried it and received HTTP ${v.statuses.join(", ")}.` : ""}`, redirect: "This address only forwarded to another.",
          unsupported: `This is in the crawl, but its format (${v.type || "unknown"}) cannot be read here.`, truncated_pdf: "This PDF was cut short by the crawl. It may be partly readable, or not at all." }[v.state];
        const o: Order = v.id ? { id: v.id } : { address: v.url ?? v.asked, truncated: v.state === "truncated_pdf" };
        list.replaceChildren(v.state === "held" ? this.card(v, o) : make("li", { className: "indexcard" }, make("p", { className: "address", textContent: v.asked ?? text }),
          ...(v.state === "redirect" ? [make("p", {}, button("Look up " + v.target, () => { $<HTMLInputElement>("c-query").value = v.target!; void this.look(); }))] : v.state === "truncated_pdf" ? [make("p", {}, button("Fetch what there is", () => this.desk.order(o)))] : []), elsewhere(v.asked ?? text)));
        this.raise(v.state === "held" ? [v] : []);
      } else {
        const found = await ask<{ results: Found[]; guess: boolean; basement: number }>("/api/search", { query: text, prefix: where || null });
        if (turn !== this.turn) return;
        const n = found.results.length;
        said.textContent = !n ? "Nothing in the library matches." : found.guess ? "No book contains these words. These are the nearest in meaning, and may be unrelated." : `${n} card${n > 1 ? "s" : ""}, the closest first.`;
        list.replaceChildren(...found.results.map((v) => this.card(v, { id: v.id }, v.snippet, !v.by_words)));
        if (found.basement) said.textContent += ` ${found.basement} more in the Cellar (adult content and spam), not shown.`;
        this.raise(found.results);
      }
      list.scrollTop = 0; $("cards").scrollTop = 0;
    } catch (e) { if (turn === this.turn) { said.textContent = (e as Error).message; list.replaceChildren(); this.raise([]); } }
  }
  private card(v: Volume, o: Order, snippet = "", nearest = false) {
    const b = this.desk.shelved(v.id);
    return indexCard(v, v.shelfmark ?? "Not on a shelf", snippet, nearest, button("Bring it to the lectern", () => this.desk.order(o)), ...(b ? [button("Guide me", () => this.desk.guide(b)), button("Take me there", () => this.desk.take(b))] : []));
  }
  /** Bookmarks, notes and what was read lately. All of it stays on this computer. */
  private async log() {
    const box = $("c-log");
    try {
      const r = await ask<{ recent: { url: string; captured: string; volume: number | null; title: string; mode: "text" | "pages"; place: number; opened: string }[]; marks: Mark[] }>("/api/reading");
      const go = (v: { volume: number | null; url: string; mode: "text" | "pages"; place: number }) => () => this.desk.order({ ...(v.volume ? { id: v.volume } : { address: v.url, truncated: true }), mode: v.mode, place: v.place });
      const marks = r.marks.map((m) => make("li", { className: "indexcard" }, button(m.title, go(m), { className: "slip", dir: "auto" }), make("p", { className: "facts", textContent: `${m.note ? "Note" : "Bookmark"} · ${m.made.slice(0, 10)}` }), ...(m.note ? [make("p", { textContent: m.note })] : []), ...(m.quote ? [make("p", { className: "facts", textContent: `“${m.quote.slice(0, 140)}”` })] : [])));
      const recent = r.recent.map((v) => make("li", { className: "indexcard" }, button(v.title, go(v), { className: "slip", dir: "auto" }), make("p", { className: "facts", textContent: `${new URL(v.url).hostname} · read ${v.opened.slice(0, 10)}` })));
      box.replaceChildren(make("h3", { textContent: "Bookmarks and notes" }), marks.length ? make("ul", {}, ...marks) : make("p", { className: "quiet", textContent: "None yet. A book on the lectern has buttons for both." }),
        make("h3", { textContent: "Read lately" }), recent.length ? make("ul", {}, ...recent) : make("p", { className: "quiet", textContent: "Nothing yet." }));
      if (recent.length) box.append(make("p", {}, button("Forget what I read", async () => { await ask("/api/reading", undefined, "DELETE").catch(() => {}); void this.log(); }), make("span", { className: "quiet", textContent: " Bookmarks and notes stay." })));
    } catch (e) { box.replaceChildren(make("p", { textContent: (e as Error).message })); }
  }
}
