// Recording a path for the camera while one walks or flies. What is noted is the business of sketch.ts; here are the sign that it goes on,
// and the slip that asks for a name once it has ended. The service then writes it into the folder `paths`, as a file like any other there.

import type { Shot } from "./filmplan.ts";
import { Sketch, type Sight } from "./sketch.ts";
import { ask } from "./volume.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Nobody forgets for longer than this that it is still going on. */
const LONGEST = 1200;

export class Recorder {
  private sketch: Sketch | null = null; private paths: Shot[] = []; private busy = false; private told: (text: string) => void; private back: () => void;

  /** `play`: show a path that has been saved. `tell`: say something in the room. `back`: to the room, where the keys belong. */
  constructor(play: (file: string) => void, tell: (text: string) => void, back: () => void) {
    this.told = tell; this.back = back; const form = $<HTMLFormElement>("recorded");
    $("rec-end").addEventListener("click", () => this.end());
    form.addEventListener("keydown", (e) => e.stopPropagation());
    form.addEventListener("submit", (e) => { e.preventDefault(); const after = e.submitter?.id === "rec-play"; void this.save().then((file) => { if (file && after) play(file); }); });
    $("rec-away").addEventListener("click", () => this.close());
  }
  get on() { return !!this.sketch; }
  /** Begin, or end it if it is going on. */
  turn() { if (this.sketch) return this.end(); if (!$("recorded").hidden) return $("rec-name").focus(); this.sketch = new Sketch(); $("recording").hidden = false; this.write(); this.back(); }
  add(dt: number, sight: () => Sight) { if (!this.sketch) return; this.sketch.add(dt, sight()); this.write(); if (this.sketch.seconds > LONGEST) this.end(); }
  private write() { const s = Math.floor(this.sketch!.seconds), text = `Recording ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; if ($("rec-time").textContent !== text) $("rec-time").textContent = text; }
  private end() {
    this.paths = this.sketch!.paths(); this.sketch = null; $("recording").hidden = true; if (!this.paths.length) { this.back(); return this.told("That was too short to keep."); }
    document.exitPointerLock(); const now = new Date(), two = (n: number) => String(n).padStart(2, "0"), name = $<HTMLInputElement>("rec-name"), many = this.paths.length;
    name.value = `Path ${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}.${two(now.getMinutes())}`; $<HTMLTextAreaElement>("rec-about").value = ""; $("rec-said").textContent = many > 1 ? `You were put somewhere else on the way, so this makes ${many} paths, one after the other.` : "";
    $("recorded").hidden = false; name.focus(); name.select();
  }
  /** Write them all down. The answer is the file of the first. */
  private async save() {
    if (this.busy) return null; this.busy = true; const name = $<HTMLInputElement>("rec-name").value.trim(), about = $<HTMLTextAreaElement>("rec-about").value.trim(), said = $("rec-said"), files: string[] = [], many = this.paths.length;
    try {
      // What has been written is not written again if the next one fails.
      for (let n = 1; this.paths.length; n++) { files.push((await ask<{ file: string }>("/api/paths", { name: many > 1 ? `${name} ${n}` : name, path: { ...(about && { about }), ...this.paths[0] } })).file); this.paths.shift(); }
      this.close(); this.told(`Saved in the folder "paths": ${files.join(", ")}. The librarian plays it for you.`); return files[0];
    } catch (e) { said.textContent = (e as Error).message; return null; } finally { this.busy = false; }
  }
  private close() { this.paths = []; $("recorded").hidden = true; this.back(); }
}
