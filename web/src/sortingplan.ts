// The Sorting Hall in the south wing, with the androids' room beside it: its measures, what stands in one's way there, where its
// lamps hang and where its people work. Plain arithmetic, tested without a browser. Angles are counted in degrees from the middle
// of the wing, which lies to the south: more than nothing towards the lobby in the west, where Catalina works, and less towards the
// winter garden in the east, where Aquinas does. Distances are from the middle of the house.

import { engined, inWorks } from "./liftplan.ts";

const D = Math.PI / 180;
export type P2 = [number, number];
/** A place in the wing, on the floor: x and z. */
export const spot = (t: number, r: number): P2 => [-Math.sin(t * D) * r, Math.cos(t * D) * r];
/** The other way round: the angle and the distance of a place. */
export const placeOf = (x: number, z: number): P2 => [Math.atan2(-x, z) / D, Math.hypot(x, z)];
/** The heading of whoever stands at an angle and looks at the middle of the house, or away from it. 0 looks along +z. */
export const inward = (t: number) => Math.atan2(Math.sin(t * D), -Math.cos(t * D)), outwardly = (t: number) => Math.atan2(-Math.sin(t * D), Math.cos(t * D));

export const SORTING = {
  inner: 13.36, outer: 25.4, high: 5.5, bayHigh: 5.2,
  /** Tables that follow the curve: from which angle to which, how near and how far, and how high. */
  counter: { from: -30, to: -13, r0: 20.95, r1: 21.65, h: 1.05 }, table: { from: 13, to: 32, r0: 20.95, r1: 22.1, h: 0.95 },
  bench: { from: 10.3, to: 37.7, r0: 24.7, r1: 25.38, h: 0.97 }, low: { from: -37.7, to: -10.3, r0: 24.82, r1: 25.4, h: 1.05 },
  /** The round table in the bay. */
  wheel: { r: 25.35, R: 1.25, h: 0.885 }, subjects: ["PHILOSOPHY", "SCIENCE", "HEALTH", "BUSINESS", "HOME", "EDUCATION", "LITERATURE", "SOFTWARE"],
  /** What stands against the walls between the wings: how far from the middle of the house, how long, and how deep. */
  gauge: { r: 22.15, y: 2.3, R: 0.69 }, east: [[22.15, 4.3, 0.56], [15.55, 2.8, 0.54]] as [number, number, number][], west: [[22.15, 4.06, 0.44], [15.35, 3.26, 0.44]] as [number, number, number][],
  /** Openings in the wall towards the Rotunda, by the angle of its side: how wide, and where the arch begins. */
  hatch: { t: 15, w: 1.45, spring: 1.75, /** The slot for its gate: between which depths in the wall, and how far it goes into it. */ slot: { back: -0.175, front: -0.085, deep: 0.17 } }, lift: { t: 30, w: 0.95, spring: 1.6 }, arch: { t: -30, w: 2.17, spring: 1.66 },
  register: { t: -15, along: 0.15, w: 2.4, d: 0.55 }, scale: { t: -38.6, r: 15.0, R: 0.56 }, hampers: [[-35.2, 15.3], [9.3, 21.9], [21.2, 14.3]] as P2[], tubes: [[-12.6, 21.95], [33.2, 21.75]] as P2[],
  /** Where they stand when there is nothing to fetch, and where the cart waits: angle and distance. */
  aquinas: [-21.5, 22.3] as P2, catalina: [22, 22.68] as P2, cart: [-34.6, 21.0] as P2,
};
/** The androids' room between the hall and the Rotunda: from the drum to the back of the hall's wall, and from passage to passage. */
export const DEN = {
  r0: 8.58, r1: 13.06, high: 3.25, side: 1.6,
  /** Four alcoves in one row along the hollow side of the room, so that whoever rests there faces the others. */
  alcoves: [["AQUINAS", -48], ["CATALINA", -57], ["LIBERACE", -66], ["", -75]] as [string, number][], alcove: { w: 0.96, d: 0.72, r: 13.0, stand: 12.6, high: 0.115 },
  bench: { t: -37.5, r: 8.98, w: 2.7, d: 0.72 }, stand: { t: -51.5, r: 10.0, R: 0.47 }, seat: { t: -66, r: 8.86, w: 1.7, d: 0.46 }, drawers: { along: 10.6, w: 2.5, d: 0.44 },
};

/** Lamps: angle, distance, height, how far they reach, how strong they are, and whether they shine only downwards. */
export type Lamp = [t: number, r: number, y: number, range: number, power: number, down: boolean];
const polar = (x: number, z: number): P2 => [Math.atan2(z, x) / D, Math.hypot(x, z)];
export const DOMES: [number, number, number][] = [[15.8, 21.55, 2.25], [22.5, 21.55, 2.25], [29.2, 21.55, 2.25], [-15.8, 21.35, 2.35], [-21.5, 21.35, 2.35], [-27.2, 21.35, 2.35], [0, 26.0, 2.6]];
export const GLOBES: [number, number, number][] = [[-39, 18.2, 3.6], [-19, 18.2, 3.6], [19, 18.2, 3.6], [39, 18.2, 3.6], [-9, 17.6, 3.6], [9, 17.6, 3.6]];
export const BANKERS: P2[] = [[-15, 21.4], [-28.2, 21.4]], DEN_DOMES: [number, number, number][] = [[-41, 9.7, 2.15], [-33.5, 10.6, 2.35], [-66, 10.4, 2.35]];
export const HALL_LAMPS: Lamp[] = [
  ...DOMES.map(([t, r, y]): Lamp => [t, r, y - 0.05, 4.6, 1.5, true]), ...GLOBES.map(([t, r, y]): Lamp => [t, r, y, 9, 3.0, false]),
  ...BANKERS.map(([t, r]): Lamp => [t, r - 0.02, 1.36, 2.4, 0.42, true]), [...polar(12.95, 3.55), 1.95, 2.8, 0.7, false], [-18.6, 13.64, 1.62, 2.2, 0.42, true],
  // In the hoist for goods. It reaches no farther than its own walls and the floor before them.
  [15, 12.74, 2.1, 2.4, 1.0, true],
];
export const DEN_LAMPS: Lamp[] = [...DEN_DOMES.map(([t, r, y]): Lamp => [t, r, y - 0.05, 5.4, 2.5, true]), ...DEN.alcoves.map(([, t]): Lamp => [t, 12.5, 1.93, 3.0, 0.75, false])];

// ---- What stands in one's way ----

const S = SORTING, arcs = [S.counter, S.table, S.bench, S.low].map((q, k) => ({ ...q, r0: q.r0 - (k === 0 ? 0.19 : 0.02), r1: q.r1 + 0.04 }));
const circles: [number, number, number][] = [
  [...spot(0, S.wheel.r), S.wheel.R + 0.16], [...spot(S.scale.t, S.scale.r), S.scale.R], ...S.hampers.map(([t, r]): [number, number, number] => [...spot(t, r), 0.52]), ...S.tubes.map(([t, r]): [number, number, number] => [...spot(t, r), 0.19]),
  [...spot(DEN.stand.t, DEN.stand.r), DEN.stand.R],
];
/** How far along a side of the inner wall something is, and how far before it. More than nothing along is towards the west. */
const before = (t: number, r: number, side: number): P2 => [r * Math.sin((t - side) * D), r * Math.cos((t - side) * D)];
/** Whether something stands where someone would be who takes up so much room. */
export function crammed(x: number, z: number, body: number): boolean {
  const [t, r] = placeOf(x, z); if (r < S.inner - 0.4) return t > 0 ? engined(x, z, body) : denned(x, z, t, r, body); if (Math.abs(t) > 45) return false;
  if (circles.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + body)) return true;
  if (arcs.some((q) => { const side = body / r / D; return r > q.r0 - body && r < q.r1 + body && t > q.from - 0.3 - side && t < q.to + 0.3 + side; })) return true;
  // Against the walls between the wings: how far along each, and how far before it.
  for (const [side, list] of [[-1, S.east], [1, S.west]] as const) { const g = (45 - side * t) * D, along = r * Math.cos(g), off = r * Math.sin(g) - 0.3; if (list.some(([at, w, d]) => off < d + body && Math.abs(along - at) < w / 2 + body)) return true; }
  const R = S.register, [u, v] = before(t, r, R.t); return v < S.inner + R.d + body && Math.abs(u + R.along) < R.w / 2 + body;
}
function denned(x: number, z: number, t: number, r: number, body: number) {
  const A = DEN.alcoves, side = (0.68 + body) / 12.6 / D; if (r > DEN.alcove.r - DEN.alcove.d - 0.05 - body && t > A[A.length - 1][1] - side && t < A[0][1] + side) return true;
  if (circles.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + body)) return true;
  if ([DEN.bench, DEN.seat].some((q) => { const [u, v] = before(t, r, q.t); return v < q.r + q.d / 2 + body && Math.abs(u) < q.w / 2 + body; })) return true;
  const q = DEN.drawers; return x < DEN.side + q.d + body && Math.abs(z - q.along) < q.w / 2 + body;
}
/** Whether a place is in the androids' room, or in the arch that leads to it. */
export function inDen(x: number, z: number, body = 0): boolean {
  if (x < DEN.side + body || z < DEN.side + body) return false; const [t, r] = placeOf(x, z), [u, v] = before(t, r, S.arch.t);
  return r > DEN.r0 + body && (r < DEN.r1 - body || (Math.abs(u) < S.arch.w / 2 - body && v < S.inner + (body && 0.55)));
}

/** Whether a place is in one of the two rooms between the hall and the Rotunda. */
export const annexed = (x: number, z: number, body = 0) => inDen(x, z, body) || inWorks(x, z, body);
/** Whether a place is in the hall, in its bay, in the androids' room or in the machine room of the lift. */
export const inHall = (x: number, z: number) => annexed(x, z) || (Math.hypot(x, z) > 13.12 && Math.abs(Math.atan2(x, z)) < Math.PI / 4 && (Math.hypot(x, z) < 25.7 || Math.hypot(x, z - 25.4) < 3.4));

// ---- Who goes where ----

const line = (p: P2[]): P2[] => p.map(([t, r]) => spot(t, r));
/** Ways through the hall, as places on the floor. */
export const WAYS = {
  /** Where the cart stands when it has been drawn out of the hatch, and the way on which it is pushed from there, by its middle; from the end of that way it goes straight to its place by the counter. */
  out: spot(15, 15.35), goods: line([[4, 18.1], [-8, 18.7], [-20, 18.8], [-28, 19.1]]),
  /** Where the cart comes up, and where one stands to draw it out. */
  hatch: spot(15, 12.78), before: spot(15, 13.95),
  /** Where Catalina goes from time to time: to a press, and to the shelves of work in hand. */
  press: spot(24.5, 24.02), shelves: spot(40.0, 22.1),
};
/** Where a visitor goes who asks for something, and what they then look at. */
type Place = [[number, number, number], [number, number, number]];
const stand = (t: number, r: number, to: P2, y: number): Place => { const [x, z] = spot(t, r), [a, b] = spot(...to); return [[x, 0, z], [a, y, b]]; };
export const STANDS = {
  counter: stand(-21.5, 19.75, S.aquinas, 1.22), table: stand(22, 19.7, S.catalina, 1.16), gauge: stand(-37.6, 20.4, [-43.6, 22.15], 2.05), register: stand(-15, 15.0, [-15, 13.7], 1.3), cart: stand(-32.0, 19.7, S.cart, 0.75),
};
