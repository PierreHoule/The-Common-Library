// The plan of the Closed Stacks, in metres. Plain arithmetic, tested without a browser.
//
// A six-sided shaft, one floor for each file of the index, and from each of its sides a canyon with a gallery along either wall. The rows of an
// aisle stand along the left wall going out and along the right wall coming back, so that whoever walks on, round the rim to the
// next aisle and down the stair to the next floor, passes the whole web in the order of its addresses.
//
// A canyon has its own frame: u to the right of whoever looks outwards, v outwards from the middle of the shaft. Heights go down: floor 0 is at 0.

export const LEVEL = 2.9, BAY = 1.8, SHELVES = 6, PER = 40, EACH = SHELVES * PER, SIDES = 6;
/** The walls of the shaft, the edge of its gallery, where the first bay begins, the front of the cases, the edge of the walk before them. */
export const WALLS = 15, RIM = 13, START = 16.2, FRONT = 4.2, LEDGE = 2.8;
export const BASE = 0.2, PITCH = 0.375, WIDE = BAY - 0.09;
/** Every so many bays a footbridge crosses the canyon, and every third bay has a lamp. */
export const CROSS = 24, LAMP = 3;
export const TOWER = { car: 1.25, r: 1.55, landing: 2.45 };
export const SPIRAL = { at: 18.45, outer: 1.0, wall: 1.22, steps: 16, rest: Math.PI / 2 };
export const RISE = LEVEL / SPIRAL.steps;
const TAU = Math.PI * 2, BODY = 0.24, SIXTH = Math.PI / 3;

export interface Aisle { rows: number; first: string | null; last: string | null }
export interface Where { floor: number; aisle: number; row: number }
export interface Spot { side: -1 | 1; bay: number; shelf: number; slot: number }

export const heading = (wing: number) => -Math.PI / 2 + wing * SIXTH;
export const abroad = (wing: number, u: number, v: number): [number, number] => { const a = heading(wing), c = Math.cos(a), s = Math.sin(a); return [c * v - s * u, s * v + c * u]; };
export const within = (wing: number, x: number, z: number): [number, number] => { const a = heading(wing), c = Math.cos(a), s = Math.sin(a); return [-s * x + c * z, c * x + s * z]; };
/** The canyon that a point lies towards. */
export const towards = (x: number, z: number) => ((Math.round((Math.atan2(z, x) + Math.PI / 2) / SIXTH) % SIDES) + SIDES) % SIDES;

/** How many bays every aisle has along each wall. With its last landing it ends ten kilometres from the middle of the shaft, whatever stands in it. */
export const LONG = Math.floor((10_000 - 1.05 - START) / BAY), END = START + LONG * BAY;
/** Every floor has six aisles. Where the index has fewer, the shelves of the rest are empty. */
export const whole = (plan: Aisle[][]): Aisle[][] => plan.map((f) => Array.from({ length: SIDES }, (_, w) => f[w] ?? { rows: 0, first: null, last: null }));
/** How far one walks along an aisle to its last volume, as its sticker says it. */
export const reach = (rows: number) => { const m = bays(rows) * BAY; return rows && m < 995 ? `${Math.max(2, Math.round(m))} m` : `${rows ? (m / 1000).toFixed(1) : 0} km`; };
/** How many bays there are along each wall that hold any. */
export const bays = (rows: number) => Math.ceil(Math.ceil(rows / EACH) / 2);
export function spot(rows: number, row: number): Spot {
  const n = bays(rows), k = Math.floor(row / EACH), rest = row % EACH;
  return { side: k < n ? -1 : 1, bay: k < n ? k : 2 * n - 1 - k, shelf: Math.floor(rest / PER), slot: rest % PER };
}
/** The first row in a bay. It may lie beyond the last one, where the shelves are empty. */
export const firstOf = (rows: number, side: number, bay: number) => (side < 0 ? bay : 2 * bays(rows) - 1 - bay) * EACH;
/** Height of a shelf above its floor, the first one at the top. */
export const shelfAt = (shelf: number) => BASE + (SHELVES - 1 - shelf) * PITCH;
/** How far along the canyon a volume stands. On the right wall one reads back towards the shaft. */
export const along = (s: Spot) => START + s.bay * BAY + BAY / 2 + s.side * -1 * (((s.slot + 0.5) / PER - 0.5) * WIDE);
/** Where to stand to look at it, and what to look at. */
export function facingIt(floor: number, wing: number, s: Spot): { at: [number, number, number]; look: [number, number, number] } {
  const y = 0 - floor * LEVEL, v = along(s), high = shelfAt(s.shelf) + 0.14, [x, z] = abroad(wing, s.side * (FRONT - (high < 1 ? 1.1 : 0.85)), v), [a, b] = abroad(wing, s.side * FRONT, v);
  return { at: [x, y, z], look: [a, y + high, b] };
}
export const written = (w: Where) => `${w.floor + 1}-${w.aisle + 1}-${w.row + 1}`;

/** The floor whose gallery is nearest in height. */
export const level = (y: number) => Math.round(-y / LEVEL);
/** Where a stair stands at an angle about its pole, counted from its doorway, for someone at height `y`. */
function tread(angle: number, y: number) {
  const h = Math.floor(angle / (TAU / SPIRAL.steps) + 0.5) * RISE;
  return h + Math.round((y - h) / LEVEL) * LEVEL;
}
/** Whether an angle and a distance from the pole are on the landing at the top of a stair, where on the floors below the next steps begin. */
export const resting = (angle: number, r: number) => angle < SPIRAL.rest && r > 0.3 && r < SPIRAL.wall - BODY && Math.cos(angle) * r > BODY;
/** The height of the ground, or null where nobody can stand. `car`: the floor at which the lift waits. */
export function ground(plan: Aisle[][], x: number, z: number, y: number, car = -1): number | null {
  const f = level(y), flat = 0 - f * LEVEL, near = Math.abs(y - flat) < 0.3, r = Math.hypot(x, z), here = near && f >= 0 && f < plan.length ? flat : null;
  if (r < TOWER.landing - 0.1) {
    if (r > TOWER.r + 0.18) return here;
    const [u] = within(f % 3, x, z);
    return car === f && Math.abs(u) < 0.42 || car === f && r < TOWER.car - BODY ? here : null;
  }
  const wing = towards(x, z), [u, v] = within(wing, x, z);
  if (v < RIM + BODY + 0.1) return (wing - f % 3 + 6) % 3 === 0 && Math.abs(u) < 0.65 - BODY + 0.06 ? here : null;
  // A stair at each corner. They all wind the same way, once round to a floor.
  const c = heading(wing) + Math.sign(u || 1) * SIXTH / 2, px = Math.cos(c) * SPIRAL.at, pz = Math.sin(c) * SPIRAL.at, dx = x - px, dz = z - pz, q = Math.hypot(dx, dz);
  const turn = (((Math.atan2(dz, dx) - c - Math.PI) % TAU) + TAU) % TAU;
  if (f === 0 && resting(turn, q)) return here;
  if (q < SPIRAL.outer - 0.12 && q > 0.3) {
    const t = tread(turn, y);
    return Math.abs(t - y) < 0.3 && t < 0.01 && t > -(plan.length - 1) * LEVEL - 0.01 ? t : null;
  }
  const out = x * Math.cos(c) + z * Math.sin(c), across = -x * Math.sin(c) + z * Math.cos(c);
  if (out > 16.3 && out < SPIRAL.at && q >= SPIRAL.outer - 0.12 && Math.abs(across) < 0.46) return here;
  if (v < WALLS - BODY && !(v > WALLS - BODY - 0.1 && Math.abs(u) < LEDGE)) return here;
  // Into the canyon, along either wall as far as there are shelves, and across by the bridges.
  if (here === null) return null;
  const end = END, side = Math.abs(u);
  if (v > end + 1.05 - BODY || side > FRONT - BODY + (v > end || v < START ? 0.05 : 0)) return null;
  if (side > LEDGE + BODY + 0.04) return here;
  // The bridges are as wide as a bay.
  const k = Math.round((v - START) / (BAY * CROSS)), mid = START + k * CROSS * BAY;
  return v > end + 0.05 + BODY - 0.2 && v < end + 1.05 - BODY || k > 0 && mid < end - BAY && Math.abs(v - mid) < BAY / 2 - BODY ? here : null;
}
/** The first floor's lift comes up through the vault, and through a shaft of stone above it, to the library; this is how high. The vault has its crown well below that. */
export const THROAT = 25, CROWN = 14.8;
/** A repeatable number from 0 to 1 for anything that has a place. */
export function lot(a: number, b: number, c = 0) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Where the farthest volume of an aisle stands, on the side of somebody who is at `u`. */
export function farthest(rows: number, u: number): number { const n = bays(rows), right = n * EACH; return u > 0 && right < rows ? right : Math.min(rows, right) - 1; }

// ---- The lift ----

/** Metres a second at most. At this pace three floors pass in a second, and their lamps no faster than that. */
export const PACE = 8.4, PICK = 2.1, RUN = (PACE * PICK) / 2;
/** How far it has come after a time, starting from rest and stopping at the end of `far` metres. */
export function progress(t: number, far: number) {
  const pick = Math.min(PICK, Math.sqrt((far * PICK) / PACE)), a = PACE / PICK, top = a * pick, long = far > PACE * PICK ? far / PACE + PICK : 2 * pick;
  if (t <= pick) return (a * t * t) / 2;
  if (t >= long - pick) { const left = Math.max(0, long - t); return far - (a * left * left) / 2; }
  return (a * pick * pick) / 2 + top * (t - pick);
}
export const lasts = (far: number) => (far > PACE * PICK ? far / PACE + PICK : 2 * Math.sqrt((far * PICK) / PACE));

// ---- The directory ----

/** The floors as the service lists them: for every aisle its volumes, and the first and last address in it. */
export type Listed = [number, string | null, string | null][][];
/** The last part of a site's name, as it stands first in the order of the shelves. */
const ending = (key: string | null) => (key ? key.split(/[,):]/)[0] : "");
/** Which domains take up most of the building, and the floors where they begin and end. */
export function domains(floors: Listed) {
  const out = new Map<string, { from: number; to: number; rows: number }>();
  floors.forEach((f, n) => f.forEach(([rows, first, last]) => { for (const t of new Set([ending(first), ending(last)])) { if (!t || /^\d/.test(t)) continue; const d = out.get(t) ?? { from: n, to: n, rows: 0 }; d.to = n; if (ending(first) === ending(last)) d.rows += rows; out.set(t, d); } }));
  return [...out].map(([name, d]) => ({ name, ...d })).filter((d) => d.rows > 0).sort((a, b) => b.rows - a.rows);
}
/** Any one volume, each as likely as every other. */
export function any(floors: Listed, luck = Math.random()): Where {
  let left = Math.floor(luck * floors.reduce((n, f) => n + f.reduce((m, a) => m + a[0], 0), 0));
  for (let floor = 0; floor < floors.length; floor++) for (let aisle = 0; aisle < floors[floor].length; aisle++) { const rows = floors[floor][aisle][0]; if (left < rows) return { floor, aisle, row: left }; left -= rows; }
  return { floor: 0, aisle: 0, row: 0 };
}
