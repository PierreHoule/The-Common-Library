// The painters of the villa work in a thread of their own, so that nobody has to wait for them.

import { coffer, dial, floorTile, gardenWall, label, meander, openPage, plaques, poolMosaic, redFloor, seaMosaic, strip, vistaWall, wallArt, type Isle } from "./villapaint.ts";

/** What is to be painted. `m`: how many points go to a metre. */
export type Job =
  | { what: "wall"; w: number; kind: Parameters<typeof wallArt>[1]; list?: string[]; gap?: number; seed?: number; m?: number }
  | { what: "garden" | "vista"; w: number; h: number } | { what: "white" | "cubes" | "wave" | "red" | "coffer" | "meander" | "cure" | "pool" } | { what: "sea"; isles: Isle[]; ways: [number, number, number][] }
  | { what: "dial"; turn: number } | { what: "names" | "label"; names: string[] } | { what: "page"; title: string; text: string };
export function paint(j: Job): HTMLCanvasElement {
  switch (j.what) {
    case "wall": return wallArt(j.w, j.kind, { list: j.list, gap: j.gap, seed: j.seed }, j.m);
    case "garden": return gardenWall(j.w, j.h); case "vista": return vistaWall(j.w, j.h); case "sea": return seaMosaic(j.isles, j.ways); case "dial": return dial(j.turn); case "names": return plaques(j.names); case "label": return label(j.names); case "page": return openPage(j.title, j.text);
    case "red": return redFloor(); case "coffer": return coffer(); case "meander": return meander(); case "cure": return strip(); case "pool": return poolMosaic(); default: return floorTile(j.what);
  }
}
const port = globalThis as unknown as { document?: unknown; postMessage(m: unknown, moved?: Transferable[]): void; onmessage: ((e: MessageEvent<{ n: number; job: Job }>) => void) | null };
if (!port.document) port.onmessage = async ({ data: { n, job } }) => {
  try { const picture = await createImageBitmap(paint(job), { imageOrientation: "flipY", premultiplyAlpha: "none" }); port.postMessage({ n, picture }, [picture]); } catch (e) { port.postMessage({ n, error: String(e) }); }
};
