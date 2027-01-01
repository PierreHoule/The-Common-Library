// The four windows of the winter garden, drawn as leaded glass: irises, water lilies, a heron, and a kingfisher under a willow. Each
// is a hundred wide. Everything is drawn on two canvases at once, one for the colours and one for the lead. Used by stained.ts.

import { dice } from "./build.ts";

type C = CanvasRenderingContext2D;
export type Scenery = "iris" | "lily" | "heron" | "kingfisher";
const mix = (a: string, b: string, t: number) => { const f = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), p = f(a), q = f(b); return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const FERN = ["#3f8f4d", "#66a850", "#2c7550"], PADS = ["#4d9f58", "#7dbb5c", "#2f8460"];

/** The tools for a picture in glass: they draw on both canvases at once. */
export function glazier(glass: C, lead: C) {
  const both = (f: (c: C) => void) => { f(glass); f(lead); }, P = (d: string) => new Path2D(d), disc = (x: number, y: number, s: number) => { const p = new Path2D(); p.arc(x, y, s, 0, 7); return p; }; both((c) => { c.lineJoin = c.lineCap = "round"; });
  /** A piece of glass in its lead. */
  const fill = (path: Path2D, colour: string, width = 0.9) => { glass.fillStyle = colour; glass.fill(path); lead.fillStyle = "#fff"; lead.fill(path); lead.strokeStyle = "#000"; lead.lineWidth = width; lead.stroke(path); };
  /** A line of lead only, and a narrow strip of glass between two of them. */
  const came = (path: Path2D, width: number) => { lead.strokeStyle = "#000"; lead.lineWidth = width; lead.stroke(path); }, strip = (path: Path2D, colour: string, width: number, edge: number) => { came(path, edge); glass.strokeStyle = colour; glass.lineWidth = edge; glass.stroke(path); lead.strokeStyle = "#fff"; lead.lineWidth = width; lead.stroke(path); };
  const at = (x: number, y: number, a: number, s: number, draw: () => void) => { both((c) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); }); draw(); both((c) => c.restore()); };
  return { both, P, disc, fill, came, strip, at };
}
/** `h`: how high the window is, when it is a hundred wide. */
export function scenery(design: Scenery, glass: C, lead: C, h: number) {
  const r = dice(design.length * 77 + design.charCodeAt(0)), { both, P, disc, fill, came, strip, at } = glazier(glass, lead);
  // The ground: rows of panes whose edges run like water, or like air above it.
  const water = { lily: 0.3, iris: 0.72, kingfisher: 0.76, heron: 0.7 }[design] * h, sky = { lily: ["#f6ecc2", "#cfe7d8"], iris: ["#fbe9b4", "#dcefe0"], kingfisher: ["#fbdca6", "#e4efd2"], heron: ["#f7d7b8", "#e6ead2"] }[design], deep = { lily: ["#8fd0c6", "#1f6f86"], iris: ["#7cc3bd", "#2c7d93"], kingfisher: ["#7fc7c4", "#23708c"], heron: ["#86c4c8", "#2b6f8f"] }[design];
  glass.fillStyle = sky[0]; glass.fillRect(0, 0, 100, h); lead.fillStyle = "#fff"; lead.fillRect(0, 0, 100, h);
  const wave = (y: number, k: number) => (x: number) => y + Math.sin(x * 0.055 + k * 1.3) * 2.2 + Math.sin(x * 0.13 + k) * 0.8, lines: ((x: number) => number)[] = []; for (let y = -6, k = 0; y < h + 14; k++) { lines.push(wave(y, k)); y += 9 + 5 * r(); }
  for (let k = 0; k + 1 < lines.length; k++) { const a = lines[k], b = lines[k + 1]; let x = -4 - r() * 14; while (x < 104) { const w = 13 + 15 * r(), sl = (r() - 0.5) * 6, m = (a(x) + b(x)) / 2, base = m < water ? mix(sky[0], sky[1], Math.max(0, Math.min(1, m / water))) : mix(deep[0], deep[1], Math.min(1, (m - water) / (h - water))), q = new Path2D(); for (let i = 0; i <= 6; i++) q.lineTo(x + (w * i) / 6, a(x + (w * i) / 6)); for (let i = 6; i >= 0; i--) q.lineTo(x + sl + (w * i) / 6, b(x + sl + (w * i) / 6)); q.closePath(); fill(q, mix(base, r() < 0.5 ? "#ffffff" : m < water ? "#e9b95c" : "#0f4a63", r() * 0.24), 0.5); x += w; } }
  const blade = (x: number, y: number, tx: number, ty: number, w: number, colour: string) => { const mx = (x + tx) / 2, my = (y + ty) / 2, dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy), nx = (-dy / l) * w, ny = (dx / l) * w; fill(P(`M${x} ${y} Q${mx + nx + dx * 0.05} ${my + ny} ${tx} ${ty} Q${mx - nx + dx * 0.05} ${my - ny} ${x} ${y}Z`), colour); };
  const petal = (x: number, y: number, a: number, l: number, w: number, colour: string, width?: number) => at(x, y, a, 1, () => fill(P(`M0 0 C${w} ${-l * 0.35} ${w * 0.8} ${-l * 0.8} 0 ${-l} C${-w * 0.8} ${-l * 0.8} ${-w} ${-l * 0.35} 0 0Z`), colour, width));
  const lily = (x: number, y: number, s: number, colour: string) => { for (const [n, l, w, k] of [[7, 13, 4.2, 0], [5, 11, 3.8, 0.22], [3, 8.5, 3.2, 0.45]]) for (let i = 0; i < n; i++) petal(x, y, (i / (n - 1) - 0.5) * 2.7 * (1 - k * 0.5), l * s, w * s, mix(colour, "#ffffff", 0.15 + k + 0.12 * (i % 2)), 0.7); fill(P(`M${x - 3 * s} ${y} a${3 * s} ${2 * s} 0 0 1 ${6 * s} 0Z`), "#f3c037", 0.6); };
  const pad = (x: number, y: number, w: number, colour: string) => { const e = w * 0.34; fill(P(`M${x} ${y} L${x + w * 0.8} ${y - e * 0.62} A${w} ${e} 0 1 1 ${x + w * 0.45} ${y - e * 0.9}Z`), colour); for (let i = 0; i < 6; i++) { const a = 0.35 + i * 0.95; came(P(`M${x} ${y} L${x + Math.cos(a) * w * 0.93} ${y + Math.sin(a) * e * 0.93}`), 0.45); } };
  const iris = (x: number, y: number, s: number, colour: string) => { for (const a of [-0.42, 0.42, 0]) petal(x, y, a, 13 * s, 4.6 * s, mix(colour, "#ffffff", a ? 0.35 : 0.5)); for (const a of [2.2, -2.2, Math.PI]) petal(x, y - 1, a, 13.5 * s, 5.4 * s, a === Math.PI ? mix(colour, "#2a1660", 0.15) : colour); for (const a of [2.2, -2.2, Math.PI]) petal(x, y - 1, a, 6 * s, 1.5 * s, "#f5c53a", 0.5); };
  const dragonfly = (x: number, y: number, s: number, a: number, colour: string) => at(x, y, a, s, () => { for (const [q, l] of [[1.35, 19], [-1.35, 19], [1.78, 16], [-1.78, 16]]) petal(0, 0, q, l, 3.4, "#e9f6f4", 0.7); for (const q of [1.35, -1.35, 1.78, -1.78]) came(P(`M0 0 L${Math.sin(q) * 15} ${-Math.cos(q) * 15}`), 0.35); for (let i = 0; i < 7; i++) fill(P(`M-1.1 ${2 + i * 3} h2.2 l-.2 3 h-1.8Z`), i % 2 ? colour : mix(colour, "#ffffff", 0.3), 0.5); fill(P("M-1.9 -3 a1.9 3 0 0 1 3.8 0 v5 h-3.8Z"), colour, 0.6); for (const e of [-1, 1]) fill(disc(e * 1.2, -5.6, 1.5), "#c8332c", 0.5); });
  const reed = (x: number, y0: number, y1: number, lean: number) => { strip(P(`M${x} ${y0} Q${x + lean * 0.3} ${(y0 + y1) / 2} ${x + lean} ${y1}`), "#7c9a3c", 1, 2); fill(P(`M${x + lean - 1.8} ${y1 + 13} v-11 a1.8 1.8 0 0 1 3.6 0 v11 a1.8 1.8 0 0 1 -3.6 0Z`), "#8a5327"); };
  if (design === "iris") {
    for (const [x, tx, ty, w, k] of [[14, 3, 78, 3.6, 0], [22, 30, 58, 3.4, 1], [40, 24, 84, 3.4, 2], [48, 62, 66, 3.8, 1], [58, 44, 92, 3.2, 0], [70, 88, 74, 3.8, 2], [80, 72, 60, 3.2, 1], [88, 98, 92, 3.4, 0], [30, 44, 104, 3, 2], [64, 78, 104, 3, 0]]) blade(x, h + 4, tx, ty, w, FERN[k]);
    for (const [x, y] of [[28, 62], [56, 44], [78, 74]]) strip(P(`M${x + (50 - x) * 0.25} ${h} Q${x + 3} ${(h + y) / 2} ${x} ${y}`), "#4f9a4a", 1.5, 2.6); iris(28, 62, 1.15, "#6a4fc0"); iris(56, 44, 1.35, "#4a63c9"); iris(78, 76, 1.05, "#8a55c4"); dragonfly(26, 27, 0.95, 0.7, "#1f8fb0");
  } else if (design === "lily") {
    for (const [x, y, w, k] of [[24, 66, 17, 0], [72, 60, 14, 1], [52, 82, 18, 2], [14, 98, 17, 1], [86, 98, 18, 0], [48, 118, 21, 1], [16, 138, 18, 2], [84, 136, 19, 1]]) pad(x, y, w, PADS[k]); lily(27, 62, 1.05, "#e8759a"); lily(70, 82, 1.3, "#f4ede0"); lily(36, 112, 1.35, "#ef8fae"); lily(78, 128, 1.05, "#f0c0d0"); dragonfly(66, 24, 0.8, -0.8, "#c8472f");
    for (const [x, y, a, s] of [[56, 146, 0.3, 1], [30, 128, -2.6, 0.8]]) at(x, y, a, s, () => { fill(P("M-13 0 C-7 -5.5 6 -5.5 12 0 C6 5.5 -7 5.5 -13 0Z"), "#ef7a2d"); fill(P("M-12 0 L-19 -5 L-17 0 L-19 5Z"), "#f6a655"); fill(P("M-2 -4 C2 -3 3 3 0 4.4 C-5 3 -5 -3 -2 -4Z"), "#fbf3e4", 0.5); });
  } else if (design === "kingfisher") {
    // A quiet river bank: willow strands hang over the water, and a small kingfisher sits on a twig among them.
    for (const [x, y, w, n] of [[41, 134, 19, 3], [76, 143, 9, 2]]) for (let k = 0; k < n; k++) { const p = new Path2D(); p.ellipse(x, y, w * (1 - k * 0.27), w * 0.24 * (1 - k * 0.27), 0, 0, 7); if (k % 2) strip(p, "#e9f4ea", 0.7, 0.9); else came(p, 0.5); }
    for (const [x, y, w, k] of [[21, 144, 9, 0], [62, 126, 8, 1], [86, 131, 9, 2], [55, 148, 8, 2]]) pad(x, y, w, PADS[k]); lily(24, 142, 0.42, "#f4ede0"); lily(84, 128.5, 0.46, "#efb7c8");
    for (const [x, tx, ty, w, k] of [[9, 4, 104, 1.7, 0], [12, 17, 96, 1.6, 1], [16, 12, 112, 1.5, 2], [20, 27, 116, 1.4, 0], [90, 95, 92, 1.7, 2], [87, 81, 104, 1.6, 0], [93, 88, 114, 1.5, 1], [82, 75, 119, 1.4, 1]]) blade(x, h + 3, tx, ty, w, FERN[k]);
    const strand = (x: number, y0: number, dx: number, len: number, n: number) => { const on = (t: number) => [x + dx * (1 - (1 - t) ** 2) + 1.6 * Math.sin(t * 5 + x), y0 + len * t], p = new Path2D(); for (let i = 0; i <= 24; i++) { const [a, b] = on(i / 24); p.lineTo(a, b); } strip(p, "#8a7a3a", 0.45, 1); for (let i = 1; i <= n; i++) { const [X, Y] = on(i / n), s = i % 2 ? 1 : -1, z = 1 - 0.35 * (i / n); petal(X, Y, Math.PI - s * (0.5 + 0.12 * Math.sin(i * 2.1 + x)), 8.2 * z, 1.35 * z, ["#7fae4e", "#a3c25e", "#5b9450", "#c0ce74"][(i * 3 + Math.floor(x)) % 4], 0.42); } };
    for (const [x, y, dx, l, n] of [[10, -4, 3, 74, 17], [19, -4, -2, 48, 11], [27, -4, 3, 88, 20], [36, -4, -1, 38, 9], [44, -4, 3, 58, 13], [53, -4, -2, 30, 7], [62, -4, 3, 47, 11], [71, -4, 2, 33, 8], [79, -4, 2, 62, 14], [88, -4, 2, 90, 21]]) strand(x, y, dx, l, n);
    // The twig, and the bird on it, looking to the left.
    fill(P("M101 94 C88 97 78 101 66 101 C59 101 53 99 47 101 L47 102.2 C54 101 60 103.2 67 103 C79 103 89 100 101 97.4Z"), "#7a4b2a", 0.6); for (const [x, y, a] of [[50, 101, -2.2], [57, 102, 2.6], [74, 102, 2.4], [82, 99, -0.5], [90, 97.6, 2.3]]) petal(x, y, a, 7, 1.3, "#8bb552", 0.42);
    both((c) => { c.save(); c.translate(67.5, 101); c.scale(0.4, 0.4); c.translate(-55, -90); }); const w = 1.35;
    fill(P("M66 84 L74 101 L68 99 L64 103 L60 84Z"), "#1c5fae", w); fill(P("M42 58 C36 68 40 84 54 88 C62 89 66 80 64 70 C62 60 54 54 42 58Z"), "#e98a3c", w); fill(P("M54 52 C66 54 74 68 72 88 C66 92 58 82 55 72 C52 64 50 58 54 52Z"), "#2585bd", w); came(P("M57 62 C62 66 66 74 68 86"), 0.8); fill(P("M36 52 C36 40 46 34 55 37 C64 40 64 52 58 58 C50 62 38 60 36 52Z"), "#3a9cc8", w); fill(P("M38 53 C40 47 47 46 51 50 C50 56 44 59 39 57Z"), "#eb9a4c", 0.9); fill(P("M51 50 C57 48 60 52 57 57 C53 58 50 56 51 50Z"), "#fdf6e6", 0.9); fill(P("M37 47 L12 52 L37 54Z"), "#2f2a2b", 0.6); fill(disc(43.5, 46.5, 2.1), "#120f0f", 0.3); both((c) => c.restore());
    dragonfly(40, 113, 0.42, 1.1, "#c8472f");
  } else {
    for (const [x, tx, ty, w, k] of [[10, 2, 82, 3.4, 0], [20, 28, 72, 3.2, 1], [92, 98, 70, 3.4, 2], [84, 76, 92, 3, 0], [72, 80, 80, 3, 1]]) blade(x, h + 4, tx, ty, w, FERN[k]); reed(86, h, 38, 5); reed(14, h, 50, -5); fill(disc(70, 26, 11), "#f29a4a");
    for (const x of [48, 56]) strip(P(`M${x} 96 L${x + 1} 122 L${x - 1} 146`), "#caa24a", 1.1, 2.2);
    fill(P("M40 74 C34 84 40 98 54 100 C68 100 78 104 84 112 C82 96 74 80 60 74 C52 70 44 70 40 74Z"), "#9db4c6"); fill(P("M50 78 C62 78 74 88 80 106 C68 98 56 98 48 90Z"), "#5f7f9c"); fill(P("M40 80 C30 72 46 60 42 50 C40 44 32 46 30 41 C32 35 42 34 47 42 C54 54 40 64 48 74Z"), "#e4ecee"); fill(P("M31 40 L6 47 L31 45Z"), "#e0a53a"); fill(P("M33 37 C40 32 48 34 58 40 C48 38 42 40 36 41Z"), "#2e3f55", 0.6); fill(disc(35, 40, 1.2), "#120f0f", 0.3);
  }
  // A narrow border of small panes.
  for (let y = 0; y < h; y += 11) for (const s of [0, 1]) { const q = new Path2D(); q.rect(s ? 94 : 0, y, 6, 11); fill(q, ["#5fae8a", "#d9e8b0", "#3c8f86", "#f0cf78"][Math.floor(y / 11 + s) % 4], 0.9); } for (let x = 6; x < 94; x += 11) { const q = new Path2D(); q.rect(x, h - 6, 11, 6); fill(q, ["#3c8f86", "#5fae8a", "#f0cf78"][Math.floor(x / 11) % 3], 0.9); }
}
