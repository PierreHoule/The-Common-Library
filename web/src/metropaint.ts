// Paints the signs of the Alphabet line (metro.ts) on one sheet: the faces of the stations, their name plates, the board with the buttons.

import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { dice } from "./build.ts";
import { TAU, type Pen } from "./keeppaint.ts";
import { LETTERS, ox } from "./letters.ts";
import { BUTTONS, COLOURS, SHEET, SHUT, SMALL_MAP, SPOTS, STOPS } from "./metro.ts";

const SANS = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif', BLUE = "#14346a", WHITE = "#f6f2e6", INK = "#17171c";
/** Words in capitals, as wide as they may be at the most. */
const words = (k: Pen, text: string, x: number, y: number, size: number, most: number, colour: string, weight = "bold", align: CanvasTextAlign = "center") => { k.font = `${weight} ${size}px ${SANS}`; k.textAlign = align; k.textBaseline = "alphabetic"; k.fillStyle = colour; k.letterSpacing = `${size * 0.045}px`; k.fillText(text, x, y, most); k.letterSpacing = "0px"; };
const edge = (k: Pen, x: number, y: number, w: number, h: number, r: number) => { k.beginPath(); k.roundRect(x, y, w, h, r); };

/** Everything in metres, from the top left corner of its place. */
function put(k: Pen, id: string, draw: (w: number, h: number) => void) { const s = SPOTS[id]; k.save(); k.beginPath(); k.rect(s.x - 2, s.y - 2, s.w + 4, s.h + 4); k.clip(); k.translate(s.x, s.y); k.scale(s.w / s.size[0], s.h / s.size[1]); k.scale(0.001, 0.001); draw(s.size[0] * 1000, s.size[1] * 1000); k.restore(); }
/** The face of a station: a ring in the colour of its line, and the letter. */
function face(k: Pen, w: number, ring: string, draw: (k: Pen) => void, ground = WHITE, size = 0.56) { k.fillStyle = ring; k.fillRect(-2, -2, w + 4, w + 4); k.fillStyle = ground; k.beginPath(); k.arc(w / 2, w / 2, w * 0.415, 0, TAU); k.fill(); k.save(); k.translate(w / 2, w / 2); k.scale((w * size) / 100, (w * size) / 100); k.translate(-50, -50); draw(k); k.restore(); }
function name(k: Pen, w: number, h: number, title: string, when: string, ground: string, line?: string) { k.fillStyle = ground; k.fillRect(-2, -2, w + 4, h + 4); k.strokeStyle = WHITE; k.lineWidth = h * 0.028; edge(k, h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14, h * 0.1); k.stroke(); words(k, title.toUpperCase(), w / 2, h * 0.53, h * 0.42, w * 0.9, WHITE); words(k, when, w / 2, h * 0.83, h * 0.25, w * 0.9, line ?? "#d8e2f2", "normal"); }

function board(k: Pen, w: number, h: number) {
  const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#14315f"); g.addColorStop(1, "#0f2549"); k.fillStyle = g; k.fillRect(-2, -2, w + 4, h + 4); k.strokeStyle = "#d9c98f"; k.lineWidth = 3; edge(k, 14, 14, w - 28, h - 28, 12); k.stroke(); k.lineWidth = 1; edge(k, 20, 20, w - 40, h - 40, 8); k.stroke();
  words(k, "WHERE DOES THIS SCRIPT COME FROM?", w / 2, 66, 33, w - 110, "#f6edcf"); words(k, "Press a button, and the lamps show the way.", w / 2, 97, 20, w - 120, "#cfd9ea", "normal");
  // The names of a few stations beside their lamps, and of the centuries below.
  const at = (x: number, y: number): [number, number] => [w / 2 + x * 1000, h / 2 - y * 1000], low = SMALL_MAP.y * 1000; k.fillStyle = "rgba(150,185,235,.1)"; edge(k, w / 2 - 575, h / 2 - low - 352, 1150, 372, 8); k.fill();
  const WIDTH = 1120 / 7.66; for (const [t, n] of [["3000 BC", 0.1], ["1500 BC", 1.35], ["800 BC", 2.6], ["200 BC", 3.5], ["AD 400", 4.5], ["1000", 5.5], ["1900", 6.55]] as const) words(k, t, w / 2 - 560 + n * WIDTH + 20, h / 2 - low + 13, 15, 120, "#a9bbd8", "normal");
    for (const [i, x, y] of BUTTONS) { const [X, Y] = at(x, y); k.fillStyle = COLOURS[STOPS[i].line]; edge(k, X - 78, Y - 30, 156, 84, 7); k.globalAlpha = 0.34; k.fill(); k.globalAlpha = 1; k.fillRect(X - 78, Y + 49, 156, 5); k.fillStyle = "#cdbf98"; k.beginPath(); k.arc(X, Y, 20, 0, TAU); k.fill(); words(k, STOPS[i].name.toUpperCase(), X, Y + 39, 16, 146, "#f6edcf"); }
}
function sheet(k: Pen) {
  k.fillStyle = BLUE; k.fillRect(0, 0, SHEET.w, SHEET.h); put(k, "board", (w, h) => board(k, w, h));
  put(k, "entrance", (w, h) => { k.fillStyle = "#123c31"; k.fillRect(-2, -2, w + 4, h + 4); k.strokeStyle = "#e6c35a"; k.lineWidth = 4; edge(k, 9, 9, w - 18, h - 18, 22); k.stroke(); words(k, "ALPHABET LINE", w / 2, 112, 84, w - 90, "#f2d774"); words(k, "from the ox's head to Unicode", w / 2, 163, 34, w - 120, "#efe6c6", "normal"); });
  put(k, "closed", (w, h) => { k.fillStyle = "#4b4e50"; k.fillRect(-2, -2, w + 4, h + 4); k.strokeStyle = WHITE; k.lineWidth = 2.5; edge(k, 7, 7, w - 14, h - 14, 8); k.stroke(); words(k, "CLOSED STATIONS", w / 2, 66, 46, w - 50, WHITE); words(k, "only the last is open again", w / 2, 104, 27, w - 50, "#dcdcd6", "normal"); });
  for (const s of STOPS) { const c = COLOURS[s.line], end = !!s.letter, big = s.name === "Unicode"; put(k, `o:${s.name}`, (w) => { face(k, w, c, (q) => big ? ox(q) : LETTERS[s.letter ?? s.name](q, end ? "#8f8a7c" : INK), end ? "#dedacb" : WHITE, big ? 0.6 : 0.52); if (big) { k.fillStyle = BLUE; k.font = `bold ${w * 0.085}px ${SANS}`; k.textAlign = "center"; k.fillText("1F402", w / 2, w * 0.845); } });
    put(k, `p:${s.name}`, (w, h) => name(k, w, h, s.name, s.when, BLUE)); }
  for (const s of SHUT) { const open = s.name === "Maya", grey = "#6d6f70"; put(k, `o:${s.name}`, (w) => { face(k, w, open ? COLOURS.chinese : grey, (q) => LETTERS[s.name](q, open ? INK : "#55575a"), open ? WHITE : "#d6d4cb", 0.54); });
    put(k, `p:${s.name}`, (w, h) => name(k, w, h, s.name, s.when, open ? BLUE : "#4b4e50", "#e4e2da")); }
  // A little wear: enamel chips at the edges.
  const r = dice(1937); for (const s of Object.values(SPOTS)) for (let i = 0; i < 2; i++) { const side = Math.floor(r() * 4), u = r(), x = side < 2 ? s.x + u * s.w : side === 2 ? s.x + 1 : s.x + s.w - 1, y = side < 2 ? (side ? s.y + 1 : s.y + s.h - 1) : s.y + u * s.h; k.fillStyle = "#2b2420"; k.beginPath(); k.ellipse(x, y, 2 + 4 * r(), 1.5 + 2.5 * r(), r() * 3, 0, TAU); k.fill(); }
}
export function lettered() { const c = Object.assign(document.createElement("canvas"), { width: SHEET.w, height: SHEET.h }); sheet(c.getContext("2d", { alpha: false })!); return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 }); }
