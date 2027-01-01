// What is written and painted in the observatory: one sheet with its plates, the pages of its almanac and a globe of the earth; the brass
// lines and names in its floor; the two ends of a star on glass; and the boards whose words change.

import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, SRGBColorSpace, UnsignedByteType } from "three";
import { dice } from "./build.ts";
import { away, far, RINGS } from "./foretell.ts";
import { laid, OTHERS, SIGNS, type Figure } from "./stars.ts";

type Pen = CanvasRenderingContext2D;
const PI = Math.PI, TAU = PI * 2, D = PI / 180, FACE = '"Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif';
/** Where the pictures lie on the sheet: x, y, breadth and height. */
export const PLATE = { dial: [0, 0, 1024, 1024], earth: [1028, 0, 1016, 508], pier: [1028, 512, 640, 480], left: [0, 1028, 512, 695], right: [516, 1028, 512, 695], empty: [1032, 1028, 512, 695], times: [0, 1728, 792, 288], hole: [796, 1728, 576, 180], ends: [1548, 1028, 496, 62] } as const;
const SIZE = 2048;
/** Words in the middle of a field, line by line, each as large as is said, and smaller if it would not fit. */
function lines(c: Pen, w: number, h: number, all: [string, number][], ink = "#1c1206") {
  const sum = all.reduce((a, [, k]) => a + k * 1.28, 0); let y = (h - sum) / 2; c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle";
  for (const [s, k] of all) { c.font = `600 ${k}px ${FACE}`; const fit = Math.min(1, (w * 0.9) / c.measureText(s).width); c.save(); c.translate(w / 2, y + k * 0.64); c.scale(fit, fit); c.fillText(s, 0, 0); c.restore(); y += k * 1.28; }
}
function plate(c: Pen, w: number, h: number, all: [string, number][]) { c.fillStyle = "#d0a24e"; c.fillRect(0, 0, w, h); c.strokeStyle = "#1c1206"; c.lineWidth = Math.max(2, h * 0.012); const e = h * 0.05; c.strokeRect(e, e, w - 2 * e, h - 2 * e); lines(c, w, h, all); }

/** The coasts of the earth, coarsely: longitude and latitude in degrees. Seas and lakes within the land follow as holes. */
const LAND = `-168,66 -156,71 -128,70 -110,68 -95,72 -82,68 -94,60 -92,57 -82,55 -79,51 -77,56 -78,62 -66,58 -56,52 -66,50 -61,46 -70,43 -74,40 -76,35 -81,31 -80,25 -83,30 -90,29 -97,27 -97,21 -94,18 -90,21 -87,21 -88,16 -83,15 -83,10 -78,9 -76,11 -71,12 -61,10 -51,4 -50,0 -35,-6 -39,-14 -41,-22 -48,-26 -54,-34 -62,-39 -65,-45 -69,-51 -66,-55 -74,-52 -75,-46 -73,-38 -71,-30 -70,-18 -76,-14 -81,-6 -80,1 -77,7 -83,8 -92,14 -105,20 -109,26 -114,31 -109,23 -112,27 -117,33 -124,40 -124,48 -132,55 -140,60 -151,59 -163,55 -158,59 -166,62
-45,60 -52,65 -54,70 -68,76 -60,82 -32,83 -18,79 -22,71 -32,68 -41,63
-10,44 -9,37 -5,36 -1,38 3,42 8,44 12,42 16,38 18,40 13,45 19,42 20,40 22,37 24,40 27,37 36,37 35,32 32,31 20,31 20,33 10,34 10,37 -2,35 -6,36 -10,31 -17,21 -17,14 -8,4 2,6 9,4 9,-1 13,-8 12,-17 15,-27 18,-34 26,-34 33,-27 35,-20 40,-15 39,-5 43,0 51,11 43,12 38,18 33,28 35,28 43,13 52,17 59,22 56,26 51,24 48,30 57,26 66,25 73,20 77,8 80,15 87,21 92,22 95,16 98,10 104,1 101,7 100,13 105,9 109,12 106,20 114,22 121,28 122,31 119,35 122,40 125,39 126,34 129,36 128,40 135,44 141,52 136,54 143,59 155,59 157,51 163,58 171,60 180,63 180,69 160,70 140,73 113,74 104,78 80,73 69,69 55,69 44,67 40,65 31,70 25,71 14,67 5,62 6,58 11,59 13,56 17,61 22,65 25,65 22,60 30,60 23,58 20,55 11,54 8,56 8,53 2,51 -2,48 -1,44
-5,50 1,51 0,53 -2,57 -5,58 -5,54
-10,52 -6,52 -6,55 -9,54
114,-22 114,-34 124,-33 131,-32 138,-35 147,-39 153,-29 146,-19 142,-11 140,-17 136,-12 130,-12 124,-16
44,-25 47,-25 50,-15 48,-14 44,-20
109,1 117,7 118,1 115,-4 110,-2
95,5 104,-3 105,-6 101,-2
105,-7 114,-8 114,-9 107,-8
131,-1 141,-3 148,-9 144,-8 138,-8
131,31 136,34 140,35 142,40 145,44 141,45 140,40 133,35
172,-34 178,-38 174,-41 167,-46 171,-43 173,-39
-24,64 -14,65 -16,66 -22,66
-85,22 -75,20 -78,22
-74,19 -68,19 -72,20
120,18 126,7 122,10
119,0 124,1 121,-2 122,-5 120,-5
12,38 15,37 15,38
-180,-79 -60,-74 -60,-64 -45,-78 -10,-71 40,-69 80,-67 140,-66 170,-72 180,-79 180,-90 -180,-90`.split("\n").map((l) => l.split(" ").map((p) => p.split(",").map(Number)));
const SEAS = `28,41 34,42 41,41 38,45 33,46 30,46
47,42 50,37 54,37 53,42 51,46 47,45
-92,47 -85,46 -80,43 -84,42 -87,45`.split("\n").map((l) => l.split(" ").map((p) => p.split(",").map(Number)));
/** Our earth, as broad as all longitudes: seas, land in the colours of its climates, and ice. */
function earth(c: Pen, w: number, h: number) {
  const at = ([a, b]: number[]) => [((a + 180) / 360) * w, ((90 - b) / 180) * h], path = (p: number[][]) => { c.beginPath(); p.forEach((q, k) => { const [x, y] = at(q); if (k) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); };
  const sea = c.createLinearGradient(0, 0, 0, h); for (const [t, k] of [[0, "#23527e"], [0.5, "#15508c"], [1, "#1d4a74"]] as const) sea.addColorStop(t, k); c.fillStyle = sea; c.fillRect(0, 0, w, h);
  const climate = c.createLinearGradient(0, 0, 0, h); for (const [lat, k] of [[90, "#eef2f2"], [73, "#dfe4dd"], [67, "#8b9470"], [55, "#4d6e3c"], [42, "#6d8446"], [33, "#a9985c"], [24, "#c9aa6c"], [14, "#96934c"], [6, "#3d6e34"], [-8, "#3f6f36"], [-18, "#8d8d4a"], [-26, "#b59158"], [-36, "#7d8a4b"], [-50, "#6c7f52"], [-62, "#e8eef0"], [-90, "#f4f7f8"]] as const) climate.addColorStop((90 - lat) / 180, k);
  c.lineJoin = "round"; for (const p of LAND) { path(p); c.fillStyle = climate; c.fill(); c.strokeStyle = "rgba(20,40,30,.5)"; c.lineWidth = 1.2; c.stroke(); } c.fillStyle = "#1a4f86"; for (const p of SEAS) { path(p); c.fill(); }
  c.strokeStyle = "rgba(230,215,160,.22)"; c.lineWidth = 1; for (let k = 1; k < 12; k++) { c.beginPath(); c.moveTo((k / 12) * w, 0); c.lineTo((k / 12) * w, h); c.stroke(); } for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(0, (k / 6) * h); c.lineTo(w, (k / 6) * h); c.stroke(); }
}
/** The compass round Norton's dome, of which only the outer part shows. North is where the arrow starts from. */
function dial(c: Pen, w: number) {
  c.fillStyle = "#0b0d12"; c.fillRect(0, 0, w, w); c.strokeStyle = c.fillStyle = "#e9c477"; const o = w / 2; for (let k = 0; k < 72; k++) { const a = k * 5 * D, l = k % 18 ? (k % 2 ? 0.018 : 0.03) : 0.05; c.lineWidth = k % 18 ? 3 : 7; c.beginPath(); c.moveTo(o + Math.cos(a) * w * 0.494, o + Math.sin(a) * w * 0.494); c.lineTo(o + Math.cos(a) * w * (0.494 - l), o + Math.sin(a) * w * (0.494 - l)); c.stroke(); }
  c.lineWidth = 3; for (const q of [0.497, 0.4]) { c.beginPath(); c.arc(o, o, w * q, 0, TAU); c.stroke(); }
}
/** A page of the almanac: for every day the places of sun, moon and planets, as far as anybody can work them out. */
function page(c: Pen, w: number, h: number, kind: "full" | "stops" | "empty", r: () => number) {
  c.fillStyle = "#efe4c6"; c.fillRect(0, 0, w, h); c.fillStyle = "#3a2a16"; c.textAlign = "center"; c.textBaseline = "alphabetic"; if (kind !== "empty") { c.font = `600 30px ${FACE}`; c.fillText(kind === "full" ? "ALMANAC" : "SUN · MOON · PLANETS", w / 2, 58); } c.font = `21px ${FACE}`;
  for (let k = 0; k < 20; k++) { const y = 104 + k * 28.5; c.fillStyle = "#c2b084"; c.fillRect(40, y + 7, w - 80, 1.2); if (kind === "empty" || (kind === "stops" && k > 19)) continue; c.fillStyle = "#3a2a16"; c.textAlign = "right"; c.fillText(String((kind === "full" ? 1 : 21) + k), 70, y); for (let j = 0; j < 4; j++) c.fillText(((((k + (kind === "full" ? 1 : 21)) * [0.9856, 13.176, 1.602, 0.524][j] + 360 * r() * 0 + [281, 196, 318, 152][j]) % 360)).toFixed(1), 176 + j * 93, y); }
}
/** The one sheet with everything that stays as it is. */
export function starsheet() {
  const c = Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE }), k = c.getContext("2d")!, r = dice(1054), at = ([x, y, w, h]: readonly number[], draw: (k: Pen, w: number, h: number) => void) => { k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.translate(x, y); draw(k, w, h); k.restore(); };
  k.fillStyle = "#0b0d12"; k.fillRect(0, 0, SIZE, SIZE); at(PLATE.dial, dial); at(PLATE.earth, earth); at(PLATE.left, (p, w, h) => page(p, w, h, "full", r)); at(PLATE.right, (p, w, h) => page(p, w, h, "stops", r)); at(PLATE.empty, (p, w, h) => page(p, w, h, "empty", r));
  at(PLATE.pier, (p, w, h) => plate(p, w, h, [["YOU ARE HERE", 58], ["This stone is the earth.", 40], ["Each step outwards on the floor", 36], ["takes you farther than all the steps before.", 36], ["On the wall: the oldest light there is.", 36]]));
  at(PLATE.times, (p, w, h) => { p.fillStyle = "#d0a24e"; p.fillRect(0, 0, w, h); const ink = "#1c1206", x = w / 2 + (-0.235 / 0.66) * w, y = h / 2 + (-0.01 / 0.24) * h, R = 92; p.strokeStyle = p.fillStyle = ink; p.lineWidth = 4; p.strokeRect(12, 12, w - 24, h - 24); p.lineWidth = 3; p.beginPath(); p.arc(x, y, R + 6, 0, TAU); p.stroke(); for (let k = 0; k < 12; k++) { const a = k * 30 * D; p.lineWidth = k % 3 ? 3 : 7; p.beginPath(); p.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); p.lineTo(x + Math.cos(a) * (R - 14), y + Math.sin(a) * (R - 14)); p.stroke(); }
    p.textAlign = "center"; p.textBaseline = "middle"; p.font = `600 40px ${FACE}`; p.fillText("IT SETS OFF IN", 490, 62); TIMES.forEach((t, k) => { const a = 262 + (k % 2) * 234, b = 106 + Math.floor(k / 2) * 80; p.lineWidth = 3; p.strokeRect(a, b, 222, 66); p.font = `600 36px ${FACE}`; p.fillText(t.says, a + 111, b + 35); }); });
  at(PLATE.hole, (p, w, h) => plate(p, w, h, [["BLACK HOLE", 52], ["It bends the light of this room.", 38]])); at(PLATE.ends, (p, w, h) => plate(p, w, h, [["TWO ENDS OF A STAR", 40]]));
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 });
}
/** When the ball on Norton's dome may be told to set off, in seconds. Each has a field on the board: 222 by 66 of 792 by 288, from (262, 106), 234 apart, in two rows 80 apart. */
export const TIMES: { says: string; wait: number }[] = [{ says: "12 seconds", wait: 12 }, { says: "1 minute", wait: 60 }, { says: "1 hour", wait: 3600 }, { says: "never", wait: Infinity }];
/** Which of them lies at a place on the board, from its left and its top, each from 0 to 1. */
export const timeAt = (x: number, y: number) => { const a = x * 792 - 262, b = y * 288 - 106, i = Math.floor(a / 234), j = Math.floor(b / 80); return i < 0 || i > 1 || j < 0 || j > 1 ? -1 : j * 2 + i; };

/** How many metres the picture of the floor measures, and how many points. */
export const FLOOR = { wide: 16.3, n: 4096 };
/** The brass in the floor: rings with their names, a dotted ring for every ten times farther, and the stars and galaxies between them. */
export function brasswork() {
  const n = FLOOR.n, k = n / FLOOR.wide, o = n / 2, canvas = Object.assign(document.createElement("canvas"), { width: n, height: n }), c = canvas.getContext("2d", { willReadFrequently: true })!, r = dice(1838); c.fillStyle = "#000"; c.fillRect(0, 0, n, n); c.fillStyle = c.strokeStyle = "#fff";
  // The stars of our galaxy lie in two arms, and beyond them galaxies lie in threads.
  for (let i = 0; i < 5600; i++) { const a = r() * TAU, d = 4.3 + 3.55 * r() ** 0.7, s = r() ** 6, m = away(d); if (d < 5.95) { const arm = Math.sin(a * 2 + d * 3.4); if (arm < r() * 1.4 - 0.5) continue; } else if (m > 3e23) { const web = Math.sin(a * 9 + Math.sin(d * 5 + a * 3) * 1.6) * Math.sin(d * 11 + Math.sin(a * 5) * 2); if (Math.abs(web) > 0.1 + r() * 0.5) continue; } c.globalAlpha = 0.5 + 0.5 * r(); c.beginPath(); c.arc(o + Math.cos(a) * d * k, o + Math.sin(a) * d * k, 1.1 + 5.5 * s, 0, TAU); c.fill(); } c.globalAlpha = 1;
  const circle = (d: number, wide: number, dots: number[] = []) => { c.lineWidth = wide; c.setLineDash(dots); c.beginPath(); c.arc(o, o, d * k, 0, TAU); c.stroke(); c.setLineDash([]); };
  c.globalAlpha = 0.75; for (let e = 7; e <= 26; e++) circle(far(10 ** e), 2.2, [2.5, 11]); c.globalAlpha = 1; circle(7.93, 9);
  // The names stand so that whoever walks outwards from the earth reads them. Those before the door are for whoever comes in.
  const around = (text: string, d: number, mid: number, size: number, way = 1) => { c.font = `600 ${size * k}px ${FACE}`; const wide = [...text].map((ch) => c.measureText(ch).width + size * k * 0.12), sum = wide.reduce((a, b) => a + b, 0); let a = -sum / 2 / (d * k); [...text].forEach((ch, i) => { const g = mid + way * (a + wide[i] / 2 / (d * k)); c.save(); c.translate(o + Math.cos(g) * d * k, o + Math.sin(g) * d * k); c.rotate(g + (way * PI) / 2); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ch, 0, 0); c.restore(); a += wide[i] / (d * k); }); };
  for (const [name, m, light] of RINGS) { const d = far(m); circle(d, 7.5); for (const mid of d < 2.2 ? [0, 180] : [0, 90, 180, 270]) around(`${name.toUpperCase()}  ·  ${light}`, d - (d < 2.2 ? 0.082 : 0.1), mid * D, d < 2.2 ? 0.08 : 0.1, mid ? 1 : -1); }
  const all = c.getImageData(0, 0, n, n).data, one = new Uint8Array(n * n); for (let i = 0; i < one.length; i++) one[i] = all[i * 4]; canvas.width = canvas.height = 1;
  return Object.assign(new DataTexture(one, n, n, RedFormat, UnsignedByteType), { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 16, unpackAlignment: 1, needsUpdate: true });
}

/** The ceiling: a field between two beams for each of sixteen figures of the sky, the twelve signs of the zodiac and four others. It is seen from below, so it is painted the other way round. */
export function ceiling() {
  const n = 2048, k = n / FLOOR.wide, o = n / 2, canvas = Object.assign(document.createElement("canvas"), { width: n, height: n }), c = canvas.getContext("2d", { willReadFrequently: true })!; c.fillStyle = "#000"; c.fillRect(0, 0, n, n); c.fillStyle = c.strokeStyle = "#fff"; c.lineCap = "round";
  const all: [string, Figure][] = [...SIGNS, ["Hunter", OTHERS[0]], ["Great Bear", OTHERS[1]], ["Queen", OTHERS[2]], ["Swan", OTHERS[3]]]; all.forEach(([name, figure], j) => {
    const a = (j / 16) * TAU, r = 5.35; c.save(); c.translate(o + Math.cos(a) * r * k, o + Math.sin(a) * r * k); c.rotate(a + PI / 2); c.scale(1, -1); const p = laid(figure, 1.35 * k, 2.1 * k); c.lineWidth = 1.6; c.globalAlpha = 0.6; for (const l of figure.lines) { c.beginPath(); l.forEach((q, i) => (i ? c.lineTo(p[q][0], p[q][1]) : c.moveTo(p[q][0], p[q][1]))); c.stroke(); } c.globalAlpha = 1;
    for (const [x, y, bright] of p) { const s = Math.max(2, 7.4 - bright * 1.35); c.beginPath(); for (let e = 0; e < 16; e++) { const g = (e / 16) * TAU, l = e % 2 ? s * 0.42 : e % 4 ? s * 0.72 : s * 1.35; c.lineTo(x + Math.cos(g) * l, y + Math.sin(g) * l); } c.fill(); } c.font = `600 ${0.15 * k}px ${FACE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(name.toUpperCase(), 0, 1.42 * k); c.restore(); });
  const px = c.getImageData(0, 0, n, n).data, one = new Uint8Array(n * n); for (let i = 0; i < one.length; i++) one[i] = px[i * 4]; canvas.width = canvas.height = 1;
  return Object.assign(new DataTexture(one, n, n, RedFormat, UnsignedByteType), { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 16, unpackAlignment: 1, needsUpdate: true });
}

/** A board whose words change: it is drawn again each time. */
export class Board {
  readonly canvas = document.createElement("canvas"); readonly texture: CanvasTexture; private pen: Pen; private w: number; private h: number;
  constructor(w: number, h: number) { this.w = w; this.h = h; Object.assign(this.canvas, { width: w, height: h }); this.pen = this.canvas.getContext("2d")!; this.texture = Object.assign(new CanvasTexture(this.canvas), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 }); }
  draw(f: (c: Pen, w: number, h: number) => void) { this.pen.save(); this.pen.clearRect(0, 0, this.w, this.h); f(this.pen, this.w, this.h); this.pen.restore(); this.texture.needsUpdate = true; }
}
/** The board of the eclipse machine. */
export const eclipseBoard = (c: Pen, w: number, h: number, date: string, kind: string) => { plate(c, w, h, [["ECLIPSE OF THE SUN", 46], [date, 74]]); c.fillStyle = "#1c1206"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `600 40px ${FACE}`; c.fillText(kind, w / 2, h * 0.83); c.font = `600 76px ${FACE}`; c.fillText("‹", w * 0.07, h * 0.5); c.fillText("›", w * 0.93, h * 0.5); };
/** The list on the desk under the dome: what the telescope can be turned to, and when it stands well. `on`: the one it looks at. */
export function list(c: Pen, w: number, h: number, rows: { called: string; when: string; off: boolean }[], on: number) {
  c.fillStyle = "#e9dfc4"; c.fillRect(0, 0, w, h); c.fillStyle = "#3a2a16"; c.textBaseline = "middle"; c.textAlign = "center"; c.font = `600 40px ${FACE}`; c.fillText("TURN THE TELESCOPE TO", w / 2, 44); c.fillRect(40, 74, w - 80, 2.5); const high = (h - 84) / rows.length;
  rows.forEach((r, k) => { const y = 84 + (k + 0.5) * high; if (k === on) { c.fillStyle = "rgba(150,40,20,.22)"; c.fillRect(24, y - high / 2 + 3, w - 48, high - 6); } c.fillStyle = r.off ? "#8d8064" : "#2c1d0d"; c.textAlign = "left"; c.font = `600 37px ${FACE}`; c.fillText(r.called, 48, y); c.textAlign = "right"; c.font = `italic 30px ${FACE}`; c.fillText(r.when, w - 46, y); });
}
/** Which line of a list with so many lines lies so far down it, from 0 to 1. */
export const rowAt = (y: number, h: number, n: number) => { const k = Math.floor((y * h - 84) / ((h - 84) / n)); return k >= 0 && k < n ? k : -1; };

/**
 * The two ends of a star, as Roger Penrose draws such things: time runs upwards, and light always goes at half a right angle. `t`: how far
 * each has fallen in, from 0 to 1. On the left the jagged line, where space and time end, lies behind a horizon. On the right it lies in
 * the open, and nothing says what comes out of it.
 */
export function twoEnds(c: Pen, w: number, h: number, t: [number, number]) {
  c.clearRect(0, 0, w, h); c.scale(w / 2048, h / 1100); c.lineCap = c.lineJoin = "round";
  const line = (p: number[][], colour: string, wide: number, dash: number[] = []) => { c.strokeStyle = colour; c.lineWidth = wide; c.setLineDash(dash); c.beginPath(); p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); c.setLineDash([]); }, text = (s: string, x: number, y: number, k: number, colour = "#f1dcae", way: CanvasTextAlign = "center") => { c.fillStyle = colour; c.font = `600 ${k}px ${FACE}`; c.textAlign = way; c.fillText(s, x, y); };
  const jag = (x0: number, y0: number, x1: number, y1: number, n: number) => Array.from({ length: n + 1 }, (_, k) => { const q = k / n, s = k % 2 ? 10 : -10; return [x0 + (x1 - x0) * q + (y1 !== y0 ? s : 0), y0 + (y1 - y0) * q + (x1 !== x0 ? s : 0)]; });
  const along = (p: number[][], q: number) => { const l = p.slice(1).map((v, k) => Math.hypot(v[0] - p[k][0], v[1] - p[k][1])), all = l.reduce((a, b) => a + b, 0); let s = q * all; for (let k = 0; k < l.length; k++) { if (s <= l[k]) return [p[k][0] + ((p[k + 1][0] - p[k][0]) * s) / l[k], p[k][1] + ((p[k + 1][1] - p[k][1]) * s) / l[k]]; s -= l[k]; } return p.at(-1)!; };
  for (const [k, a] of [130, 1130].entries()) {
    const hidden = k === 0, P = (x: number, y: number) => [a + x, y + 70]; c.save(); c.beginPath(); c.rect(a, 215, 800, 800); c.clip(); line([P(60, 990), P(60, hidden ? 330 : 470)], "#9cc0f0", 7); line([P(735, 645), P(300, 1080)], "#9cc0f0", 7);
    const star = hidden ? [P(240, 990), P(225, 800), P(180, 600), P(115, 420), P(85, 335)] : [P(240, 990), P(225, 820), P(160, 640), P(75, 480)], on = along(star, t[k]);
    if (!hidden) { c.fillStyle = `rgba(255,176,80,${t[k] >= 1 ? 0.3 : 0.16})`; c.beginPath(); for (const p of [P(60, 470), P(310, 220), P(60, 160)]) c.lineTo(p[0], p[1]); c.fill(); }
    line(star, "#e0bc70", 7); c.globalAlpha = 0.28; c.fillStyle = "#e0bc70"; c.beginPath(); c.moveTo(a + 60, 1060); for (const p of star) c.lineTo(p[0], p[1]); c.lineTo(a + 60, hidden ? 400 : 540); c.fill(); c.globalAlpha = 1;
    if (hidden) { line(jag(...(P(60, 330) as [number, number]), ...(P(420, 330) as [number, number]), 24), "#ffb050", 9); line([P(60, 690), P(420, 330)], "#ffffff", 9); line([P(420, 330), P(735, 645)], "#9cc0f0", 7); text("horizon", a + 335, 590, 46, "#ffffff", "left"); } else { line(jag(...(P(60, 470) as [number, number]), ...(P(60, 250) as [number, number]), 12), "#ffb050", 9); line([P(60, 470), P(310, 220)], "#ffffff", 7, [20, 16]); line([P(310, 220), P(735, 645)], "#9cc0f0", 7); text("?", a + 145, 420, 130, "#ffcf87"); }
    // Light that leaves the star now and then: behind the horizon it too ends on the jagged line.
    for (let q = 0.12; q < t[k]; q += 0.11) { const [x, y] = along(star, q), up = Math.min(900, (t[k] - q) * 900), roof = y - (hidden ? 400 : 0), inside = hidden && x - a - 60 < 760 - y + 0 && y < 760 - (x - a - 60), long = Math.min(up, inside ? Math.max(0, roof) : 900); line([[x, y], [x + long, y - long]], inside ? "rgba(255,150,80,.9)" : "rgba(255,244,200,.9)", 4, [14, 12]); }
    c.fillStyle = "#fff3cf"; c.beginPath(); c.arc(on[0], on[1], 15, 0, TAU); c.fill(); c.restore(); text(hidden ? "HIDDEN" : "IN PLAIN SIGHT", a + 382, 108, 84); text(hidden ? "a horizon covers the end" : "what comes out of it?", a + 382, 180, 54); text("the star falls in", a + 290, 1000, 40, "#e0bc70", "left");
  }
}
