// The round temple by the lake is a memorial to lost books. In its middle stands a column with eight sides, like those on which posters
// are put up. On seven of them hangs an open book of stone whose pages are blank, over a slate that says what it was. The eighth side is
// empty: for the books of which not even a title is left. The words say no more than is known.

import { ExtrudeGeometry, Matrix4, PlaneGeometry, Shape } from "three";
import type { Told } from "./climb.ts";
import type { Part } from "./build.ts";
import { D, iron, joiner, Labels, V, type Stuff } from "./joiner.ts";
import { SPOT, TEMPLE, templeFloor } from "./ring.ts";
import { outward, type Kit } from "./shell.ts";

type Pen = CanvasRenderingContext2D;
/** The sheet that they share with the plates of the garden, and the height at which their part of it begins: two rows of four squares. */
export const SHEET = { w: 2048, h: 2048, from: 1024, cell: 512 };
const SLATE = "#2f3538", CHALK = "#e6dcc4", FACE = "Georgia, 'Times New Roman', serif", stone: Stuff = ["dressed", 1, 0], cell = (k: number) => [(k % 4) * SHEET.cell, SHEET.from + Math.floor(k / 4) * SHEET.cell, SHEET.cell, SHEET.cell] as const;

/** A white corner of the sheet, for the blank pages. */
const WHITE = [SHEET.w - 42, SHEET.h - 42];

/** In the order of their age, to the right from the side that looks at the path. */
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
    tells: "In the 1990s millions of people made their first page of the web on GeoCities. It was closed in October 2009. In its last months volunteers copied as much of it as they could, and so a part of it can still be read. Web pages get lost too, and sooner than papyrus." },
];
const NAMELESS = "This side has no name. It is for the books of which not even the title is left. Nobody knows how many there were.";
/** Which way the side of a book looks, in degrees round the temple. The eighth is the empty one. */
export const side = (k: number) => TEMPLE.front / D - k * 45;

/** Their part of the sheet: seven slates. */
export function carve(c: Pen) {
  c.save(); c.fillStyle = SLATE; c.fillRect(0, SHEET.from, SHEET.w, SHEET.h - SHEET.from); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = c.strokeStyle = CHALK;
  const say = (s: string, x: number, y: number, font: string, most = 440) => { c.font = `${font} ${FACE}`; const w = c.measureText(s).width; if (w > most) c.font = `${font.replace(/(\d+)px/, (_, n) => `${Math.floor((Number(n) * most) / w)}px`)} ${FACE}`; c.fillText(s, x, y); };
  LOST.forEach((b, k) => {
    const [x0, y0, w] = cell(k), x = x0 + w / 2; c.lineWidth = 3; c.strokeRect(x0 + 20, y0 + 20, w - 40, w - 40);
    let y = y0 + 92; say(b.name, x, y, "700 56px"); y += b.title.length > 1 ? 72 : 88; for (const t of b.title) { say(t, x, y, "600 40px"); y += 48; } y += 8; say(b.when, x, y, "600 34px"); y += 46; c.fillRect(x - 46, y - 1, 92, 3);
    y = Math.max(y + 46, y0 + w - 62 - b.left.length * 40 + 10); for (const t of b.left) { say(t, x, y, "italic 600 34px"); y += 41; }
  });
  c.fillStyle = "#f3efe6"; c.fillRect(WHITE[0], WHITE[1], 40, 40); c.restore();
}

/** A moulding round the column: each of its eight sides is flat. `p`: how far it stands from the middle, and how high. */
function eight(P: Part, p: [number, number][], seed: number) {
  for (let k = 0; k < 8; k++) { const m = outward(side(k) * D, 0).premultiply(new Matrix4().makeTranslation(TEMPLE.x, templeFloor, TEMPLE.z)), t = Math.tan(Math.PI / 8); for (let j = 1; j < p.length; j++) { const [a, y] = p[j - 1], [b, z] = p[j], l = Math.hypot(b - a, z - y); P.poly([[-a * t, y, a], [a * t, y, a], [b * t, z, b], [-b * t, z, b]], [0, (a - b) / l, (z - y) / l], m, { seed: (seed + k * 0.13) % 1, extra: [1, 0] }); } }
}
/** Put them into the temple. */
export function placeLost(K: Kit) {
  const J = joiner(1223, new Labels()), { add, box, group, place, lathe, rod } = J, uv = (g: PlaneGeometry, [x, y, w, h]: readonly number[]) => { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (x + u.getX(k) * w) / SHEET.w, 1 - (y + (1 - u.getY(k)) * h) / SHEET.h); return g; };
  const all = group(V(TEMPLE.x, templeFloor, TEMPLE.z)), A = TEMPLE.pillar, PAGE = 0.235, TALL = 0.34, gilt: Stuff = ["gilt"];
  eight(K.dressed, [[A + 0.13, 0.002], [A + 0.13, 0.2], [A + 0.1, 0.24], [A + 0.05, 0.3], [A + 0.05, 0.42], [A, 0.47], [A, 2.24], [A + 0.03, 2.27], [A + 0.03, 2.33], [A + 0.1, 2.42], [A + 0.16, 2.46], [A + 0.16, 2.56], [A + 0.1, 2.6], [0.34, 2.72], [0.34, 2.76], [0.02, 2.765]], 0.3);
  // The bowl of light on its top.
  lathe([[0.1, 2.76], [0.06, 2.82], [0.08, 2.85], [0.3, 2.93], [0.34, 2.98], [0.325, 2.985], [0.0, 2.9]], gilt, V(0, 0, 0), all, 44); K.glow.lathe([[0.315, 2.975], [0.24, 3.0], [0.13, 3.015], [0, 3.02]].reverse() as [number, number][], 40, new Matrix4().makeTranslation(TEMPLE.x, templeFloor, TEMPLE.z), { extra: [0.3, 2] });
  /** An open book, as it is cut across: its pages rise from the fold and fall away to the edges. */
  const leaves = () => { const s = new Shape(), over = (t: number) => 0.014 + 0.046 * Math.sin(Math.min(1, t * 3.4) * (Math.PI / 2)) - 0.036 * t ** 1.6; s.moveTo(-PAGE, 0); for (let k = -16; k <= 16; k++) s.lineTo((k / 16) * PAGE, over(Math.abs(k) / 16)); s.lineTo(PAGE, 0); s.closePath(); return new ExtrudeGeometry(s, { depth: TALL, bevelEnabled: false }).translate(0, 0, -TALL / 2); };
  for (let k = 0; k < 8; k++) {
    const g = place(side(k), A, 0, false, all);
    if (k < 7) {
      // The slate in its frame, and the book on a ledge over it. Its pages look at the reader.
      box(g, 0, 1.22, 0.008, 0.53, 0.53, 0.024, stone); add(uv(new PlaneGeometry(0.49, 0.49), cell(k)), ["inked", 0], V(0, 1.22, 0.0215), g);
      box(g, 0, 1.56, 0.045, 0.54, 0.035, 0.1, stone); const q = group(V(0, 1.77, 0.03), 0, g); q.rotation.x = Math.PI / 2 - 0.1; box(q, 0, 0, 0, 2 * PAGE + 0.03, 0.014, TALL + 0.025, stone);
      const b = leaves(), u = b.attributes.uv; for (let j = 0; j < u.count; j++) u.setXY(j, (WHITE[0] + 20) / SHEET.w, 1 - (WHITE[1] + 20) / SHEET.h); add(b, ["inked", 0], V(0, 0.006, 0), q);
    }
    // The small lamp that shines on it, on an arm from the beam.
    const c = Math.cos(side(k) * D), s = Math.sin(side(k) * D), to = (r: number, y: number) => V(c * r, y, s * r), at = to(SPOT.r, SPOT.high), way = to(A, SPOT.aim).sub(at).normalize(); rod(to(TEMPLE.columns - 0.19, 3.13), to(SPOT.r + 0.05, SPOT.high + 0.06), 0.012, iron, all);
    const e = lathe([[0, -0.09], [0.03, -0.085], [0.042, -0.05], [0.05, 0.05], [0.044, 0.052], [0.036, 0.03]], iron, at, all, 24); e.quaternion.setFromUnitVectors(V(0, 1, 0), way); K.glow.lathe([[0.04, 0.034], [0, 0.04]], 24, new Matrix4().compose(at.clone().add(V(TEMPLE.x, templeFloor, TEMPLE.z)), e.quaternion, V(1, 1, 1)), { extra: [0.6, 0] });
  }
  J.finish(K, new Matrix4());
}

let all: Told[] | null = null;
/** What can be pointed at, and what one is told. */
export const lost = (): Told[] => (all ??= Array.from({ length: 8 }, (_, k): Told => {
  const a = side(k) * D, b = LOST[k] as (typeof LOST)[number] | undefined; return { m: new Matrix4().makeRotationY(Math.PI / 2 - a).setPosition(TEMPLE.x + Math.cos(a) * TEMPLE.pillar, templeFloor, TEMPLE.z + Math.sin(a) * TEMPLE.pillar), lo: [-0.3, 0.5, -0.06], hi: [0.3, 2.24, 0.12], says: b ? `A lost book · ${b.name === "YONGLE DADIAN" ? "the Yongle Dadian" : b.name.split("-").map((w) => (w === "AL" ? "al" : w === "GEOCITIES" ? "GeoCities" : w[0] + w.slice(1).toLowerCase())).join("-")}, ${b.when}` : "A book without a name", tells: b?.tells ?? NAMELESS };
}));
