// The round temple by the lake is for lost books. On the inner side of each column stands a low desk with an open book of stone, whose
// pages are blank, and a slate that says what it was. The eighth desk is empty and its slate too: for the books of which not even a title
// is left. The words say no more than is known.

import { CircleGeometry, ExtrudeGeometry, Matrix4, PlaneGeometry, Shape } from "three";
import type { Told } from "./climb.ts";
import { D, joiner, Labels, V, type Stuff } from "./joiner.ts";
import { TEMPLE, templeFloor } from "./ring.ts";
import type { Kit } from "./shell.ts";

type Pen = CanvasRenderingContext2D;
/** The sheet that they share with the plates of the garden, and the height at which their part of it begins: two rows of four squares. */
export const SHEET = { w: 2048, h: 2048, from: 1024, cell: 512 };
const SLATE = "#2f3538", CHALK = "#e6dcc4", FACE = "Georgia, 'Times New Roman', serif", stone: Stuff = ["dressed", 1, 0], cell = (k: number) => [(k % 4) * SHEET.cell, SHEET.from + Math.floor(k / 4) * SHEET.cell, SHEET.cell, SHEET.cell] as const;

/** A white corner of the sheet, for the blank pages. */
const WHITE = [SHEET.w - 42, SHEET.h - 42];

/** In the order of their age, from the left of whoever comes in from the path. `column` counts them from the east. */
export const LOST: { name: string; title: string[]; when: string; left: string[]; tells: string }[] = [
  { name: "SAPPHO", title: ["Songs"], when: "about 600 BC", left: ["One of them is left whole."],
    tells: "The library of Alexandria had the songs of Sappho in eight or nine books. One song is left whole, and of the others pieces, many of them from torn papyrus that was thrown away in Egypt." },
  { name: "ARISTOTLE", title: ["On comedy", "the second book of the Poetics"], when: "about 335 BC", left: ["The first book says", "that it will come."],
    tells: "In his Poetics Aristotle writes about tragedy and says that he will speak of comedy later. That was in a second book, and it is lost. Umberto Eco made up a whole murder story round its last copy." },
  { name: "ARISTARCHUS", title: ["That the earth", "goes round the sun"], when: "about 270 BC", left: ["Archimedes had read it."],
    tells: "Aristarchus of Samos wrote that the earth goes round the sun, some 1,800 years before Copernicus. We know it from Archimedes, who tells of it in a book of his own." },
  { name: "AL-KHWARIZMI", title: ["Reckoning with", "the numerals of India"], when: "about 825", left: ["There is only a text in Latin."],
    tells: "Al-Khwarizmi of Baghdad explained how to reckon with the numerals of India, which we use today. His Arabic text is lost. A Latin one begins “Dixit Algorizmi”, so said al-Khwarizmi, and his name became the word algorithm. This whole library is made of those." },
  { name: "YONGLE DADIAN", title: ["An encyclopedia", "in 11,095 volumes"], when: "1408", left: ["About 400 are left,", "all from a later copy."],
    tells: "For the Yongle Emperor of China scholars copied all the books they could find into one work of 11,095 volumes. It was finished in 1408, and written by hand. The first set has vanished. Of a copy from the 1560s about 400 volumes are left, in libraries all over the world." },
  { name: "CARDENIO", title: ["A play"], when: "1613", left: ["Two payments", "for playing it are left."],
    tells: "The King’s Men played Cardenio at court in 1613 and were paid for it twice. Forty years later a bookseller put it down as a play by Fletcher and Shakespeare. No copy is known. A play of 1727 may have been made out of it." },
  { name: "GEOCITIES", title: ["Home pages", "of millions of people"], when: "closed in 2009", left: ["Volunteers saved a part."],
    tells: "In the 1990s millions of people made their first page of the web on GeoCities. It was closed in October 2009. In its last months volunteers copied as much of it as they could, and so a part of it can still be read. Pages get lost too, and sooner than papyrus." },
];
const NAMELESS = "This one has no name. It is for the books of which not even the title is left. Nobody knows how many there were.";
/** Where the desk of a book stands, in degrees round the temple. The eighth is the empty one. */
export const desk = (k: number) => (((k + 2) % 8) * 45);

/** Their part of the sheet: seven slates, and the stone in the middle of the floor. */
export function carve(c: Pen) {
  c.save(); c.fillStyle = SLATE; c.fillRect(0, SHEET.from, SHEET.w, SHEET.h - SHEET.from); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = c.strokeStyle = CHALK;
  const say = (s: string, x: number, y: number, font: string, most = 440) => { c.font = `${font} ${FACE}`; const w = c.measureText(s).width; if (w > most) c.font = `${font.replace(/(\d+)px/, (_, n) => `${Math.floor((Number(n) * most) / w)}px`)} ${FACE}`; c.fillText(s, x, y); };
  LOST.forEach((b, k) => {
    const [x0, y0, w] = cell(k), x = x0 + w / 2; c.lineWidth = 3; c.strokeRect(x0 + 20, y0 + 20, w - 40, w - 40);
    let y = y0 + 92; say(b.name, x, y, "700 56px"); y += b.title.length > 1 ? 72 : 88; for (const t of b.title) { say(t, x, y, "600 40px"); y += 48; } y += 8; say(b.when, x, y, "600 34px"); y += 46; c.fillRect(x - 46, y - 1, 92, 3);
    y = Math.max(y + 46, y0 + w - 62 - b.left.length * 40 + 10); for (const t of b.left) { say(t, x, y, "italic 600 34px"); y += 41; }
  });
  const [x0, y0, w] = cell(7), x = x0 + w / 2, y = y0 + w / 2; c.lineWidth = 3; for (const r of [246, 232]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
  for (const [s, h, size] of [["FOR THE BOOKS", -84, 50], ["THAT NOBODY", -24, 50], ["CAN READ", 36, 50], ["ANY MORE", 96, 50]] as const) say(s, x, y + h, `700 ${size}px`, 400);
  c.fillStyle = "#f3efe6"; c.fillRect(WHITE[0], WHITE[1], 40, 40); c.restore();
}

/** Put them into the temple. */
export function placeLost(K: Kit) {
  const J = joiner(1223, new Labels()), { add, box, group, place } = J, uv = (g: PlaneGeometry | CircleGeometry, [x, y, w, h]: readonly number[]) => { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (x + u.getX(k) * w) / SHEET.w, 1 - (y + (1 - u.getY(k)) * h) / SHEET.h); return g; };
  const all = group(V(TEMPLE.x, templeFloor, TEMPLE.z)), PAGE = 0.172;
  /** An open book, as it is cut across: its pages rise from the fold and fall away to the edges. */
  const leaves = () => { const s = new Shape(), over = (t: number) => 0.012 + 0.036 * Math.sin(Math.min(1, t * 3.4) * (Math.PI / 2)) - 0.03 * t ** 1.6; s.moveTo(-PAGE, 0); for (let k = -16; k <= 16; k++) s.lineTo((k / 16) * PAGE, over(Math.abs(k) / 16)); s.lineTo(PAGE, 0); s.closePath(); return new ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false }).translate(0, 0, -0.125); };
  for (let k = 0; k < 8; k++) {
    const g = place(desk(k), TEMPLE.desks, 0, true, all); box(g, 0, 0.045, 0, 0.5, 0.09, 0.34, stone); box(g, 0, 0.45, 0, 0.43, 0.74, 0.27, stone); box(g, 0, 0.835, 0, 0.47, 0.04, 0.31, stone);
    // The slate, let into the front.
    box(g, 0, 0.585, 0.137, 0.415, 0.415, 0.012, stone); add(uv(new PlaneGeometry(0.392, 0.392), k < 7 ? cell(k) : [4, SHEET.from + 4, 8, 8]), ["inked", 0], V(0, 0.585, 0.1445), g);
    const top = group(V(0, 0.9, -0.005), 0, g); top.rotation.x = 0.36; box(top, 0, 0, 0, 0.46, 0.05, 0.33, stone); box(top, 0, 0.032, 0.157, 0.46, 0.022, 0.016, stone); box(g, 0, 0.865, -0.05, 0.42, 0.07, 0.19, stone);
    if (k < 7) { box(top, 0, 0.0285, -0.004, 2 * PAGE + 0.022, 0.009, 0.268, stone); const q = leaves(), u = q.attributes.uv; for (let j = 0; j < u.count; j++) u.setXY(j, (WHITE[0] + 20) / SHEET.w, 1 - (WHITE[1] + 20) / SHEET.h); add(q, ["inked", 0], V(0, 0.032, -0.004), top); }
  }
  add(uv(new CircleGeometry(0.62, 72).rotateX(-Math.PI / 2) as CircleGeometry, cell(7)), ["inked", 0], V(0, 0.009, 0), all); J.lathe([[0.615, 0.003], [0.617, 0.012], [0.64, 0.012], [0.644, 0.003]].reverse(), stone, V(0, 0, 0), all, 72);
  J.finish(K, new Matrix4());
}

let all: Told[] | null = null;
/** What can be pointed at, and what one is told. */
export const lost = (): Told[] => (all ??= Array.from({ length: 8 }, (_, k): Told => {
  const a = desk(k) * D, b = LOST[k] as (typeof LOST)[number] | undefined; return { m: new Matrix4().makeRotationY(-Math.PI / 2 - a).setPosition(TEMPLE.x + Math.cos(a) * TEMPLE.desks, templeFloor, TEMPLE.z + Math.sin(a) * TEMPLE.desks), lo: [-0.25, 0, -0.18], hi: [0.25, 1.06, 0.18], says: b ? `A lost book · ${b.name === "YONGLE DADIAN" ? "the Yongle Dadian" : b.name.split("-").map((w) => (w === "AL" ? "al" : w === "GEOCITIES" ? "GeoCities" : w[0] + w.slice(1).toLowerCase())).join("-")}, ${b.when}` : "A book without a name", tells: b?.tells ?? NAMELESS };
}));
