// What the library's own pages give to look at in the winter garden: a butterfly for every page, a drawer of seeds for every language,
// and the names on both. Its topic gives a butterfly the shape of its wings, its language their colours, its length the size, and the
// fingerprint of its text the pattern. Here all this is worked out once, as tables; wintershade.ts draws from them.

import { CanvasTexture, ClampToEdgeWrapping, DataTexture, DataUtils, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, NearestFilter, RedFormat, RepeatWrapping, RGBAFormat, Vector3, Vector4, type IUniform, type Texture } from "three";
import { dice } from "./build.ts";
import { CASES, INSET, LABELS } from "./cabinet.ts";
import { field, LAID } from "./cabinetplan.ts";
import { CRAWLS } from "./crawls.ts";
import { mixed } from "./wintershade.ts";

type P2 = [number, number];
/** A page, as far as its butterfly needs it. */
export interface Page { id: number; topic: string; language: string; characters: number; title: string; site: string; edition: string | null; captured: string; /** The first letters of the fingerprint of its text. */ print?: string }
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };

// ---- Shapes and colours ----

/** Ground, towards the body, second colour, border, spots. */
const PALETTES = [
  ["#e88a24", "#b9521a", "#f6c25a", "#241812", "#fdf3da"], ["#2f86d6", "#164a9c", "#7fc6f2", "#10131f", "#eaf4ff"], ["#f4d63c", "#d9a21d", "#fbeb93", "#3a2a14", "#e8622a"], ["#f3efe2", "#cfc7ae", "#ffffff", "#28241f", "#e58a2b"],
  ["#1f8f6a", "#0d5344", "#7fd6a4", "#0f1714", "#f1dc62"], ["#c8322a", "#7d1a1c", "#f08a5a", "#1a1012", "#f8ecd2"], ["#a9794a", "#6d4526", "#dcb88a", "#3a2417", "#f5e6c4"], ["#7b57b8", "#46307c", "#b99be0", "#1b1426", "#f2e6fb"],
  ["#27b3b8", "#0f6474", "#8fe3dc", "#0f1a1e", "#fbf3c0"], ["#d8642e", "#8e3417", "#f3a869", "#2b1610", "#fbe7c8"], ["#bcd98a", "#7fa552", "#e6f2c0", "#6c5a34", "#b5688c"], ["#8fa9c9", "#54709c", "#cddcec", "#2a3040", "#f3b45c"],
  ["#d9788f", "#97405c", "#f3b9bf", "#331a22", "#fff1e0"], ["#f7f1dc", "#ddd0a4", "#f0a03a", "#35302a", "#4f6d8f"], ["#3a3440", "#191620", "#d6b34a", "#0e0c12", "#e9d48a"], ["#5b7f2f", "#33501b", "#c9d25e", "#1c2412", "#f0903c"]].map((p) => p.map(mixed));
const LANG: Record<string, number> = { eng: 0, deu: 1, rus: 5, spa: 2, fra: 8, jpn: 12, zho: 9, ita: 4, nld: 13, pol: 3, por: 15, tur: 7, kor: 11, swe: 1, dan: 10, nor: 11, fin: 3, ukr: 2, ces: 6, msa: 14, cat: 9 };
/** The wings of one side, for a topic: where the front wing and the hind wing have their corners. The unit is half the breadth. */
export function shape(topic: string) {
  const r = dice((hash("wing" + topic) + 9) % 1e6), long = 0.86 + 0.14 * r(), rise = 0.42 + 0.26 * r(), hook = r() * 0.09, full = 0.5 + 0.22 * r(), low = 0.5 + 0.2 * r(), tail = r() < 0.36 ? 0.14 + 0.2 * r() : 0, wave = r() < 0.5 ? 0.022 * (0.6 + r()) : 0;
  const fore: P2[] = [[0.035, -0.07], [long * 0.42, -rise * 0.72], [long * 0.8, -rise * 1.02], [long, -rise * 0.98], [long * (0.96 - hook), -rise * 0.62], [long * 0.86, -rise * 0.2], [long * 0.74, 0.06], [long * 0.45, 0.1], [0.05, 0.05]];
  const hind: P2[] = [[0.04, 0], [full * 0.55, -0.02], [full, 0.06], [full * 1.08, low * 0.42], [full * 0.92, low * 0.78]]; if (tail) hind.push([full * 0.66, low * 0.98], [full * 0.62, low + tail], [full * 0.52, low + tail * 1.02], [full * 0.46, low * 1.02]); else hind.push([full * 0.62, low]); hind.push([full * 0.28, low * 0.98], [0.06, low * 0.62]);
  return { fore, hind, wave };
}
const TURN = 512;
/** For every direction from the root of a wing: how far its edge is, which place along the edge that is, and how fast that place runs on with the direction. */
function rim(p: P2[], O: P2, from: number, to: number, wave: number) {
  const n = p.length, out = new Float32Array(TURN * 4), at = (i: number) => p[(i + n) % n], line: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = 0.17, q = [b, [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k], [c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k], c]; for (let j = 0; j < 24; j++) { const t = j / 24, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], e = ((i + t - from) / (to - from)) * 7, m = 1 + (e > 0 && e < 7 ? wave * Math.cos(e * 2 * Math.PI) : 0); line.push([(w.reduce((s, v, h) => s + v * q[h][0], 0) - O[0]) * m, (w.reduce((s, v, h) => s + v * q[h][1], 0) - O[1]) * m, e]); } }
  for (let j = 0; j < line.length; j++) {
    const a = line[j], b = line[(j + 1) % line.length], g = Math.atan2(a[1], a[0]); let d = Math.atan2(b[1], b[0]) - g; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(b[2] - a[2]) > 3 || Math.abs(d) < 1e-9) continue;
    const lo = Math.min(g, g + d), hi = Math.max(g, g + d); for (let k = Math.ceil((lo / (2 * Math.PI) + 0.5) * TURN - 0.5); k <= (hi / (2 * Math.PI) + 0.5) * TURN - 0.5; k++) { const v = ((k + 0.5) / TURN - 0.5) * 2 * Math.PI, t = (v - g) / d, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, r = Math.hypot(x, y), i = (((k % TURN) + TURN) % TURN) * 4; if (r > out[i]) { out[i] = r; out[i + 1] = a[2] + (b[2] - a[2]) * t; out[i + 2] = Math.min(400, Math.abs((b[2] - a[2]) / d) * 2 * Math.PI); } }
  }
  return out;
}

// ---- The tables ----

const paper = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const picture = (c: HTMLCanvasElement) => Object.assign(new CanvasTexture(c), { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
const plain = (data: Float32Array, w: number, h: number) => Object.assign(new DataTexture(data, w, h, RGBAFormat, FloatType), { minFilter: NearestFilter, magFilter: NearestFilter, needsUpdate: true });
const cases = { value: Array.from({ length: 64 }, () => new Vector4()) }, pagesOf: IUniform = { value: null }, wingsOf: IUniform = { value: null }, labels: IUniform = { value: null };
/** How far the path is from each point of the floor. */
function pathway() { const { w, h, fine } = LAID, t = new DataTexture(Uint16Array.from(field(), (v) => DataUtils.toHalfFloat(v)), w * fine, h * fine, RedFormat, HalfFloatType); return Object.assign(t, { minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, needsUpdate: true }); }
/** What the surfaces of this room need besides the usual. */
export function winterNeeds(kind: string): Record<string, IUniform> {
  if (kind === "encaustic") return { uPathway: { value: pathway() } };
  if (kind === "butterflies") { pagesOf.value ??= plain(new Float32Array(4), 1, 1); wingsOf.value ??= plain(new Float32Array(4), 1, 1); return { uPages: pagesOf, uWings: wingsOf, uCases: cases }; }
  if (kind === "label") { labels.value ??= picture(lettering([])); return { uLabels: labels }; }
  return kind === "pressed" ? { uPressed: { value: picture(sheets()) } } : {};
}

const OWN: Record<string, [string, string]> = { syr: ["ܣܘܪܝܝܐ", "Syriac"], glg: ["Galego", "Galician"], khm: ["ខ្មែរ", "Khmer"], kat: ["ქართული", "Georgian"], lat: ["Latina", "Latin"], haw: ["ʻŌlelo Hawaiʻi", "Hawaiian"], jav: ["Basa Jawa", "Javanese"], vie: ["Tiếng Việt", "Vietnamese"] };
/** A language's own name for itself, and the English one. */
export function called(c: string): [string, string] {
  if (OWN[c]) return OWN[c]; if (!c) return ["—", "not known"];
  try { const name = (l: string) => new Intl.DisplayNames([l], { type: "language", fallback: "none" }).of(c), en = name("en"), own = name(c); return [own && own !== c ? own : en ?? c, en ?? c]; } catch { return [c, c]; }
}
/** The languages of so many pages: the most frequent first, those not known last, and at most one for each of `room` drawers. */
export function drawers(pages: { language: string }[], room = 56): { code: string; own: string; name: string; count: number }[] {
  const n = new Map<string, number>(); for (const p of pages) n.set(p.language, (n.get(p.language) ?? 0) + 1); const none = n.get("") ?? 0; n.delete(""); const all = [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), space = room - (none ? 1 : 0), fits = all.length <= space ? all : all.slice(0, space - 1), rest = all.slice(fits.length);
  return [...fits.map(([code, count]) => { const [own, name] = called(code); return { code, own, name, count }; }), ...(rest.length ? [{ code: "+", own: "…", name: `${rest.length} more languages`, count: rest.reduce((s, r) => s + r[1], 0) }] : []), ...(none ? [{ code: "", own: "—", name: "not known", count: none }] : [])];
}
/** The slips on the drawers, on the pins of the tree and on its plate, all on one sheet. */
function lettering(list: ReturnType<typeof drawers>) {
  const c = paper(LABELS.size, LABELS.size), k = c.getContext("2d")!, { wide: w, high: h } = LABELS; k.fillStyle = "#f3ead2"; k.fillRect(0, 0, c.width, c.height); k.textAlign = "center"; k.textBaseline = "middle"; k.fillStyle = "#2d2013";
  const put = (i: number, n: number, draw: (x: number, y: number, w: number) => void) => draw((i % LABELS.cols) * w + (w * n) / 2, Math.floor(i / LABELS.cols) * h + h / 2, w * n), text = (s: string, font: string, x: number, y: number, most: number) => { k.font = font; const long = k.measureText(s).width; k.save(); k.translate(x, y); if (long > most) k.scale(most / long, 1); k.fillText(s, 0, 0); k.restore(); }, frame = (x: number, y: number, wide: number) => { k.strokeStyle = "#8a6a3c"; k.lineWidth = 2.5; k.strokeRect(x - wide / 2 + 11, y - h / 2 + 11, wide - 22, h - 22); };
  list.forEach((l, i) => put(i, 1, (x, y) => { frame(x, y, w); text(l.own, "600 58px Georgia, 'Segoe UI', 'Segoe UI Historic', 'Nirmala UI', 'Leelawadee UI', 'Yu Gothic', 'Malgun Gothic', serif", x, y - 17, w - 46); text(`${l.name} · ${l.count.toLocaleString("en")}`, "italic 30px Georgia, serif", x, y + 38, w - 46); }));
  YEARS.forEach((year, i) => put(LABELS.year + i, 1, (x, y) => { frame(x, y, w); text(String(year), "600 96px Georgia, serif", x, y + 4, w - 40); }));
  put(LABELS.plate, 2, (x, y, wide) => { frame(x, y, wide); text(`${CRAWLS.length} crawls, ${CRAWLS[0].year} to ${CRAWLS.at(-1)!.year}`, "600 52px Georgia, serif", x, y - 20, wide - 60); text("one ring for each, as wide as that crawl is large", "italic 32px Georgia, serif", x, y + 34, wide - 60); });
  return c;
}
/** The years that have a pin on the slice of the tree. */
export const YEARS = [2008, 2013, 2016, 2019, 2022, 2026];
/** Three sheets with pressed plants: a fern, a poppy and an iris leaf with its flower. */
function sheets() {
  const c = paper(1260, 588), k = c.getContext("2d")!, r = dice(77); k.lineCap = "round"; const leaf = (x: number, y: number, a: number, l: number, w: number, fill: string) => { k.save(); k.translate(x, y); k.rotate(a); k.fillStyle = fill; k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(l * 0.4, -w, l, 0); k.quadraticCurveTo(l * 0.4, w, 0, 0); k.fill(); k.strokeStyle = "#3a3a1a55"; k.lineWidth = 1; k.beginPath(); k.moveTo(0, 0); k.lineTo(l * 0.92, 0); k.stroke(); k.restore(); };
  for (let i = 0; i < 3; i++) {
    const x0 = i * 420; k.save(); k.beginPath(); k.rect(x0, 0, 420, 588); k.clip(); k.fillStyle = ["#f0e6cb", "#ece1c4", "#f2e9d0"][i]; k.fillRect(x0, 0, 420, 588); for (let j = 0; j < 260; j++) { k.fillStyle = `rgba(120,90,40,${0.05 * r()})`; k.fillRect(x0 + 420 * r(), 588 * r(), 3 + 9 * r(), 1.5); } const X = x0 + 210; k.strokeStyle = "#5a5a2c"; k.lineWidth = 3.4;
    if (i === 0) { const at = (t: number): P2 => [X - 40 + 90 * t * t, 520 - 430 * t]; k.beginPath(); for (let j = 0; j <= 30; j++) k.lineTo(...at(j / 30)); k.stroke(); for (let j = 1; j < 26; j++) { const t = 0.1 + (j / 26) * 0.88, [x, y] = at(t), l = 120 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.8; for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (1.25 - 0.4 * t) + 0.3 * t; leaf(x, y, a, l, 9, ["#5f7034", "#6c7a3a", "#566530"][j % 3]); for (let q = 1; q < 7; q++) for (const e of [-1, 1]) leaf(x + Math.cos(a) * l * q / 7.5, y + Math.sin(a) * l * q / 7.5, a + e * 0.9, 13 * (1 - q / 9), 4, "#64753a"); } } }
    else if (i === 1) { for (const [dx, top, s] of [[0, 150, 78], [70, 265, 44], [-80, 230, 0]] as const) { k.beginPath(); k.moveTo(X, 530); k.quadraticCurveTo(X + dx * 0.2, 380, X + dx, top); k.stroke(); if (s) { for (let p = 0; p < 5; p++) { const a = p * 1.257 - 1.2; k.fillStyle = ["#b5462fd8", "#a83c2ad8", "#c25a3cd8"][p % 3]; k.beginPath(); k.ellipse(X + dx + Math.cos(a) * s * 0.52, top + Math.sin(a) * s * 0.52, s * 0.62, s * 0.5, a, 0, 7); k.fill(); } k.fillStyle = "#2c2118"; k.beginPath(); k.arc(X + dx, top, s * 0.17, 0, 7); k.fill(); } else { k.fillStyle = "#6f7a3c"; k.beginPath(); k.ellipse(X + dx, top - 12, 13, 24, 0, 0, 7); k.fill(); } } for (let j = 0; j < 14; j++) { const y = 500 - j * 17, s = j % 2 ? 1 : -1; leaf(X, y, s > 0 ? -0.6 : Math.PI + 0.6, 95 - j * 3, 13, j % 3 ? "#6a7638" : "#5c6a33"); } }
    else { for (const [a, l] of [[-1.75, 400], [-1.5, 440], [-1.3, 380], [-1.95, 300]]) leaf(X, 540, a, l, 17, a === -1.5 ? "#6d7c3f" : "#61713a"); k.beginPath(); k.moveTo(X, 540); k.quadraticCurveTo(X + 30, 330, X + 14, 180); k.stroke(); for (const [a, l, w, f] of [[0.6, 92, 34, "#6a5698d8"], [2.55, 92, 34, "#624f90d8"], [1.57, 96, 32, "#735fa3d8"], [-1.2, 88, 26, "#8a78b8d8"], [-1.95, 88, 26, "#7f6db0d8"]] as const) leaf(X + 14, 176, a, l, w, f); leaf(X + 14, 176, 1.57, 46, 9, "#d9a93c"); }
    // Strips of paper that hold them, and a slip with a name in a hand nobody can read.
    k.fillStyle = "#fffaeb"; for (const y of [250, 430]) { k.save(); k.translate(X, y); k.rotate((r() - 0.5) * 0.3); k.fillRect(-34, -4, 68, 8); k.restore(); } k.fillStyle = "#fbf5e2"; k.fillRect(x0 + 250, 516, 146, 54); k.strokeStyle = "#9b8252"; k.lineWidth = 1.2; k.strokeRect(x0 + 250, 516, 146, 54); k.strokeStyle = "#4a3820"; k.lineWidth = 1.7; for (const y of [532, 546, 558]) { k.beginPath(); for (let u = 0; u < 60; u++) k.lineTo(x0 + 262 + u * (y === 558 ? 1.1 : 2), y + Math.sin(u * 1.9) * 2.6 * r()); k.stroke(); }
    k.restore();
  }
  return c;
}

// ---- The collection ----

/** Which page is where, once the pages are known. */
let kept: { pages: Page[]; at: { cols: number; rows: number; first: number; count: number }[] } | null = null;
/** How many go in a row and one below another in each case, so that all of them have a place, as large as may be. */
export function arrange(n: number, sizes: { w: number; h: number }[]) {
  const fit = (s: number) => sizes.map((c) => ({ cols: Math.max(1, Math.floor(c.w / s)), rows: Math.max(1, Math.floor(c.h / (s * 0.93))) })); let s = 0.34; while (s > 0.02 && fit(s).reduce((m, c) => m + c.cols * c.rows, 0) < n) s -= 0.0005;
  const cells = fit(s), room = cells.reduce((m, c) => m + c.cols * c.rows, 0); let first = 0, seen = 0; return cells.map((c) => { seen += c.cols * c.rows; const to = Math.min(n, Math.round((seen / room) * n)), out = { ...c, first, count: to - first }; first = to; return out; });
}
const TEXELS = 9, ROW = 128;
/** Put a butterfly for each page in the cases, and the languages on the drawers. */
export function settle(pages: Page[]) {
  const print = new Map(pages.map((p) => [p, hash(p.print || `${p.site} ${p.title} ${p.captured}`)])), sorted = [...pages].sort((a, b) => (a.topic < b.topic ? -1 : a.topic > b.topic ? 1 : print.get(a)! - print.get(b)!)), topics = [...new Set(sorted.map((p) => p.topic))], shapes = topics.map(shape), of = new Map(topics.map((t, k) => [t, k]));
  const edges = new Float32Array(TURN * 8 * Math.max(1, topics.length)); shapes.forEach((s, k) => { edges.set(rim(s.fore, [0.03, -0.02], 3, 6.2, s.wave), TURN * 8 * k); edges.set(rim(s.hind, [0.04, 0.05], 2, s.hind.length - 1.6, s.wave), TURN * 8 * k + TURN * 4); });
  const wings = new DataTexture(Uint16Array.from(edges, (v) => DataUtils.toHalfFloat(v)), TURN, 2 * Math.max(1, topics.length), RGBAFormat, HalfFloatType); Object.assign(wings, { minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, needsUpdate: true });
  const data = new Float32Array(ROW * TEXELS * 4 * Math.max(1, Math.ceil(sorted.length / ROW)));
  sorted.forEach((p, i) => {
    const d = print.get(p)!, r = dice(d % 9999991), o = i * TEXELS * 4, code = LANG[p.language] ?? hash(p.language || "?") % PALETTES.length, [ground, deep, second, border, spot] = PALETTES[code], [tx, ty] = shapes[of.get(p.topic)!].fore[3], bands = 1 + Math.floor(r() * 3), rimmed = 0.05 + 0.13 * r(), spots = r() < 0.72, eyes = r() < 0.55 ? 1 + Math.floor(r() * 3) : 0, stripes = r() < 0.3, tip = r() < 0.4, veins = 0.35 + 0.65 * r(), swap = r() < 0.35, off = r() * 0.06, thick = (b: number) => 0.028 + (0.05 * ((d >> (b * 3)) & 7)) / 7;
    data.set([of.get(p.topic)!, 0.62 + 0.38 * Math.min(1, Math.max(0, (Math.log10((p.characters || 0) + 60) - 2) / 2.4)), 0, code === 1 || code === 8 ? 1 : 0, rimmed, bands, off, 0.16 + 0.05 * (d % 3), thick(0), thick(1), thick(2), veins, +spots, +stripes, +tip, +swap, tx, ty, r(), eyes, ...ground, spot[0], ...deep, spot[1], ...second, spot[2], ...border, 0], o);
  });
  (pagesOf.value as Texture | null)?.dispose(); (wingsOf.value as Texture | null)?.dispose(); pagesOf.value = plain(data, ROW * TEXELS, data.length / (ROW * TEXELS * 4)); wingsOf.value = wings; const at = arrange(sorted.length, CASES.map((c) => ({ w: c.w - 2 * INSET, h: c.h - 2 * INSET }))); at.forEach((c, k) => cases.value[k].set(c.cols, c.rows, c.first, c.count)); kept = { pages: sorted, at };
  (labels.value as Texture | null)?.dispose(); labels.value = picture(lettering(drawers(pages))); return pages.length;
}
/** The page whose butterfly lies in this direction, how far off it is, and the frame it hangs in. */
export function touch(from: Vector3, way: Vector3, reach = 4) {
  if (!kept) return null; let best: { page: Page; far: number; m: Matrix4 } | null = null; const p = new Vector3(), d = new Vector3(), un = new Matrix4();
  CASES.forEach((c, k) => { un.copy(c.m).invert(); p.copy(from).applyMatrix4(un); d.copy(way).transformDirection(un); if (d.z > -0.05 || p.z < 0) return; const t = (0.066 - p.z) / d.z, x = p.x + d.x * t, y = p.y + d.y * t; if (t < 0 || t > (best?.far ?? reach)) return; const w = c.w - 2 * INSET, h = c.h - 2 * INSET, u = x + w / 2, v = h / 2 - y, q = kept!.at[k]; if (u < 0 || v < 0 || u >= w || v >= h) return; const i = Math.floor((v / h) * q.rows) * q.cols + Math.floor((u / w) * q.cols); if (i < q.count) best = { page: kept!.pages[q.first + i], far: t, m: c.m }; });
  return best as { page: Page; far: number; m: Matrix4 } | null;
}
export const collected = () => kept?.pages.length ?? 0;
/** Where the butterfly of a page lies, and a place at arm's length before it. */
export function lies(id: number) {
  const i = kept?.pages.findIndex((p) => p.id === id) ?? -1; if (i < 0) return null; const k = kept!.at.findIndex((q) => i >= q.first && i < q.first + q.count), q = kept!.at[k], c = CASES[k], w = c.w - 2 * INSET, h = c.h - 2 * INSET, n = i - q.first;
  const at = new Vector3(((n % q.cols) + 0.5) * (w / q.cols) - w / 2, h / 2 - (Math.floor(n / q.cols) + 0.5) * (h / q.rows), 0.066).applyMatrix4(c.m), off = new Vector3(0, 0, 1).transformDirection(c.m); return { at: at.toArray(), from: at.clone().addScaledVector(off, 1).setY(0).toArray(), title: kept!.pages[i].title };
}
