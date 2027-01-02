// What is drawn in threads of its own while the page opens: see letterer.ts. A thread only gets going while the page is idle, so both are
// started before anything else, and told what to do once they have answered. Should one fail, the page draws the same itself.

import { inOne, lettering, type Lettered, type Placed, type Spine } from "./books.ts";
import { leadedGlass } from "./stained.ts";
import type { Task } from "./letterer.ts";
import { lettering_ } from "./threads.ts";

type Answer = { ready?: true; made?: unknown; error?: string };
/** A thread that has answered, or nothing if it will not. */
function hired(): Promise<Worker | null> {
  return new Promise((done) => { try { const w = lettering_(); w.onmessage = () => done(w); w.onerror = () => done(null); setTimeout(() => done(null), 3000); } catch { done(null); } });
}
/** What was made, later; and before that, `ready`, when the thread no longer needs the page to be idle. */
interface Order<T> { ready: Promise<void>; made: Promise<T> }
function told<T>(w: Worker | null, task: Task, self: () => T): Order<T> {
  let set = () => {}; const ready = new Promise<void>((f) => { set = f; });
  return { ready, made: new Promise<T>((done, fail) => {
    const end = (made: T | null) => { set(); w?.terminate(); try { done(made ?? self()); } catch (e) { fail(e); } }; if (!w) return end(null);
    w.onmessage = ({ data }: MessageEvent<Answer>) => { if (data.ready) return set(); if (data.error) console.info("A thread could not draw.", data.error); end((data.made as T | undefined) ?? null); }; w.onerror = () => end(null); w.postMessage(task);
  }) };
}
/** Starts both. The windows are drawn at once, the spines as soon as the books are known. */
export async function ahead(): Promise<{ glass: Order<Uint8Array>; spines(books: Placed[]): Order<Lettered> }> {
  const [a, b] = await Promise.all([hired(), hired()]);
  return { glass: told(a, { what: "glass" }, leadedGlass), spines(books) { const spines = books.map(({ title, site, w, h, hard }): Spine => ({ title, site, w, h, hard })); return told<Lettered>(b, { what: "spines", spines }, () => inOne(lettering(spines))); } };
}
