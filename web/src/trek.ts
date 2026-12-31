// Ways on foot through the ring and the garden, which route.ts does not know: over any floor that walk.ts knows, up and down the wide
// stair too. Plain arithmetic, tested without a browser.

import { GALLERY } from "./plan.ts";
import { DECK, RISE } from "./ring.ts";
import { route, type Point } from "./route.ts";
import { floor } from "./walk.ts";

/** One place of the grid, on one floor: under the winding stairs one can stand 1.8 m below the steps, so floors are told apart more finely than that. */
const CELL = 0.24, key = (i: number, j: number, y: number) => (i + 700) * 1500 + (j + 700) + Math.round((y + 4) / 1.3) * 3e6;
/** A heap of places, the most promising on top. */
class Heap { k: number[] = []; v: number[] = [];
  push(v: number, k: number) { const { k: K, v: V } = this; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (V[p] <= v) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const { k: K, v: V } = this, top = K[0], k = K.pop()!, v = V.pop()!, n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && V[c + 1] < V[c]) c++; if (V[c] >= v) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return top; } }

/** Whether one can go straight from one place to another, and where that ends. */
function straight(a: Point, b: Point): boolean {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(l / 0.08)); let y = a[1];
  for (let k = 1; k <= n; k++) { const h = floor(a[0] + ((b[0] - a[0]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n, y); if (h === null) return false; y = h; }
  return Math.abs(y - b[1]) < 0.3;
}
/** From one place to another over any floor, or null if there is no way. The iron stair is left to route.ts. */
export function trek(from: Point, to: Point, most = 260000): Point[] | null {
  if (straight(from, to)) return drape([from, to]);
  const at = (v: number) => Math.round(v / CELL), node = new Map<number, { i: number; j: number; y: number; cost: number; back: number; done: boolean }>(), heap = new Heap(), ei = at(to[0]), ej = at(to[2]);
  const guess = (i: number, j: number, y: number) => { const a = Math.abs(i - ei), b = Math.abs(j - ej); return (Math.max(a, b) + 0.414 * Math.min(a, b)) * 1.08 + Math.abs(y - to[1]) * 2; };
  // The nearest open places of the grid.
  for (let r = 0; r < 4 && !heap.k.length; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) { const i = at(from[0]) + di, j = at(from[2]) + dj, y = floor(i * CELL, j * CELL, from[1]); if (y === null || Math.abs(y - from[1]) > 0.4) continue; const k = key(i, j, y); if (node.has(k)) continue; node.set(k, { i, j, y, cost: Math.hypot(i * CELL - from[0], j * CELL - from[2]) / CELL, back: -1, done: false }); heap.push(guess(i, j, y), k); }
  let end = -1;
  for (let count = 0; heap.k.length && count < most; count++) {
    const k = heap.pop(), p = node.get(k)!; if (p.done) continue; p.done = true;
    if (Math.abs(p.i - ei) <= 1 && Math.abs(p.j - ej) <= 1 && Math.abs(p.y - to[1]) < 0.4 && straight([p.i * CELL, p.y, p.j * CELL], to)) { end = k; break; }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue; const i = p.i + di, j = p.j + dj, half = floor((p.i + di / 2) * CELL, (p.j + dj / 2) * CELL, p.y); if (half === null) continue; const y = floor(i * CELL, j * CELL, half); if (y === null) continue;
      const n = key(i, j, y), cost = p.cost + Math.hypot(di, dj) + Math.abs(y - p.y) * 2, q = node.get(n); if (q && (q.done || q.cost <= cost)) continue;
      node.set(n, { i, j, y, cost, back: k, done: false }); heap.push(cost + guess(i, j, y), n);
    }
  }
  if (end < 0) return null;
  const all: Point[] = [to]; for (let k = end; k >= 0; k = node.get(k)!.back) { const p = node.get(k)!; all.push([p.i * CELL, p.y, p.j * CELL]); } all.push(from); all.reverse();
  // Corners are cut wherever one can see past them, but not by more than some way, so that a long walk stays quick to work out.
  const out = [from]; for (let k = 0; k < all.length - 1; ) { let far = k + 1; for (let s = 2; k + s < all.length && s <= 160; s = Math.ceil(s * 1.35)) { if (!straight(all[k], all[k + s])) break; far = k + s; } if (k + 160 >= all.length && straight(all[k], all[all.length - 1])) far = all.length - 1; out.push(all[far]); k = far; }
  return drape(out);
}
/** The same way with a place every few steps, each at the height of the ground there. On a winding stair the height changes quickly, so it is followed more closely than that. */
function drape(p: Point[]): Point[] {
  const out: Point[] = [p[0]]; let y = p[0][1];
  for (let k = 1; k < p.length; k++) {
    const [a, b] = [p[k - 1], p[k]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.2)) * 4;
    for (let j = 1; j <= n; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / n, z = a[2] + ((b[2] - a[2]) * j) / n, h = floor(x, z, y); y = h ?? y;
      if (j % 4 === 0 && (h !== null || (k === p.length - 1 && j === n))) out.push([x, y, z]);          // where the way grazes something, the next step is past it
    }
  }
  return out;
}

/** Where the stair from the sun room comes out in the gallery. */
const head: Point = [Math.cos(RISE.angle) * (RISE.door - 0.62), GALLERY, Math.sin(RISE.angle) * (RISE.door - 0.62)];
/** From anywhere in the library or its garden to a place in the old rooms. */
export function homewards(from: Point, to: Point): Point[] | null {
  if (from[1] < GALLERY - 1.2 || from[1] > GALLERY + 0.05 || Math.hypot(from[0], from[2]) > 8.4) {
    // From the roof the way leads down the stair to the gallery, and on from there.
    if (from[1] > GALLERY + 0.05 && (from[1] > DECK - 0.5 || Math.hypot(from[0], from[2]) < RISE.to + 0.3)) {
      const down = trek(from, head); return down && [...down, ...route(head, to).slice(1)];
    }
    return trek(from, to);
  }
  return route(from, to);
}
