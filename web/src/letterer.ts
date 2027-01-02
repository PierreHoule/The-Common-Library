// What takes the page longest to draw before anybody can come in: the titles on the spines, and the leaded windows. Both are drawn in
// threads of their own while the building is put up, so that nobody has to wait for them.

import { context, inOne, lettering, SERIF, type Lettered, type Spine } from "./books.ts";
import { leadedGlass } from "./stained.ts";

export type Task = { what: "spines"; spines: Spine[] } | { what: "glass" };
const port = globalThis as unknown as { document?: unknown; postMessage(m: unknown, moved?: Transferable[]): void; onmessage: ((e: MessageEvent<Task>) => void) | null };
/** A thread has to ask the page for every font it has not used yet, and would wait for as long as the page is busy. So all letters are looked up first, while the page waits. */
function learn(task: Task) {
  const c = context(8, 8), fonts = task.what === "glass" ? ["bold 7.4px Georgia,serif"] : [`600 100px ${SERIF}`, `400 46px ${SERIF}`], letters = task.what === "glass" ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ" : [...new Set(task.spines.flatMap((s) => [...s.title, ...s.site]))].join("") + "…";
  for (const f of fonts) { c.font = f; c.fillText(letters, 0, 4); c.measureText(letters); } c.getImageData(0, 0, 1, 1);
}
if (!port.document) port.onmessage = ({ data: task }) => {
  try { learn(task); port.postMessage({ ready: true }); const made: Lettered | Uint8Array = task.what === "glass" ? leadedGlass() : inOne(lettering(task.spines)); port.postMessage({ made }, [(made instanceof Uint8Array ? made : made.data).buffer as ArrayBuffer]); } catch (e) { port.postMessage({ error: String(e) }); }
};
if (!port.document) port.postMessage({ ready: true });
