// What is painted and printed in the Sorting Hall: its signs and plates, the top of the sorting table, the star in the floor, the
// drawing for the next android, the register, and a rug. All on one sheet; joiner.ts says where each lies.

import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { dice } from "./build.ts";
import { ART, SHEET, type Label } from "./joiner.ts";
import { leaves, register } from "./register.ts";
import { SORTING } from "./sortingplan.ts";

const TAU = Math.PI * 2; type Pen = CanvasRenderingContext2D;
/** Words on a plate, spaced like engraving. */
export function plate(k: Pen, { words, w, h, ground, ink, size, space, line, style }: Label) {
  const r = dice(words.length * 7 + w); k.fillStyle = ground; k.fillRect(0, 0, w, h); for (let i = 0; i < h * 3; i++) { k.fillStyle = `rgba(${r() < 0.5 ? "255,240,200" : "60,35,10"},${0.05 * r()})`; k.fillRect(0, r() * h, w, 1 + r() * 2); }
  if (line) { k.strokeStyle = ink; k.lineWidth = Math.max(1, h * 0.016); k.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82); }
  const rows = words.split("|"), n = rows.length; rows.forEach((t, i) => { let s = (h * size) / (n > 1 ? n * 0.92 : 1); const set = () => { k.font = `600 ${s}px Georgia,serif`; k.letterSpacing = `${s * space}px`; }; set(); const m = k.measureText(t).width; if (m > w - h * 0.42) { s *= (w - h * 0.42) / m; set(); } k.fillStyle = ink; k.textAlign = "center"; k.textBaseline = "middle"; k.fillText(t, w / 2 + (s * space) / 2, h * (((i + 0.5) / n) * (n > 1 ? 0.8 : 1) + (n > 1 ? 0.1 : 0)) + s * 0.04); }); k.letterSpacing = "0px"; void style;
}
/** The top of the sorting table: a wheel of subjects, whose names stand upright for whoever is outside it. */
function wheel(k: Pen, S: number, names: string[], cols: string[]) {
  const n = names.length; k.translate(S / 2, S / 2); names.forEach((t: string, i: number) => { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; k.fillStyle = cols[i % cols.length]; k.beginPath(); k.moveTo(0, 0); k.arc(0, 0, S / 2, a, b); k.fill(); k.save(); k.rotate((a + b) / 2); k.translate(S * 0.448, 0); k.rotate(-Math.PI / 2); k.fillStyle = "#f0dca8"; k.textAlign = "center"; k.textBaseline = "middle"; const lines = t.split("|"); lines.forEach((l: string, j: number) => { let s = S * 0.0293; k.font = `600 ${s}px Georgia,serif`; k.letterSpacing = "5px"; const m = k.measureText(l).width, room = (S * 0.4 * TAU) / n - S * 0.03; if (m > room) k.font = `600 ${(s *= room / m)}px Georgia,serif`; k.fillText(l, 0, (j - (lines.length - 1) / 2) * s * 1.12); }); k.restore(); }); const r = dice(4); for (let i = 0; i < 6000; i++) { k.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},.035)`; const a = r() * TAU, q = Math.sqrt(r()) * S / 2; k.beginPath(); k.arc(Math.cos(a) * q, Math.sin(a) * q, 1 + r() * 5, 0, TAU); k.fill(); } k.letterSpacing = "0px";
}
/** The star in the floor: which way to whom. */
function star(k: Pen, S: number) {
  k.translate(S / 2, S / 2); k.fillStyle = "#2a190d"; k.beginPath(); k.arc(0, 0, S / 2, 0, TAU); k.fill(); k.fillStyle = "#8a5a2c"; k.beginPath(); k.arc(0, 0, S * 0.36, 0, TAU); k.fill(); k.strokeStyle = "#d9a94e"; k.lineWidth = 6; for (const r of [0.36, 0.485]) { k.beginPath(); k.arc(0, 0, S * r, 0, TAU); k.stroke(); } for (const [n0, long, wide] of [[0.5, 0.25, 0.07], [0, 0.35, 0.085]]) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { k.save(); k.rotate(((i + n0) * TAU) / 4); k.fillStyle = s < 0 ? "#e2bd6e" : "#3a2212"; k.beginPath(); k.moveTo(0, 0); k.lineTo(s * S * wide, -S * wide); k.lineTo(0, -S * long); k.closePath(); k.fill(); k.restore(); } const words = (t: string, mid: number) => { k.font = "600 58px Georgia,serif"; k.fillStyle = "#e6c06c"; k.textAlign = "center"; k.textBaseline = "middle"; const step = 0.125; [...t].forEach((l, i) => { k.save(); k.rotate(mid + (i - (t.length - 1) / 2) * step); k.fillText(l, 0, -S * 0.422); k.restore(); }); }; words("AQUINAS", -TAU / 4); words("CATALINA", TAU / 4); words("SORTING", 0); words("ROTUNDA", TAU / 2);
}
/** The next android, as its makers drew it. */
function blueprint(k: Pen) {
  k.fillStyle = "#1f4a6b"; k.fillRect(0, 0, 900, 1200); k.strokeStyle = "rgba(255,255,255,.1)"; k.lineWidth = 1; for (let i = 0; i < 900; i += 30) { k.beginPath(); k.moveTo(i, 0); k.lineTo(i, 1200); k.stroke(); } for (let i = 0; i < 1200; i += 30) { k.beginPath(); k.moveTo(0, i); k.lineTo(900, i); k.stroke(); } k.strokeStyle = k.fillStyle = "#e6f0f4"; k.lineWidth = 4; k.strokeRect(24, 24, 852, 1152); const X = 400, Y = (h: number) => 1060 - h * 560, R = (r: number) => r * 560, prof = [[0.198, 0.112], [0.165, 0.215], [0.122, 0.315], [0.086, 0.43], [0.066, 0.53], [0.034, 0.6], [0.034, 0.83], [0.055, 0.86], [0.097, 0.99], [0.121, 1.145], [0.128, 1.155], [0.111, 1.225], [0.058, 1.283], [0.041, 1.31]]; for (const s of [-1, 1]) { k.beginPath(); prof.forEach(([r, y], i) => (i ? k.lineTo(X + s * R(r), Y(y)) : k.moveTo(X + s * R(r), Y(y)))); k.stroke(); k.beginPath(); k.moveTo(X + s * R(0.146), Y(1.175)); k.lineTo(X + s * R(0.27), Y(0.95)); k.lineTo(X + s * R(0.2), Y(0.93)); k.stroke(); } k.beginPath(); k.arc(X, Y(0.14), R(0.14), 0, TAU); k.stroke(); k.beginPath(); k.arc(X, Y(1.5), R(0.095), 0, TAU); k.stroke(); k.beginPath(); k.arc(X, Y(1.5), R(0.05), 0, TAU); k.stroke(); k.strokeRect(X - R(0.18), Y(0.95), R(0.36), 14); k.beginPath(); k.arc(X, Y(1.063), R(0.043), 0, TAU); k.stroke();
  k.lineWidth = 2; for (const [h, t] of [[1.65, "1.65 m"], [0.82, "0.82 m"], [0, "0"]] as [number, string][]) { k.setLineDash([10, 8]); k.beginPath(); k.moveTo(170, Y(h)); k.lineTo(690, Y(h)); k.stroke(); k.setLineDash([]); k.font = "26px Georgia,serif"; k.fillText(t, 704, Y(h) + 8); } k.font = "600 40px Georgia,serif"; k.textAlign = "center"; k.fillText("THE THIRD OF THE STAFF", 450, 86);
}
function rug(k: Pen, W: number, H: number) {
  const r = dice(9); k.fillStyle = "#5a1a1c"; k.fillRect(0, 0, W, H); const frame = (m: number, col: string, w: number) => { k.strokeStyle = col; k.lineWidth = w; k.strokeRect(m, m, W - 2 * m, H - 2 * m); }; frame(14, "#c79a4a", 8); frame(48, "#1f3b34", 44); frame(80, "#c79a4a", 6); for (let x = 48; x < W; x += 41) for (const y of [48, H - 48]) { k.fillStyle = "#d8b266"; k.beginPath(); k.moveTo(x, y - 14); k.lineTo(x + 11, y); k.lineTo(x, y + 14); k.lineTo(x - 11, y); k.fill(); } for (let i = 0; i < 9; i++) { const x = W * (i + 0.5) / 9 * 0.9 + W * 0.05; for (const [s, col] of [[92, "#c79a4a"], [80, "#7a2a26"], [54, "#1f3b34"], [30, "#d8b266"], [16, "#5a1a1c"]] as [number, string][]) { k.fillStyle = col; k.beginPath(); for (let a = 0; a < 16; a++) { const R = a % 2 ? s : s * 0.72, t = a * TAU / 16; k.lineTo(x + Math.cos(t) * R, H / 2 + Math.sin(t) * R * 1.05); } k.fill(); } } for (let i = 0; i < 16000; i++) { k.fillStyle = r() < 0.5 ? "rgba(0,0,0,.08)" : "rgba(255,230,190,.05)"; k.fillRect(r() * W, r() * H, 3, 1); }
}
/** The middle of the sorting table: a compass rose, engraved in a flat plate. */
function boss(k: Pen, S: number) {
  k.translate(S / 2, S / 2); k.fillStyle = "#d0a24e"; k.beginPath(); k.arc(0, 0, S / 2, 0, TAU); k.fill(); k.strokeStyle = "#2a1a0c"; for (const [q, w] of [[0.485, 5], [0.455, 2], [0.36, 2]]) { k.lineWidth = w; k.beginPath(); k.arc(0, 0, S * q, 0, TAU); k.stroke(); }
  for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, q = i % 9 === 0 ? 0.37 : 0.425; k.lineWidth = i % 9 === 0 ? 5 : 2; k.beginPath(); k.moveTo(Math.cos(a) * S * q, Math.sin(a) * S * q); k.lineTo(Math.cos(a) * S * 0.455, Math.sin(a) * S * 0.455); k.stroke(); }
  for (const [n0, long, wide] of [[0.5, 0.24, 0.06], [0, 0.34, 0.075]]) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { k.save(); k.rotate(((i + n0) * TAU) / 4); k.beginPath(); k.moveTo(0, 0); k.lineTo(s * S * wide, -S * wide); k.lineTo(0, -S * long); k.closePath(); k.fillStyle = s < 0 ? "#d0a24e" : "#2a1a0c"; k.fill(); k.lineWidth = 2; k.stroke(); k.restore(); }
}
export function painted(labels: Label[]) {
  const c = Object.assign(document.createElement("canvas"), { width: SHEET.w, height: SHEET.h }), k = c.getContext("2d")!; k.fillStyle = "#2c1a0e"; k.fillRect(0, 0, c.width, c.height);
  const at = ([x, y, w, h]: readonly number[], draw: (k: Pen, w: number, h: number) => void) => { k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.translate(x, y); draw(k, w, h); k.restore(); };
  at(ART.wheel, (p, s) => wheel(p, s, SORTING.subjects, ["#5a1f22", "#1f4a41", "#22405e", "#6a4a1e"])); at(ART.star, star); at(ART.boss, boss); at(ART.rug, (p, w, h) => { p.scale(w / 2048, h / 512); rug(p, 2048, 512); }); at(ART.register, register); at(ART.leaves, leaves); at(ART.blueprint, (p, w, h) => { p.scale(w / 900, h / 1200); blueprint(p); });
  for (const l of labels) at([l.x, l.y, l.w, l.h], (p) => plate(p, l));
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 });
}
