// The plan of the Rotunda, in metres. A 24-sided room: facet k spans corners k and k + 1, 15 degrees apart.
// Angles run from +x towards +z. The visitor arrives on the +z side, facing the Selected Collection at -z.

import { STANDS } from "./sortingplan.ts";

export const FACETS = 24;
export const STEP = (Math.PI * 2) / FACETS;
export const CASE = 7.6;            // front of the bookcases
export const WALL = 7.96;
export const EDGE = 6.6;            // inner edge of the gallery
export const GALLERY = 3.3;
export const SPRING = 10.2;         // where the dome begins
export const RISE = 6.6;
export const EYE = 1.62;
export const HALF = 0.845;          // half the clear width of a shelf

export const ARCHES = [             // each takes the two facets on either side of its corner
  { corner: 18, name: "SELECTED COLLECTION" },
  { corner: 0, name: "WINTER GARDEN" },
  { corner: 6, name: "SORTING HALL · CLOSED STACKS" },
  { corner: 12, name: "LOBBY" },
];
export const isArch = (k: number) => k % 6 === 0 || k % 6 === 5;
export const isWindow = (k: number) => k % 2 === 0;

export const GROUND_ROWS = { base: 0.62, pitch: [0.365, 0.35, 0.34, 0.335, 0.33] };
export const GALLERY_ROWS = { base: GALLERY + 0.3, pitch: [0.345, 0.335, 0.33, 0.325] };
export const BOARD = 0.028;

/** The iron stair. Its last step ends on the line from its pole straight out to the gallery, at `angle`. A landing follows, and the gallery is one step above that. */
export const STAIR = { angle: 4 * STEP, r: 5.75, outer: 0.93, steps: 13, turn: (19 * Math.PI) / 180, rise: GALLERY / 15 };
export const STAIR_X = Math.cos(STAIR.angle) * STAIR.r;
export const STAIR_Z = Math.sin(STAIR.angle) * STAIR.r;
/** The landing: a quarter of a circle. Its corner touches the gallery's edge straight out from the pole, one side runs along that edge, and its curve goes back to the pole. The gap in the balustrade is over it, from `gap[0]` to `gap[1]`. */
export const LANDING = { y: GALLERY - STAIR.rise, wide: 0.93, gap: [0.05, 0.95], mid: 0.49, deep: (EDGE - 0.07) / Math.cos(STEP / 2) - STAIR.r };
const [UX, UZ, FX, FZ] = [Math.cos(STAIR.angle), Math.sin(STAIR.angle), -Math.sin(STAIR.angle + STEP / 2), Math.cos(STAIR.angle + STEP / 2)], CORNER = STAIR.r + LANDING.deep;
/** A place counted from the landing's corner: so far along the gallery's edge, and so far in towards the pole. */
export const onLanding = (a: number, b: number): [number, number] => [UX * (CORNER - b) + FX * a, UZ * (CORNER - b) + FZ * a];
/** The same the other way round. */
export const byLanding = (x: number, z: number): [a: number, b: number] => { const dx = x - UX * CORNER, dz = z - UZ * CORNER, n = FZ * UX - FX * UZ; return [(dz * UX - dx * UZ) / n, (dz * FX - dx * FZ) / n]; };
/** The lamp at the foot of the stair and the signs at both of its ends. The lamp's place is one of 26 in a ring round the room, which is how lamps are lit. */
export const NEWEL = (() => { const a = (5 / 26) * Math.PI * 2, r = 5.45, x = Math.cos(a) * r, z = Math.sin(a) * r, g = STAIR.angle + 0.146, d = EDGE + 0.07; return { r, x, z, high: 2.42, sign: [x, 2.1, z], top: [Math.cos(g) * (d + 0.03), GALLERY + 2.0, Math.sin(g) * (d + 0.03)] } as { r: number; x: number; z: number; high: number; sign: [number, number, number]; top: [number, number, number] }; })();
export const DESK = { inner: 1.62, outer: 2.3, height: 1.06, gap: [17, 18] };
export const CABINETS = [{ angle: (137 * Math.PI) / 180, d: 4.7 }, { angle: (231 * Math.PI) / 180, d: 4.7 }];

// The reading desk: the lift for books on the left, the lectern, then the box where books go back. It stands just out
// of the morning sun. Its angle is that of a lamp in a ring of 24, which is how the lamps are lit.
// x runs to the reader's right, z towards the reader, who stands on the side of the room's centre.
export const LECTERN = { angle: 13 * STEP, d: 4.9, height: 1.03, slope: (32 * Math.PI) / 180, lamp: { z: -0.24, y: 1.63 },
  lift: { x: -0.62, w: 0.46, deep: 0.42, high: 2.2 }, back: { x: 0.5, w: 0.3 }, left: -0.92, right: 0.7, half: 0.27 };
/** The librarian's way up: a round platform in the floor, on a ram, that rises to a gate in the gallery's balustrade. */
export const HOIST = { corner: 22, angle: 22 * STEP, d: 6.2, r: 0.34 };
/** Where the balustrade is open for that gate. The gap over the landing of the stair is in the facet after `STAIR.angle`. */
export const OPENINGS = [HOIST.corner];
/** Where a cabinet's one working drawer is, on either side of it. */
export const DRAWER = { x: -0.605, y: 0.888, w: 0.232, h: 0.12, z: 0.29, deep: 0.27 };

// The Sorting Hall, beyond the arch opposite the Selected Collection. One room with two places in it: Aquinas's counter
// to the left of whoever comes in, Catalina's table to the right. Places here are given in the room's own x and z.
// `seam` is where the light, the reflections and the lamps of one room give way to those of the other: in the doorway.
export const WING = { z0: 13.3, seam: 13.12, door: { w: 1.5, spring: 1.6, z: 12.995 } };
/** The lift to the Closed Stacks: the middle of its car, in a shaft of its own beside the passage to the wing. The way in is a doorway in the passage's wall, as wide as twice `half`. */
export const LIFT = { x: -2.824, z: 10.54, half: 0.52, high: 2.08, car: 1.32 };
/** The size of the cart that brings what was ordered. */
export const CART = { w: 1.06, d: 0.5, h: 1.12 };
/** Where a visitor stands for each part of the Sorting Hall and for the lift, and what they look at. */
export const STATIONS = { ...STANDS, grille: [[0.05, 0, LIFT.z], [LIFT.x, 1.35, LIFT.z]] } as const satisfies Record<string, [[number, number, number], [number, number, number]]>;
export type Station = keyof typeof STATIONS;
/** Whether somebody stands in the lift or in its doorway, off the passage. */
export const inLift = (x: number, z: number) => x < -0.9 && x > -4.5 && Math.abs(z - LIFT.z) < LIFT.car;

export interface Slot { facet: number; level: 0 | 1; row: number; y: number; clear: number }

/** Shelves in reading order: case by case to the right, top shelf first. */
export function slots(): Slot[] {
  const out: Slot[] = [];
  for (const level of [0, 1] as const) {
    const rows = level ? GALLERY_ROWS : GROUND_ROWS;
    for (let i = 0; i < FACETS; i++) {
      const facet = (18 + i) % FACETS;
      if (isArch(facet)) continue;
      const ys: number[] = [];
      let y = rows.base;
      for (const p of rows.pitch) { ys.push(y); y += p; }
      for (let row = rows.pitch.length - 1; row >= 0; row--)
        out.push({ facet, level, row, y: ys[row], clear: rows.pitch[row] - BOARD });
    }
  }
  return out;
}

/** Distance from the centre measured square to the nearest facet, so walls are at a constant value. */
export function depth(x: number, z: number) {
  const a = Math.atan2(z, x), off = ((a % STEP) + STEP) % STEP - STEP / 2;
  return Math.hypot(x, z) * Math.cos(off);
}
