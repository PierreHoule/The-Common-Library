// The garden on the observatory's hill and the way up to it: where the planets stand along the path, at their true distances; the
// meadow, whose flowers grow in the two arms of a galaxy with mown walks between them; and the white garden round the building, for
// the night. Plain arithmetic, tested without a browser.

import { HILL, into, outOf } from "./observatoryplan.ts";

const PI = Math.PI, D = PI / 180, S2 = Math.SQRT1_2;
/** The same dice as in ring.ts, which needs this file first. */
const dice = (seed: number) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- The planets along the path ----

/** So many million kilometres are one metre. */
export const SCALE = 140;
/** Their distance from the sun and their breadth, in millions of kilometres. */
export const PLANETS: { name: string; far: number; wide: number }[] = [
  { name: "Mercury", far: 57.9, wide: 0.00488 }, { name: "Venus", far: 108.2, wide: 0.0121 }, { name: "Earth", far: 149.6, wide: 0.01276 }, { name: "Mars", far: 227.9, wide: 0.00679 },
  { name: "Jupiter", far: 778.5, wide: 0.143 }, { name: "Saturn", far: 1432, wide: 0.1205 }, { name: "Uranus", far: 2867, wide: 0.0511 }, { name: "Neptune", far: 4515, wide: 0.0495 },
];
/** A place on the way from the door of the painted garden to the hill: so far from the middle of the house, and so far to the right of whoever walks out. */
export const along = (r: number, right: number): [number, number] => [(r + right) * S2, (right - r) * S2];
const SUN = 31.4, ASIDE = 1.36;
/** The stones: the sun first, then the planets. */
export const STONES: { name: string; x: number; z: number }[] = [{ name: "Sun", far: 0 }, ...PLANETS].map(({ name, far }) => { const [x, z] = along(SUN + far / SCALE, ASIDE); return { name, x, z }; });

// ---- The galaxy ----

/** It begins at the lawn round the building and ends at the foot of the hill. One metre is as many light years as `years` says. */
export const GALAXY = { from: 17, to: 39, pitch: 12 * D, turn: 136.6 * D, years: 1300 };
/** How far from the middle of the hill a place is, and where it lies between the arms: 1 on the crest of one, −1 half-way to the next. The arms trail as those of ours do when one looks down on it from the north. */
export function arms(x: number, z: number): { d: number; crest: number } {
  const dx = x - HILL.x, dz = z - HILL.z, d = Math.hypot(dx, dz); if (d > 48 || d < 1) return { d, crest: -1 };
  return { d, crest: Math.cos(2 * (Math.atan2(dz, dx) - GALAXY.turn + Math.log(d / GALAXY.from) / Math.tan(GALAXY.pitch))) };
}
/** The same for the ground and the grass: how far, how near to a crest, and how much is mown there. */
export const ARMS = /* glsl */ `
vec3 arms(vec2 p){ vec2 q = p-vec2(${HILL.x.toFixed(1)},${HILL.z.toFixed(1)}); float d = length(q); if(d > 48. || d < 1.) return vec3(d,-1.,d < 1. ? 1. : 0.); float c = cos(2.*(atan(q.y,q.x)-${GALAXY.turn.toFixed(5)}+log(d/${GALAXY.from.toFixed(1)})*${(1 / Math.tan(GALAXY.pitch)).toFixed(5)})); return vec3(d, c, max(smoothstep(.12,-.16,c), smoothstep(${(GALAXY.from + 1.2).toFixed(1)},${(GALAXY.from - 0.6).toFixed(1)},d))*smoothstep(${(GALAXY.to + 3.5).toFixed(1)},${(GALAXY.to - 1).toFixed(1)},d)); }`;
/** Where the sun belongs in it: 26,000 light years from the middle, beside the path. */
export const HERE = (() => { const r = 26000 / GALAXY.years, [x, z] = outOf(r, 1.55); return { x, z, r }; })();

// ---- The white garden ----

/** Two beds round the gravel, each with a place left open for a bench. Angles are counted from the porch to either side. */
export const WHITE = { r: 10.95, wide: 2.55, from: 25 * D, to: 151 * D, seat: 97 * D, gap: 7.4 * D };
/** Where a place lies in one of these beds: from 0 at the gravel to 1 at the lawn, or less than nothing beside them. */
export function whitebed(x: number, z: number) {
  const [u, v] = into(x, z), r = Math.hypot(u, v); if (r < WHITE.r || r > WHITE.r + WHITE.wide + 0.3) return -1;
  const a = Math.abs(Math.atan2(v, u)), W = WHITE, side = a < W.seat ? [W.from, W.seat - W.gap] : [W.seat + W.gap, W.to], end = Math.min(a - side[0], side[1] - a) * 12; if (end < 0) return -1;
  const wide = W.wide * (0.45 + 0.55 * Math.sqrt(Math.min(1, end / 1.6))) + 0.14 * Math.sin(a * 21) * Math.min(1, end), t = (r - W.r) / wide; return t > 1 ? -1 : t;
}
/** Two benches look out over the meadow from there. */
export const SEATS: { x: number; z: number; look: number }[] = [1, -1].map((s) => { const a = s * WHITE.seat, [x, z] = outOf(Math.cos(a) * 12.05, Math.sin(a) * 12.05); return { x, z, look: Math.atan2(z - HILL.z, x - HILL.x) }; });
/** What is planted beside the tower, and a few birches at the foot of the hill, which hide no star that the telescope can reach. */
export const ADDED: { kind: "shrub" | "birch"; x: number; z: number; h: number }[] = ([["shrub", 158, 12.9, 1.6], ["shrub", -158, 12.9, 1.7], ["birch", -52, 36.5, 10.5], ["birch", -57, 39.5, 12], ["birch", -62, 37, 11], ["birch", -58, 43.5, 12.5], ["birch", -66, 41.5, 11.5]] as const).map(([kind, a, r, h]) => { const [x, z] = outOf(Math.cos(a * D) * r, Math.sin(a * D) * r); return { kind, x, z, h }; });

/** A plate that says what it is, at the end of the bed beside the steps. */
export const LABEL = (() => { const a = 21.5 * D, r = 12.3, [x, z] = outOf(Math.cos(a) * r, Math.sin(a) * r); return { x, z }; })();

// ---- What grows there ----

export type Sown = { name: "buttercup" | "daisy" | "cornflower" | "mallow" | "snowglove" | "tobacco" | "primrose" | "bethlehem" | "whiteroses" | "allium" | "lavender" | "catmint" | "ladysmantle"; x: number; z: number; size: number };
/** The flowers of the meadow. Old stars are yellow and keep to the middle, young ones are blue and lie further out, and what gives birth to them is pink. `free`: whether something may grow at a place. */
export function stars(free: (x: number, z: number) => boolean): Sown[] {
  const r = dice(1785), out: Sown[] = [], G = GALAXY, step = 0.6, n = Math.ceil((G.to + 2) / step);
  // The pink clouds lie on the crests, a few metres from one another.
  const clouds: [number, number, number][] = []; for (const arm of [0, PI]) for (let d = G.from + 2.5; d < G.to - 1; d += 1.5 + 1.3 * r()) { const a = G.turn + arm - Math.log(d / G.from) / Math.tan(G.pitch) + (r() - 0.5) * 0.1; clouds.push([HILL.x + Math.cos(a) * d, HILL.z + Math.sin(a) * d, 0.6 + 0.55 * r()]); }
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const x = HILL.x + (i + r() - 0.5) * step, z = HILL.z + (j + r() - 0.5) * step, { d, crest } = arms(x, z), pick = r(), luck = r(), size = 0.9 + 0.3 * r(); if (d < G.from + 0.8 || d > G.to + 1) continue;
    const t = (d - G.from) / (G.to - G.from), thick = ease(0.08, 0.75, crest) * (0.95 - 0.35 * t) * ease(1.06, 0.86, t); if (luck > thick || !free(x, z)) continue;
    const pink = clouds.some(([a, b, q]) => Math.hypot(a - x, b - z) < q), yellow = Math.max(0.03, 0.8 - 1.35 * t), blue = Math.min(0.78, 0.06 + 1.15 * t); out.push({ name: pink ? "mallow" : pick < yellow ? "buttercup" : pick > 1 - blue ? "cornflower" : "daisy", x, z, size });
  }
  return out;
}
/** The white garden: the tall ones in the middle of the bed, for one walks along either side of it. */
export function pale(): Sown[] {
  const r = dice(1930), out: Sown[] = [], W = WHITE, low: Sown["name"][] = ["catmint", "bethlehem", "ladysmantle", "bethlehem", "lavender"], tall: Sown["name"][] = ["tobacco", "whiteroses", "snowglove", "primrose", "daisy", "tobacco", "allium", "snowglove", "whiteroses", "primrose"], edge: Sown["name"][] = ["lavender", "bethlehem", "daisy", "ladysmantle", "catmint"];
  for (const s of [-1, 1]) for (const [list, t0, t1, gap, long] of [[low, 0.03, 0.24, 0.36, 2.0], [tall, 0.3, 0.74, 0.37, 1.4], [edge, 0.8, 0.96, 0.35, 2.2]] as const) {
    let k = Math.floor(r() * list.length), left = 0, name = list[k]; const R = W.r + 0.5 * (t0 + t1) * W.wide;
    for (let a = W.from; a < W.to; a += (gap * 0.9) / R) {
      if (left <= 0) { name = list[k++ % list.length]; left = long * (0.7 + 0.7 * r()); } left -= gap * 0.9; const wide = name === "whiteroses" ? 0.62 : gap;
      for (let q = t0; q <= t1; q += wide / W.wide) { const d = W.r + (q + (r() - 0.5) * 0.1) * W.wide, b = s * (a + ((r() - 0.5) * gap * 0.5) / R), [x, z] = outOf(Math.cos(b) * d, Math.sin(b) * d), t = whitebed(x, z), skip = name === "whiteroses" && r() < 0.35; if (t < 0.02 || t > 0.99 || skip) continue; out.push({ name, x, z, size: 0.95 }); }
    }
  }
  return out;
}
