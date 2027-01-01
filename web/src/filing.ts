// The turret between the Sorting Hall and the lobby: a card catalogue from the floor to the dome, thousands of drawers that go through the
// alphabet on the way up. Fourteen of them stand open, each with one card: how people have found things again, from a maze in Crete to the
// crawlers that go through the web. A red thread runs from card to card, and under the dome it becomes a web. Here is what is built, and
// where; filingpaint.ts paints the cards, the labels and the maze in the floor.

import { Matrix4, Vector3 } from "three";
import { dice, type Finish } from "./build.ts";
import { ALONG, from, RISE, stairAt, tread, wall, WIDE, type Told } from "./climb.ts";
import { pack } from "./joiner.ts";
import { DECK, THREADED, TURRET, TURRETS } from "./ring.ts";
import { move } from "./room.ts";
import { TURRET_DOORS, type Kit, type V2, type V3 } from "./shell.ts";

const PI = Math.PI, TAU = PI * 2, { inner, pole } = TURRET;
/** A drawer: seven side by side on a wall, sixty one above another. */
export const COLUMNS = 7, ROWS = 60, DRAWER = { w: WIDE / COLUMNS, h: 0.15 };
/** An open drawer, as wide as a few shut ones. `k`: its wall. `col`, `wide`: which columns it takes up. `row`: how high. And what its card says. */
export interface Filed { name: string; when: string; lines: [string, string]; k: number; col: number; wide: number; row: number; tells: string }
const up = (k: number, col: number, wide: number, e = 1.06) => Math.ceil((tread(k) + ((col + wide / 2) * DRAWER.w - WIDE / 2) * (RISE / WIDE) + e) / DRAWER.h);
export const FILED: Filed[] = [
  { name: "Ariadne", when: "a story from Crete", lines: ["A ball of thread, and the", "way out of the maze."], k: 1, col: 2, wide: 3, row: 7, tells: "Ariadne gave Theseus a ball of thread, so that he could find his way out of the maze in Crete. In English such a ball was once called a clew, and from that comes the word clue. The maze lies in the floor here. Follow the red thread." },
  { name: "Callimachus", when: "Alexandria, about 250 BC", lines: ["120 rolls that said what", "was in all the others."], k: 2, col: 0, wide: 3, row: 7, tells: "Callimachus listed the books of the library of Alexandria on 120 rolls: who wrote them, how they begin, how many lines they have. Nobody before, as far as we know, had listed so many. All of it is lost but for a few scraps." },
  { name: "Hugh of Saint-Cher", when: "Paris, about 1235", lines: ["Every word of the Bible,", "and where it stands."], k: 4, col: 2, wide: 3, row: up(4, 2, 3), tells: "In the 1230s the friar Hugh of Saint-Cher and many of his brothers in Paris took the Bible apart into words and wrote down where each of them stands. We call it a concordance. Every search engine still works like that." },
  { name: "Conrad Gessner", when: "Zurich, 1548", lines: ["Write on slips, cut them up,", "put them in order, glue."], k: 5, col: 2, wide: 3, row: up(5, 2, 3), tells: "Conrad Gessner wanted to list every book in Latin, Greek and Hebrew, and then everything that is in them. In 1548 he told his readers how: write on one side only, cut the sheets into slips, and move the slips about until the order is right." },
  { name: "Agostino Ramelli", when: "Paris, 1588", lines: ["A wheel for many books, all", "open at the right page."], k: 6, col: 2, wide: 3, row: up(6, 2, 3), tells: "The engineer Agostino Ramelli drew a wheel that holds many open books, for readers who want to go from one to another and back, above all if they suffer from gout. As far as we know he never built it. Today we have tabs." },
  { name: "Playing cards", when: "France, 1791", lines: ["A catalogue on cards,", "held by a thread."], k: 7, col: 2, wide: 3, row: up(7, 2, 3), tells: "In the French Revolution millions of books fell to the state, and somebody had to list them. In 1791 the order came to write each title on the back of a playing card, and to run a thread through the corner of the cards." },
  { name: "Melvil Dewey", when: "United States, 1876", lines: ["A number for everything,", "with room in between."], k: 0, col: 1, wide: 2, row: up(0, 1, 2), tells: "Melvil Dewey was 24 when he gave each subject a number: 500 for the sciences, 520 for the stars, 523.4 for the planets. After the point there is always room for one more, and so a book about something new still finds its place." },
  { name: "Paul Otlet", when: "Brussels, 1895", lines: ["Twelve million cards, and", "answers by post."], k: 0, col: 4, wide: 2, row: up(0, 4, 2), tells: "Paul Otlet and Henri La Fontaine began in 1895 to put all that is known on cards, more than twelve million in the end. One could send them a question and had the answer by post, for a small fee. It was a search engine made of wood." },
  { name: "S. R. Ranganathan", when: "Madras, 1931", lines: ["\"Save the time", "of the reader.\""], k: 1, col: 0, wide: 2, row: up(1, 0, 2), tells: "Ranganathan taught mathematics in Madras until he was made a librarian. In 1931 he found that five laws are enough for a library. Books are for use, says the first. The fourth one says: save the time of the reader." },
  { name: "Vannevar Bush", when: "1945", lines: ["A desk that remembers", "the trails of its reader."], k: 1, col: 5, wide: 2, row: up(1, 5, 2), tells: "In 1945 Vannevar Bush described a desk that did not exist: all one's books on film inside it, and a key that ties two pages together, so that one can follow such trails later or give them to a friend. We call them links." },
  { name: "The mouse", when: "California, 1964", lines: ["A block of wood", "with two wheels."], k: 2, col: 1, wide: 2, row: up(2, 1, 2), tells: "Douglas Engelbart wanted people to point at words on a screen. Bill English built him the first mouse in 1964, out of a block of wood, with two wheels underneath and a single button. With such a mouse you may have come here." },
  { name: "The Wanderer", when: "1993", lines: ["The first crawler counts", "the sites of the web."], k: 2, col: 4, wide: 2, row: up(2, 4, 2), tells: "In June 1993 the student Matthew Gray sent out a program that went from link to link and counted the sites of the web. In December a program from Scotland, JumpStation, was the first that one could ask for a word." },
  { name: "PageRank", when: "Stanford, 1998", lines: ["A page matters if pages that", "matter point to it."], k: 3, col: 0, wide: 2, row: up(3, 0, 2), tells: "Larry Page and Sergey Brin let the web judge itself: each link counts as a vote, and the votes of pages that have many votes count for more. In 1998 they made a search engine out of this, and called it Google." },
  { name: "Common Crawl", when: "since 2008", lines: ["Copies of the open web,", "for everybody."], k: 3, col: 5, wide: 2, row: up(3, 5, 2), tells: "A small foundation has been copying the open web since 2008 and gives the copies away to everybody. Its crawler follows the links as Theseus followed the thread. The books in this library come out of those copies." },
];
const middleOf = (d: Filed) => (d.col + d.wide / 2) * DRAWER.w - WIDE / 2;

// ---- The sheet ----

export const SHEET = { w: 4096, h: 2460 }, CARD = { w: 0.4, h: 0.36, px: 580, py: 522 }, MAZE = { half: inner + 0.02, px: 1400, x: 4, y: 1056 }, TAB = { w: 192, h: 72, x: 1412, y: 1056, across: 13, n: 130 };
export const cardAt = (i: number): V2 => [4 + (i % 7) * (CARD.px + 4), 4 + Math.floor(i / 7) * (CARD.py + 4)];

// ---- What is where ----

interface Box4 { x0: number; x1: number; y0: number; y1: number }
/** The openings of a wall, a little larger than they are. */
const holes = (k: number): Box4[] => TURRET_DOORS[k].map((h) => ({ x0: -(h.x ?? 0) - h.w / 2 - 0.02, x1: -(h.x ?? 0) + h.w / 2 + 0.02, y0: h.sill - 0.03, y1: h.spring + h.w / 2 + 0.02 }));
const open = (k: number): Box4[] => FILED.filter((d) => d.k === k).map((d) => ({ x0: middleOf(d) - (d.wide * DRAWER.w) / 2 + 0.01, x1: middleOf(d) + (d.wide * DRAWER.w) / 2 - 0.01, y0: d.row * DRAWER.h + 0.01, y1: (d.row + 1) * DRAWER.h - 0.01 }));
/** Whether there is a drawer with a knob here, and not an opening, an open drawer or the edge of the stairs. */
export function shut(k: number, col: number, row: number): boolean {
  const x = (col + 0.5) * DRAWER.w - WIDE / 2, y = (row + 0.5) * DRAWER.h, hit = (b: Box4) => x + DRAWER.w / 2 > b.x0 && x - DRAWER.w / 2 < b.x1 && y + DRAWER.h / 2 > b.y0 && y - DRAWER.h / 2 < b.y1;
  const n = (k + 4) % 8, e = y - stairAt((n + 0.5) * WIDE + x); return !holes(k).some(hit) && !open(k).some(hit) && !(e > -0.42 && e < 0.2) && !(y > DECK - 0.32 && y < DECK + 0.2 && (k === 4 || (k === 5 && x < 0.1)));
}

/** A round thread between two points, which hangs a little. */
const hang = (a: V3, b: V3, sag: number, n = 7): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => { const u = i / n; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; });
const THREAD: Finish = { seed: 0.5 };
/** How the card of an open drawer stands: it leans back a little, and is pulled up so far that one can read all of it. And its two upper corners: the thread lies on the edge between them. */
const LEAN = 0.16, STAND = 0.055, UP = 0.112, top = (d: Filed, side: number): V3 => [middleOf(d) + side * (CARD.w / 2 - 0.01), d.row * DRAWER.h + UP + CARD.h * Math.cos(LEAN) + 0.004, STAND + 0.016 - CARD.h * Math.sin(LEAN)];

export function filing(P: Kit) {
  const t = TURRETS[THREADED], r = dice(1895), id = new Matrix4(), walls = Array.from({ length: 8 }, (_, k) => wall(THREADED, k)), c = new Matrix4().makeTranslation(t.x, 0, t.z), brass: Finish = { seed: 0.4 }, oak = (tone = 1): Finish => ({ seed: r(), extra: [tone, 0], bevel: 0.003 });
  // Knobs: thousands, so each is of a few faces only.
  for (let k = 0; k < 8; k++) for (let col = 0; col < COLUMNS; col++) for (let row = 0; row < ROWS; row++) if (shut(k, col, row)) P.knob.lathe([[0.0055, 0], [0.0055, 0.009], [0.0125, 0.017], [0.009, 0.0235], [0, 0.025]], 7, walls[k].clone().multiply(move((col + 0.5) * DRAWER.w - WIDE / 2, row * DRAWER.h + 0.042, 0)).multiply(new Matrix4().makeRotationX(PI / 2)), { seed: r(), extra: [pack("#c79a4a"), 0.3] });
  // A board between the drawers and the steps, which goes up with them, and one along the landing. Frames round the openings.
  for (let n = 0; n < 8; n++) { const m = walls[(n + 4) % 8], a = stairAt(n * WIDE), b = stairAt((n + 1) * WIDE), w = WIDE / 2 - 0.004, f = oak(); P.timber.poly([[-w, a - 0.34, 0.02], [w, b - 0.34, 0.02], [w, b + 0.14, 0.02], [-w, a + 0.14, 0.02]], [0, 0, 1], m, f); P.timber.poly([[-w, a + 0.14, 0.02], [w, b + 0.14, 0.02], [w, b + 0.14, 0], [-w, a + 0.14, 0]], [0, 1, 0], m, f); P.timber.poly([[-w, a - 0.34, 0.02], [w, b - 0.34, 0.02], [w, b - 0.34, 0], [-w, a - 0.34, 0]], [0, -1, 0], m, f); }
  for (let k = 0; k < 8; k++) for (const h of TURRET_DOORS[k]) { const x = -(h.x ?? 0), R = h.w / 2, low = Math.max(0, h.sill), b = 0.035, z = 0.018, f = oak(), arc = Array.from({ length: 13 }, (_, i) => (i / 12) * PI); const line: [V2, V2][] = [[[x + R, low], [x + R + b, low]], ...arc.map((g): [V2, V2] => [[x + Math.cos(g) * R, h.spring + Math.sin(g) * R], [x + Math.cos(g) * (R + b), h.spring + Math.sin(g) * (R + b)]]), [[x - R, low], [x - R - b, low]]];
    for (let i = 1; i < line.length; i++) { const [[p, q], [s, u]] = [line[i - 1], line[i]]; P.timber.poly([[p[0], p[1], z], [q[0], q[1], z], [u[0], u[1], z], [s[0], s[1], z]], [0, 0, 1], walls[k], f); const o: V3 = [(q[0] + u[0]) / 2 - x, h.sill > 1 || i > 1 ? Math.max(0, (q[1] + u[1]) / 2 - h.spring) : 0, 0]; P.timber.poly([[q[0], q[1], z], [q[0], q[1], 0], [u[0], u[1], 0], [u[0], u[1], z]], o, walls[k], f); } if (h.sill > 1) P.timber.box(x, h.sill - 0.02, 0.014, h.w + 2 * b + 0.02, 0.035, 0.03, walls[k], f); }
  // The open drawers, each with its card.
  for (const [i, d] of FILED.entries()) { const m = walls[d.k], x = middleOf(d), w = d.wide * DRAWER.w - 0.014, y = d.row * DRAWER.h + 0.006, h = DRAWER.h - 0.012, deep = 0.17, f = oak(0), cards: Finish = { seed: r(), extra: [pack("#e9dfc2"), 0.9] };
    P.hue.poly([[x - w / 2, y, 0.002], [x + w / 2, y, 0.002], [x + w / 2, y + h, 0.002], [x - w / 2, y + h, 0.002]], [0, 0, 1], m, { seed: 0.2, extra: [pack("#140c07"), 0.95] });
    P.timber.box(x, y + h / 2, deep + 0.008, w, h, 0.018, m, f); for (const s of [-1, 1]) P.timber.box(x + s * (w / 2 - 0.007), y + h * 0.42, deep / 2, 0.011, h * 0.8, deep, m, f); P.timber.box(x, y + 0.008, deep / 2, w - 0.02, 0.01, deep, m, f);
    // Cards before and behind the one that stands out.
    for (const [z0, z1] of [[0.012, STAND - 0.006], [STAND + 0.03, deep - 0.012]]) { const n = Math.round((z1 - z0) / 0.0075); for (let j = 0; j < n; j++) { const z = z0 + ((j + 0.5) / n) * (z1 - z0), q = w - 0.045 - 0.012 * r(); P.hue.poly([[x - q / 2, y + 0.014, z], [x + q / 2, y + 0.014, z], [x + q / 2, y + h * (0.74 + 0.07 * r()), z - 0.002], [x - q / 2, y + h * (0.74 + 0.07 * r()), z - 0.002]], [0, 0, 1], m, cards); } }
    // The card itself, from both sides.
    { const [X, Y] = cardAt(i), q = m.clone().multiply(move(x, d.row * DRAWER.h + UP, STAND + 0.03)).multiply(new Matrix4().makeRotationX(-LEAN)), e = q.elements, first = P.filed.p.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) P.filed.vertex(from(q, [(a - 0.5) * CARD.w, b * CARD.h, 0]), [e[8], e[9], e[10]], [(X + a * CARD.px) / SHEET.w, 1 - (Y + (1 - b) * CARD.py) / SHEET.h], { seed: 0.4 }, [0, 0]); P.filed.i.push(first, first + 1, first + 2, first, first + 2, first + 3); P.hue.poly([[-CARD.w / 2, 0, -0.0015], [CARD.w / 2, 0, -0.0015], [CARD.w / 2, CARD.h, -0.0015], [-CARD.w / 2, CARD.h, -0.0015]], [0, 0, -1], q, cards); }
    // The label and the handle on its front.
    { const q = m.clone().multiply(move(x, y + h * 0.66, deep + 0.0175)), e = q.elements, first = P.filed.p.length / 3, n = tab(d.k, d.col + 1, d.row), X = TAB.x + (n % TAB.across) * TAB.w, Y = TAB.y + Math.floor(n / TAB.across) * TAB.h; P.brass.box(0, 0, 0.001, 0.112, 0.05, 0.003, q, brass); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) P.filed.vertex(from(q, [(a - 0.5) * 0.1, (b - 0.5) * 0.0375, 0.0032]), [e[8], e[9], e[10]], [(X + 1 + a * (TAB.w - 2)) / SHEET.w, 1 - (Y + 1 + (1 - b) * (TAB.h - 2)) / SHEET.h], { seed: 0.4 }, [0, 0]); P.filed.i.push(first, first + 1, first + 2, first, first + 2, first + 3); P.brass.tube([[-0.03, -0.05, 0], [-0.028, -0.055, 0.016], [0, -0.058, 0.021], [0.028, -0.055, 0.016], [0.03, -0.05, 0]], 0.0045, 7, q, brass); } }
  // The ball of thread beside Ariadne's card.
  { const d = FILED[0], m = walls[d.k], b: V3 = [middleOf(d) + 0.255, d.row * DRAWER.h + 0.13, 0.115], q = m.clone().multiply(move(...b)), R = 0.062; P.thread.lathe(Array.from({ length: 11 }, (_, i): V2 => { const a = -PI / 2 + (i / 10) * PI; return [Math.max(0, Math.cos(a) * R), Math.sin(a) * R]; }), 18, q, THREAD); for (let j = 0; j < 15; j++) { const a = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), u = a.clone().cross(new Vector3(0.3, 1, 0.2)).normalize(), v = a.clone().cross(u); P.thread.tube(Array.from({ length: 21 }, (_, i): V3 => { const g = (i / 20) * TAU, p = u.clone().multiplyScalar(Math.cos(g)).addScaledVector(v, Math.sin(g)).multiplyScalar(R * 1.01); return [p.x, p.y, p.z]; }), 0.0042, 5, q, { seed: r() }); } }
  // The thread: from pin to pin, and over the top of each card. Every pin is a wall, a place on it and how far before it.
  const pins: [k: number, p: V3][] = []; const at = (d: Filed): [number, V3][] => [[d.k, top(d, -1)], [d.k, top(d, 1)]];
  pins.push([1, [middleOf(FILED[0]) + 0.255, FILED[0].row * DRAWER.h + 0.19, 0.115]], at(FILED[0])[1], [1, [0.66, 1.62, 0.012]], ...at(FILED[1]), [2, [0.1, 2.5, 0.012]], [3, [-0.62, 2.72, 0.012]], [3, [0.62, 2.56, 0.012]]);
  for (const [i, d] of FILED.entries()) { if (i < 2) continue; const before = FILED[i - 1]; if (i > 2 && before.k !== d.k) { const s = (x: number, k: number) => stairAt((((k + 4) % 8) + 0.5) * WIDE + x) + 1.62; pins.push([before.k, [0.69, s(0.69, before.k), 0.012]], [d.k, [-0.69, s(-0.69, d.k), 0.012]]); } if (d.name === "Common Crawl") pins.push([3, [-0.36, 6.8, 0.012]], [3, [0.33, 6.8, 0.012]]); pins.push(...at(d)); }
  pins.push([3, [0.55, 7.6, 0.012]], [3, [0.5, 8.9, 0.012]]);
  const spots = pins.map(([k, p]) => from(walls[k], [p[0], p[1], p[2] + 0.014])); for (const [i, [k, p]] of pins.entries()) { if (i) P.thread.tube(hang(spots[i - 1], spots[i], pins[i][0] === pins[i - 1][0] && Math.abs(pins[i][1][1] - pins[i - 1][1][1]) < 1e-6 && Math.abs(pins[i][1][0] - pins[i - 1][1][0] - CARD.w + 0.02) < 1e-6 ? 0 : Math.min(0.05, 0.035 * Math.hypot(...spots[i].map((v, o) => v - spots[i - 1][o])))), 0.0062, 7, id, THREAD); if (i) P.brass.lathe([[0.0022, 0], [0.0022, 0.016], [0.007, 0.018], [0.007, 0.022], [0, 0.024]], 9, walls[k].clone().multiply(move(...p)).multiply(new Matrix4().makeRotationX(PI / 2)), brass); }
  // Under the dome the thread divides, again and again, until it is a web.
  { const R = inner / Math.cos(PI / 8), skin: V2[] = [[0, 10.1], [0.9, 9.95], [1.6, 9.5], [R + 0.05, 8.95]], high = (d: number) => { for (let i = 1; i < skin.length; i++) if (d <= skin[i][0]) { const [a, b] = [skin[i - 1], skin[i]]; return a[1] + ((d - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); } return 9; }, nodes: V3[] = [], on = (x: number, z: number): V3 => [x, high(Math.hypot(x, z)) - 0.022, z];
    for (let j = 0; j < 4000 && nodes.length < 92; j++) { const g = r() * TAU, d = Math.sqrt(r()) * 1.66, p = on(Math.cos(g) * d, Math.sin(g) * d); if (d > 0.1 && nodes.every((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.27)) nodes.push(p); }
    const first = spots[spots.length - 1], local: V3 = [first[0] - t.x, first[1], first[2] - t.z], far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), tied = new Set<string>(), tie = (a: V3, b: V3, thick: number) => P.thread.tube(hang(a, b, 0.012, 3), thick, 5, c, THREAD); const near = (p: V3, n: number) => nodes.map((q, i) => [far(p, q), i] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, i]) => i);
    for (const i of near(local, 4)) tie(local, nodes[i], 0.0062); for (const [i, p] of nodes.entries()) { for (const j of near(p, 4)) { const key = [Math.min(i, j), Math.max(i, j)].join(); if (i !== j && !tied.has(key) && far(p, nodes[j]) < 0.62) { tied.add(key); tie(p, nodes[j], 0.0045); } } P.brass.lathe([[0, -0.012], [0.0095, -0.007], [0.0095, 0.002], [0.003, 0.006], [0.003, 0.03]], 8, c.clone().multiply(move(...p)), brass); } }
  // A post of oak with rings of brass holds the stairs, and the maze lies around its foot.
  P.timber.lathe([[pole * 1.35, 0], [pole * 1.35, 0.14], [pole * 1.12, 0.2], [pole, 0.24], [pole, DECK + 0.84], [pole * 1.3, DECK + 0.94], [pole * 1.3, DECK + 1.02], [pole * 0.9, DECK + 1.06], [0, DECK + 1.12]], 24, c, { seed: 0.3, extra: [1, 0] }); for (let y = 0.9; y < DECK + 0.6; y += 1.2) P.brass.lathe([[pole - 0.001, y - 0.022], [pole + 0.008, y - 0.018], [pole + 0.008, y + 0.018], [pole - 0.001, y + 0.022]], 24, c, brass);
}
/** The maze in the floor, over the whole of it. */
export function maze(P: Kit) { const t = TURRETS[THREADED], R = inner / Math.cos(PI / 8), first = P.filed.p.length / 3, { half, px, x, y } = MAZE; for (let k = 0; k < 8; k++) { const g = (k + 0.5) * (PI / 4), a = Math.cos(g) * R, b = Math.sin(g) * R, G = t.a + g; P.filed.vertex([t.x + Math.cos(G) * R, 0.004, t.z + Math.sin(G) * R], [0, 1, 0], [(x + (0.5 + b / half / 2) * px) / SHEET.w, 1 - (y + (0.5 - a / half / 2) * px) / SHEET.h], { seed: 0.4 }, [1, 0]); } for (let k = 2; k < 8; k++) P.filed.i.push(first, first + k, first + k - 1); }

/** What one can ask about: the cards, and the maze. */
export const filingTold = (): Told[] => [...FILED.map((d): Told => { const x = middleOf(d), y = d.row * DRAWER.h; return { m: wall(THREADED, d.k), lo: [x - 0.21, y, 0], hi: [x + 0.21, y + 0.48, 0.18], says: d.name, tells: d.tells }; }),
  { m: new Matrix4().makeTranslation(TURRETS[THREADED].x, 0, TURRETS[THREADED].z), lo: [-1.3, -0.05, -1.3], hi: [1.3, 0.02, 1.3], says: "The maze", tells: "The maze of Crete, as it stands on old coins, but drawn in circles. It has a single way in and no crossings, so one can hardly get lost in it. Ariadne's thread is laid out already, all the way to the post." }];

// ---- Its surfaces ----

const f = (v: number) => v.toFixed(4);
/** Which label a drawer has: they go through the alphabet on the way up. */
export const tab = (k: number, col: number, row: number) => Math.min(TAB.n - 1, Math.floor((((((k + 4) % 8) * COLUMNS + col) * TAB.n) / (COLUMNS * 8)) + (row % 3) * 0.77));
const inside = (k: number, b: Box4) => `side == ${k}. && abs(at.x-(${f((b.x0 + b.x1) / 2)})) < ${f((b.x1 - b.x0) / 2)}+w2.x && abs(at.y-(${f((b.y0 + b.y1) / 2)})) < ${f((b.y1 - b.y0) / 2)}+w2.y`;
/** A wall of drawers: each front of oak with a bevel, a label in a brass frame, and the dark joint round it. Where there is an opening or the stairs, plain board. */
export const DRAWERS = /* glsl */ `${ALONG(THREADED)}
    const vec2 W = vec2(${f(DRAWER.w)},${f(DRAWER.h)}), w2 = W*.5; vec2 q = vec2(across+${f(WIDE / 2)}, vP.y), id = floor(q/W), u = q-(id+.5)*W, at = vec2((id.x+.5)*W.x-${f(WIDE / 2)}, (id.y+.5)*W.y); float e = at.y-(stair+(at.x-across)*${f(RISE / WIDE)}), h = hash(id+side*31.), px = max(fwidth(q.y),fwidth(vP.x)+fwidth(vP.z))*.7;
    bool plain = id.y >= ${ROWS}. || (e > -.42 && e < .2) ${Array.from({ length: 8 }, (_, k) => holes(k).map((b) => `|| (${inside(k, b)})`).join(" ")).join("\n      ")};
    vec2 g = plain ? vec2(q.y+side*3., q.x) : vec2(u.x+h*9., q.y+h*5.); vec4 t = texture(uTex, g*vec2(.8,1.7)), t2 = texture(uTex, g*vec2(3.1,7.3)+.37); float tone = t.z+(plain ? 0. : (h-.5)*.3)+(t2.z-.5)*.25; albedo = ramp(vec3(.062,.029,.012), vec3(.285,.147,.066), vec3(.5,.29,.135), tone); rough = clamp(t.w-.12,.25,.8); vec2 tilt = (t.xy*2.-1.)*.3;
    if(!plain){ vec2 m = w2-abs(u); float d = min(m.x,m.y), gap = smoothstep(.0045+px,.0035,d), bev = smoothstep(.0125,.0115,d)*(1.-gap); tilt += -vec2(m.x < m.y ? sign(u.x) : 0., m.y <= m.x ? sign(u.y) : 0.)*bev*.55; albedo = mix(albedo*(1.-.25*bev), vec3(.012,.006,.003), gap); ao *= 1.-.5*gap;
      // The label and its frame.
      vec2 l = u-vec2(0.,.024), b = abs(l)-vec2(.05,.01875); float out_ = max(b.x,b.y); if(out_ < .0065+px){ float frame = smoothstep(.0065+px*.5,.0065-px*.5,out_), card = smoothstep(px*.5,-px*.5,out_); albedo = mix(albedo, vec3(.5,.33,.13)*(.75+.4*t2.z), frame); rough = mix(rough,.32,frame); metal = frame*(1.-card); tilt *= 1.-frame;
        float n_ = min(${TAB.n - 1}., floor((mod(side+4.,8.)*${COLUMNS}.+id.x)*${f(TAB.n / (COLUMNS * 8))}+mod(id.y,3.)*.77)); vec2 cell = vec2(mod(n_,${TAB.across}.), floor(n_/${TAB.across}.)), p = clamp(l/vec2(.1,.0375)+.5, .02, .98), s_ = vec2(${SHEET.w}.,${SHEET.h}.), v_ = (vec2(${TAB.x}.,${TAB.y}.)+(cell+vec2(p.x,1.-p.y))*vec2(${TAB.w}.,${TAB.h}.))/s_;
        vec2 k_ = vec2(${TAB.w}.,-${TAB.h}.)/vec2(.1,.0375)/s_; vec3 paper = textureGrad(uFiled, vec2(v_.x,1.-v_.y), vec2(ds*k_.x,-dFdx(vP.y)*k_.y), vec2(dt*k_.x,-dFdy(vP.y)*k_.y)).rgb; albedo = mix(albedo, paper, card); rough = mix(rough,.85,card); } else ao *= mix(.72,1.,smoothstep(.0065,.016,out_)); }
    float far_2 = smoothstep(.006,.03,px); n = bumped(n, q, tilt*(1.-far_2)); ao *= vD.x*mix(.55,1.,smoothstep(0.,.3,vP.y));`;
/** The thread: two strands of wool, and a red that stays red in the dark. */
export const STRAND = /* glsl */ ` float turn = vU.x*260.+vU.y*161., strand = .5+.5*sin(turn*2.); albedo = vec3(.66,.02,.025)*(.62+.38*strand); rough = .8; glow = albedo*.07; ao = vD.x;`;
/** Cards, labels, and the floor with the maze (vX.x: 1). */
export const FILED_ = /* glsl */ ` vec4 t = texture(uTex, vX.x > .5 ? vP.xz*vec2(.8,1.9) : vU*9.); albedo = texture(uFiled, vU).rgb*(.9+.2*t.z); rough = vX.x > .5 ? .34+.2*t.w : .88; if(vX.x > .5) n = bumped(n, vP.xz, (t.xy*2.-1.)*.12); ao = vD.x;`;
export const FILING_NEEDS: Record<string, string> = { thread: "", drawers: "uniform sampler2D uFiled;", filed: "uniform sampler2D uFiled;" };

