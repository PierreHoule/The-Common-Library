// Lights, shared by the shader and by the offline light calculation.

import { OBSERVATORY, outOf, PORCH_LIGHTS } from "./observatoryplan.ts";
import { LECTERN, LIFT, NEWEL } from "./plan.ts";
import { CABINET, spot } from "./cabinetplan.ts";
import { DEN_LAMPS, HALL_LAMPS, spot as south } from "./sortingplan.ts";
import { WORKS_LAMPS } from "./liftplan.ts";
import { spot as within, VILLA } from "./villaplan.ts";
import { DECK, DESKS, inLobby, LETTERED, LIGHTS, LOBBY, POSTS, TEMPLE, templeFloor, TURRETS, WALLS } from "./ring.ts";

export interface Ring { r: number; y: number; count: number; range: number; down: boolean; mask: number; colour: number[] }

const every = (n: number, skip: (k: number) => boolean) => {
  let m = 0;
  for (let k = 0; k < n; k++) if (!skip(k)) m |= 1 << k;
  return m;
};
const lamp = (k: number, power: number) => [1.0 * power, 0.66 * power, 0.35 * power].map((v) => v * k);

/** Rings of identical lamps. Only the two nearest in each ring need evaluating at any point. */
export function rings(power: number, crown = 1): Ring[] {
  return [
    { r: 7.17, y: 2.62, count: 24, range: 3.0, down: true, mask: every(24, (k) => k % 6 === 0), colour: lamp(1.25, power) },
    { r: 7.2, y: 5.42, count: 24, range: 2.7, down: true, mask: every(24, (k) => k % 6 === 0), colour: lamp(0.85, power) },
    { r: 1.96, y: 1.43, count: 12, range: 3.6, down: true, mask: every(12, (k) => k % 2 === 0 || k === 9), colour: lamp(0.55, power) },
    { r: 0, y: 6.15, count: 1, range: 15, down: false, mask: 1, colour: lamp(8.5, power * crown) },
    { r: 10.3, y: 2.38, count: 4, range: 4.5, down: false, mask: 15, colour: lamp(0.6, power) },
    { r: LECTERN.d - LECTERN.lamp.z, y: LECTERN.lamp.y, count: 24, range: 2.6, down: true, mask: every(24, (k) => k !== 13), colour: lamp(0.5, Math.max(0.9, power)) },
    // At the foot of the stair to the sun room, where it leaves the gallery.
    { r: 7.98, y: 5.4, count: 4, range: 4.2, down: false, mask: 1 << 3, colour: lamp(0.42, power) },
    // On the post at the foot of the stair.
    { r: NEWEL.r, y: NEWEL.high, count: 26, range: 3.4, down: false, mask: 1 << 5, colour: lamp(0.5, Math.max(0.9, power)) },
    // In the roof of the lift, which stands at the seventh of twenty-four places round the room.
    { r: Math.hypot(LIFT.x, LIFT.z), y: 2.26, count: 24, range: 2.75, down: true, mask: 1 << 7, colour: lamp(1.0, Math.max(0.9, power)) },
  ];
}

export interface Hour {
  name: string; sun: number[]; sunColour: number[]; zenith: number[]; horizon: number[];
  power: number; crown: number; exposure: number; haze: number;
  /** How brightly the lamps of the ring and the garden burn. */ dark: number;
  /** The open sky as it is seen from the garden: overhead, and low down. What falls through the old windows stays as it was. */ air: [number[], number[]];
  /** How far the eyes are open out of doors, in the sun room, in the wings, in the lobby, in the winter garden, in the villa and in the Sorting Hall, compared with `exposure`. */ outside: [number, number, number, number, number, number, number];
  /** The colour of the light in the winter garden, measured on its walls. The eyes grow used to it there: see `adapt` in main.ts. */ tint?: [number, number, number];
  /** The same for the villa, but only in part: lamplight stays golden. */ villa: [number, number, number];
  /** Whether clouds hide the sun. The lamps of the winter garden then have the colour of daylight. */ clouded?: boolean;
}
const toward = (azimuth: number, elevation: number) => {
  const a = (azimuth * Math.PI) / 180, e = (elevation * Math.PI) / 180;
  return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
};
export const HOURS: Hour[] = [
  // The Selected Collection's side is north, so the sun rises to the right of whoever faces it and goes round behind them.
  { name: "morning", sun: toward(20, 26), sunColour: [9.5, 7.2, 4.6], zenith: [1.1, 1.8, 3.1], horizon: [2.5, 3.0, 3.6],
    power: 0.8, crown: 0.9, exposure: 2.0, haze: 0.0085, dark: 0, air: [[0.36, 0.8, 1.95], [1.55, 1.95, 2.45]], outside: [0.29, 0.38, 1.5, 2.55, 0.9, 1.95, 1.9], villa: [1.15, 0.966, 0.881], tint: [1.17, 0.985, 0.585] },
  { name: "dusk", sun: toward(160, 13), sunColour: [7.5, 3.1, 1.05], zenith: [0.14, 0.21, 0.5], horizon: [0.95, 0.45, 0.32],
    power: 1.0, crown: 0.75, exposure: 2.0, haze: 0.0095, dark: 0.8, air: [[0.15, 0.29, 0.74], [0.8, 0.54, 0.45]], outside: [0.6, 0.62, 1.35, 1.6, 1.3, 1.85, 1.6], villa: [1.403, 0.898, 0.636], tint: [1.26, 0.965, 0.6] },
  { name: "night", sun: toward(128, 36), sunColour: [0.13, 0.19, 0.33], zenith: [0.012, 0.02, 0.05], horizon: [0.03, 0.04, 0.075],
    power: 1.0, crown: 0.38, exposure: 2.05, haze: 0.011, dark: 1, air: [[0.011, 0.02, 0.052], [0.026, 0.038, 0.074]], outside: [2.2, 1.0, 1.4, 1.5, 1.4, 2.1, 1.75], villa: [1.444, 0.888, 0.479], tint: [1.23, 0.97, 0.595] },
  // A morning under clouds: hardly any sun, and a sky that is bright all over. The best light in a greenhouse.
  { name: "overcast", sun: toward(20, 26), sunColour: [0.35, 0.35, 0.34], zenith: [2.9, 3.25, 3.4], horizon: [2.7, 3.05, 3.15],
    power: 0.9, crown: 0.9, exposure: 2.0, haze: 0.0085, dark: 0, air: [[2.9, 3.25, 3.4], [2.7, 3.05, 3.15]], outside: [0.25, 0.27, 1.5, 2.55, 1.35, 1.5, 1.75], villa: [1.056, 0.993, 0.894], clouded: true },
];

export const sky = (h: Hour, y: number) => {
  const t = Math.pow(Math.max(0, Math.min(1, y)), 0.55);
  return h.horizon.map((v, i) => v + (h.zenith[i] - v) * t);
};

// ---- The ring and the garden ----

/** Lamps outside the old rooms: where, how far they reach, how strong, and which part of the place they belong to. */
export interface Shine { x: number; y: number; z: number; range: number; power: number; down: boolean; /** In the garden, a colour of its own: see TINTS. */ hue?: number; part: "garden" | "sun" | "wing" | "hall" | "winter" | "villa" | "sorting" | "den" | "works" }
const about = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
/** The colours of lamps in the garden: warm white by the house, red at the observatory, which spares the eyes of whoever looks at stars, blue-green by the lake, and green at the maze. */
export const TINTS = [[1.0, 0.74, 0.48], [1.0, 0.11, 0.035], [0.4, 0.86, 0.92], [0.5, 0.95, 0.42]];
export const SHINES: Shine[] = [
  ...PORCH_LIGHTS.map(([u, v, h, range, power]): Shine => { const [x, z] = outOf(u, v); return { x, y: OBSERVATORY.floor + h, z, range, power, down: false, hue: 1, part: "garden" }; }),
  ...POSTS.map((p): Shine => ({ x: p.x, y: p.y + 2.72, z: p.z, range: 11, power: p.power, down: false, hue: p.hue, part: "garden" })),
  { x: -28.7, y: 3.3, z: 0, range: 11, power: 3.6, down: false, part: "garden" }, { x: TEMPLE.x, y: templeFloor + TEMPLE.bowl, z: TEMPLE.z, range: 10, power: 1.3, down: false, hue: 2, part: "garden" },
  ...Array.from({ length: 16 }, (_, k): Shine => { const [x, z] = about(((k + 0.5) * Math.PI) / 8, 10.9); return { x, y: 8.35, z, range: 6, power: 0.95, down: false, part: "sun" }; }),
  ...DESKS.angles.map((a, k): Shine => { const s = k % 2 ? 0.52 : -0.52, r = DESKS.r + 0.1, c = Math.cos(a), q = Math.sin(a); return { x: c * r + q * s, y: DECK + DESKS.high + 0.32, z: q * r - c * s, range: 2.6, power: 0.42, down: true, part: "sun" }; }),
  ...TURRETS.map((t): Shine => ({ x: t.x, y: 7.7, z: t.z, range: 8, power: 1.15, down: false, part: "wing" })), ...TURRETS.map((t, k): Shine => { const [x, z] = about(t.a + Math.PI / 2, 1.45); return { x: t.x + x, y: 2.3, z: t.z + z, range: 5, /* White tiles need less. */ power: k === LETTERED ? 0.55 : 0.9, down: false, part: "wing" }; }),
  // The lobby: its crowns of light, the lanterns on its inner wall, and the lamps on its tables.
  ...LOBBY.crowns.map(({ t, n }): Shine => { const [x, z] = inLobby(t, LOBBY.model.r); return { x, y: LOBBY.hang + 0.22, z, range: 9.5, power: n * 0.5, down: false, part: "hall" }; }),
  ...LOBBY.arms.map((t): Shine => { const [x, z] = inLobby(t, WALLS.inner + 0.72); return { x, y: 2.06, z, range: 6, power: 1.25, down: false, part: "hall" }; }),
  ...LIGHTS.map((t, j): Shine => { const r = LOBBY.table.r + 0.12, s = j % 2 ? 0.56 : -0.56, [x, z] = inLobby(t, r); return { x: x + Math.sin(-t) * s, y: LOBBY.table.high + 0.32, z: z + Math.cos(t) * s, range: 3.6, power: 0.85, down: true, part: "hall" }; }),
  // The winter garden: lanterns among its arches.
  ...CABINET.lamps.map(([t, r]): Shine => { const [x, z] = spot(t, r); return { x, y: CABINET.hang, z, range: 9.5, power: 2.3, down: false, part: "winter" }; }),
  // The villa: a flame on each of its lamp stands.
  ...VILLA.lamps.map(([t, r]): Shine => { const [x, z] = within(t, r); return { x, y: VILLA.stand + 0.2, z, range: 8, power: 1.9, down: false, part: "villa" }; }),
  // The Sorting Hall and the androids' room.
  ...([["sorting", HALL_LAMPS], ["den", DEN_LAMPS]] as const).flatMap(([part, all]) => all.map(([t, r, y, range, power, down]): Shine => { const [x, z] = south(t, r); return { x, y, z, range, power, down, part }; })),
  // The machine room of the lift.
  ...WORKS_LAMPS.map((l): Shine => ({ ...l, down: false, part: "works" })),
];
/** Where the lamps of a part begin and end in that list. */
export const shines = (part: Shine["part"]) => [SHINES.findIndex((l) => l.part === part), SHINES.findLastIndex((l) => l.part === part) + 1];
export const SHINE_COLOUR = lamp(1, 1);
/** The lobby's lamps are whiter, or its grey stone would look brown. */
export const colourOf = (part: Shine["part"], clouded = false) => (part === "hall" ? [0.96, 0.75, 0.54] : part === "winter" ? (clouded ? [0.78, 0.82, 0.86] : [1.0, 0.78, 0.54]) : part === "villa" ? [1.0, 0.62, 0.3] : part === "sorting" || part === "den" ? [1.0, 0.72, 0.43] : part === "works" ? [1.0, 0.79, 0.55] : part === "garden" ? TINTS[0] : SHINE_COLOUR);
/** The colour of one of these lamps. */
export const colourFrom = (l: Shine, clouded = false) => (l.hue ? TINTS[l.hue] : colourOf(l.part, clouded));
/** How brightly the lamps of a part burn when it is so dark outside. Within doors they are never put out. */
export const burning = (part: Shine["part"], dark: number) => (part === "hall" ? Math.max(dark, 0.3) : part === "wing" ? Math.max(dark, 0.42) : part === "winter" ? Math.max(dark, 0.22) : part === "villa" || part === "sorting" ? Math.max(dark, 0.3) : part === "den" ? Math.max(dark, 0.7) : part === "works" ? 1 : dark);
/**
 * Two more grids of probes, stacked in one texture whose third axis is height: first what is within the wings, then what is under
 * the sky, with the sun room. A wall is thinner than the space between probes, so neither may ever take light from the other.
 */
export const AROUND = { min: -32, size: 64, n: 80, within: { y: -0.2, high: 5.8, n: 8 }, open: { y: -1.4, high: 12.6, n: 14 } };
export const LAYERS = AROUND.within.n + AROUND.open.n, AROUND_PROBES = AROUND.n * AROUND.n * LAYERS;
export function standAround(i: number): { at: [number, number, number]; within: boolean } {
  const { n, min, size, within: w, open: o } = AROUND, x = i % n, z = Math.floor(i / n) % n, k = Math.floor(i / (n * n)), inside = k < w.n;
  return { at: [min + ((x + 0.5) / n) * size, inside ? w.y + ((k + 0.5) / w.n) * w.high : o.y + ((k - w.n + 0.5) / o.n) * o.high, min + ((z + 0.5) / n) * size], within: inside };
}
/** The light that falls from the open sky. The eye makes little of its blue, so it is paler than the sky itself is painted. */
export const openSky = (h: Hour, y: number) => { const t = Math.pow(Math.max(0, Math.min(1, y)), 0.5), c = h.air[1].map((v, i) => v + (h.air[0][i] - v) * t), grey = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; return c.map((v) => v + (grey - v) * 0.38); };
/** The light of the whole sky, and of the ground under it, in the form the probes have: three times a mean and a direction. */
export function openAir(h: Hour, grass = [0.075, 0.1, 0.035]) {
  const sum = Array(12).fill(0), n = 4000, sunOn = h.sun[1];
  for (let k = 0; k < n; k++) { const y = 1 - (2 * k + 1) / n, s = Math.sqrt(1 - y * y), g = k * 2.39996323, d = [Math.cos(g) * s, y, Math.sin(g) * s], up = y > 0 ? openSky(h, y) : grass.map((c, i) => c * (h.sunColour[i] * sunOn * 0.6 + openSky(h, 0.5)[i] * 0.8)); for (let c = 0; c < 3; c++) { sum[c * 4] += up[c] / n; for (let e = 0; e < 3; e++) sum[c * 4 + 1 + e] += (up[c] * d[e]) / n; } }
  return sum as number[];
}

/** The grid of light probes. */
export const GRID = { min: [-13, -0.25, -13], size: [26, 18.5, 26], n: [54, 42, 54] };
export const PROBES = GRID.n[0] * GRID.n[1] * GRID.n[2];
/** Where the probe of a texel stands. */
export function stand(i: number): [number, number, number] {
  const [nx, ny, nz] = GRID.n, x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
  return [GRID.min[0] + ((x + 0.5) / nx) * GRID.size[0], GRID.min[1] + ((y + 0.5) / ny) * GRID.size[1], GRID.min[2] + ((z + 0.5) / nz) * GRID.size[2]];
}
/** The place of a point among the texels, from which the eight around it can be read. */
export function among(x: number, y: number, z: number): [number, number, number] {
  const at = (v: number, k: number) => Math.max(0, Math.min(GRID.n[k] - 1.001, ((v - GRID.min[k]) / GRID.size[k]) * GRID.n[k] - 0.5)); return [at(x, 0), at(y, 1), at(z, 2)];
}
/** Average colour of each material, for light bouncing off it. */
export const BOUNCE: Record<string, number[]> = {
  oak: [0.15, 0.08, 0.041], stone: [0.47, 0.435, 0.375], floor: [0.3, 0.28, 0.245], brass: [0.4, 0.28, 0.12],
  iron: [0.05, 0.05, 0.05], paint: [0.17, 0.16, 0.14], books: [0.13, 0.075, 0.05], leather: [0.05, 0.1, 0.07], shell: [0, 0, 0],
  ashlar: [0.46, 0.4, 0.31], dressed: [0.5, 0.445, 0.35], lead: [0.2, 0.21, 0.22], paving: [0.34, 0.31, 0.26], tiles: [0.36, 0.3, 0.23], soil: [0.04, 0.03, 0.02], terra: [0.36, 0.16, 0.08], white: [0.6, 0.6, 0.55], gilt: [0.5, 0.36, 0.13],
  plaster: [0.5, 0.46, 0.39], fresco: [0.42, 0.33, 0.25], brick: [0.28, 0.13, 0.08], deal: [0.36, 0.25, 0.14], screed: [0.32, 0.29, 0.24], sand: [0.42, 0.33, 0.2], paper: [0.6, 0.55, 0.44], grey: [0.4, 0.39, 0.365], flags: [0.3, 0.295, 0.28], carpet: [0.2, 0.06, 0.04], velvet: [0.2, 0.02, 0.018],
  painted: [0.74, 0.7, 0.58], faience: [0.12, 0.25, 0.17], wrought: [0.2, 0.34, 0.26], encaustic: [0.36, 0.32, 0.24], flagstone: [0.38, 0.35, 0.29], boards: [0.72, 0.7, 0.6], slate: [0.045, 0.055, 0.058], ebony: [0.035, 0.026, 0.02], butterflies: [0.6, 0.5, 0.36], card: [0.7, 0.64, 0.5], wax: [0.3, 0.17, 0.075], rings: [0.42, 0.25, 0.11], bark: [0.08, 0.05, 0.03], poolbed: [0.055, 0.062, 0.038], lawn: [0.075, 0.1, 0.035], gravel: [0.33, 0.29, 0.22], bed: [0.09, 0.1, 0.055],
  // The Sorting Hall. Paint, cloth and metal come in many colours: the calculation asks each part for its own.
  timber: [0.2, 0.115, 0.055], honey: [0.42, 0.29, 0.16], red: [0.26, 0.09, 0.045], corbel: [0.4, 0.32, 0.215], hue: [0.4, 0.33, 0.22], sheet: [0.3, 0.25, 0.18], metal: [0.35, 0.25, 0.13], herring: [0.2, 0.11, 0.053], boarded: [0.32, 0.2, 0.1], grove: [0.17, 0.235, 0.16], metro: [0.56, 0.56, 0.52], chart: [0.3, 0.31, 0.33], drawers: [0.27, 0.16, 0.08], thread: [0.5, 0.03, 0.03], filed: [0.42, 0.32, 0.2], inked: [0.2, 0.13, 0.07], woven: [0.16, 0.06, 0.045],
  // The villa, and what its pictures and its floors lend to the light.
  rouge: [0.27, 0.05, 0.03], redwall: [0.24, 0.085, 0.05], palewall: [0.6, 0.5, 0.36], gardenwall: [0.17, 0.24, 0.13], vinewall: [0.075, 0.09, 0.15], coffers: [0.24, 0.2, 0.13], stucco: [0.74, 0.65, 0.47], marble: [0.42, 0.38, 0.32], bronze: [0.2, 0.12, 0.055], wood: [0.12, 0.065, 0.035], wool: [0.19, 0.04, 0.04], mosaic: [0.5, 0.44, 0.33], redfloor: [0.26, 0.08, 0.045], seafloor: [0.14, 0.2, 0.18], poolfloor: [0.05, 0.1, 0.12], papyrus: [0.5, 0.36, 0.18],
  // The machine room of the lift.
  cobalt: [0.008, 0.028, 0.1], ivory: [0.65, 0.565, 0.385], vault: [0.69, 0.62, 0.47], band: [0.4, 0.24, 0.15], quarry: [0.13, 0.035, 0.022], chequer: [0.1, 0.11, 0.12], veined: [0.74, 0.71, 0.65], rope: [0.1, 0.1, 0.1], polished: [0.5, 0.52, 0.54],
};
/** What each window of the ring lets through, on the whole: measured from the pictures in stained.ts. */
export const GLASS_TINT = [[0.474, 0.524, 0.4], [0.374, 0.473, 0.369], [0.508, 0.512, 0.409], [0.666, 0.657, 0.405], [0.652, 0.644, 0.413], [0.574, 0.598, 0.365], [0.556, 0.271, 0.08], [0.437, 0.247, 0.123], [0.444, 0.279, 0.134], [0.316, 0.29, 0.371], [0.384, 0.279, 0.28], [0.363, 0.308, 0.348], [0.517, 0.529, 0.36], [0.392, 0.205, 0.214], [0.388, 0.256, 0.224], [0.404, 0.234, 0.206], [0.42, 0.248, 0.22], [0.357, 0.229, 0.203], [0.379, 0.258, 0.263]];
