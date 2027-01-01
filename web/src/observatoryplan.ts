// The plan of the observatory on its hill in the north-east of the park, in metres: a round hall whose floor is a map of the universe, a
// stair in a small tower at the back, a terrace, and on that the room under the dome. Plain arithmetic, tested without a browser. It has a
// measure of its own: from the middle of its floor, u towards the porch, which looks at the house, v to the left of whoever stands there
// and looks inwards, and h up from the floor of the hall. Its angles run from u towards v.

const PI = Math.PI, TAU = PI * 2, D = PI / 180, BODY = 0.24, S2 = Math.SQRT1_2;
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The hill: level on top as far as `flat`, and gone at `foot`. */
export const HILL = { x: 58, z: -58, top: 1.85, flat: 15.2, foot: 39 };
/** The height of the ground with the hill on it, where it would be `h` without. */
export function hill(x: number, z: number, h: number) {
  const dx = x - HILL.x, dz = z - HILL.z, d = Math.hypot(dx, dz); if (d > 44) return h;
  return h + (HILL.top - h) * ease(HILL.foot + 4 * Math.sin(2 * Math.atan2(dz, dx) + 0.8), HILL.flat, d);
}

export const OBSERVATORY = {
  x: HILL.x, z: HILL.z, /** The floor of the hall, over the steps before it. */ floor: HILL.top + 0.96, plinth: 0.96,
  /** The corners of its wall, the round of the hall within, and its ceiling. */ wall: 8.72, hall: 8.0, high: 4.45,
  /** The terrace and the floor of the room under the dome, its wall without and within, where the dome begins, how wide it is, and half the breadth of its slit. */
  deck: 5.0, drum: 4.8, room: 4.45, spring: 7.6, dome: 4.86, slit: 0.72,
  /** The stair: two turns less a little, from the side of the hall back to the same side on the terrace. */
  tower: { u: -10.3, outer: 1.95, inner: 1.6, pole: 0.14, foot: 70 * D, climb: 650 * D, steps: 30, walk: 0.98, high: 7.75 },
  /** The porch: how far it reaches, half its breadth, and how deep its six steps are. */ porch: { u: 11.6, half: 2.35, steps: 6, deep: 2.16 },
  door: { half: 0.8, spring: 2.25 }, /** The ways into the stair, on to the terrace, and into the dome. */ arch: { half: 0.5, spring: 1.5 }, hatch: { half: 0.47, spring: 1.36 },
  /** The pier that carries the telescope from the ground up and touches nothing: in the hall and under the dome. How high over that floor the telescope turns, and how far it reaches forwards and back. */
  pier: 0.8, stand: 0.64, pivot: 2.72, front: 3.35, tail: 2.5,
  /** The four exhibits: where their middle is, and how much room each takes. The dome of Norton, the eclipse machine, the black hole, and the two ends of a star. */
  norton: { a: 52 * D, r: 3.35, R: 0.84, top: 1.18 }, eclipse: { a: -50 * D, r: 3.35, R: 0.8 }, hole: { a: 122 * D, r: 5.86, R: 0.74, high: 1.62 }, ends: { a: -124 * D, r: 5.7, half: 1.26 },
  benches: [90 * D, -90 * D], bench: { r: 6.95, half: 0.98, deep: 0.27 }, /** The desk under the dome. */ desk: { a: 62 * D, r: 3.72, half: 0.66, deep: 0.3 },
};
const O = OBSERVATORY;
/** From its own measure to the garden's, and back. */
export const outOf = (u: number, v: number): [number, number] => [O.x - S2 * (u + v), O.z + S2 * (u - v)];
export const into = (x: number, z: number): [number, number] => [S2 * (z - O.z - x + O.x), -S2 * (x - O.x + z - O.z)];
/** An angle of the building as one of the garden. */
export const TURNED = 135 * D;
/** Places in its own measure by angle and distance. */
export const round = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
/** The stair of its tower as the ones in the turrets of the house are given: see ways.ts. */
export const STARWELL = (() => { const [x, z] = outOf(O.tower.u, 0), { foot, climb, steps, inner, outer, pole, walk } = O.tower; return { a: TURNED, x, z, foot, climb, steps, inner, outer, pole, walk, top: 0, base: O.floor, deck: O.deck, doors: [0], upper: [0] }; })();

/** How far before or behind a thing that stands at an angle one is, and how far to its side. */
const before = (u: number, v: number, a: number, r: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a); return [u * c + v * s - r, -u * s + v * c]; };
const box = (u: number, v: number, a: number, r: number, deep: number, half: number) => { const [p, q] = before(u, v, a, r); return Math.abs(p) < deep + BODY && Math.abs(q) < half + BODY; };
/** The leaves of its doors, which stand open for whoever is near: points along each. */
const LEAVES: [number, number][] = [-1, 1].flatMap((s) => [0.2, 0.45, 0.72].map((k): [number, number] => [7.96 - k * 0.995, s * (O.door.half + 0.03 + k * 0.1)]));
const TOP_LEAF: [number, number][] = [0.2, 0.5, 0.85].map((k): [number, number] => [-8.3 + k * 0.34, -O.arch.half - 0.02 - k * 0.94]), DOME_LEAF: [number, number][] = [0.2, 0.5, 0.8].map((k): [number, number] => [-4.36 + k * 0.84, O.hatch.half + 0.02 + k * 0.38]);
const at = (u: number, v: number, p: [number, number][], r = 0.05) => p.some(([a, b]) => Math.hypot(u - a, v - b) < r + BODY);
/** What stands in the hall. */
function shown(u: number, v: number) {
  const r = Math.hypot(u, v), N = O.norton, E = O.eclipse, H = O.hole; if (r < O.pier + 0.26 + BODY * 0.8) return true;
  for (const e of [N, E]) { const [a, b] = round(e.a, e.r); if (Math.hypot(u - a, v - b) < e.R + BODY) return true; }
  const [a, b] = round(H.a, H.r); if (Math.hypot(u - a, v - b) < H.R + BODY) return true;
  // The glass with the two ends, and the book before it.
  const [p, q] = before(u, v, O.ends.a, O.ends.r); if (Math.abs(p) < 0.3 + BODY && Math.abs(q) < O.ends.half + BODY) return true; if (Math.hypot(p + 0.95, q) < 0.36 + BODY) return true;
  return O.benches.some((c) => box(u, v, c, O.bench.r, O.bench.deep, O.bench.half)) || at(u, v, LEAVES);
}
/** What stands under the dome. */
const mounted = (u: number, v: number) => Math.hypot(u, v) < O.stand + BODY || box(u, v, O.desk.a, O.desk.r, O.desk.deep, O.desk.half) || at(u, v, DOME_LEAF);

/** How high the stair is so far round from its foot. */
export const wound = (a: number) => (O.deck * a) / O.tower.climb;
/** How high one stands in the observatory: null where one cannot, and undefined outside it. */
export function starry(x: number, z: number, y: number): number | null | undefined {
  const [u, v] = into(x, z), r = Math.hypot(u, v); if (r > 16) return undefined; const h = y - O.floor, T = O.tower, w = u - T.u, t = Math.hypot(w, v), to = (k: number) => O.floor + k, upper = h > O.deck - 0.42, lower = h < 0.42;
  if (h < -1.6) return r < 9.4 ? null : undefined; if (h > O.deck + 1.2) return undefined;
  if (t < T.inner - BODY) {
    if (t < T.pole + BODY * 0.6) return null; const g = wrap(Math.atan2(v, w) - T.foot); if (lower && g > 246 * D) return to(0);
    let best: number | null = null; for (const a of [g, g + TAU]) if (a < T.climb + 0.35) { const s = Math.min(O.deck, wound(a)); if (Math.abs(s - h) < 0.42 && (best === null || Math.abs(s - h) < Math.abs(best - h))) best = s; } return best === null ? null : to(best);
  }
  // Through its two doors.
  if (w > 0 && Math.abs(v) < O.arch.half - BODY + 0.03 && u < -7.7) { if (lower && h > -0.42) return to(0); if (upper && u < -7.84) return at(u, v, TOP_LEAF) ? null : to(O.deck); }
  if (t < T.outer + 0.16 + BODY) return null;
  if (upper) {
    if (r < O.room - BODY) return mounted(u, v) ? null : to(O.deck); if (u < -4.1 && u > -5.2 && Math.abs(v) < O.hatch.half - BODY + 0.04) return to(O.deck);
    return r > O.drum + 0.14 + BODY && Math.max(r * Math.cos((wrap(Math.atan2(v, u)) % (PI / 8)) - PI / 16)) < 8.46 - BODY && !at(u, v, TOP_LEAF) ? to(O.deck) : r < 9.4 ? null : undefined;
  }
  if (h > 0.42) return r < 9.4 ? null : undefined;
  if (r < O.hall - BODY) return h < -0.42 || shown(u, v) ? null : to(0);
  const P = O.porch, side = Math.abs(v); if (u > 0 && u < 9 && side < O.door.half - BODY + 0.02) return h < -0.42 ? null : at(u, v, LEAVES) ? null : to(0);
  if (u > 8.55 + BODY && u < P.u && side < P.half - BODY) return h < -0.42 || [0.78, 1.8].some((c) => Math.hypot(u - 11.25, side - c) < 0.21 + BODY) || (u < 8.9 + BODY && side > 1.62 - BODY) ? null : to(0);
  if (u >= P.u && u < P.u + P.deep && side < P.half - BODY) return to((-O.plinth * (u - P.u)) / P.deep);
  return r < 9.1 + BODY || (u > 0 && u < P.u + P.deep + (side < P.half - BODY ? 0 : 0.1) && side < P.half + 0.34 + BODY) ? null : undefined;
}
/** How high the porch and its steps are, seen from the garden, or far below the ground elsewhere. */
export function stepped(x: number, z: number) { const [u, v] = into(x, z), P = O.porch; return u > 8.6 && u < P.u + P.deep && Math.abs(v) < P.half ? O.floor - (O.plinth * Math.max(0, u - P.u)) / P.deep : -99; }

export type Room = "hall" | "stair" | "dome" | "terrace" | "porch" | null;
/** Which part of it a place belongs to, if any. `y`: where somebody's feet are, or a little above. */
export function chamber(x: number, z: number, y: number): Room {
  const [u, v] = into(x, z), r = Math.hypot(u, v), h = y - O.floor, t = Math.hypot(u - O.tower.u, v); if (r > 14.5 || h < -0.4 || h > 9) return null;
  if (t < O.tower.inner + 0.05 && h < O.tower.high) return "stair"; if (h < O.deck - 0.55) return r < O.hall + 0.25 || (u < 0 && Math.abs(v) < 0.6 && u > O.tower.u) ? "hall" : u > 0 && u < O.porch.u + 1 && Math.abs(v) < O.porch.half ? "porch" : null;
  return r < O.room + 0.16 && h < O.spring + O.dome ? "dome" : r < 8.9 && h < O.deck + 2.2 ? (u < -8.3 && Math.abs(v) < 0.5 ? "stair" : "terrace") : null;
}
/** What a flying thing must stay above: the roof of every part of it, or nothing. */
export function roofed(x: number, z: number) {
  const [u, v] = into(x, z), r = Math.hypot(u, v); if (Math.hypot(u - O.tower.u, v) < O.tower.outer + 0.2) return O.floor + 10; if (r < O.dome + 0.3) return O.floor + O.spring + Math.sqrt(Math.max(0, (O.dome + 0.35) ** 2 - r * r));
  return r < 9.4 ? O.floor + O.deck + 1.7 : u > 0 && u < 12.2 && Math.abs(v) < 2.6 ? O.floor + 5.1 : -99;
}

/** The lamps of the hall, in its own measure: globes on every other pillar, four over the pier, one over each exhibit, and two in the stair. Then the red ones under the dome. */
export const PILLARS = Array.from({ length: 16 }, (_, k) => (k + 0.5) * (PI / 8));
export interface StarLamp { u: number; v: number; h: number; range: number; power: number; down: boolean }
const exhibits = [[O.norton.a, 3.12, 2.95, 4.6], [O.eclipse.a, 3.3, 2.95, 2.6], [O.hole.a, 5.1, 3.3, 2.6], [O.ends.a, 4.3, 3.1, 4.2]];
export const HUNG = exhibits.map(([a, r, h]) => [...round(a, r), h] as [number, number, number]);
export const HALL_LIGHTS: StarLamp[] = [
  ...PILLARS.filter((_, k) => k % 2 === 1).map((a): StarLamp => { const [u, v] = round(a, 7.5); return { u, v, h: 3.02, range: 6.2, power: 1.55, down: false }; }),
  ...[45, 135, 225, 315].map((a): StarLamp => { const [u, v] = round(a * D, 1.9); return { u, v, h: 4.2, range: 6.4, power: 3.4, down: true }; }),
  ...exhibits.map(([a, r, h, power]): StarLamp => { const [u, v] = round(a, r); return { u, v, h: h - 0.06, range: 4.6, power, down: true }; }),
  { u: O.tower.u + 0.9, v: -1.1, h: 2.3, range: 4.6, power: 1.3, down: false }, { u: O.tower.u - 0.9, v: 1.05, h: 6.9, range: 5.2, power: 1.5, down: false },
];
/** Under its porch, and on either side of the steps: across, to the side, height, reach and strength. */
export const PORCH_LIGHTS: [number, number, number, number, number][] = [[9.95, 0, 2.62, 9, 1.3], ...[-1, 1].map((s): [number, number, number, number, number] => [O.porch.u + O.porch.deep - 0.12, s * (O.porch.half + 0.18), 1.22, 8, 0.75])];
export const DOME_LIGHTS: StarLamp[] = [25, 118, 222, 305].map((a) => { const [u, v] = round(a * D, O.room - 0.3); return { u, v, h: O.deck + 1.72, range: 6.5, power: 1.5, down: false }; }).concat([{ u: round(O.desk.a + 0.13, O.desk.r)[0], v: round(O.desk.a + 0.13, O.desk.r)[1], h: O.deck + 1.2, range: 2.6, power: 0.7, down: false }]);
/** The probes of its light: a grid in its own measure, for the hall with the stair and then for the room under the dome. A floor lies between, so neither may take light from the other. */
export const STARGRID = { u: -12.4, v: -8.8, U: 21.6, V: 17.6, nu: 48, nv: 40, hall: { h: -0.1, high: 4.8, n: 8 }, dome: { h: 4.95, high: 7.6, n: 10 } };
export const STAR_LAYERS = STARGRID.hall.n + STARGRID.dome.n, STAR_PROBES = STARGRID.nu * STARGRID.nv * STAR_LAYERS;
