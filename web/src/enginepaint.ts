// What is painted and printed in the lift's machine room: the long scale of the shaft, the face of the telegraph, the dials of the
// switchboard and the enamelled plates, all on one sheet. machine.ts says where each lies.

import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { dice } from "./build.ts";
import { SHEET, type Label } from "./joiner.ts";
import { depthOf, dialled, FLOORS, STOPS, WORKS } from "./liftplan.ts";
import { METERS, PICTURES } from "./machine.ts";
import { plate } from "./sortpaint.ts";

type Pen = CanvasRenderingContext2D; const TAU = Math.PI * 2, CREAM = "#f3ead2", GILT = "#f1d58d";
/** The shaft at 1 : 200: the library on top of it, the three hundred floors, and beside them the tower in Paris, two and a half times one on another. */
function scale(k: Pen, w: number, h: number) {
  const { h: H, w: B, top } = WORKS.scale, m = h / H, X = (x: number) => w / 2 + x * (w / B), Y = (depth: number) => (top + depth / 200) * m, r = dice(8), sx = -0.1, half = 0.075, last = depthOf(FLOORS - 1); k.fillStyle = "#101f40"; k.fillRect(0, 0, w, h); const v = k.createRadialGradient(w / 2, 900, 200, w / 2, 1000, 1300); v.addColorStop(0, "#24407655"); v.addColorStop(1, "#00000055"); k.fillStyle = v; k.fillRect(0, 0, w, h);
  k.strokeStyle = "#5c7a4a"; k.lineWidth = 3; k.beginPath(); k.moveTo(20, Y(0) - 2); k.lineTo(w - 20, Y(0) - 2); k.stroke();
  for (let f = 1; f <= FLOORS; f++) { const y = Y(depthOf(f - 1)), l = 0.36 + 0.1 * r(), named = f === 1 || f % 50 === 0; k.strokeStyle = named ? GILT : "#c79a4688"; k.lineWidth = named ? 2.6 : 1.5; for (const s of [-1, 1]) { k.beginPath(); k.moveTo(X(sx + s * half), y); k.lineTo(X(sx + s * (half + l)), y); k.stroke(); } if (named) { k.fillStyle = CREAM; k.font = "600 40px Georgia,serif"; k.textAlign = "right"; k.fillText(String(f), X(sx - half - 0.5), y + 13); } }
  k.fillStyle = "#0a1428"; k.fillRect(X(sx - half), Y(0), (half * 2 * w) / B, Y(last) - Y(0)); k.strokeStyle = GILT; k.lineWidth = 3; k.strokeRect(X(sx - half), Y(0), (half * 2 * w) / B, Y(last) - Y(0));
  { const b = Y(0) - 3, s = m / 200, c = X(sx); k.fillStyle = CREAM; k.fillRect(c - 28 * s, b - 6 * s, 56 * s, 6 * s); k.fillRect(c - 9.5 * s, b - 12 * s, 19 * s, 7 * s); k.beginPath(); k.arc(c, b - 12 * s, 9 * s, Math.PI, 0); k.fill(); k.fillRect(c - s, b - 24 * s, 2 * s, 4 * s); }
  // The tower in Paris: half its width, and the inner side of its legs, at some heights in metres. Below the first floor stands the arch.
  const OUTER = [[0, 62.5], [20, 50], [40, 40.5], [57, 34], [80, 26.5], [115, 18.5], [150, 13.2], [190, 9.4], [230, 6.6], [276, 4.4], [300, 3]], INNER = [[0, 37.5], [20, 29.5], [40, 22.5], [57, 17.5], [80, 12.5], [115, 7.5], [150, 3.2], [180, 0]];
  const read = (t: number[][], z: number) => { for (let i = 1; i < t.length; i++) if (z <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + ((q - p) * (z - a)) / (b - a); } return t[t.length - 1][1]; };
  const tower = (x: number, base: number, a: number) => {
    const s = m / 200, ink = (o: number) => `rgba(222,232,244,${a * o})`, at = (dx: number, z: number) => [x + dx * s, base - z * s] as const, stroke = (...p: (readonly [number, number])[]) => { k.beginPath(); p.forEach(([dx, z], i) => k[i ? "lineTo" : "moveTo"](...at(dx, z))); k.stroke(); };
    k.lineJoin = "round";
    for (const e of [-1, 1]) {
      const out: (readonly [number, number])[] = [], within: (readonly [number, number])[] = []; for (let z = 0; z <= 300; z += 5) { out.push([e * read(OUTER, z), z]); if (z <= 180) within.push([e * read(INNER, z), z]); }
      k.beginPath(); [...out, [0, 300] as const, ...within.slice().reverse()].forEach(([dx, z], i) => k[i ? "lineTo" : "moveTo"](...at(dx, z))); k.closePath(); k.fillStyle = ink(0.3); k.fill(); k.strokeStyle = ink(1); k.lineWidth = 2.4; stroke(...out); k.lineWidth = 1.8; stroke(...within);
      k.strokeStyle = ink(0.8); k.lineWidth = 1.1; for (let z = 0; z < 290; ) { const b = read(INNER, z), step = Math.max(6, (read(OUTER, z) - b) * 0.62), q = Math.min(300, z + step); stroke([e * read(OUTER, z), z], [e * read(INNER, q), q]); stroke([e * b, z], [e * read(OUTER, q), q]); stroke([e * read(OUTER, q), q], [e * read(INNER, q), q]); z = q; }
      k.fillStyle = ink(0.9); k.fillRect(x + (e * 50 - 14) * s, base - 4 * s, 28 * s, 4 * s);
    }
    k.strokeStyle = ink(1); for (const [r, by] of [[37, 2.2], [33.5, 1.4]] as const) { k.lineWidth = by; k.beginPath(); k.ellipse(...at(0, 6), r * s, (r + 5) * s, 0, Math.PI, 0); k.stroke(); }
    k.lineWidth = 1; for (let i = 1; i < 18; i++) { const c = Math.PI * (i / 18); stroke([Math.cos(c) * 33.5, 6 + Math.sin(c) * 38.5], [Math.cos(c) * 37, 6 + Math.sin(c) * 42]); }
    k.fillStyle = ink(1); for (const [z, wide, thick] of [[57, 36.5, 6], [115, 20.5, 5], [276, 8, 5]] as const) k.fillRect(x - wide * s, base - (z + thick / 2) * s, 2 * wide * s, thick * s);
    k.beginPath(); k.arc(...at(0, 296), 4.4 * s, Math.PI, 0); k.fill(); k.fillRect(x - 3.4 * s, base - 296 * s, 6.8 * s, 14 * s); k.lineWidth = 2.4; k.strokeStyle = ink(1); stroke([0, 300], [0, 330]);
  }, tx = X(0.86), up = (330 / 200) * m; tower(tx, Y(last), 0.95); tower(tx, Y(last) - up, 0.9); k.save(); k.beginPath(); k.rect(0, Y(0), w, h); k.clip(); tower(tx, Y(last) - 2 * up, 0.85); k.restore();
  k.fillStyle = CREAM; k.font = "600 46px Georgia,serif"; k.textAlign = "left"; k.fillText("LIFT SHAFT", 26, Y(0) - 18); k.textAlign = "right"; k.fillText("1 : 200", w - 26, Y(0) - 18); k.textAlign = "center"; k.font = "30px Georgia,serif"; k.fillText("330 m each", tx, Y(last) + 36); k.fillText(`${FLOORS} floors · ${Math.round(last)} m`, X(sx), Y(last) + 36);
}
/** The telegraph: where the lift can be sent. */
function dial(k: Pen, S: number) {
  k.fillStyle = "#c9b27c"; k.fillRect(0, 0, S, S); k.translate(S / 2, S / 2); k.fillStyle = "#f3ecd8"; k.beginPath(); k.arc(0, 0, S / 2, 0, TAU); k.fill(); const w = (dialled(1) - dialled(0)) / 2;
  STOPS.forEach(({ sign: s }, i) => { k.save(); k.rotate(dialled(i)); if (i % 2 === 0) { k.fillStyle = "#e4d9bb"; k.beginPath(); k.moveTo(0, 0); k.arc(0, 0, 480, -Math.PI / 2 - w, -Math.PI / 2 + w); k.fill(); } k.fillStyle = i < 2 ? "#8f1f22" : "#14284f"; k.textAlign = "center"; k.font = `600 ${s.length > 4 ? 52 : 92}px Georgia,serif`; s.split(" ").forEach((v, j) => k.fillText(v, 0, -385 + j * 56)); k.restore(); });
  k.strokeStyle = "#14284f"; k.lineWidth = 8; k.beginPath(); k.arc(0, 0, 488, 0, TAU); k.stroke(); k.fillStyle = "#14284f"; k.textAlign = "center"; k.font = "600 50px Georgia,serif"; k.fillText("WHERE TO?", 0, 350);
}
/** The angle of a dial's needle from the upright, to the left for nothing and to the right for its most. */
export const leaning = (share: number) => (1 - 2 * Math.max(0, Math.min(1, share))) * 0.35 * Math.PI;
function meter(k: Pen, S: number, [unit, what, most]: readonly [string, string, number]) {
  k.fillStyle = "#f5efe0"; k.fillRect(0, 0, S, S); k.translate(S / 2, S / 2); k.scale(S / 256, S / 256); k.strokeStyle = k.fillStyle = "#33281e"; k.textAlign = "center";
  for (let i = 0; i <= 20; i++) { const a = -leaning(i / 20), long = i % 5 === 0; k.lineWidth = long ? 2.6 : 1.1; k.beginPath(); k.moveTo(Math.sin(a) * 112, -Math.cos(a) * 112); k.lineTo(Math.sin(a) * (long ? 94 : 102), -Math.cos(a) * (long ? 94 : 102)); k.stroke(); if (long) { k.font = "17px Georgia,serif"; k.fillText(String((most * i) / 20), Math.sin(a) * 78, -Math.cos(a) * 78 + 6); } } k.lineWidth = 1.2; k.beginPath(); k.arc(0, 0, 112, -Math.PI * 0.85, -Math.PI * 0.15); k.stroke();
  k.font = "600 22px Georgia,serif"; k.fillText(what, 0, 50); k.font = `${unit.length > 10 ? 13 : 16}px Georgia,serif`; k.fillText(unit, 0, 74);
}
export function drawn(labels: Label[]) {
  const c = Object.assign(document.createElement("canvas"), { width: SHEET.w, height: SHEET.h }), k = c.getContext("2d")!; k.fillStyle = "#14284f"; k.fillRect(0, 0, c.width, c.height);
  const at = ([x, y, w, h]: readonly number[], draw: (k: Pen, w: number, h: number) => void) => { k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.translate(x, y); draw(k, w, h); k.restore(); };
  at(PICTURES.scale, scale); at(PICTURES.dial, dial); METERS.forEach((m, i) => at(PICTURES.meters[i], (p, s) => meter(p, s, m))); for (const l of labels) at([l.x, l.y, l.w, l.h], (p) => plate(p, l));
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 });
}
