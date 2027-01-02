// Talking with the librarian. The panel takes the visitor's words to the service, says what came of them, and hands errands to
// the room. Whatever would change something waits here for a button. The service hears only what the visitor typed.

import type { Placed } from "./books.ts";
import type { Order } from "./reader.ts";
import { speech, welcome, type Quote, type Tongue } from "./speech.ts";
import { ask, button, indexCard, make, type Found, type Volume } from "./volume.ts";

/** What the librarian can do about it. */
export interface Room {
  shelved(id?: number): Placed | null; /** Where a book is, if it is not on its shelf. */ away(id: number): "tray" | "lectern" | "lift" | "hand" | null;
  bring(b: Placed): Promise<unknown>; order(o: Order): void; guide(b: Placed): void; take(b: Placed): void; stop(): void; /** Put back what is on the lectern. False if nothing is. */ back(): boolean;
  /** The volume being read, if any. */ open(): number | null; /** Hand a site over to the registrar. */ acquire(site: string): void; /** To the cataloguer, who alone withdraws anything. */ catalogue(): void; /** A book now belongs on another shelf. */ moved(): void; thinking(on: boolean): void; wonder(): void; changed(): void; hour(): string; /** Fly the camera along a path, until they leave it. */ play(file: string, name: string): Promise<unknown>; /** Record one. */ record(): void;
}
interface Search { query?: string; like?: number; topic?: string; room?: string; language?: string; skip?: number }
type Operation = { op: "search"; results: Found[]; guess: boolean; basement: number } & Search | { op: "fetch" | "guide" | "locate"; volume?: Found; address?: string; wrong?: string } | { op: "reclassify"; volume: Found; topic: string } | { op: "quote" } & Quote;
interface Answer { language: Tongue; by: "rules" | "model"; intent: string; operations?: Operation[]; volume?: Found; opening?: string; counts?: Record<string, number>; why?: string; matching?: number; without?: string; paths?: Path[]; play?: string }
interface Path { file: string; about?: string; hour?: string; seconds?: number; /** Why it cannot be played. */ wrong?: string }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const KEPT = 60;

export class Talk {
  open = false; tongue: Tongue = "en"; /** How often the visitor has spoken. */ turns = 0;
  private room: Room; private words: string[] = []; private shown: number[] = []; private current: number | null = null; private last: Search | null = null; private found = 0; private turn = 0; private stop = new AbortController(); private hushed = false; private errand: HTMLElement | null = null;

  constructor(room: Room) {
    this.room = room;
    $("t-form").addEventListener("submit", (e) => { e.preventDefault(); const f = $<HTMLInputElement>("t-words"), text = f.value.trim(); f.value = ""; if (text) void this.hear(text); });
    $("t-close").addEventListener("click", () => { this.hide(); $("scene").focus({ preventScroll: true }); });
    $("t-any").addEventListener("click", () => void this.hear(this.tongue === "fr" ? "Surprenez-moi" : "Surprise me"));
    $("t-help").addEventListener("click", () => void this.hear(this.tongue === "fr" ? "Que pouvez-vous faire ?" : "What can you do?"));
  }
  get voice() { return speech(this.tongue); }

  show() {
    if (!this.open) { this.open = true; $("talk").hidden = false; }
    if (!$("t-log").childElementCount) this.tell(welcome(this.room.hour()));
    $("t-words").focus({ preventScroll: true }); this.room.changed();
  }
  hide() { if (!this.open) return; this.open = false; $("talk").hidden = true; this.room.changed(); }

  // ---- The transcript ----

  private add<T extends HTMLElement>(e: T): T {
    const log = $("t-log");
    log.append(e);
    while (log.childElementCount > KEPT) log.firstElementChild!.remove();
    this.follow(e);
    return e;
  }
  /** Keep the start of whatever was said last in view. */
  private follow(e: HTMLElement) { const log = $("t-log"), top = e.offsetTop - log.offsetTop; log.scrollTop = Math.min(top - 8, log.scrollHeight); }
  /** The librarian speaks. */
  tell(text: string, ...more: HTMLElement[]) { return this.add(make("div", { className: "theirs" }, make("p", { textContent: text }), ...more)); }

  // ---- Hearing and answering ----

  async hear(text: string) {
    const turn = ++this.turn;
    this.stop.abort(); this.stop = new AbortController(); this.turns++;
    this.words = [...this.words, text].slice(-4);
    const mine = this.add(make("p", { className: "mine", textContent: text }));
    this.room.thinking(true); $("t-log").setAttribute("aria-busy", "true");
    let a: Answer;
    try { a = await ask<Answer>("/api/librarian", { words: this.words, shown: this.shown, current: this.room.open() ?? this.current, last: this.last, language: this.tongue, found: this.found }); }
    catch (e) { if (turn === this.turn) this.tell((e as Error).message); return; }
    finally { if (turn === this.turn) { this.room.thinking(false); $("t-log").removeAttribute("aria-busy"); } }
    if (turn !== this.turn) return;
    this.tongue = a.language; mine.lang = a.language;
    if (a.without && !this.hushed) { this.hushed = true; this.tell(this.voice.silent()); }
    await this.answer(a, text);
    this.follow(mine);
  }
  /** What they can do. Two of the requests can be clicked, since they stand for themselves: the others need something to refer to. */
  private help() { this.tell("").firstElementChild!.append(...this.voice.help().split(/[[\]]/).map((words, k) => (k % 2 ? button(words, () => void this.hear(words.replace(/[“”«»]/g, "").trim()), { className: "link" }) : words))); }
  /** Have them lay out the paths for the camera. */
  flights() { this.show(); void this.hear(this.tongue === "fr" ? "Montrez-moi les trajets de caméra" : "Show me the camera paths"); }
  private async answer(a: Answer, text: string) {
    const v = this.voice;
    switch (a.intent) {
      case "operations": for (const o of a.operations!) this.act(o, a, text); return;
      case "greeting": return void this.tell(v.hello());
      case "count": return void this.tell(v.count(a.counts!.S ?? 0, a.counts!.C ?? 0, Object.entries(a.counts!).reduce((n, [k, m]) => n + (k === "S" || k === "C" ? 0 : m), 0)));
      case "stop": this.room.stop(); return void this.tell(v.stop());
      case "back": return void this.tell(v.back(this.room.back()));
      case "lost": this.room.wonder(); return void this.tell(v.lost(a.why ?? ""));
      case "summary": return this.summary(a.volume!, a.opening!, a.by, text);
      case "chat": { const line = make("div", { className: "theirs" }); this.add(line); if (!await this.compose(line, "chat", [], text)) line.replaceChildren(make("p", { textContent: v.lost("") })); return; }
      case "help": return this.help();
      case "who": case "well": case "thanks": case "bye": return void this.tell(v[a.intent]());
      case "paths": return this.paths(a.paths!, a.play);
      case "record": return void this.tell(v.record(), make("p", { className: "row" }, this.recording));
      case "refuse": return void this.tell(v.refuse(), make("p", { className: "row" }, button(this.tongue === "fr" ? "Voir Catalina" : "See the cataloguer", () => this.room.catalogue())));
    }
  }
  private act(o: Operation, a: Answer, text: string) {
    const v = this.voice;
    if (o.op === "search") return this.lay(o, a, text);
    if (o.op === "quote") return void this.tell(v.quote(o), ...(o.most ? [make("p", { className: "row" }, button(this.tongue === "fr" ? "Voir Aquinas" : "See the registrar", () => this.room.acquire(o.site)))] : []));
    if (o.op === "reclassify") return this.propose(o.volume, o.topic);
    if (!o.volume) return void this.tell(o.wrong ?? v.address(), ...(o.wrong ? [] : [make("p", { className: "address", textContent: o.address! }), make("p", { className: "row" }, button(this.tongue === "fr" ? "Envoyer le bulletin" : "Send the slip", () => this.room.order({ address: o.address })))]));
    const id = o.volume.id!, b = this.room.shelved(id), away = this.room.away(id);
    this.current = id;
    if (o.op === "locate") return void this.tell(away ? v.away(away) : b ? v.where(b) : this.elsewhere(o.volume), make("ul", {}, this.card(o.volume)));
    if (!b) return void this.tell(this.elsewhere(o.volume), make("p", { className: "row" }, button(this.lift, () => this.room.order({ id }))));
    if (o.op === "guide") return this.guide(b);
    this.fetch(b);
  }
  /** Where a volume is that stands on no shelf. */
  private elsewhere(f: Found) { const v = this.voice; return f.withdrawn ? v.binned() : f.cart ? v.carted() : v.unshelved(); }
  private get lift() { return this.tongue === "fr" ? "L'envoyer par le monte-charge" : "Send it by the lift"; }

  /** Cards on the desk, numbered so that they can be asked for. */
  private lay(o: Extract<Operation, { op: "search" }>, a: Answer, text: string) {
    const v = this.voice, { results: found, query, like, topic, room, language, skip } = o, random = !query && !like;
    const box = this.tell(v.found(found.length, { guess: o.guess, more: !!skip, like: !!like, random, topic, matching: a.matching, basement: o.basement }));
    this.last = random ? null : { query, like, topic, room, language, skip }; this.found = found.length;
    if (!found.length) return;
    for (const old of document.querySelectorAll("#t-log ol")) old.classList.add("past");
    this.shown = found.map((f) => f.id!); this.current = found.length === 1 ? found[0].id! : null;
    box.append(make("ol", {}, ...found.map((f) => this.card(f, !!query && !f.by_words))));
    if (a.by === "model" || this.minded) { const line = make("div", {}); box.insertBefore(line, box.lastChild); if (!random) void this.compose(line, "found", this.shown, text); }
  }
  /** Whether a language model is there to say more. Set from the settings. */
  minded = false;
  private card(f: Found, nearest = false) {
    const id = f.id!, b = this.room.shelved(id), fr = this.tongue === "fr", does = b ? [button(fr ? "Apportez-le" : "Bring it", () => this.fetch(b)), button(fr ? "Guidez-moi" : "Guide me", () => this.guide(b)), button(fr ? "M'y conduire" : "Take me there", () => this.room.take(b))] : [button(this.lift, () => this.room.order({ id }))];
    return indexCard(f, f.shelfmark!, f.snippet ?? "", nearest, ...does);
  }

  // ---- Paths for the camera ----

  private get recording() { return button(this.tongue === "fr" ? "Commencer l'enregistrement" : "Start recording", () => this.room.record()); }
  private paths(all: Path[], play?: string) {
    const v = this.voice, fly = (p: Path) => void this.room.play(p.file, p.file).catch((e) => this.tell((e as Error).message)), one = all.find((p) => p.file === play);
    if (one) { this.tell(one.wrong ? v.crooked(one.file, one.wrong) : v.flying(one.file)); if (!one.wrong) fly(one); return; }
    const long = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
    all.sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }));          // 2 before 10
    this.tell(v.paths(all.length), make("ul", { className: "paths" }, ...all.map((p) => make("li", { className: "indexcard" }, make("h3", { textContent: p.file, dir: "auto" }), make("p", { className: p.wrong ? "warning" : "facts", textContent: p.wrong ?? `${long(p.seconds!)} · ${v.hour(p.hour!)}` }), ...(p.about ? [make("p", { textContent: p.about, dir: "auto" })] : []), ...(p.wrong ? [] : [make("p", { className: "row" }, button(this.tongue === "fr" ? "Lancer" : "Play", () => fly(p)))])))), make("p", { className: "row" }, this.recording));
  }

  // ---- Errands ----

  private fetch(b: Placed) {
    const away = this.room.away(b.id), v = this.voice;
    this.current = b.id;
    if (away) { this.tell(v.away(away)); if (away === "lectern") this.room.order({ id: b.id }); return; }
    const fr = this.tongue === "fr", choices = make("p", { className: "row" }, button(fr ? "Plutôt par le monte-charge" : "Send the lift instead", () => { this.over(); this.room.order({ id: b.id }); }), button(fr ? "Laissez" : "Never mind", () => { this.room.stop(); this.over(); this.tell(this.voice.stop()); }));
    this.over(); this.errand = choices;
    this.tell(v.fetch(b), choices);
    void this.room.bring(b).finally(() => { if (this.errand === choices) this.over(); });
  }
  /** An errand has ended, so there is nothing left to choose about it. */
  private over() { this.errand?.remove(); this.errand = null; }
  private guide(b: Placed) { this.current = b.id; const away = this.room.away(b.id); if (away) return void this.tell(this.voice.away(away)); this.tell(this.voice.guide(b)); this.room.guide(b); }

  // ---- What the visitor has to confirm ----

  private propose(f: Found, topic: string) {
    const v = this.voice, fr = this.tongue === "fr", from = f.topic ?? "Unclassified";
    this.current = f.id!;
    if (from === topic) return void this.tell(v.same(topic));
    const slip = make("div", { className: "paper" }), settle = (text: string, ...more: HTMLElement[]) => slip.replaceChildren(make("p", { textContent: text }), ...more);
    const put = (to: string | null) => ask<{ before: string | null }>(`/api/volume/${f.id}/topic`, { topic: to }, "PUT").then((r) => { this.room.moved(); return r; });
    slip.append(make("p", { textContent: `${f.shelfmark} · ${v.shelf(from)} → ${v.shelf(topic)}` }), make("p", { className: "address", textContent: f.title, dir: "auto" }), make("p", { className: "row" },
      button(fr ? "Le déplacer" : "Move it", () => void put(topic).then(({ before }) => settle(v.moved(topic), make("p", { className: "row" }, button(fr ? "Annuler" : "Undo", () => void put(before).then(() => settle(v.stop())).catch((e) => settle((e as Error).message)))))).catch((e) => settle((e as Error).message))),
      button(fr ? "Le laisser" : "Leave it", () => settle(v.stop()))));
    this.tell(v.move(from, topic), slip);
  }

  // ---- In the language model's words ----

  private async summary(f: Found, opening: string, by: string, text: string) {
    const v = this.voice, box = this.tell(f.shelfmark + " · " + f.title), line = make("div", {});
    this.current = f.id!; box.append(line);
    if (by === "model" || this.minded) { if (await this.compose(line, "summary", [f.id!], text)) return; }
    line.append(make("p", { textContent: opening ? v.opening() : v.empty() }), ...(opening ? [make("blockquote", { textContent: opening, dir: "auto" })] : []));
  }
  /** Let the speaker add a few sentences. They are shown as they come, and go nowhere else. */
  private async compose(line: HTMLElement, kind: "found" | "summary" | "chat", volumes: number[], question: string) {
    const signal = this.stop.signal, p = make("p", { className: "composed" });
    this.room.thinking(true);
    try {
      const reply = await fetch("/api/librarian/speak", { method: "POST", signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, kind, volumes, language: this.tongue }) });
      if (!reply.ok || !reply.body) return false;
      const words = reply.body.pipeThrough(new TextDecoderStream()).getReader();
      line.append(p); line.setAttribute("aria-busy", "true");
      for (;;) { const { done, value } = await words.read(); if (done) break; p.textContent += value; }
      line.append(make("p", { className: "quiet", textContent: this.voice.composed() }));
      return true;
    } catch { return !!p.textContent; }
    finally { line.removeAttribute("aria-busy"); if (this.stop.signal === signal) this.room.thinking(false); }
  }
}

/** The part of the settings that says whether, and where, there is a language model. */
export function modelSettings(talk: Talk) {
  interface Status { on: boolean; address: string; model: string; local: boolean; key: boolean; models: string[]; wrong: string }
  const on = $<HTMLInputElement>("m-on"), address = $<HTMLInputElement>("m-address"), model = $<HTMLInputElement>("m-model"), said = $("m-said");
  const show = (s: Status) => {
    on.checked = s.on; address.value = s.address; model.value = s.model; talk.minded = s.on && !s.wrong;
    said.textContent = !s.on ? "Off. The librarian works by rules alone." : (s.wrong ? `${s.wrong} The librarian works by rules until it does.` : `It answers${s.models.length ? `: ${s.models[0]}` : ""}.`) + (s.local ? "" : ` This address is not on your computer. What you say to the librarian, and extracts from the volumes found, will be sent there${s.key ? ", with your key" : ""}.`);
  };
  // Leaving a field and ticking the box can come at the same moment. One goes after the other, and the last one counts.
  let turn = 0, before = Promise.resolve();
  const send = () => {
    const mine = ++turn, what = { on: on.checked, address: address.value, model: model.value };
    said.textContent = "Asking…";
    before = before.then(async () => {
      if (mine !== turn) return;
      try { const s = await ask<Status>("/api/librarian/model", what, "PUT"); if (mine === turn) show(s); }
      catch (e) { if (mine === turn) said.textContent = (e as Error).message; }
    });
  };
  for (const f of [on, address, model]) f.addEventListener("change", send);
  $("m-try").addEventListener("click", send);
  void ask<Status>("/api/librarian/model").then((s) => { if (!turn) show(s); }).catch(() => {});
}
