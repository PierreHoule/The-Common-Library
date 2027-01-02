// The leaded windows of the ring, drawn piece by piece: three designs to a wing, and a fourth
// for the winter garden, whose pictures are in glasswork.ts. Colour is the glass, and what covers is
// lead or not. Whatever the wings become, their windows can be drawn anew here.

import { ClampToEdgeWrapping, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from "three";
import { dice } from "./build.ts";
import { BAYS, WINDOW } from "./ring.ts";
import { scenery, type Scenery } from "./glasswork.ts";
import { trade, TRADES, type Trade } from "./trades.ts";

const W = 1024, H = 1536, TAU = Math.PI * 2;
type P2 = [number, number];
type Pen = { glass: CanvasRenderingContext2D; lead: CanvasRenderingContext2D; w: number; h: number; k: number; r: () => number };

/** A colour, a little lighter or darker than it is called: no two pieces came from the same sheet. */
function vary(hex: string, r: () => number, by = 0.16) {
  const n = parseInt(hex.slice(1), 16), m = 1 + (r() - 0.5) * 2 * by, c = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.max(0, Math.min(255, v * m * (1 + (r() - 0.5) * 0.07) + (i === 2 ? 0 : 0))) | 0);
  return `rgb(${c.join(",")})`;
}
/** One piece of glass with its lead. */
function piece(p: Pen, points: P2[], colour: string, lead = 1) {
  for (const [c, fill] of [[p.glass, true], [p.lead, false]] as const) {
    c.beginPath(); points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
    if (fill) { const g = c.createLinearGradient(points[0][0], points[0][1], points[points.length >> 1][0], points[points.length >> 1][1]); g.addColorStop(0, vary(colour, p.r)); g.addColorStop(1, vary(colour, p.r)); c.fillStyle = g; c.fill(); }
    else { c.fillStyle = "#fff"; c.fill(); c.strokeStyle = "#000"; c.lineWidth = lead * p.k; c.lineJoin = "round"; c.stroke(); }
  }
}
const ngon = (x: number, y: number, r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * TAU + turn) * r, y + Math.sin((k / n) * TAU + turn) * r]);
const arc = (x: number, y: number, r: number, a: number, b: number, n = 10): P2[] => Array.from({ length: n + 1 }, (_, k) => [x + Math.cos(a + ((b - a) * k) / n) * r, y + Math.sin(a + ((b - a) * k) / n) * r]);
/** A ring cut into pieces. */
function wheel(p: Pen, x: number, y: number, r0: number, r1: number, n: number, colours: string[], turn = 0, lead = 1) { for (let k = 0; k < n; k++) { const a = turn + (k / n) * TAU, b = turn + ((k + 1) / n) * TAU; piece(p, [...arc(x, y, r1, a, b, 6), ...arc(x, y, r0, b, a, 6)], colours[k % colours.length], lead); } }
/** Petals round a middle. */
function rosette(p: Pen, x: number, y: number, r: number, n: number, petals: string[], heart: string, turn = 0) {
  for (let k = 0; k < n; k++) { const a = turn + (k / n) * TAU, h = Math.PI / n, q: P2[] = []; for (let j = 0; j <= 8; j++) { const t = j / 8; q.push([x + Math.cos(a - h * 0.92 * Math.sin(t * Math.PI) ** 0.8) * r * (0.25 + 0.75 * t), y + Math.sin(a - h * 0.92 * Math.sin(t * Math.PI) ** 0.8) * r * (0.25 + 0.75 * t)]); } for (let j = 8; j >= 0; j--) { const t = j / 8; q.push([x + Math.cos(a + h * 0.92 * Math.sin(t * Math.PI) ** 0.8) * r * (0.25 + 0.75 * t), y + Math.sin(a + h * 0.92 * Math.sin(t * Math.PI) ** 0.8) * r * (0.25 + 0.75 * t)]); } piece(p, q, petals[k % petals.length], 0.8); }
  piece(p, ngon(x, y, r * 0.27, 12), heart);
}
const leafy = (x: number, y: number, a: number, l: number, w: number): P2[] => { const out: P2[] = []; for (const s of [1, -1]) for (let k = 0; k <= 7; k++) { const t = s > 0 ? k / 7 : 1 - k / 7, d = Math.sin(t * Math.PI) ** 0.8 * w * s * (1 - 0.35 * t), u = t * l; out.push([x + Math.cos(a) * u - Math.sin(a) * d, y + Math.sin(a) * u + Math.cos(a) * d]); } return out; };
/** A field of diamonds, in pale glass with now and then a coloured one. */
function quarries(p: Pen, x0: number, y0: number, x1: number, y1: number, s: number, pale: string[], bright: string[], often: number) {
  const c = s * 1.32; for (let j = -1; y0 + j * c * 0.5 < y1 + c; j++) for (let i = -1; x0 + i * s < x1 + s; i++) { const x = x0 + (i + (j & 1) * 0.5) * s, y = y0 + j * c * 0.5; piece(p, [[x, y - c / 2], [x + s / 2, y], [x, y + c / 2], [x - s / 2, y]], p.r() < often ? bright[Math.floor(p.r() * bright.length)] : pale[Math.floor(p.r() * pale.length)], 0.62); }
}
/** Small pieces along the edge of the whole window, following its arch. */
function border(p: Pen, wide: number, colours: string[], line: string) {
  const { w, h } = p, R = w / 2, spring = R, path = (d: number): P2[] => { const out: P2[] = []; const n = 14; for (let k = 0; k <= n; k++) out.push([d, h - d - ((h - d - spring) * k) / n]); for (let k = 1; k < 18; k++) { const a = Math.PI + (k / 18) * Math.PI; out.push([R + Math.cos(a) * (R - d), spring + Math.sin(a) * (R - d)]); } for (let k = 0; k <= n; k++) out.push([w - d, spring + ((h - d - spring) * k) / n]); const m = 6; for (let k = 1; k < m; k++) out.push([w - d - ((w - 2 * d) * k) / m, h - d]); return out; };
  const a = path(0), b = path(wide), c = path(wide * 1.32); a.forEach((_, k) => { const j = (k + 1) % a.length; piece(p, [a[k], a[j], b[j], b[k]], colours[k % colours.length], 0.8); piece(p, [b[k], b[j], c[j], c[k]], line, 0.6); });
}
/** Whatever is drawn within the border stays within it. */
function inside(p: Pen, d: number, draw: () => void) {
  const { w, h } = p, R = w / 2; for (const c of [p.glass, p.lead]) { c.save(); c.beginPath(); c.moveTo(d, h - d); c.lineTo(d, R); c.arc(R, R, R - d, Math.PI, TAU); c.lineTo(w - d, h - d); c.closePath(); c.clip(); } draw(); for (const c of [p.glass, p.lead]) c.restore();
}

// ---- The designs ----

const N = ["#f2c14e", "#c4372f", "#2f57b8", "#1f3f96", "#5b88d6", "#e2d6a0"], S = ["#f4dc94", "#c17c30", "#dfe8c4", "#c6dcae", "#ece4b0", "#8fb277"], O = ["#e6ae3e", "#a81c28", "#d67f22", "#bd481c", "#d9b271", "#37744a"], WEST = ["#28498f", "#8c1626", "#cf9f55", "#dcbb7c"];
/** One of the pictures of the winter garden. They are drawn to be seen from within, so they are turned round here. */
const mirrored = (p: Pen, draw: (h: number) => void) => { for (const c of [p.glass, p.lead]) { c.save(); c.translate(p.w, 0); c.scale(-p.w / 100, p.w / 100); } draw((p.h / p.w) * 100); for (const c of [p.glass, p.lead]) c.restore(); }, pictured = (which: Scenery) => (p: Pen) => mirrored(p, (h) => scenery(which, p.glass, p.lead, h));
/** One of the workers in the lobby, in a border of ruby and gold. */
const working = (which: Trade) => (p: Pen) => { mirrored(p, (h) => trade(which, p.glass, p.lead, h)); border(p, p.w * 0.07, ["#b3182a", "#efc04a", "#2a55b0", "#f4ead0"], "#e9b23c"); };
const designs: ((p: Pen) => void)[] = [
  // East, the winter garden: irises, water lilies and a heron. A fourth, with a kingfisher, comes at the end.
  pictured("iris"), pictured("lily"), pictured("heron"),
  // South: pale green and honey, with stems that climb: the wing where things come in and are given their names.
  (p) => { const { w, h } = p, b = w * 0.075; inside(p, b * 1.3, () => { quarries(p, 0, 0, w, h, w * 0.125, [S[2], S[4], "#e8edd4"], [S[3], S[0]], 0.2); vine(p, w * 0.5, S[5], [S[0], S[1]]); wheel(p, w / 2, w / 2, w * 0.21, w * 0.27, 16, [S[1], S[0]]); rosette(p, w / 2, w / 2, w * 0.21, 12, [S[0], S[4]], S[1]); }); border(p, b, [S[3], S[2], S[0], S[2]], S[4]); },
  (p) => { const { w, h } = p, b = w * 0.075; inside(p, b * 1.3, () => { quarries(p, 0, 0, w, h, w * 0.125, [S[2], S[4], "#e8edd4"], [S[5]], 0.1); for (const y of [0.28, 0.5, 0.72]) { wheel(p, w / 2, h * y, w * 0.2, w * 0.27, 12, [S[5], S[3]]); piece(p, ngon(w / 2, h * y, w * 0.2, 24), S[4]); openBook(p, w / 2, h * y, w * 0.15, "#fbf3d6", S[1]); } }); border(p, b, [S[1], S[2], S[0], S[2]], S[4]); },
  (p) => { const { w, h } = p, b = w * 0.09; inside(p, b * 1.3, () => { quarries(p, 0, 0, w, h, w * 0.15, [S[2], S[4]], [S[3]], 0.2); vine(p, w * 0.32, S[5], [S[0], S[4]]); vine(p, w * 0.68, "#7ba266", [S[1], S[0]]); }); border(p, b, [S[3], S[4], S[1]], S[2]); },
  // West: the last sun, and leaves that fall, for whoever comes in from the lake.
  (p) => { const { w, h } = p, b = w * 0.075, cx = w / 2, cy = h * 0.4; inside(p, b * 1.3, () => { for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU, c = ((k + 1) / 28) * TAU; for (const [r0, r1, set] of [[w * 0.24, w * 0.62, [O[2], O[0]]], [w * 0.62, w * 1.05, [O[4], O[3], O[0], O[2]]], [w * 1.05, h, [WEST[0], O[4], O[1], WEST[2]]]] as [number, number, string[]][]) piece(p, [...arc(cx, cy, r1, a, c, 4), ...arc(cx, cy, r0, c, a, 4)], set[k % set.length], 0.7); } piece(p, ngon(cx, cy, w * 0.24, 28), O[0]); rosette(p, cx, cy, w * 0.21, 12, [O[1], O[3]], O[0]); for (let k = 0; k < 15; k++) { const x = w * (0.16 + 0.68 * p.r()), y = h * (0.62 + 0.34 * p.r()), a = p.r() * TAU; piece(p, leafy(x, y, a, w * 0.17, w * 0.05), [O[1], O[3], O[5], "#a8412a"][k % 4], 0.8); } }); border(p, b, [O[1], WEST[0], O[1], O[5]], O[0]); },
  (p) => { const { w, h } = p, b = w * 0.075; inside(p, b * 1.3, () => { quarries(p, 0, 0, w, h, w * 0.13, [O[4], WEST[3], O[0]], [O[1], WEST[0], O[5]], 0.3); for (let j = 0; j < 4; j++) { const y = h * (0.27 + j * 0.2); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + (j % 2) * 0.39; piece(p, leafy(w / 2 + Math.cos(a) * w * 0.06, y + Math.sin(a) * w * 0.06, a, w * 0.2, w * 0.055), k % 2 ? O[1] : j % 2 ? O[5] : O[3], 0.8); } piece(p, ngon(w / 2, y, w * 0.065, 10), O[0]); } }); border(p, b, [O[5], O[1], WEST[0], O[1]], O[0]); },
  (p) => { const { w, h } = p, b = w * 0.11; inside(p, b * 1.3, () => { quarries(p, 0, 0, w, h, w * 0.2, [O[4], WEST[3]], [O[2], WEST[0]], 0.25); vine(p, w * 0.5, O[5], [O[1], O[3]]); }); border(p, b, [O[1], O[5], O[1]], O[0]); },
  // North: a night sky in blue and gold, over the wing beyond the Selected Collection.
  (p) => { const { w, h } = p, b = w * 0.075; inside(p, b * 1.3, () => { const s = w * 0.19; for (let j = -1; j < h / (s * 0.87) + 1; j++) for (let i = -1; i < 7; i++) { const x = (i + (j & 1) * 0.5) * s, y = j * s * 0.866, dark = y / h; for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6, c = a + TAU / 6; piece(p, [[x, y], [x + Math.cos(a) * s * 0.577, y + Math.sin(a) * s * 0.577], [x + Math.cos(c) * s * 0.577, y + Math.sin(c) * s * 0.577]], p.r() < 0.12 ? N[5] : dark < 0.35 ? (p.r() < 0.5 ? N[3] : N[2]) : p.r() < 0.55 ? N[2] : N[4], 0.55); } } for (const [x, y, r] of [[0.5, 0.2, 0.2], [0.3, 0.42, 0.11], [0.68, 0.5, 0.13], [0.36, 0.66, 0.14], [0.66, 0.78, 0.1], [0.32, 0.88, 0.09]] as const) star(p, x * w, y * h, r * w, N[0], N[5]); }); border(p, b, [N[1], N[0], N[3], N[0]], N[5]); },
  (p) => { const { w, h } = p, b = w * 0.075; inside(p, b * 1.3, () => { quarries(p, 0, 0, w, h, w * 0.12, [N[2], N[4], N[3]], [N[5], N[1]], 0.1); for (const y of [0.24, 0.49, 0.74]) { wheel(p, w / 2, h * y, w * 0.25, w * 0.33, 16, [N[1], N[0]]); wheel(p, w / 2, h * y, w * 0.18, w * 0.25, 12, [N[5], N[4]]); piece(p, ngon(w / 2, h * y, w * 0.18, 20), N[3]); star(p, w / 2, h * y, w * 0.17, N[0], N[5]); } }); border(p, b, [N[0], N[3], N[5], N[3]], N[1]); },
  (p) => { const { w, h } = p, b = w * 0.09; inside(p, b * 1.3, () => { for (let j = 0; j < 9; j++) for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU, c = ((k + 1) / 24) * TAU, r0 = j * w * 0.17, r1 = (j + 1) * w * 0.17; piece(p, [...arc(w / 2, h * 0.36, r1, a, c, 3), ...arc(w / 2, h * 0.36, r0, c, a, 3)], (j + k) % 5 === 0 ? N[0] : j % 3 === 1 ? N[4] : j % 3 === 2 ? N[3] : N[2], 0.55); } star(p, w / 2, h * 0.36, w * 0.36, N[0], N[5]); star(p, w / 2, h * 0.72, w * 0.16, N[5], N[1]); }); border(p, b, [N[1], N[5], N[2], N[5]], N[0]); },
  pictured("kingfisher"),
  // The lobby: six who write things down, or gather what is written. They are in trades.ts.
  ...TRADES.map(working),
];
function star(p: Pen, x: number, y: number, r: number, a: string, b: string) { const n = 8; for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const g = (k / n) * TAU - Math.PI / 2, q = r * (k % 2 ? 0.62 : 1), i = g + (s * Math.PI) / n; piece(p, [[x, y], [x + Math.cos(i) * r * 0.36, y + Math.sin(i) * r * 0.36], [x + Math.cos(g) * q, y + Math.sin(g) * q]], s > 0 ? a : b, 0.6); } }
function vine(p: Pen, x: number, leaf: string, flowers: string[]) {
  const { w, h } = p, at = (t: number): P2 => [x + Math.sin(t * 9) * w * 0.07, h * (1 - t * 0.78)], l: P2[] = [], q: P2[] = []; for (let k = 0; k <= 40; k++) { const [a, b] = at(k / 40); l.push([a - w * 0.011, b]); q.unshift([a + w * 0.011, b]); }
  for (let k = 0; k < 13; k++) { const t = 0.06 + k * 0.07, [a, b] = at(t), s = k % 2 ? 1 : -1; piece(p, leafy(a, b, s > 0 ? -0.55 : Math.PI + 0.55, w * 0.2, w * 0.062), leaf, 0.8); if (k % 3 === 1) rosette(p, a - s * w * 0.15, b - h * 0.02, w * 0.075, 5, [flowers[(k >> 1) % flowers.length]], "#fbf3d6"); }
  piece(p, [...l, ...q], leaf, 0.7);
}
function openBook(p: Pen, x: number, y: number, r: number, page: string, cover: string) { for (const s of [-1, 1]) { piece(p, [[x, y - r * 0.5], [x + s * r * 0.95, y - r * 0.72], [x + s * r * 0.95, y + r * 0.5], [x, y + r * 0.72]], cover, 0.9); piece(p, [[x, y - r * 0.42], [x + s * r * 0.5, y - r * 0.66], [x + s * r * 0.85, y - r * 0.6], [x + s * r * 0.85, y + r * 0.36], [x + s * r * 0.5, y + r * 0.32], [x, y + r * 0.58]], page, 0.7); } }

/** All of them, one after another. Transparent where the lead is. */
export function leadedGlass(): Uint8Array {
  const n = designs.length, data = new Uint8Array(W * H * 4 * n), canvas = () => { const c = typeof document === "undefined" ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement("canvas"); c.width = W; c.height = H; return c.getContext("2d", { willReadFrequently: true })!; }, glass = canvas(), lead = canvas();
  designs.forEach((draw, d) => {
    const bay = d % 3 === 2 && d > 2 && d < 12, tall = d === 8 ? 2.625 / 1.25 : bay ? (BAYS.spring + 0.9 - BAYS.sill) / 1.8 : (WINDOW.spring + WINDOW.w / 2 - WINDOW.sill) / WINDOW.w, w = 512, h = w * tall, real = d === 8 ? 1.25 : bay ? 1.8 : WINDOW.w;
    for (const c of [glass, lead]) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c === glass ? "#d8cfa8" : "#fff"; c.fillRect(0, 0, W, H); c.setTransform(W / w, 0, 0, H / h, 0, 0); }
    draw({ glass, lead, w, h, k: (0.011 * w) / real, r: dice(300 + d) });
    const a = glass.getImageData(0, 0, W, H).data, b = lead.getImageData(0, 0, W, H).data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, o = (d * W * H + (H - 1 - y) * W + x) * 4; data[o] = a[i]; data[o + 1] = a[i + 1]; data[o + 2] = a[i + 2]; data[o + 3] = b[i]; }
  });
  return data;
}
/** The same as a picture for the graphics card. */
export function glazing(data: Uint8Array) {
  const t = new DataArrayTexture(data as Uint8Array<ArrayBuffer>, W, H, designs.length);
  Object.assign(t, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, generateMipmaps: true, anisotropy: 8, needsUpdate: true }); void SRGBColorSpace;
  return t;
}
