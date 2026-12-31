// The patterns of the lobby's carpets, drawn once: a field of ogees with palmettes on red, a border with a winding stem on green, a
// quarter of the round carpet, and the small pattern of the rugs in the alcoves. Red, gold and green, as in old Axminsters.

import { ClampToEdgeWrapping, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { dice } from "./build.ts";

const S = 1024, TAU = Math.PI * 2;
type C = CanvasRenderingContext2D;
const RED = "#96201c", DEEP = "#6b1214", WINE = "#4d0c10", GOLD = "#d0a044", PALE = "#e8cd86", OCHRE = "#a87628", GREEN = "#2c5a3c", DARK = "#173526", MOSS = "#5f8450", CREAM = "#efe3bf";

function path(c: C, p: [number, number][], fill?: string, line?: string, wide = 0, closed = true) { c.beginPath(); p.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); if (closed) c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = wide; c.lineJoin = "round"; c.lineCap = "round"; c.stroke(); } }
/** A leaf or petal from a point, so long and so wide, that may bend to one side. */
function leaf(c: C, x: number, y: number, a: number, long: number, wide: number, fill: string, line = "", w = 3, bend = 0, tip = 1) {
  const n = 14, at = (t: number, s: number): [number, number] => { const g = a + bend * t, d = long * t, k = Math.sin(Math.PI * t ** (0.62 * tip)) ** 0.9 * wide * s; return [x + Math.cos(a + bend * t * 0.5) * d - Math.sin(g) * k, y + Math.sin(a + bend * t * 0.5) * d + Math.cos(g) * k]; };
  path(c, [...Array.from({ length: n + 1 }, (_, k) => at(k / n, 1)), ...Array.from({ length: n + 1 }, (_, k) => at(1 - k / n, -1))], fill, line || undefined, w);
  if (long > 90) path(c, Array.from({ length: 9 }, (_, k) => at(0.12 + (k / 8) * 0.7, 0)), undefined, fill === GOLD || fill === PALE || fill === CREAM ? OCHRE : GOLD, Math.max(3, wide * 0.1), false);
}
const dot = (c: C, x: number, y: number, r: number, fill: string, line = "", w = 3) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } };
/** A flower with as many petals in each ring as asked. */
function flower(c: C, x: number, y: number, r: number, n: number, outer: string, inner: string, heart: string, line: string, turn = 0) {
  for (let k = 0; k < n; k++) leaf(c, x, y, turn + (k / n) * TAU, r, r * (2.1 / n), outer, line, r * 0.035); for (let k = 0; k < n; k++) leaf(c, x, y, turn + ((k + 0.5) / n) * TAU, r * 0.64, r * (1.5 / n), inner, line, r * 0.03); dot(c, x, y, r * 0.2, heart, line, r * 0.035);
}
/** A palmette: a fan of leaves over two scrolls. It stands upright, `s` high. */
function palmette(c: C, x: number, y: number, s: number, flip: number, one: string, two: string, line: string) {
  c.save(); c.translate(x, y); c.scale(1, flip);
  for (const e of [-1, 1]) { // the scrolls at its foot
    const p: [number, number][] = Array.from({ length: 26 }, (_, k) => { const t = k / 25, a = -Math.PI * 0.5 + t * Math.PI * 1.75, d = s * 0.2 * (1 - 0.72 * t); return [e * (s * 0.2 + Math.cos(a) * d), s * 0.34 + Math.sin(a) * d]; }); path(c, p, undefined, line, s * 0.075, false); path(c, p, undefined, two, s * 0.045, false); dot(c, e * s * 0.2, s * 0.345, s * 0.045, one, line, s * 0.012);
    leaf(c, e * s * 0.05, s * 0.3, e > 0 ? 0.75 : Math.PI - 0.75, s * 0.42, s * 0.07, MOSS, line, s * 0.012, -e * 0.9);
  }
  const n = 9; for (const [k, big] of [[0, 1], [1, 0], [2, 1], [3, 0], [4, 1], [5, 0], [6, 1], [7, 0], [8, 1]] as const) { const a = -Math.PI / 2 + ((k - 4) / (n - 1)) * 2.75, m = 1 - 0.3 * Math.abs((k - 4) / 4) ** 1.5; leaf(c, 0, s * 0.18, a, s * (big ? 0.62 : 0.52) * m, s * 0.068, big ? one : two, line, s * 0.013, ((k - 4) / 4) * 0.35, 1.25); }
  leaf(c, 0, s * 0.2, -Math.PI / 2, s * 0.36, s * 0.075, CREAM, line, s * 0.013, 0, 1.2); dot(c, 0, s * 0.2, s * 0.075, two, line, s * 0.014); dot(c, 0, s * 0.2, s * 0.032, PALE); c.restore();
}
/** Whatever is drawn near an edge comes back at the other, so that the piece joins on to itself. */
const wrapped = (c: C, draw: () => void) => { for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) { c.save(); c.translate(x * S, y * S); draw(); c.restore(); } };

/** A stem from one place to another, bent, with leaves by turns on either side and a flower at its end. */
function spray(c: C, x: number, y: number, p: [number, number][], n: number, stem: string, leaves: string[], line: string, bloom: [number, string, string] | null) {
  const at = (t: number): [number, number] => { const u = 1 - t, [a, b, d, e] = p; return [x + (a[0] * u ** 3 + 3 * b[0] * u * u * t + 3 * d[0] * u * t * t + e[0] * t ** 3) * S, y + (a[1] * u ** 3 + 3 * b[1] * u * u * t + 3 * d[1] * u * t * t + e[1] * t ** 3) * S]; }, all = Array.from({ length: 33 }, (_, k) => at(k / 32));
  path(c, all, undefined, line, 15, false); for (let k = 0; k < n; k++) { const t = (k + 0.7) / n, [u, v] = at(t), [q, w] = at(Math.min(1, t + 0.02)), a = Math.atan2(w - v, q - u), e = k % 2 ? 1 : -1; leaf(c, u, v, a + e * 0.85, 0.082 * S * (1 - 0.3 * t), 0.019 * S, leaves[k % leaves.length], line, 4, -e * 0.7); } path(c, all, undefined, stem, 8, false);
  if (bloom) { const [u, v] = at(1); flower(c, u, v, bloom[0] * S, 8, bloom[1], bloom[2], GOLD, line, 0.2); }
}
/** What fills one ogee: a palmette, sprays that rise on either side of it, a flower under it and buds over it. */
function filling(c: C, x: number, y: number, one: string, two: string, bloom: string) {
  const X = x * S, Y = y * S; for (const e of [-1, 1]) {
    spray(c, X, Y, [[0, 0.33], [e * 0.16, 0.3], [e * 0.34, 0.17], [e * 0.31, 0.02]], 7, GOLD, [MOSS, GREEN], WINE, [0.052, bloom, PALE]); spray(c, X, Y, [[e * 0.05, 0.3], [e * 0.1, 0.18], [e * 0.21, 0.14], [e * 0.215, 0.135]], 3, GOLD, [MOSS], WINE, [0.03, PALE, RED]);
    spray(c, X, Y, [[0, -0.42], [e * 0.05, -0.36], [e * 0.13, -0.33], [e * 0.15, -0.23]], 4, GOLD, [GREEN, MOSS], WINE, [0.036, PALE, bloom]); leaf(c, X + e * 0.29 * S, Y - 0.03 * S, -Math.PI / 2 - e * 0.25, 0.13 * S, 0.026 * S, MOSS, WINE, 4, -e * 0.7);
  }
  palmette(c, X, Y - 0.045 * S, 0.5 * S, 1, one, two, WINE); flower(c, X, Y + 0.315 * S, 0.062 * S, 8, bloom, PALE, GREEN, WINE); leaf(c, X, Y - 0.32 * S, -Math.PI / 2, 0.1 * S, 0.026 * S, bloom, WINE, 4);
}
function field(c: C) {
  c.fillStyle = RED; c.fillRect(0, 0, S, S); const ogee = (s: number): [number, number][] => Array.from({ length: 65 }, (_, k) => { const y = -0.02 + (k / 64) * 1.04, w = 0.25 + 0.25 * Math.cos(TAU * (y - 0.5)); return [(0.5 + s * w) * S, y * S]; });
  // Every second row of ogees is darker.
  path(c, [...ogee(-1), ...ogee(1).reverse()], DEEP);
  wrapped(c, () => { filling(c, 0.5, 0.5, GOLD, GREEN, "#b8482c"); filling(c, 0, 0, GREEN, GOLD, CREAM); });
  wrapped(c, () => { for (const [w, col] of [[60, WINE], [50, GREEN], [36, DARK], [26, GOLD], [11, RED]] as [number, string][]) for (const s of [-1, 1]) path(c, ogee(s), undefined, col, w, false); });
  // Small leaves along the bands, and a flower wherever two of them meet.
  wrapped(c, () => {
    for (const s of [-1, 1]) for (let k = 0; k < 20; k++) { const y = 0.025 + k * 0.05, w = 0.25 + 0.25 * Math.cos(TAU * (y - 0.5)), g = -0.25 * TAU * Math.sin(TAU * (y - 0.5)) * s, a = Math.atan2(1, g), e = k % 2 ? 1 : -1; leaf(c, (0.5 + s * w) * S + Math.sin(a) * e * 20, y * S - Math.cos(a) * e * 20, a - Math.PI + e * 0.7, 46, 11, e > 0 ? GOLD : MOSS, WINE, 3, -e * 0.4); }
    for (const [x, y] of [[0, 0.5], [0.5, 0]]) { dot(c, x * S, y * S, 84, WINE); dot(c, x * S, y * S, 76, DARK, GOLD, 9); flower(c, x * S, y * S, 66, 10, PALE, RED, GOLD, WINE); }
  });
}
/** The top of the picture lies towards the middle of the carpet. */
function edging(c: C) {
  const at = (y: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(0, S * (1 - y - h), S, S * h + 1); };
  at(0, 1, WINE); at(0.045, 0.05, GOLD); at(0.115, 0.1, RED); at(0.235, 0.022, GOLD); at(0.26, 0.52, DARK); at(0.782, 0.022, GOLD); at(0.825, 0.09, RED); at(0.935, 0.04, GOLD);
  wrapped(c, () => { for (let k = 0; k < 12; k++) { const x = ((k + 0.5) / 12) * S; for (const [y, r] of [[0.165, 26], [0.87, 23]]) { path(c, [[x - r, S * (1 - y)], [x, S * (1 - y) - r], [x + r, S * (1 - y)], [x, S * (1 - y) + r]], PALE, WINE, 4); dot(c, x, S * (1 - y), 8, GREEN); } } });
  // A stem that winds along, with a flower in every bend.
  const stem = Array.from({ length: 97 }, (_, k): [number, number] => { const x = (k / 96) * 1.1 - 0.05; return [x * S, S * (0.48 + 0.115 * Math.cos(TAU * x))]; }); path(c, stem, undefined, OCHRE, 24, false); path(c, stem, undefined, GOLD, 14, false);
  wrapped(c, () => { for (let k = 0; k < 12; k++) { const x = k / 12, s = k % 2 ? 1 : -1, y = 0.48 + 0.115 * Math.cos(TAU * x), a = Math.atan2(-0.115 * TAU * Math.sin(TAU * x), 1); leaf(c, x * S, y * S, a + s * 0.95, 118, 27, k % 3 ? MOSS : GREEN, GOLD, 4, -s * 0.8); }
    flower(c, 0, 0.415 * S, 120, 10, RED, PALE, GOLD, WINE); flower(c, 0.5 * S, 0.545 * S, 120, 10, GOLD, RED, CREAM, WINE); for (const [x, y] of [[0.25, 0.33], [0.75, 0.33], [0.25, 0.65], [0.75, 0.65]]) flower(c, x * S, y * S, 46, 6, PALE, RED, GOLD, WINE, Math.PI / 6); });
}
/** A quarter of the round carpet, its middle in the corner of the picture. */
function round(c: C) {
  c.fillStyle = WINE; c.fillRect(0, 0, S, S); const ring = (r: number, col: string) => dot(c, 0, 0, r * S, col), on = (a: number, r: number): [number, number] => [Math.cos(a) * r * S, Math.sin(a) * r * S], round_ = (n: number, off: number, draw: (a: number, k: number) => void) => { for (let k = -1; k <= n / 4 + 1; k++) draw(((k + off) / n) * TAU, k); };
  ring(0.985, GOLD); ring(0.965, RED); ring(0.9, GOLD); ring(0.885, DARK); round_(64, 0.5, (a) => { const [x, y] = on(a, 0.932); flower(c, x, y, 25, 5, PALE, GREEN, GOLD, WINE, a); });
  // A garland on green.
  const wave = Array.from({ length: 121 }, (_, k): [number, number] => { const a = (k / 120) * (Math.PI / 2 + 0.2) - 0.1; return on(a, 0.775 + 0.05 * Math.cos(a * 16)); }); path(c, wave, undefined, OCHRE, 20, false); path(c, wave, undefined, GOLD, 11, false);
  round_(96, 0.5, (a, k) => { const s = k & 1 ? 1 : -1, r = 0.775 + 0.05 * Math.cos(a * 16), [x, y] = on(a, r); leaf(c, x, y, a + Math.PI / 2 + s * 1.0, 74, 17, k % 3 ? MOSS : GREEN, GOLD, 3, -s * 0.7); });
  round_(16, 0, (a) => { const [x, y] = on(a, 0.745); flower(c, x, y, 72, 10, RED, PALE, GOLD, WINE, a); }); round_(16, 0.5, (a) => { const [x, y] = on(a, 0.805); flower(c, x, y, 66, 8, GOLD, RED, CREAM, WINE, a); });
  ring(0.665, GOLD); ring(0.65, RED);
  // Sixteen pointed fields round a star.
  round_(16, 0, (a, k) => { leaf(c, ...on(a, 0.2), a, 0.43 * S, 0.066 * S, k & 1 ? DEEP : GREEN, GOLD, 9, 0, 1.15); }); round_(16, 0, (a, k) => { leaf(c, ...on(a, 0.27), a, 0.3 * S, 0.03 * S, k & 1 ? GOLD : PALE, WINE, 5, 0, 1.15); const [x, y] = on(a, 0.555); flower(c, x, y, 27, 6, k & 1 ? PALE : RED, GOLD, GREEN, WINE, a); });
  round_(16, 0.5, (a) => { const [x, y] = on(a, 0.6); flower(c, x, y, 34, 7, GOLD, GREEN, CREAM, WINE, a); });
  ring(0.262, GOLD); ring(0.246, DARK); round_(32, 0.5, (a) => { const [x, y] = on(a, 0.223); dot(c, x, y, 12, PALE, WINE, 3); }); ring(0.2, GOLD); ring(0.188, RED); round_(8, 0, (a) => leaf(c, 0, 0, a, 0.185 * S, 0.05 * S, GOLD, WINE, 5)); round_(8, 0.5, (a) => leaf(c, 0, 0, a, 0.15 * S, 0.036 * S, GREEN, WINE, 5)); ring(0.05, CREAM); ring(0.034, RED);
}
function small(c: C) {
  c.fillStyle = GREEN; c.fillRect(0, 0, S, S);
  wrapped(c, () => { for (const [w, col] of [[40, DARK], [26, GOLD], [12, WINE]] as [number, string][]) for (const [a, b] of [[[0, 0.5], [0.5, 0]], [[0.5, 0], [1, 0.5]], [[1, 0.5], [0.5, 1]], [[0.5, 1], [0, 0.5]]] as [[number, number], [number, number]][]) path(c, [[a[0] * S, a[1] * S], [b[0] * S, b[1] * S]], undefined, col, w, false);
    for (const [x, y, one, two] of [[0.5, 0.5, RED, PALE], [0, 0, GOLD, RED]] as [number, number, string, string][]) { for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4; leaf(c, x * S, y * S, a, 0.24 * S, 0.05 * S, MOSS, DARK, 5); leaf(c, x * S, y * S, a + Math.PI / 4, 0.36 * S, 0.04 * S, k & 1 ? GOLD : PALE, DARK, 5); } flower(c, x * S, y * S, 0.165 * S, 10, one, two, GOLD, WINE); }
    for (const [x, y] of [[0, 0.5], [0.5, 0]]) { dot(c, x * S, y * S, 62, WINE, GOLD, 8); flower(c, x * S, y * S, 50, 6, PALE, GREEN, RED, WINE); } });
}
/** The four pictures as the layers of one. */
export function woven() {
  const c = Object.assign(document.createElement("canvas"), { width: S, height: S }).getContext("2d", { willReadFrequently: true })!, r = dice(77), draw = [field, edging, round, small], data = new Uint8Array(S * S * 4 * draw.length); void r;
  draw.forEach((d, k) => { c.save(); d(c); c.restore(); const p = c.getImageData(0, 0, S, S).data; if (k === 1) for (let y = 0; y < S; y++) data.set(p.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), (k * S + y) * S * 4); else data.set(p, k * S * S * 4); });
  const t = new DataArrayTexture(data, S, S, draw.length); void ClampToEdgeWrapping;
  return Object.assign(t, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
}
