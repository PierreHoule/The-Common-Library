// The plan of what lies round the Rotunda, in metres: four wings in a ring, the sun room and the terrace on their roof, four stair
// turrets, and the grounds. Plain arithmetic, tested without a browser. Angles run from +x towards +z, as in plan.ts.
// The Selected Collection's side (-z) is north, so the lobby is to the west, with the lake, and the sun goes round by the south.

import { ADDED, HERE, LABEL, SEATS, whitebed } from "./hillgarden.ts";
import { HILL, chamber, hill, outOf, starry } from "./observatoryplan.ts";
import { crossing, grown } from "./cabinetplan.ts";
import { ARCHES, CASE, GALLERY, STEP, WING } from "./plan.ts";
import { GRAVEL, grownIn, MAZE, SIGN } from "./forkplan.ts";
import { barred, beforeIt, PORTALS, RINGS } from "./portalplan.ts";
import { annexed, crammed, inHall } from "./sortingplan.ts";
import { housed, spot as inVilla, VILLA } from "./villaplan.ts";

const PI = Math.PI, TAU = PI * 2, D = PI / 180, BODY = 0.24;
export const wrap = (a: number) => ((a % TAU) + TAU) % TAU;
/** An angle between a half turn to the left and a half turn to the right. */
export const swing = (a: number) => wrap(a + PI) - PI;
export const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function dice(seed: number) { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- The building ----

/** The roof of the wings, which is the floor of the sun room and the terrace: as high as the gallery's ceiling, and just under the sills of the Rotunda's windows. */
export const DECK = 5.9;
/** Where the wings begin and end, seen from the middle; how thick their outer wall is; how high their ceiling. */
export const IN = 13.3, OUT = 26, THICK = 0.6, CEILING = 5.3;
/** The outside of the Rotunda's own wall, and the top of the sun room's glass where it meets that wall. */
export const DRUM = 8.475, EAVE = 10.3, GLASS = 8.1;
/** The four wings, by the direction they lie in. The one in the south is the Sorting Hall. */
export const WINGS = [{ name: "east", angle: 0 }, { name: "south", angle: PI / 2 }, { name: "west", angle: PI }, { name: "north", angle: PI * 1.5 }] as const;
/** The wall between two pilasters is flat: where its windows are, counted from the middle of a wing, and where the corners. */
export const LIGHTS = [-34, -24, -14, 14, 24, 34].map((v) => v * D), CORNERS = [-39, -29, -19, -9, 9, 19, 29, 39].map((v) => v * D);
export const WINDOW = { w: 2.3, sill: 1.1, spring: 3.55 };
/** The great bay in the middle of three of the wings: the middle of its circle, and its radius. */
export const BAYS = { at: OUT - 0.6, r: 3.6, w: 2.1, sill: 0.75, spring: 3.75 };
/** Glazed openings in the terrace that light the wings: distance from the middle, and half their sizes along and across. */
/** The lamps on the terrace that light the dome from below, against the beds at the balustrade. */
export const FLOODS = { n: 8, r: 23.72, high: 0.42 }, flood = (k: number): [number, number] => { const a = ((k + 0.5) * Math.PI * 2) / FLOODS.n; return [Math.cos(a) * FLOODS.r, Math.sin(a) * FLOODS.r]; };
export const ROOFLIGHTS = { angles: [-34, -14, 14, 34].map((v) => v * D), r: 19.6, along: 2.2, across: 1.2 };
/** The way from one wing into the next, through the wall between them. */
export const PARTY = { r: 18.6, half: 1.25, spring: 2.5, thick: 0.3 };
/** The portico before the lobby, given in x and z, and its steps. */
export const PORTICO = { x0: -31.4, x1: -OUT, half: 5.6, steps: 1.5, high: 4.95 };
/** The inner wall of the wings has 24 sides: how far each is from the middle. */
export const WALLS = { inner: 13.36 };
/** The garden round the house lies lower than its floors. */
export const LOW = -0.6;

/** The stair from the gallery to the sun room, over the passage to the north, across from the lift: which way it goes, where it begins and ends, seen from the middle, and half its width. */
export const RISE = { angle: PI * 1.5, from: 8.3, to: 10.95, half: 0.5, open: 8.78, door: 7.7 };
export const riseAt = (along: number) => GALLERY + (DECK - GALLERY) * Math.min(1, Math.max(0, (along - RISE.from) / (RISE.to - RISE.from)));

/** Round stairs where two wings meet, from the garden and one of the wings up to the terrace. Angles within one are counted from the direction that leads outwards. */
export const TURRET = { r: 26.3, inner: 1.78, outer: 2.12, foot: 150 * D, climb: 390 * D, steps: 33, garden: 0, wing: 127 * D, top: PI, walk: 1.05, pole: 0.16 };
export const TURRETS = [0, 1, 2, 3].map((k) => { const a = PI / 4 + (k * PI) / 2; return { a, x: Math.cos(a) * TURRET.r, z: Math.sin(a) * TURRET.r }; });
/** Each turret is a world of its own. Between the lobby and the villa its walls tell how libraries were lost (frieze.ts); between the villa and the winter garden a painted garden climbs with the stairs (grove.ts); between the winter garden and the Sorting Hall it is a station of the Alphabet line (metro.ts); and between the Sorting Hall and the lobby a red thread runs through a tower of drawers (filing.ts). */
export const STORIED = 2, GARDENED = 3, LETTERED = 0, THREADED = 1;
/** How far the ring reaches where a turret stands: angles from the middle of the turret, and how far out its wall is there. Floors and ceilings end within that wall. */
export const REACH = (() => { const q = (TURRET.inner + TURRET.outer) / 2, t = q * Math.tan(PI / 8), side: [number, number] = [Math.atan2(q, TURRET.r - t), Math.hypot(q, TURRET.r - t)], front: [number, number] = [Math.atan2(t, TURRET.r - q), Math.hypot(t, TURRET.r - q)]; return [[-side[0], side[1]], [-front[0], front[1]], [0, TURRET.r - q], front, side] as [number, number][]; })();
/** How far the doors on the ground of a turret swing in. The one between the red thread and the lobby less far, or it would scrape along the knobs of the drawers. */
export const opens = (turret: number, side: number) => (turret === THREADED && side === 3 ? 1.95 : 2.18);
/** The nearest turret, and a place in it: how far from its pole, and the angle there. */
export function inTurret(x: number, z: number) {
  const t = TURRETS[Math.floor(wrap(Math.atan2(z, x)) / (PI / 2)) % 4], dx = x - t.x, dz = z - t.z;
  return { t, r: Math.hypot(dx, dz), g: wrap(Math.atan2(dz, dx) - t.a) };
}
/** How high its stair is, so far round from its foot. */
export const climbed = (g: number) => (DECK * g) / TURRET.climb;

// ---- The sun room ----

/** Which way a desk of the sun room lies, and how far from the middle. Nobody sits in the way of the stair, the doors or the lift, and there is room to walk where the wings have their middle. */
export const DESKS = { r: 12.0, w: 1.5, d: 0.72, high: 0.75, angles: Array.from({ length: 32 }, (_, k) => (k + 0.5) * (TAU / 32)).filter((a) => { const q = Math.abs(swing(a * 4) / 4), diagonal = PI / 4 - q; return q > 8 * D && diagonal > 5 * D && Math.abs(swing(a - 105 * D)) > 16 * D; }) };
/** Palms in pots, before the windows of the drum, and how far from the middle they stand. */
export const PALM = 9.25, PALMS = Array.from({ length: 12 }, (_, k) => (k * 30 + 7.5) * D).filter((a) => Math.abs(swing(a - 105 * D)) > 12 * D && Math.abs(swing(a - RISE.angle)) > 12 * D);

// ---- The land ----

export const WATER = -1.95;
const lump = (x: number, z: number, cx: number, cz: number, a: number, b: number) => Math.exp(-(((x - cx) / a) ** 2 + ((z - cz) / b) ** 2));
/** How much of a lake there is at a place: more than about 0.37 is water. */
export const lakeAt = (x: number, z: number) => lump(x, z, -76, -2, 17, 26) + 0.95 * lump(x, z, -64, -44, 15, 17) + 0.72 * lump(x, z, -92, 31, 15, 14);
/** The height of the ground, with the low hill on which the observatory stands. */
export function land(x: number, z: number) { return hill(x, z, lawn(x, z)); }
function lawn(x: number, z: number) {
  const r = Math.hypot(x, z), away = ease(38, 100, r), lake = lakeAt(x, z), west = ease(-0.2, 0.9, -x / (r || 1));
  const hills = ease(92, 330, r) * (25 - 13 * west) + ease(60, 200, r) * 2.4 * (1 - west);
  const swell = away * (Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) * 2.1 + Math.sin(x * 0.071 - z * 0.05) * 0.55) * ease(0.42, 0.02, lake);
  const h = LOW - 0.92 * west * ease(33, 56, r) + hills + swell - ease(0.27, 0.66, lake) * 2.5, dry = WATER + 0.55 - 9 * ease(0.2, 0.5, lake);
  return (h + dry + Math.sqrt((h - dry) ** 2 + 0.06)) / 2;                 // the higher of the two, without a crease: no hollow away from the lake lies under water
}

/** A smooth line through some places, as many points. */
function through(p: [number, number][], closed = false): [number, number][] {
  const out: [number, number][] = [], n = p.length, at = (k: number) => (closed ? p[(k + n) % n] : p[Math.max(0, Math.min(n - 1, k))]);
  for (let k = 0; k < (closed ? n : n - 1); k++) {
    const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)], m = Math.max(3, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.1));
    for (let j = 0; j < m; j++) { const t = j / m, q = (i: 0 | 1) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t); out.push([q(0), q(1)]); }
  }
  out.push(closed ? out[0] : p[n - 1]); return out;
}
/** The walk round the house, which wanders a little. */
const round = (a: number) => 37.4 + 1.9 * Math.sin(2 * a + 1) + 1.1 * Math.sin(3 * a);
const on = (deg: number, r = round(deg * D)): [number, number] => [Math.cos(deg * D) * r, Math.sin(deg * D) * r];
export interface Path { w: number; p: [number, number][]; name: string }
export const PATHS: Path[] = [
  { name: "drive", w: 4.2, p: through([[-34, 0], [-41, 5], [-47, 17], [-51, 34], [-66, 53], [-92, 62], [-128, 66], [-172, 84], [-240, 96]]) },
  { name: "round", w: 2.2, p: through(Array.from({ length: 24 }, (_, k) => on(k * 15)), true) },
  { name: "lake", w: 1.8, p: through([[-36, -6], [-43, -18], [-43, -42], [-54, -66], [-76, -70], [-92, -54], [-99, -31], [-106, -8], [-113, 14], [-111, 38], [-95, 52], [-76, 47], [-60, 37], [-50, 30]]) },
  { name: "east", w: 1.8, p: through([on(38), [47, 36], [66, 30], [86, 43], [112, 39]]) },
  { name: "north", w: 1.8, p: through([on(-52), [36, -48], [34, -70], [50, -90], [58, -103]]) },
  { name: "south", w: 1.8, p: through([on(82), [14, 57], [1, 77], [12, 104]]) },
  { name: "temple", w: 1.6, p: through([[-76, -70], [-81, -78], [-83, -84]]) },
  ...TURRETS.map((t): Path => ({ name: "door", w: 1.7, p: through([[Math.cos(t.a) * 29.6, Math.sin(t.a) * 29.6], on(t.a / D)]) })),
];
/** Gravel before the portico. */
export const COURT = { x: -36.6, z: 0, a: 5.4, b: 8.6 };
const cells = new Map<string, [number, number, number][]>(), CELL = 8;
const trodden = ({ w, p }: Path) => { for (const [x, z] of p) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `${Math.floor(x / CELL) + i},${Math.floor(z / CELL) + j}`; let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push([x, z, w / 2]); } };
PATHS.forEach(trodden);
/** How far a place is from the edge of the nearest path; less than nothing on it. Beyond some eight metres the answer is only "far". */
export function offPath(x: number, z: number) {
  let best = 9; for (const [px, pz, w] of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) best = Math.min(best, Math.hypot(x - px, z - pz) - w);
  return Math.min(best, (Math.hypot((x - COURT.x) / COURT.a, (z - COURT.z) / COURT.b) - 1) * COURT.a);
}
/** Whether flowers grow at a place against the house: 0 to 1, where 1 is next to the wall. Less than nothing where they do not. */
export function border(x: number, z: number) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), q = Math.abs(swing(a * 4) / 4) / D, wide = 2.6 + 0.5 * Math.sin(a * 9) + 0.25 * Math.sin(a * 23);
  if (q < 10.5 || q > 38.8 || r < OUT + 0.55 || r > OUT + 0.55 + wide || (x < 0 && Math.abs(z) < PORTICO.half + 0.8)) return -1;
  return 1 - (r - OUT - 0.55) / wide;
}

/** The round temple across the water. */
export const TEMPLE = { x: -84, z: -88, r: 3.5, columns: 3.06, step: 0.5, /** In the middle, a column with eight sides for the lost books: how far its sides are from its middle, and how high the bowl of light on it is. See lostbooks.ts. */ pillar: 0.75, bowl: 3.0, /** The gap between two columns through which one comes from the path: there the name is read, and the first book. */ front: 112.5 * D };
/** The small lamps under its beam: how far from the middle, how high, and how high the places are on which they shine. */
export const SPOT = { r: 2.5, high: 2.93, aim: 1.5 };
export const templeFloor = land(TEMPLE.x, TEMPLE.z) + TEMPLE.step;

export interface Bench { x: number; z: number; y: number; /** The way whoever sits there looks. */ look: number }
/** Benches along the walks, each with something to look at. */
export const BENCHES: Bench[] = ([["round", 0.04, 1], ["round", 0.2, 1], ["round", 0.31, 1], ["round", 0.44, 1], ["round", 0.56, 1], ["round", 0.7, 1], ["round", 0.82, 1], ["round", 0.94, 1], ["lake", 0.12, 1], ["lake", 0.27, 1], ["lake", 0.44, 1], ["lake", 0.6, 1], ["lake", 0.8, 1], ["east", 0.5, 1], ["north", 0.45, -1], ["south", 0.5, 1]] as const).map(([name, t, s]) => {
  const { w, p } = PATHS.find((q) => q.name === name)!, k = Math.floor(t * (p.length - 2)) + 1, [x, z] = p[k], dx = p[k + 1][0] - p[k - 1][0], dz = p[k + 1][1] - p[k - 1][1], l = Math.hypot(dx, dz);
  // On the outer side of the walk round the house one looks at the house, and by the lake at the water.
  let nx = (dz / l) * s, nz = (-dx / l) * s; if (name === "round" && nx * x + nz * z < 0) { nx = -nx; nz = -nz; } if (name === "lake" && lakeAt(x + nx * 6, z + nz * 6) > lakeAt(x, z)) { nx = -nx; nz = -nz; }
  const bx = x + nx * (w / 2 + 0.75), bz = z + nz * (w / 2 + 0.75); return { x: bx, z: bz, y: land(bx, bz), look: Math.atan2(-nz, -nx) };
});
/** Lamps in the garden: at the doors, before the portico, and here and there on the walk. */
export const POSTS: { x: number; y: number; z: number; /** How strong its lamp is, and its colour: see TINTS in light.ts. */ power: number; hue?: number }[] = [...TURRETS.flatMap((t) => [-1, 1].map((s) => [Math.cos(t.a) * 30.2 - Math.sin(t.a) * 1.35 * s, Math.sin(t.a) * 30.2 + Math.cos(t.a) * 1.35 * s])), [-33.6, -6.6], [-33.6, 6.6], ...[8, 68, 112, 200, 250, 292].map((a) => on(a, round(a * D) + 1.7))].map(([x, z], k) => ({ x, z, y: land(x, z), power: k < 8 ? 1.35 : 2.3 }));

// ---- Trees ----

export type Kind = "oak" | "beech" | "lime" | "copper" | "birch" | "cedar" | "willow" | "shrub";
export interface Tree { kind: Kind; x: number; y: number; z: number; h: number; yaw: number; tint: number }
/** Every tree of the park. The first are placed one by one, the others grow in clumps, on the far shore, and in a belt round it all. */
export const TREES: Tree[] = (() => {
  const r = dice(1748), out: Tree[] = [], taken = new Map<string, Tree[]>(), G = 9, key = (x: number, z: number) => `${Math.floor(x / G)},${Math.floor(z / G)}`;
  const put = (kind: Kind, x: number, z: number, h: number, tint = r()) => { const t: Tree = { kind, x, z, y: land(x, z) - 0.12, h, yaw: r() * TAU, tint }; out.push(t); const k = key(x, z); if (!taken.has(k)) taken.set(k, []); taken.get(k)!.push(t); };
  const room = (x: number, z: number, wide: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of taken.get(`${Math.floor(x / G) + i},${Math.floor(z / G) + j}`) ?? []) if (Math.hypot(t.x - x, t.z - z) < wide) return false; return true; };
  const dry = (x: number, z: number) => lakeAt(x, z) < 0.24, sight = (x: number, z: number) => x < -36 && x > -104 && Math.abs(z + (x + 36) * 0.06) < 21;       // what one looks along from the portico to the water
  const broad = (): Kind => { const v = r(); return v < 0.34 ? "oak" : v < 0.62 ? "beech" : v < 0.88 ? "lime" : v < 0.95 ? "copper" : "birch"; };
  const may = (x: number, z: number, wide: number, off: number) => Math.hypot(x, z) > 47 && dry(x, z) && !sight(x, z) && offPath(x, z) > off && Math.hypot(x - TEMPLE.x, z - TEMPLE.z) > 9 && room(x, z, wide);
  // One by one. The willows stand between the walk and the water: what they let hang reaches the ground, half their height all round.
  for (const [k, x, z, h] of [["cedar", -45, -29, 17.5], ["cedar", 45, 25, 18.5], ["cedar", -22, 53, 16], ["cedar", -98, -72, 16], ["copper", 29, -47, 17], ["oak", 56, -14, 16], ["beech", 21, 62, 19], ["lime", 61, 9, 19], ["oak", -9, -57, 17], ["beech", -31, -61, 18], ["lime", -3, 55, 18],
    ["willow", -61, -61.5, 10], ["willow", -68.5, 33.5, 9], ["willow", -105.5, 20.5, 10.5], ["willow", -76.5, -62.8, 9], ["willow", -89, -34, 10], ["birch", -64, 44, 12], ["birch", -66.5, 47, 11], ["birch", -62, 42, 12.5]] as [Kind, number, number, number][]) put(k, x, z, h);
  // Clumps in the open park, as Brown set them: a few of one sort, close together.
  for (let c = 0; c < 34; c++) {
    const a = r() * TAU, d = 60 + Math.sqrt(r()) * 95, cx = Math.cos(a) * d, cz = Math.sin(a) * d, kind = broad(), n = 2 + Math.floor(r() * 7), wide = 5 + n * 1.5;
    for (let k = 0; k < n * 3; k++) { const x = cx + (r() - 0.5) * wide * 2, z = cz + (r() - 0.5) * wide * 2; if (may(x, z, 5.5, 5.5)) put(r() < 0.82 ? kind : broad(), x, z, 13 + r() * 7); }
  }
  // Woods that hang over the far shore.
  for (let k = 0; k < 900; k++) { const x = -100 - r() * 90, z = -100 + r() * 190; if (dry(x, z) && lakeAt(x, z) > 0.0004 && may(x, z, 5, 5.5)) put(r() < 0.12 ? "cedar" : broad(), x, z, 12 + r() * 8); }
  // The belt that closes the park, and the hills behind it.
  for (let k = 0; k < 2600; k++) { const a = r() * TAU, d = 122 + r() * 78, x = Math.cos(a) * d, z = Math.sin(a) * d; if ((Math.sin(a * 5 + 1) + Math.sin(a * 3) > -0.9 || d > 150) && may(x, z, 6.2, 5.5)) put(broad(), x, z, 13 + r() * 8); }
  for (let k = 0; k < 3400; k++) { const a = r() * TAU, d = 200 + r() * 150, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.sin(x * 0.02) + Math.cos(z * 0.023) + Math.sin((x + z) * 0.011) > -0.25 && may(x, z, 7.5, 5)) put(broad(), x, z, 14 + r() * 8); }
  // Shrubs: rhododendrons by the water and at the edge of the woods, and a few at the doors, left to grow as they like.
  for (let k = 0; k < 2600; k++) { const x = -124 + r() * 82, z = -98 + r() * 162, v = lakeAt(x, z); if (v < 0.24 && v > 0.06 && offPath(x, z) > 2.8 && !sight(x, z) && Math.hypot(x - TEMPLE.x, z - TEMPLE.z) > 8 && r() < 0.35 && room(x, z, 3.1)) put("shrub", x, z, 1.7 + r() * 2.1); }
  for (let k = 0; k < 900; k++) { const a = r() * TAU, d = 108 + r() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d; if (may(x, z, 3.2, 2.8)) put("shrub", x, z, 1.8 + r() * 2); }
  for (const t of TURRETS) for (const s of [-1, 1]) { const d = 30.5 + 0.7 * r(), e = s * (2.75 + 0.3 * r()); put("shrub", Math.cos(t.a) * d - Math.sin(t.a) * e, Math.sin(t.a) * d + Math.cos(t.a) * e, 1.3 + 0.4 * r()); }
  for (const s of [-1, 1]) for (const [x, z, h] of [[-31.9, 8.7, 1.7], [-33.6, 10.4, 2.1], [-31.2, 11.2, 1.4]]) put("shrub", x + 0.4 * r(), s * (z + 0.4 * r()), h);
  return out;
})();
/**
 * The flowers on the observatory's hill are laid out as a galaxy, and one should see all of it from the air. So the copper beech has been
 * moved to the other side of the walk, no shrub grows there any more, and a tree whose crown would hang over it is lower, or gone.
 */
{
  const d = (t: Tree) => Math.hypot(t.x - HILL.x, t.z - HILL.z), broad = (t: Tree) => (t.kind === "birch" ? 0.22 : t.kind === "cedar" ? 0.55 : 0.4), copper = TREES.find((t) => t.kind === "copper")!; copper.x = 14; copper.z = -51; copper.y = land(copper.x, copper.z) - 0.12;
  for (let k = TREES.length - 1; k >= 0; k--) { const t = TREES[k], far = d(t); if (far > 50) continue; if (t.kind === "shrub") { if (far < 42) TREES.splice(k, 1); continue; } const h = Math.min(t.h, (far - 36.5) / broad(t)); if (h < 9) TREES.splice(k, 1); else t.h = h; }
}
/** So many of them were there before the observatory; the rest was planted for its garden. */
export const PLANTED = TREES.length;
ADDED.forEach(({ kind, x, z, h }, k) => { TREES.push({ kind, x, z, y: land(x, z) - 0.12, h, yaw: k * 2.4, tint: (k * 0.382 + 0.1) % 1 }); });
for (const { x, z, look } of SEATS) BENCHES.push({ x, z, y: land(x, z), look });
/** Where the drone can land: on the terrace, over the lobby, and on the lawn beside the drive. `look`: which way it stands there. */
export interface Pad { name: "terrace" | "garden"; x: number; z: number; y: number; r: number; look: number }
export const PADS: Pad[] = [{ name: "terrace", x: -19.6, z: 0, y: DECK + 0.03, r: 2.75, look: -PI / 2 }, { name: "garden", x: -43, z: 36, y: land(-43, 36) + 0.14, r: 3.3, look: -PI / 2 }];
// The way to the second was laid after the trees had been planted, so that they stand where they stood.
{ const [, p] = PADS, way: Path = { name: "pad", w: 1.6, p: through([[-50.6, 32.6], [-47.6, 34.4], [p.x - p.r + 0.4, p.z - 0.4]]) }; PATHS.push(way, { name: "pad", w: 2 * p.r + 0.7, p: [[p.x, p.z]] }); PATHS.slice(-2).forEach(trodden); }
// The way to the observatory leads straight on from the door of the painted garden, up its hill to the foot of the steps. It too was laid after the trees had been planted.
{ const disc = (u: number, r: number): Path => ({ name: "stars", w: 2 * r, p: [outOf(u, 0)] }); PATHS.push({ name: "stars", w: 2.0, p: through([on(-45), [32, -32], [42, -42], outOf(14.4, 0)]) }, disc(0, 10.7), disc(-10.3, 3.3), disc(14.9, 2.7)); PATHS.slice(-4).forEach(trodden); }
// The lanes of the maze, and the way to its gate.
for (const g of GRAVEL) { PATHS.push({ name: "maze", ...g }); trodden(PATHS.at(-1)!); }
// Round each teleportal on the ground there is gravel, and a short way from it to the nearest walk.
for (const p of PORTALS.slice(0, RINGS)) if (!p.deck) { const [a, b] = beforeIt(p, 0.7); let near: [number, number] = [a, b], best = 9; for (const w of PATHS) for (const q of w.p) { const d = Math.hypot(q[0] - a, q[1] - b); if (d < best) { best = d; near = q; } } PATHS.push({ name: "portal", w: 4.2, p: [[p.x, p.z]] }, { name: "portal", w: 1.5, p: through([[a, b], [(a + near[0]) / 2, (b + near[1]) / 2], near]) }); PATHS.slice(-2).forEach(trodden); }
// A shrub that stood where there is gravel now has moved back to its edge.
for (const p of PORTALS.slice(0, RINGS)) if (!p.deck) for (const t of TREES) { const far = Math.hypot(t.x - p.x, t.z - p.z), least = 2.1 + Math.max(0.1, t.h * 0.7 - 0.35); if (t.kind === "shrub" && far < least) { t.x = p.x + ((t.x - p.x) / far) * least; t.z = p.z + ((t.z - p.z) / far) * least; t.y = land(t.x, t.z) - 0.12; } }
/** Where nobody can walk because something grows or stands there: x, z and radius, by squares of the park. */
const solid = new Map<string, [number, number, number][]>(), SQUARE = 4;
const block = (x: number, z: number, r: number) => { for (let i = Math.floor((x - r - BODY) / SQUARE); i <= Math.floor((x + r + BODY) / SQUARE); i++) for (let j = Math.floor((z - r - BODY) / SQUARE); j <= Math.floor((z + r + BODY) / SQUARE); j++) { const k = `${i},${j}`; if (!solid.has(k)) solid.set(k, []); solid.get(k)!.push([x, z, r]); } };
for (const t of TREES) if (Math.hypot(t.x, t.z) < 130) block(t.x, t.z, t.kind === "shrub" ? t.h * 0.5 : t.h * 0.024 + 0.08);
for (const b of BENCHES) for (const s of [-0.6, 0, 0.6]) block(b.x - Math.sin(b.look) * s, b.z + Math.cos(b.look) * s, 0.3);
// A green lamp at the gate of the maze, over against its sign.
{ const a = MAZE.gate + 0.17, r = MAZE.walls[4] + 1.0, x = MAZE.x + Math.cos(a) * r, z = MAZE.z + Math.sin(a) * r; POSTS.push({ x, z, y: land(x, z), power: 1.5, hue: 3 }); }
for (const p of POSTS) block(p.x, p.z, 0.12);
for (const p of [HERE, LABEL, SIGN]) block(p.x, p.z, 0.12);
for (let k = 0; k < 8; k++) block(TEMPLE.x + Math.cos((k * PI) / 4) * TEMPLE.columns, TEMPLE.z + Math.sin((k * PI) / 4) * TEMPLE.columns, 0.26);
block(TEMPLE.x, TEMPLE.z, TEMPLE.pillar + 0.14);
/** The doors of the turrets stand in one's way on the terrace, since they are open whenever somebody is near. */
const AJAR = TURRETS.map((t) => [-1].map((way) => [0.25, 0.5, 0.75, 0.95].map((k) => { const c = Math.cos(t.a), s = Math.sin(t.a), over = 0.5 + 0.375 * k, out = way * (TURRET.outer + 0.06 + 0.927 * k); return [t.x + s * over + c * out, t.z - c * over + s * out]; })));
const clear = (x: number, z: number) => !(solid.get(`${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`) ?? []).some(([a, b, r]) => Math.hypot(x - a, z - b) < r + BODY);

// ---- The lobby ----

/**
 * The west wing: a vaulted hall of three aisles. Two rows of piers stand where the walls between its windows point; bookcases reach
 * from the outer row to the wall, so that every window has an alcove of its own, with a table and a seat under the sill.
 * Angles are counted from the middle of the wing, the front door, towards the south wing on the one side (less than nothing) and
 * the north wing on the other.
 */
export const LOBBY = {
  spokes: CORNERS, rows: [16.5, 21.9], pier: 0.33, spring: 2.6, crown: 5.5,
  model: { r: 19.2, half: 1.7 }, cases: [-29, -19, -9, 9, 19, 29].map((v) => v * D), stall: { from: 22.3, to: 25.28, half: 0.32 },
  table: { r: 23.62, w: 1.7, d: 0.8, high: 0.76 }, sill: { from: 24.86, high: 0.46 }, bench: { from: 20.7 * D, deep: 0.4, high: 0.46 },
  /** What stands on the round carpets, under the outer lamps. */ stands: [-24 * D, 24 * D], stand: 0.52,
  /** Crowns of light over the model and over the round carpets: where, how wide and of how many lights; how high they hang; and lanterns on the inner wall. */
  crowns: [{ t: 0, R: 0.86, n: 12 }, { t: -24 * D, R: 0.6, n: 8 }, { t: 24 * D, R: 0.6, n: 8 }], hang: 3.62, arms: [-39, -19, 19, 39].map((v) => v * D),
  /** Settles beside the front door: how far to one side, and how far from the middle. */ settle: { x: 2.72, half: 0.62, r: 24.78 },
};
/** A place in the lobby. */
export const inLobby = (t: number, r: number): [number, number] => [-Math.cos(t) * r, -Math.sin(t) * r];
/** How far the walls of the wing are at an angle: the inner one, which has a side for every fifteen degrees, and the outer one. */
export const wallsAt = (t: number): [number, number] => { const k = Math.round(t / STEP) * STEP, q = Math.abs(t) < 9 * D ? 0 : Math.sign(t) * (Math.floor((Math.abs(t) / D - 9) / 10) * 10 + 14) * D; return [WALLS.inner / Math.cos(t - k), ((OUT - THICK) * Math.cos(q ? 5 * D : 9 * D)) / Math.cos(t - q)]; };
/** Half shafts against the walls, which carry the vaults there. */
export const SHAFTS: [number, number][] = [...CORNERS.map((t): [number, number] => inLobby(t, WALLS.inner + 0.06)), ...[-39, 39].map((v): [number, number] => inLobby(v * D, OUT - THICK - 0.07)), ...LOBBY.rows.flatMap((r) => [-1, 1].map((s): [number, number] => inLobby(s * (PI / 4 - Math.asin((PARTY.thick + 0.03) / r)), r)))];
function furnished(x: number, z: number) {
  const r = Math.hypot(x, z), t = swing(Math.atan2(z, x) - PI), across = -z, along = -x, L = LOBBY, off = Math.abs(t);
  if (Math.abs(along - L.model.r) < L.model.half + 0.12 + BODY && Math.abs(across) < L.model.half + 0.12 + BODY) return true;
  if (L.spokes.some((s) => L.rows.some((d) => { const [a, b] = inLobby(s, d); return Math.hypot(x - a, z - b) < L.pier + 0.04 + BODY; })) || SHAFTS.some(([a, b]) => Math.hypot(x - a, z - b) < 0.27 + BODY)) return true;
  for (const s of L.cases) if (r * Math.cos(t - s) > L.stall.from - BODY && Math.abs(r * Math.sin(t - s)) < L.stall.half + 0.03 + BODY) return true;
  for (const s of LIGHTS) { const out = r * Math.cos(t - s), side = Math.abs(r * Math.sin(t - s)); if (Math.abs(out - L.table.r) < L.table.d / 2 + 0.02 + BODY && side < L.table.w / 2 + 0.02 + BODY) return true; if (Math.abs(t - s) < 5.2 * D && out > L.sill.from - BODY) return true; }
  if (Math.abs(Math.abs(across) - L.settle.x) < L.settle.half + BODY && along > L.settle.r - 0.24 - BODY) return true;
  if (off > L.bench.from - 0.01 && r < wallsAt(t)[0] + L.bench.deep + BODY) return true;
  return L.stands.some((s) => { const [a, b] = inLobby(s, L.model.r); return Math.hypot(x - a, z - b) < L.stand + BODY; });
}

// ---- Where one can stand ----

/** How high the floor of the lift is: it goes from the passage to the sun room and, in the other direction, to the stacks. */
export const car = { y: 0 }, LIFT = { x: -2.824, z: 10.54, r: 1.32 };
const lifted = (x: number, z: number, y: number) => Math.abs(car.y - y) < 0.05 && Math.hypot(x - LIFT.x, z - LIFT.z) < LIFT.r - BODY - 0.05;

/** The drone where it stands, as far as it is in anybody's way: a hull between four rings. `yaw`: which way it looks. In the air it is in nobody's. */
export const drone = { x: 0, y: 0, z: 0, yaw: 0, here: false };
function parked(x: number, z: number, y: number) {
  const dx = x - drone.x, dz = z - drone.z; if (!drone.here || Math.abs(y - drone.y) > 1 || dx * dx + dz * dz > 9) return false;
  const c = Math.cos(drone.yaw), s = Math.sin(drone.yaw), a = Math.abs(dx * c + dz * s), b = -dx * s + dz * c;
  return Math.hypot(a - 1.13, b < 0 ? b + 0.98 : b - 1.02) < 0.59 + BODY || (a / (0.5 + BODY)) ** 2 + (b / (1.5 + BODY)) ** 2 < 1;
}

/** "stars": within the observatory. */
export type Place = "room" | "wing" | "turret" | "sun" | "terrace" | "garden" | "stars";
/** Which part of the building a place belongs to. The Rotunda, its gallery, its passages and the stair up to the sun room are one. */
export function part(x: number, z: number, y: number): Place {
  const r = Math.hypot(x, z); if (r > 50) { const c = chamber(x, z, y + 0.1); return c === "hall" || c === "stair" || c === "dome" ? "stars" : "garden"; }
  if (r > 23.5 && inTurret(x, z).r < TURRET.outer) return "turret";
  if (y > DECK - 0.6) return r < IN ? (r < DRUM ? "room" : "sun") : r < OUT + 0.3 ? "terrace" : "garden";
  if (r < IN - 0.1) return annexed(x, z) ? "wing" : "room";
  if (r < OUT - THICK / 2) return "wing";
  const q = Math.round(wrap(Math.atan2(z, x)) / (PI / 2)) % 4;
  return q !== 2 && Math.hypot(x - Math.cos((q * PI) / 2) * BAYS.at, z - Math.sin((q * PI) / 2) * BAYS.at) < BAYS.r - 0.2 ? "wing" : "garden";
}
/** Whether a place is one that the ways of the old rooms (route.ts) do not know. */
export const abroad = (x: number, z: number, y: number) => { const p = part(x, z, y); return (p !== "room" && !(p === "wing" && inHall(x, z))) || (p === "room" && (y > GALLERY + 0.05 || (y > 3 && Math.hypot(x, z) > CASE) || (y < 1 && Math.hypot(x, z) > 12.35 && z < 9))); };

/** The axis a place is nearest to: how far out along it, and how far to one side. */
function axis(x: number, z: number) { const q = Math.round(wrap(Math.atan2(z, x)) / (PI / 2)) % 4, c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q]; return { q, along: x * c + z * s, across: -x * s + z * c }; }

function wings(x: number, z: number): number | null {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), { q, along, across } = axis(x, z);
  // Through the doors at the ends of the passages, which lead into three of the wings.
  if (r < IN + 0.3 + BODY) return (along > 12.2 && Math.abs(across) < WING.door.w / 2 - BODY + 0.06) || (annexed(x, z, BODY) && !crammed(x, z, BODY)) ? 0 : null;
  // The bays, and the door to the portico.
  const bay = Math.hypot(along - BAYS.at, across);
  if (r > OUT - THICK - BODY) { if (q === 2) return Math.abs(across) < 1 - BODY && along < OUT + 0.5 ? 0 : null; if (!(along > 22 && bay < BAYS.r - 0.35 - BODY)) return null; }
  const t = inTurret(x, z); if (t.r < TURRET.outer + BODY) return Math.abs(swing(t.g - TURRET.wing)) * t.r < 0.27 ? 0 : null;
  const p = swing(a - (Math.floor(wrap(a) / (PI / 2)) * PI) / 2 - PI / 4), off = r * Math.sin(p);           // how far from the wall between two wings
  if (Math.abs(off) < PARTY.thick + BODY && Math.abs(r - PARTY.r) > PARTY.half - BODY) return null;
  if (q === 2 && Math.abs(swing(a - PI)) < PI / 4 && furnished(x, z)) return null;
  if (Math.abs(swing(a)) < PI / 4 && grown(x, z, BODY)) return null;
  if (Math.abs(swing(a + PI / 2)) < PI / 4 && housed(x, z, BODY)) return null;
  if (Math.abs(swing(a - PI / 2)) < PI / 4 && crammed(x, z, BODY)) return null;
  return 0;
}
/** Up on the roof of the wings: the sun room within the glass, the terrace without. */
function roof(x: number, z: number, y: number): number | null {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), { q, along, across } = axis(x, z), diagonal = Math.abs(swing((a - PI / 4) * 4) / 4) * r;
  if (r < DRUM + 0.34 + BODY) return null;
  if (q === 3 && Math.abs(across) < RISE.half + 0.1 + BODY && along > RISE.open - 0.1 - BODY && along < RISE.to) return null;
  if (r < IN + 0.1 + BODY && r > IN - 0.1 - BODY) return diagonal < 0.75 - BODY ? DECK : null;
  if (r < IN) {
    const c = Math.hypot(x - LIFT.x, z - LIFT.z); if (c < 1.55 + BODY) return lifted(x, z, y) || (Math.abs(car.y - y) < 0.05 && x < LIFT.x - 0.8 && Math.abs(z - LIFT.z) < 0.5) ? DECK : null;
    for (const g of DESKS.angles) { const c = Math.cos(g), s = Math.sin(g), out = x * c + z * s - DESKS.r, side = -x * s + z * c; if (out > -DESKS.d / 2 - 0.55 && out < DESKS.d / 2 + BODY && Math.abs(side) < (out < -DESKS.d / 2 - BODY ? 0.28 : DESKS.w / 2) + BODY) return null; }
    for (const g of PALMS) if (Math.hypot(x - Math.cos(g) * PALM, z - Math.sin(g) * PALM) < 0.34 + BODY) return null;
    return DECK;
  }
  if (barred(x, z, true)) return null;
  if (r > OUT - 0.42 - BODY || AJAR.some(([top]) => top.some(([a, b]) => Math.hypot(x - a, z - b) < 0.06 + BODY))) return null;
  const t = inTurret(x, z); if (t.r < TURRET.outer + BODY) return Math.abs(swing(t.g - TURRET.top)) * t.r < 0.27 ? DECK : null;
  for (const w of WINGS) for (const l of ROOFLIGHTS.angles) { const c = Math.cos(w.angle + l), s = Math.sin(w.angle + l); if (Math.abs(x * c + z * s - ROOFLIGHTS.r) < ROOFLIGHTS.along + 0.3 + BODY && Math.abs(-x * s + z * c) < ROOFLIGHTS.across + 0.3 + BODY) return null; }
  for (let k = 0; k < FLOODS.n; k++) { const [u, v] = flood(k); if (Math.hypot(x - u, z - v) < 0.24 + BODY) return null; }
  if (planted(r, a) && Math.abs(r - (r > 19 ? 24.5 : 14.45)) < 0.42 + BODY) return null;
  return DECK;
}
/** Whether the beds of the terrace, along the glass and along the balustrade, are planted at an angle. They leave the doors and the turrets free. */
const span = (r: number) => (r > 19 ? [9 * D, 41 * D] : [7 * D, 42 * D]);
export const planted = (r: number, a: number) => { const off = Math.abs(swing((a - PI / 4) * 4) / 4), [u, v] = span(r); return off > u && off < v; };
/** Each of those beds: how far from the middle it lies, and between which angles. */
export const BEDS = [14.45, 24.5].flatMap((r) => [0, 1, 2, 3].flatMap((k) => { const [u, v] = span(r), a = PI / 4 + (k * PI) / 2; return [{ r, from: a + u, to: a + v }, { r, from: a - v, to: a - u }]; }));
function turret(x: number, z: number, y: number): number | null {
  const { r, g } = inTurret(x, z), door = (at: number) => Math.abs(swing(g - at)) * r < 0.27;
  // Through one of its three doors.
  if (r > TURRET.inner - BODY) return (y < 0.42 && (door(TURRET.garden) || door(TURRET.wing))) ? 0 : y > DECK - 0.42 && door(TURRET.top) ? DECK : null;
  if (r < TURRET.pole + BODY * 0.6) return null;
  const from = wrap(g - TURRET.foot), heights = [from, from + TAU].filter((v) => v <= TURRET.climb + 0.35).map((v) => Math.min(DECK, climbed(v)));
  // Its floor, as far as one can stand upright under the stair. The first steps go up from it.
  if (y < 0.42 && from > 122 * D) return 0;
  let best: number | null = null; for (const h of heights) if (Math.abs(h - y) < 0.42 && (best === null || Math.abs(h - y) < Math.abs(best - y))) best = h;
  return best;
}
/** The two leaves of the front door, which stand open on the portico whenever somebody is near: points along each. */
const LEAVES: [number, number][] = [-1, 1].flatMap((side) => Array.from({ length: 7 }, (_, k): [number, number] => { const d = (k / 6) * 0.99, a = 112 * D; return [-(OUT * Math.cos(9 * D) + 0.06 + d * Math.sin(a)), side * (1 - d * Math.cos(a))]; }));
function garden(x: number, z: number): number | null {
  const r = Math.hypot(x, z);
  if (x < PORTICO.x1 + 0.6 && x > PORTICO.x0 - PORTICO.steps && Math.abs(z) < PORTICO.half - BODY) {
    if (LEAVES.some(([a, b]) => Math.hypot(x - a, z - b) < 0.04 + BODY)) return null;
    if (x > PORTICO.x0 - 0.05) { for (let k = 0; k < 6; k++) if (Math.hypot(x + 30.75, z - (-PORTICO.half + 0.65 + (k * (2 * PORTICO.half - 1.3)) / 5)) < 0.45 + BODY) return null; if (r < OUT + 0.1 + BODY) return Math.abs(z) < 1 - BODY ? 0 : null; return 0; }
    return Math.max(land(x, z), (LOW * (PORTICO.x0 - x)) / PORTICO.steps);
  }
  // Before the doors of the turrets there are a few steps down.
  const t = inTurret(x, z), dx = x - t.t.x, dz = z - t.t.z, out = dx * Math.cos(t.t.a) + dz * Math.sin(t.t.a), side = -dx * Math.sin(t.t.a) + dz * Math.cos(t.t.a);
  if (out > TURRET.outer - 0.1 && out < TURRET.outer + 1.5 && Math.abs(side) < 0.78) return Math.min(0, Math.max(LOW, (-(out - TURRET.outer - 0.35) / 1.15) * -LOW));
  if (out > 0 && out < TURRET.outer + 0.9 && Math.abs(side) < 1.02) return null;          // nor does one step off them sideways where they are high
  if (t.r < TURRET.outer + 0.35 + BODY || r < OUT + 0.4 + BODY || (x < 0 && Math.abs(z) < PORTICO.half + 0.35 + BODY && x > PORTICO.x0 - PORTICO.steps)) return null;
  const { q, along, across } = axis(x, z); if (q !== 2 && Math.hypot(along - BAYS.at, across) < BAYS.r + 0.35 + BODY) return null;
  if (border(x, z) > 0.03 || whitebed(x, z) > 0.03 || barred(x, z, false) || grownIn(x, z)) return null;
  if (r > 126) return null;
  const temple = Math.hypot(x - TEMPLE.x, z - TEMPLE.z); if (temple < TEMPLE.r + 0.7 && clear(x, z)) return temple < TEMPLE.r ? templeFloor : land(x, z) + TEMPLE.step * (1 - (temple - TEMPLE.r) / 0.7);
  const h = Math.hypot(x - PADS[1].x, z - PADS[1].z) < PADS[1].r ? PADS[1].y : land(x, z); return h < WATER + 0.16 || !clear(x, z) ? null : h;
}

/** The floor for someone whose feet are at `y` in any of these parts; null where they cannot stand; undefined where the place belongs to the old rooms, which walk.ts knows. */
export function outer(x: number, z: number, y: number): number | null | undefined {
  const r = Math.hypot(x, z); if (parked(x, z, y)) return null; const high = starry(x, z, y); if (high !== undefined) return high;
  if (y > GALLERY - 0.42 && r < IN) {                                                  // up from the gallery, over the passage to the north
    const { q, along, across } = axis(x, z);
    if (q === 3 && along > RISE.door - 0.35 && along < RISE.to + 0.05 && Math.abs(across) < RISE.half - BODY + 0.12) { const h = riseAt(along); return Math.abs(h - y) < 0.42 ? h : null; }
    if (y < GALLERY + 0.42) return undefined;
  }
  if (y < 1.4 && r > IN && r < 21) { const h = crossing(x, z); if (h !== undefined) return h !== null && Math.abs(h - y) < 0.42 ? h : null; }          // over the lily pool
  if (r > 23.6 && r < 29 && inTurret(x, z).r < TURRET.outer) return turret(x, z, y);
  if (y > DECK - 0.42) return roof(x, z, y);
  if (y < 0.42 && y > -0.42 && r < IN + 0.3 && r > DRUM && annexed(x, z)) return wings(x, z);
  if (r < 13.02 && (!(r > 12.2 && y < 0.42) || (x < -0.7 && z > 0 && z < 12.25))) return undefined;
  if (y > 0.42 && r < OUT - 0.3) return undefined;
  if (r < OUT + 0.42 && !(x < -OUT + 0.2 && Math.abs(z) < 1)) { if (y > 0.42) return null; const w = wings(x, z); if (w !== null || r < OUT) return w; }
  const { q, along, across } = axis(x, z); if (q !== 2 && y > -0.2 && Math.hypot(along - BAYS.at, across) < BAYS.r - 0.35 - BODY) return (q === 0 && grown(x, z, BODY)) || (q === 3 && housed(x, z, BODY)) || (q === 1 && crammed(x, z, BODY)) ? null : 0;
  const h = garden(x, z); return h === null || Math.abs(h - y) > 0.55 ? null : h;
}
/** Which wings one may see from one of them, wherever one stands in it: the next one only if the door between them is in sight, and the one across only if both doors on the way are. Door k is between the wings k and k + 1: east, south, west, north. */
export function neighbours(x: number, z: number, door: (k: number) => boolean) {
  const own = annexed(x, z) ? 1 : (Math.round(Math.atan2(z, x) / (PI / 2)) + 4) % 4, open = [0, 1, 2, 3].map(door); return [0, 1, 2, 3].map((w) => { const on = (w - own + 4) % 4, at = (k: number) => open[(own + k + 4) % 4]; return on === 0 || (on === 1 && at(0)) || (on === 3 && at(-1)) || (on === 2 && ((at(0) && at(1)) || (at(-1) && at(-2)))); });
}
export const ARCH_ANGLES = ARCHES.map((a) => a.corner * STEP);

// ---- What can be seen of the garden from within the wings ----

type Gate = { x: number; z: number; /** Along the opening. */ u: number; v: number; half: number };
const gate = (x: number, z: number, a: number, half: number): Gate => ({ x, z, u: -Math.sin(a), v: Math.cos(a), half });
/** The columns of the villa, as slim as they are at the top. */
const COLUMNS = VILLA.spokes.flatMap((t) => VILLA.rows.map((r) => inVilla(t, r)));
/** Where on the far opening, from -1 to 1, one sees it through the near one, past the columns of the villa and the Rotunda. */
const sights = (x: number, z: number, near: Gate, far: Gate) => Array.from({ length: 33 }, (_, k) => ((k - 16) / 16) * 0.98).filter((s) => {
  const p = far.x + far.u * far.half * s - x, q = far.z + far.v * far.half * s - z, X = near.x - x, Z = near.z - z, det = near.u * q - p * near.v; if (Math.abs(det) < 1e-9) return false;
  const t = (near.u * Z - X * near.v) / det; if (t < 0 || t > 1 || Math.abs((p * Z - q * X) / det) > near.half) return false;
  const l = p * p + q * q, off = (a: number, b: number) => { const k = Math.max(0, Math.min(1, ((a - x) * p + (b - z) * q) / l)); return Math.hypot(x + p * k - a, z + q * k - b); };
  return off(0, 0) > 13.2 && COLUMNS.every(([a, b]) => off(a, b) > VILLA.column * 0.85);
});
const FRONT_DOOR = { ...gate(-OUT + 0.1, 0, PI, 1.02), high: 3.7 };
/** The doors between the wings. */
export const PARTING = [0, 1, 2, 3].map((k) => { const a = PI / 4 + (k * PI) / 2; return gate(Math.cos(a) * PARTY.r, Math.sin(a) * PARTY.r, a + PI / 2, PARTY.half); });
const TURRET_GATES = TURRETS.map((t) => { const at = (g: number, half: number) => gate(t.x + Math.cos(t.a + g) * TURRET.outer, t.z + Math.sin(t.a + g) * TURRET.outer, t.a + g, half); return { a: t.a, near: at(TURRET.wing, 0.75), far: at(TURRET.garden, 0.75) }; });
const PIERS_AT = LOBBY.rows.flatMap((r) => LOBBY.spokes.map((t) => inLobby(t, r)));
/** Whether a pier or a bookcase of the lobby stands between two places. */
function hidden(x: number, y: number, z: number, p: number, q: number, r: number) {
  const dx = p - x, dz = r - z, l = dx * dx + dz * dz; if (PIERS_AT.some(([a, b]) => { const k = Math.max(0, Math.min(1, ((a - x) * dx + (b - z) * dz) / l)); return Math.hypot(x + dx * k - a, z + dz * k - b) < LOBBY.pier * 0.92; })) return true;
  const { from, to, half } = LOBBY.stall;
  return LOBBY.cases.some((t) => { const c = -Math.cos(t), s = -Math.sin(t), o = [x * c + z * s, -x * s + z * c, y], d = [(p - x) * c + (r - z) * s, -(p - x) * s + (r - z) * c, q - y]; let a = 0, b = 1; for (const [k, lo, hi] of [[0, from, to], [1, -half + 0.02, half - 0.02], [2, 0, 2.44]]) { if (Math.abs(d[k]) < 1e-9) { if (o[k] < lo || o[k] > hi) return false; continue; } const u = (lo - o[k]) / d[k], v = (hi - o[k]) / d[k]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return a < b; });
}
/** Every window has painted glass or shows a picture of the garden, so from inside a wing the garden itself shows only through the front door and through the turrets. Which of them can be seen through, wherever one looks, how wide what one sees is (as an angle), and whether the lake lies beyond: the front door first, then the turrets. The house hides those on its other side. */
export function outlook(x: number, y: number, z: number): { front: boolean; lo: [number, number, number]; hi: [number, number, number]; lake: boolean; wide: number; /** Which turret it is. */ turret?: number }[] {
  const out: ReturnType<typeof outlook> = [], F = FRONT_DOOR, all = Array.from({ length: 13 }, (_, k) => (k - 6) / 6);
  const wet = (g: Gate, at: number[]) => at.some((s) => { const p = g.x + g.u * g.half * s - x, q = g.z + g.v * g.half * s - z, l = Math.hypot(p, q); for (let d = l; d < 130; d += 3) if (lakeAt(x + (p / l) * d, z + (q / l) * d) > 0.2) return true; return false; });
  const wide = (g: Gate, part: number) => { const l = Math.hypot(g.x - x, g.z - z); return (part * 2 * g.half * Math.abs((g.x - x) * g.v - (g.z - z) * g.u)) / l / Math.max(l, 0.5); };
  const west = Math.abs(swing(Math.atan2(z, x) - PI)) < PI / 4, at = (west ? all : PARTING.filter((a) => a.x < 0).flatMap((a) => sights(x, z, a, F))).filter((s) => { for (let k = 0; k <= 9; k++) if (!hidden(x, y, z, F.x, 0.05 + (k / 9) * F.high, F.z + F.v * F.half * s)) return true; return false; });
  if (at.length) out.push({ front: true, lo: [F.x - 0.2, 0, -F.half], hi: [F.x + 0.2, F.high, F.half], lake: wet(F, at), wide: wide(F, west ? at.length / all.length : at.length / 33) });
  for (const [k, t] of TURRET_GATES.entries()) { const at = Math.cos(Math.atan2(z, x) - t.a) > -0.2 ? sights(x, z, t.near, t.far) : []; if (at.length) out.push({ front: false, turret: k, lo: [t.near.x - 0.8, 0, t.near.z - 0.8], hi: [t.near.x + 0.8, 2.6, t.near.z + 0.8], lake: wet(t.far, at), wide: wide(t.far, at.length / 33) }); }
  return out;
}
