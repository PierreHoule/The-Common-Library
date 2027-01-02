// The Selected Collection in the north wing, after the Villa of the Papyri at Herculaneum: its measures, and what stands in one's
// way there. Plain arithmetic, tested without a browser. Angles are counted in degrees from the middle of the wing, which lies to
// the north: more than nothing towards the winter garden in the east. Distances are from the middle of the house.

const D = Math.PI / 180;
export type P2 = [number, number];
/** A place in the wing, on the floor: x and z. */
export const spot = (t: number, r: number): P2 => [Math.sin(t * D) * r, -Math.cos(t * D) * r];

export interface Herm { at: P2; turn: number; head: number; foot: P2; name: string; /** Who looks the other way, if it has two faces. */ back?: string; /** Of bronze, as the one that was found at Herculaneum, and not of marble. */ bronze?: boolean; says: string }
/** The sites in the order of the mosaic, and the colours of their tags. */
export const VILLA = {
  /** The painted wall: how high it is, and where its bands begin: the black foot, the black line and the frieze. */
  wall: { high: 4.78, foot: 0.807, line: 3.478, frieze: 3.6225 },
  /** Two rows of columns, the beams they carry, and the ceilings of the aisles and of the middle. */
  spokes: [-39, -29, -19, -9, 9, 19, 29, 39], rows: [17.0, 22.2], column: 0.28, beam: 4.07, aisle: 4.92, middle: 5.3,
  /** Two pools under the rooflights: from the middle of each, and from the middle of the house. */
  pools: [-14, 14], pool: { from: 18.35, to: 20.85, half: 6.3, rim: 0.16, deep: 0.24, water: 0.03 },
  sea: { r: 19.6, R: 2.2 },
  /** The bay: the middle of its floor, the curved bench round it, and the case with the burnt scroll. */
  bay: { r: 25.4, from: 2.36, to: 2.86, half: 84, seat: 0.55 }, glass: { r: 25.5, w: 1.3, d: 0.76 },
  machine: { t: -29.5, r: 19.9, R: 0.85, turn: -1.25 },
  table: { t: 29.6, r: 20.0, R: 0.48, high: 0.605 }, /** How far each couch stands from the table, and on which side. */ couches: [[0, 1.42], [90, 1.5], [-90, 1.5]] as P2[], couch: { w: 2.0, d: 0.86, seat: 0.58 },
  basket: { t: 24.6, r: 18.75, R: 0.175 },
  /**
   * Ancient portraits on squared shafts: where, how each is turned from looking outwards, which of the scans, what its plaque says, and what one is told.
   * `foot` is the middle of its foot, as it was scanned. Epicurus and Zeno face one another before the bay with the burnt scroll. Epicurus has his friend at his back.
   */
  herms: [
    { at: [-8, 23.1], turn: -Math.PI / 2 - 8 * D, head: 0, foot: [0.001, 0], name: "Epicurus", back: "Metrodorus", says: "Epicurus, back to back with his friend Metrodorus. Zeno faces him across the floor. Both taught in Athens in the same years, and they agreed on very little. From a plaster cast in Vienna." },
    { at: [8, 23.1], turn: Math.PI / 2 + 8 * D, head: 4, foot: [0.002, -0.044], name: "Zeno", says: "Zeno of Citium, the first of the Stoics. Epicurus faces him across the floor. Both taught in Athens in the same years, and they agreed on very little. From a plaster cast in Copenhagen." },
    { at: [-23.4, 14.05], turn: -0.6, head: 2, foot: [0.006, -0.047], name: "Pseudo-Seneca", bronze: true, says: "For centuries he was taken for Seneca. Nobody knows who he is. A bronze of him was found in the Villa of the Papyri. From a plaster cast in Copenhagen." },
    { at: [23.4, 14.05], turn: 0.6, head: 5, foot: [-0.014, -0.036], name: "Plato", says: "Plato. From a plaster cast in Copenhagen." },
    { at: [-19, 24.7], turn: Math.PI, head: 1, foot: [0.004, -0.025], name: "A bearded head", bronze: true, says: "Some see Plato in him, others Dionysus or Priapus, who were gods. A bronze of him was found in the Villa of the Papyri. From a plaster cast in Copenhagen." },
    { at: [19, 24.7], turn: Math.PI, head: 3, foot: [0.002, -0.006], name: "Homer", says: "Homer, as a sculptor imagined him. Nobody knows what he looked like. From a plaster cast in Copenhagen." },
  ] as Herm[],
  /** Lamps of bronze, each with one flame: how high, and where. */
  stand: 1.55, /** They keep to the walls and stand close beside columns, so that no passage is narrower for them. */ lamps: [[-5.9, 13.72], [5.9, 13.72], [-27.2, 17.0], [27.2, 17.0], [-43.5, 22.0], [43.5, 22.0], [-37.2, 17.0], [37.2, 17.0], [-10.6, 25.15], [10.6, 25.15], [-27, 25.15], [27, 25.15], [-36.5, 25.15], [36.5, 25.15]] as P2[],
  /** Two deer and a piglet: where, how each is turned, and half the size of its plinth. */
  deer: [[13.0, 21.45, 2.5], [17.4, 21.42, 0.1]] as [number, number, number][], piglet: [-5.2, 22.5] as P2, dolphin: [-14, 19.6] as P2,
  /** Cabinets of pigeonholes on the inner wall: which of its sides, how far along it, and how many holes go in a row. */
  cabinets: [[-3, 1.03, 7], [-1, 0, 20], [1, 0, 20], [3, -1.03, 7]] as [number, number, number][], hole: 0.145, tiers: 12, low: 0.53, deep: 0.45,
};
/** The four walls between which the scrolls lie, and how many they hold: three to a hole. */
export const HOLES = VILLA.cabinets.reduce((n, [, , k]) => n + k * VILLA.tiers, 0), HELD = HOLES * 3, /** And as many more in the leather box by the couches. */ IN_BASKET = 10;

const INNER = 13.36, circles: [number, number, number][] = [
  ...VILLA.spokes.flatMap((t) => VILLA.rows.map((r): [number, number, number] => [...spot(t, r), VILLA.column])),
  ...VILLA.herms.map((h): [number, number, number] => [...spot(...h.at), h.back ? 0.31 : 0.26]), ...VILLA.lamps.map(([t, r]): [number, number, number] => [...spot(t, r), 0.12]),
  [...spot(...VILLA.piglet), 0.26], [...spot(VILLA.machine.t, VILLA.machine.r), VILLA.machine.R], [...spot(VILLA.table.t, VILLA.table.r), VILLA.table.R], [...spot(VILLA.basket.t, VILLA.basket.r), VILLA.basket.R],
];
/** Things with corners: the middle, the direction of the long side, and half the sizes. */
const boxes: [number, number, number, number, number][] = [
  ...VILLA.deer.map(([t, r, a]): [number, number, number, number, number] => { const [x, z] = spot(t, r); return [x, z, -a - Math.PI / 2, 0.49, 0.21]; }),
  ...VILLA.couches.map(([a, d]): [number, number, number, number, number] => { const [x, z, look] = couchAt(a, d); return [x, z, look + Math.PI / 2, VILLA.couch.w / 2, VILLA.couch.d / 2]; }),
  [...spot(0, VILLA.glass.r), 0, VILLA.glass.w / 2, VILLA.glass.d / 2],
];
/** Where a couch stands, and which way whoever sits on it looks: at the table. */
export function couchAt(a: number, d: number): [number, number, number] { const [x, z] = spot(VILLA.table.t, VILLA.table.r), g = (VILLA.table.t - 90 + a) * D; return [x + Math.cos(g) * d, z + Math.sin(g) * d, g + Math.PI]; }
/** Whether something stands where someone would be who takes up so much room. */
export function housed(x: number, z: number, body: number): boolean {
  const V = VILLA, r = Math.hypot(x, z), t = Math.atan2(x, -z) / D; if (z > 0) return false;
  if (circles.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + body)) return true;
  if (boxes.some(([a, b, g, l, w]) => { const c = Math.cos(g), s = Math.sin(g), u = (x - a) * c + (z - b) * s, v = -(x - a) * s + (z - b) * c; return Math.abs(u) < l + body && Math.abs(v) < w + body; })) return true;
  const P = V.pool, side = (body + P.rim) / r / D + 0.5; if (V.pools.some((p) => r > P.from - P.rim - body && r < P.to + P.rim + body && Math.abs(t - p) < P.half + side)) return true;
  for (const [k, at, n] of V.cabinets) { const g = k * 15 * D, out = r * Math.cos(t * D - g), along = r * Math.sin(t * D - g); if (out < INNER + V.deep + body && Math.abs(along - at) < (n * V.hole + 0.36) / 2 + body) return true; }
  const u = -z - V.bay.r, d = Math.hypot(u, x); return u > 0 && d > V.bay.from - 0.04 - body && Math.abs(Math.atan2(x, u)) < (V.bay.half + 3) * D + body / d;
}
