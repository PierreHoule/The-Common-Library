// The General Catalogue, which fills the bookcases of the lobby: one volume for every aisle of the Closed Stacks, in the same order.
// Each stands for a stretch of the crawl's own index, from one address to another, and is as thick as that stretch has captures.

import { DataArrayTexture, InstancedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, RedFormat, UnsignedByteType, Vector3 } from "three";
import { bookGeometry, context, fit, LEATHER, SERIF, words } from "./books.ts";
import { dice } from "./build.ts";
import { rows, SHELF, type Row } from "./lobby.ts";
import { openFragment } from "./outshade.ts";
import { BOOK_VERTEX } from "./shaders.ts";
import { surface, tex, WITHIN } from "./stage.ts";

/** An aisle as the plan of the stacks has it: how many captures, and the first and the last address, surname first, or nothing if that is restricted. */
export type Aisle = [number, string | null, string | null];
export interface Tome { n: number; floor: number; aisle: number; captures: number; first: string | null; last: string | null; row: number; x: number; w: number; h: number }
/** "com,example:8080" as people write it: example.com:8080. */
export const plainly = (key: string | null) => { if (key === null) return "a restricted address"; const [host, port] = key.split(":"); return host.split(",").reverse().join(".") + (port ? `:${port}` : ""); };

const DEEP = 0.25, GAP = 0.0015, THIN = 0.028;
/** Put them on the shelves, from the first to the last, as thick as the shelves allow. */
export function stand(floors: Aisle[][], shelves: Row[]): Tome[] {
  const all = floors.flatMap((f, floor) => f.map(([captures, first, last], aisle) => ({ floor, aisle, captures, first, last }))), attempt = (k: number): Tome[] | null => {
    const out: Tome[] = []; let row = 0, x = 0;
    for (const [n, v] of all.entries()) { const w = Math.min(0.13, THIN + v.captures * k); if (x + w > shelves[row].half * 2) { row++; x = 0; if (row >= shelves.length) return null; } out.push({ ...v, n: n + 1, row, x: x + w / 2 - shelves[row].half, w, h: 0.348 + 0.003 * Math.sin(n * 7.7) }); x += w + GAP; }
    return out;
  };
  let lo = 0, hi = 1e-6, best = attempt(0); for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2, t = attempt(mid); if (t) { best = t; lo = mid; } else hi = mid; }
  return best ?? [];
}

const W = 128, H = 160, SIZE = 4096, COLS = SIZE / W, PER = COLS * Math.floor(SIZE / H);
/** What is lettered in gold on each spine: above, from where to where; below, its number. */
function letters(tomes: Tome[]) {
  const pages = Math.ceil(tomes.length / PER), c = context(SIZE, SIZE), data = new Uint8Array(SIZE * SIZE * pages); c.textAlign = "center";
  const name = (key: string | null, y: number) => { if (key === null) { c.font = `italic 400 19px ${SERIF}`; c.fillText("restricted", 0, y); return; } const [top, ...rest] = key.split(":")[0].split(","), word = rest[0] ?? ""; c.font = `600 21px ${SERIF}`; const s = word ? `${top} · ${word}` : top; const wide = c.measureText(s).width; c.save(); c.translate(0, y); c.scale(Math.min(1, Math.max(0.72, 116 / wide)), 1); c.fillText(fit(c, s, 116 / Math.min(1, Math.max(0.72, 116 / wide))), 0, 0); c.restore(); };
  for (let page = 0; page < pages; page++) {
    c.clearRect(0, 0, SIZE, SIZE); tomes.slice(page * PER, (page + 1) * PER).forEach((t, k) => { c.save(); c.translate((k % COLS) * W + W / 2, Math.floor(k / COLS) * H); name(t.first, 26); c.fillRect(-13, 47, 26, 2); name(t.last, 71); c.font = `600 46px ${SERIF}`; c.fillText(String(t.n), 0, 129); c.restore(); });
    for (let y = 0; y < SIZE; y += 256) { const rgba = c.getImageData(0, y, SIZE, 256).data; for (let k = 0, o = (page * SIZE + y) * SIZE; k < SIZE * 256; k++) data[o + k] = rgba[k * 4 + 3]; }
  }
  return Object.assign(new DataArrayTexture(data, SIZE, SIZE, pages), { format: RedFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
}
/** Each country and each kind of site has its own leather; .com, which is most of it, has the red one. */
function leather(key: string | null) { const top = (key ?? "").split(",")[0], own = top === "com" ? 0 : [2, 3, 4, 1, 6, 5][words(top) % 6]; return LEATHER[own]; }

export class Catalogue {
  readonly tomes: Tome[]; readonly mesh: Mesh; private shelves = rows();
  constructor(floors: Aisle[][], taps: number) {
    const all = (this.tomes = stand(floors, this.shelves)), g = bookGeometry(6), n = all.length, at = new Vector3(), z = new Vector3(), make = (name: string, size: number, fill: (t: Tome, k: number) => number[]) => { const a = new Float32Array(n * size); all.forEach((t, k) => a.set(fill(t, k), k * size)); g.setAttribute(name, new InstancedBufferAttribute(a, size)); };
    make("iPlace", 4, (t) => { const s = this.shelves[t.row]; at.set(s.x + t.x, s.y + t.h / 2, SHELF.front - 0.012 - DEEP / 2 - 0.004 * Math.abs(Math.sin(t.n * 3.1))).applyMatrix4(s.m); z.set(0, 0, 1).transformDirection(s.m); return [at.x, at.y, at.z, Math.atan2(-z.z, -z.x)]; });
    make("iSize", 4, (t) => [t.w, t.h, DEEP, 0]); make("iTint", 4, (t) => { const r = dice(t.n), k = 1.15 + 0.35 * r(); return [...leather(t.first ?? t.last).map((v) => v * k), r()]; }); make("iLook", 4, (t) => [t.n % 2, 0, 0, 0]); make("iSlot", 3, (_, k) => [k % COLS, Math.floor((k % PER) / COLS), Math.floor(k / PER)]); g.instanceCount = n;
    this.mesh = new Mesh(g, surface("tome", [tex.leather], { uLetters: { value: letters(all) } }, BOOK_VERTEX, openFragment("tome", "hall", taps))); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.layers.set(WITHIN);
  }
  /** The volume that lies in the way of a look, and how far off it is. */
  touch(from: Vector3, way: Vector3): { tome: Tome; far: number } | null {
    let best: { tome: Tome; far: number } | null = null;
    for (const [k, s] of this.shelves.entries()) {
      const un = new Matrix4().copy(s.m).invert(), p = from.clone().applyMatrix4(un), d = way.clone().transformDirection(un); if (d.z > -0.02 || p.z < SHELF.front) continue;
      const far = (SHELF.front - 0.01 - p.z) / d.z, x = p.x + d.x * far - s.x, y = p.y + d.y * far - s.y; if (far > (best?.far ?? 5) || Math.abs(x) > s.half || y < 0 || y > 0.36) continue;
      const tome = this.tomes.find((t) => t.row === k && Math.abs(t.x - x) < t.w / 2 + GAP / 2); if (tome) best = { tome, far };
    }
    return best;
  }
}
