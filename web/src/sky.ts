// The painted sky over the Closed Stacks. Every star is one of the largest sites of the crawl, and as large as the site. The sites of one ending,
// such as .org or .fr, make up a constellation, and round the dome the endings follow each other as they do on the floors below.
//
// Nothing here draws. A place on the dome is `a`, which side and how far along it (0 to 6), and `t`, how far up its curve (0 at the cornice, 1 at the ring).

import { CROWN, WALLS } from "./deep.ts";

export type V3 = [number, number, number];
/** What the service says of a star: its ending, its site, or null where the filter forbids the name, and how many captures it has. */
export type Listed = [ending: string, site: string | null, captures: number];
export interface Star { a: number; t: number; r: number; ending: string; site: string | null; captures: number }
export interface Name { text: string; a: number; t: number; high: number; wide: number }
export interface Chart { stars: Star[]; lines: [Star, Star][]; names: Name[] }

export const DOME = { spring: 6.4, eye: 2.3, crown: CROWN };
/** Half as wide as it is far from the middle, for one side of a hexagon. */
const HALF_SIDE = Math.tan(Math.PI / 6);
/** How far from the middle the dome is, and how high above the first floor. */
export const curve = (t: number): [r: number, y: number] => [DOME.eye + (WALLS - DOME.eye) * Math.cos((t * Math.PI) / 2), DOME.spring + (DOME.crown - DOME.spring) * Math.sin((t * Math.PI) / 2)];
const lean = (t: number): [number, number] => { const r = -(WALLS - DOME.eye) * Math.sin((t * Math.PI) / 2), y = (DOME.crown - DOME.spring) * Math.cos((t * Math.PI) / 2), l = Math.hypot(r, y); return [r / l, y / l]; };
/** A place on the dome in metres, and which way is right, up and inwards there, for somebody who looks at it from the middle. */
export function on(a: number, t: number, off = 0): { at: V3; right: V3; up: V3; inward: V3 } {
  const side = Math.floor(a), g = -Math.PI / 2 + (side * Math.PI) / 3, c = Math.cos(g), s = Math.sin(g), [r, y] = curve(t), [dr, dy] = lean(t), x = (a - side - 0.5) * 2 * r * HALF_SIDE, inward: V3 = [-c * dy, dr, -s * dy];
  return { at: [c * r - s * x + inward[0] * off, y + inward[1] * off, s * r + c * x + inward[2] * off], right: [-s, 0, c], up: [c * dr, dy, s * dr], inward };
}

// ---- Shares of the sky ----

const STEPS = 200, AREA = [0], ALONG = [0];
for (let k = 1; k <= STEPS; k++) { const [r0, y0] = curve((k - 1) / STEPS), [r1, y1] = curve(k / STEPS), l = Math.hypot(r1 - r0, y1 - y0); AREA.push(AREA[k - 1] + l * 12 * HALF_SIDE * ((r0 + r1) / 2)); ALONG.push(ALONG[k - 1] + l); }
/** Metres along the curve from the cornice. */
export const along = (t: number) => { const k = Math.min(STEPS - 1, Math.floor(t * STEPS)); return ALONG[k] + (ALONG[k + 1] - ALONG[k]) * (t * STEPS - k); };
/** The height below which a share of the whole surface lies, so that no part of the sky is more crowded than another. */
function height(share: number) { const want = share * AREA[STEPS]; let lo = 0, hi = STEPS; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (AREA[m] <= want) lo = m; else hi = m; } return (lo + (want - AREA[lo]) / (AREA[hi] - AREA[lo])) / STEPS; }
const shareBelow = (t: number) => { const k = Math.min(STEPS - 1, Math.floor(t * STEPS)); return (AREA[k] + (AREA[k + 1] - AREA[k]) * (t * STEPS - k)) / AREA[STEPS]; };
/** The gilt borders at the cornice and round the ring are left free. */
const LOW = shareBelow(0.11), HIGH = shareBelow(0.9);
/** Metres round the dome, half way up. */
const ROUND = 62;

interface Field { x0: number; x1: number; y0: number; y1: number }
/** Divide the sky among groups by their weight, in their order: columns from left to right, each filled from below. */
export function fields(weights: number[]): Field[] {
  const total = weights.reduce((s, w) => s + w, 0), out: Field[] = [], tall = HIGH - LOW; let x = 0, k = 0;
  /** How far the shapes in a column are from square, on average. */
  const ratio = (list: number[]) => { const sum = list.reduce((s, w) => s + w, 0), w = (sum / total) * ROUND; return list.reduce((s, q) => { const v = w / ((q / sum) * (AREA[STEPS] / ROUND) * tall); return s + Math.max(v, 1 / v); }, 0) / list.length; };
  while (k < weights.length) {
    let n = 1; while (k + n < weights.length && ratio(weights.slice(k, k + n + 1)) <= ratio(weights.slice(k, k + n))) n++;
    const list = weights.slice(k, k + n), sum = list.reduce((s, w) => s + w, 0), x1 = x + sum / total; let y = LOW;
    for (const w of list) { const y1 = y + (w / sum) * tall; out.push({ x0: x, x1, y0: y, y1 }); y = y1; }
    x = x1; k += n;
  }
  return out;
}

/** Numbers that look like chance but are the same every time. */
function dice(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Its surface grows with the number of captures. */
export const radius = (captures: number) => 0.03 + 0.0165 * Math.sqrt(captures / 39_000);
const NAMED = 4;

/** Where everything is painted. */
export function chart(list: Listed[]): Chart {
  const groups = new Map<string, Listed[]>(); for (const s of [...list].sort((p, q) => q[2] - p[2])) { const g = groups.get(s[0]); if (g) g.push(s); else groups.set(s[0], [s]); }
  const order = [...groups].sort(([p], [q]) => (p < q ? -1 : 1)), share = fields(order.map(([, g]) => g.length + (g.length >= NAMED ? 1.5 : 0))), roll = dice(2026);
  const stars: Star[] = [], lines: [Star, Star][] = [], names: Name[] = [], placed: { at: V3; r: number }[] = [];
  const area = AREA[STEPS];
  order.forEach(([ending, sites], n) => {
    const f = share[n], metres = (f.x1 - f.x0) * (f.y1 - f.y0) * area, own: Star[] = []; let sign: Name | null = null;
    if (sites.length >= NAMED && ending) {
      const high = Math.min(2.4, 0.22 + 0.11 * Math.sqrt(metres)), text = `.${ending}`, wide = high * (0.1 + 0.37 * text.length), t = height(f.y0 + (f.y1 - f.y0) * 0.02 + (high * 0.55) / (area / ROUND)); let a = 3 * (f.x0 + f.x1);
      // Not across a rib.
      const part = (wide / 2 + 0.45) / (2 * curve(t)[0] * HALF_SIDE), side = Math.floor(a); a = Math.max(side + part, Math.min(side + 1 - part, a)); names.push((sign = { text, a, t, high, wide }));
    }
    for (const [, site, captures] of sites) {
      const r = radius(captures); let best = -Infinity, found: Star | null = null, spot: V3 = [0, 0, 0];
      for (let k = 0; k < (own.length < 16 ? 40 : 14); k++) {
        const x = f.x0 + (f.x1 - f.x0) * roll(), y = f.y0 + (f.y1 - f.y0) * roll(), a = Math.min(5.9999, x * 6), t = height(y), { at } = on(a, t), side = 2 * curve(t)[0] * HALF_SIDE, near = Math.min(a % 1, 1 - (a % 1)) * side;
        let free = Math.min(near < r + 0.42 ? near - r - 3 : 9, 2 * Math.min((x - f.x0) * ROUND, (f.x1 - x) * ROUND) + 0.3);
        if (along(t) - r < 1.34) free = Math.min(free, along(t) - r - 4);
        if (sign) { const dx = Math.abs(a - sign.a) * side - sign.wide / 2, dy = Math.abs(along(t) - along(sign.t)) - sign.high * 0.38, d = Math.max(dx, dy); free = Math.min(free, d < r + 0.06 ? d - 3 : d * 3); }
        for (const p of placed) { const dx = p.at[0] - at[0], dy = p.at[1] - at[1], dz = p.at[2] - at[2], d = dx * dx + dy * dy + dz * dz; if (d < 36) { const gap = Math.sqrt(d) - p.r - r; if (gap < free) free = gap; } }
        if (free > best) { best = free; found = { a, t, r, ending, site, captures }; spot = at; }
      }
      own.push(found!); stars.push(found!); placed.push({ at: spot, r });
    }
    if (own.length < NAMED || !ending) return;
    // The figure: its brightest stars, joined by the shortest lines that reach them all.
    const figure = own.slice(0, Math.min(16, Math.round(2 + 1.6 * Math.sqrt(own.length)))), at = figure.map((s) => on(s.a, s.t).at), far = (p: number, q: number) => Math.hypot(at[p][0] - at[q][0], at[p][1] - at[q][1], at[p][2] - at[q][2]), joined = [0], left = figure.map((_, k) => k).slice(1);
    while (left.length) { let b = Infinity, from = 0, to = 0; for (const p of joined) for (const q of left) { const d = far(p, q); if (d < b) { b = d; from = p; to = q; } } lines.push([figure[from], figure[to]]); joined.push(to); left.splice(left.indexOf(to), 1); }
  });
  return { stars, lines, names };
}

/** The star that somebody looks at, if any. `from` and `dir` in the building's own measure. */
export function starAt(stars: Star[], from: V3, dir: V3): Star | null {
  let best: Star | null = null, least = Infinity;
  for (const s of stars) {
    const { at } = on(s.a, s.t), v = [at[0] - from[0], at[1] - from[1], at[2] - from[2]], d = Math.hypot(...(v as V3)), t = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]; if (t <= 0) continue;
    const off = Math.sqrt(Math.max(0, d * d - t * t)) / Math.max(s.r * 1.2, d * 0.009); if (off < 1 && off < least) { least = off; best = s; }
  }
  return best;
}
