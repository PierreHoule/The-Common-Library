// The turret between the winter garden and the Sorting Hall: a station of the metro, white tiles from the floor to the dome. Its map goes up
// with the stairs. The stations are the scripts of the world, in the order of their age, and most of them lie on lines that begin at one
// drawing of an ox's head. Below, a board with buttons lights the way to any of them. Here is the map, and what is made of it;
// metropaint.ts paints the signs, letters.ts the letters.

import { CatmullRomCurve3, Matrix4, Vector3 } from "three";
import type { Finish, Part } from "./build.ts";
import { ALONG, from, RISE, stairAt, wall, WIDE, type Told } from "./climb.ts";
import { pack } from "./joiner.ts";
import { HUE } from "./sortshade.ts";
import { DECK, LETTERED, TURRET, TURRETS } from "./ring.ts";
import { move } from "./room.ts";
import type { Kit, V2, V3 } from "./shell.ts";

const PI = Math.PI, TAU = PI * 2;
/** The heights of the tracks above the stairs. */
const A = 1.12, B = 1.44, C = 1.72, D = 2.0, E = 2.28, F = 2.56, G = 2.84, H = 3.12;
export const COLOURS = { clay: "#8d653d", gold: "#d9a521", ox: "#cf3527", latin: "#b9478f", aramaic: "#1f6bb5", brahmi: "#e57a22", ethiopic: "#6c3d91", chinese: "#2f8f57", own: "#25a3ab" } as const;
/** A station. `n`, `x`: the wall, counted upwards, and how far right of its middle; `e`: how high above the stairs. `line`: the line that comes in, `after`: the station before; `early`: whether the line changes its height soon after that one or only just before this one. */
export interface Stop { name: string; when: string; line: keyof typeof COLOURS; n: number; x: number; e: number; after?: string; early?: boolean; letter?: string; tells: string }
export const STOPS: Stop[] = [
  { name: "Cuneiform", when: "about 3300 BC", line: "clay", n: 0, x: -0.4, e: 2.05, tells: "Cuneiform, pressed into clay with a reed: as far as we know, the oldest writing of all. It began with accounts. This sign means ox. Tilt your head to the left and you see its horns, its ears and its muzzle." },
  { name: "Hieroglyphs", when: "about 3200 BC", line: "gold", n: 0, x: 0.14, e: 1.55, tells: "Hieroglyphs. The head of an ox could stand here for an ox. About 1800 BC people from Canaan, who worked in Egypt, seem to have taken such pictures for the sounds of their own language." },
  { name: "Ox's head", when: "about 1800 BC", line: "gold", n: 1, x: -0.15, e: C, after: "Hieroglyphs", tells: "Here the alphabet begins. In the Sinai somebody drew an ox's head for the first sound of alep, their word for an ox. With fewer than thirty such pictures one could write down anything. More than half of the stations on this map come from here." },
  { name: "Chinese", when: "about 1200 BC", line: "chinese", n: 1, x: 0.45, e: F, tells: "Chinese, first cut in bones and turtle shells that were asked about the future. This sign, too, is an ox: the horns above, the ears below. Of all scripts that are still in use, this is the oldest." },
  { name: "Phoenician", when: "about 1050 BC", line: "ox", n: 2, x: -0.45, e: C, after: "Ox's head", tells: "The Phoenicians laid the ox on its side and kept three strokes of it. They had 22 letters, all of them consonants, and carried them in their ships around the whole Mediterranean." },
  { name: "Aramaic", when: "about 900 BC", line: "aramaic", n: 2, x: 0, e: B, after: "Phoenician", early: true, tells: "Aramaic. When the Persians ruled from Egypt to the Indus, their offices wrote in it. That is how the alphabet came to Asia, and many of the scripts of Asia descend from this one." },
  { name: "South Arabian", when: "about 800 BC", line: "ethiopic", n: 2, x: 0.1, e: E, after: "Ox's head", early: true, tells: "South Arabian, from the lands of incense in what is now Yemen. It left the main line early. Its letters stand as straight as columns, and it was cut in stone for more than a thousand years." },
  { name: "Greek", when: "about 800 BC", line: "ox", n: 2, x: 0.42, e: C, after: "Phoenician", tells: "The Greeks did not need the sound that the ox stood for, a catch in the throat, so they made a vowel of it. Now one could write down whatever was said. Alpha is still the old word for an ox, and it means nothing else in Greek." },
  { name: "Latin", when: "about 650 BC", line: "latin", n: 3, x: -0.4, e: D, after: "Greek", early: true, tells: "The Romans had their letters from the Etruscans, who had them from the Greeks. Turn a capital A upside down, and there is the ox again, with both its horns." },
  { name: "Hebrew", when: "about 200 BC", line: "aramaic", n: 3, x: 0.05, e: B, after: "Aramaic", tells: "Hebrew had letters of its own, close to the Phoenician ones, and then took these square ones from Aramaic. The first of them is still called alef, an old word for an ox." },
  { name: "Brahmi", when: "about 250 BC", line: "brahmi", n: 3, x: 0.45, e: A, after: "Aramaic", early: true, tells: "Brahmi. King Ashoka had it cut in rocks and columns all over India. It was probably made after Aramaic. Nearly all scripts of India, and many of those from Tibet to Java, come from it." },
  { name: "Last tablet", when: "about AD 80", line: "clay", n: 4, x: -0.5, e: H, after: "Cuneiform", early: true, letter: "Cuneiform", tells: "End of the line. The last clay tablet that we can date was written about AD 80: a page of astronomy. After more than 3,300 years of cuneiform, nobody could read it any more until the 19th century." },
  { name: "Runes", when: "about 160", line: "latin", n: 4, x: -0.42, e: D, after: "Latin", tells: "Runes, cut in wood, bone and stone in the north of Europe. They probably come from one of the alphabets of Italy. The oldest that we can date were scratched on a comb, about the year 160." },
  { name: "Last temple", when: "AD 394", line: "gold", n: 4, x: 0, e: G, after: "Hieroglyphs", early: true, letter: "Hieroglyphs", tells: "End of the line. On 24 August 394 somebody carved the last hieroglyphs that we know, in the temple of Philae. Then they fell silent, until Champollion read them in 1822." },
  { name: "Ethiopic", when: "about 350", line: "ethiopic", n: 4, x: -0.12, e: E, after: "South Arabian", tells: "Ethiopic. Its letters came across the sea from South Arabia, and about the year 350 they got small marks for the vowels. Ethiopia and Eritrea still write with them." },
  { name: "Armenian", when: "405", line: "ox", n: 4, x: 0.4, e: C, after: "Greek", tells: "Armenian. In 405 the monk Mesrop Mashtots made an alphabet for a language that had none, so that people could read the Bible in it. The letters have hardly changed since then." },
  { name: "Arabic", when: "about 500", line: "aramaic", n: 4, x: 0.06, e: B, after: "Hebrew", tells: "Arabic. Here the ox has become a single stroke. The script grew out of that of the Nabataeans, who built Petra, and hundreds of millions of people write with it today." },
  { name: "Khmer", when: "611", line: "brahmi", n: 4, x: 0.45, e: A, after: "Brahmi", tells: "Khmer, the script of Cambodia and of the temples of Angkor. Its letters came from the south of India. The oldest inscription with a date is from the year 611." },
  { name: "Tibetan", when: "about 650", line: "brahmi", n: 5, x: -0.575, e: A, after: "Khmer", tells: "Tibetan. It is told that a king sent his minister to India, to bring home a script. Since then people have changed the way they speak, but hardly the way they spell." },
  { name: "Kana", when: "about 900", line: "chinese", n: 5, x: -0.575, e: F, after: "Chinese", tells: "Kana, from Japan: Chinese characters, written faster and faster until only a few strokes were left. At first it was mostly the women of the court who used it. One of them wrote The Tale of Genji in it." },
  { name: "Cyrillic", when: "about 900", line: "ox", n: 5, x: 0, e: C, after: "Armenian", tells: "Cyrillic is named after Saint Cyril, but it was probably made by pupils of his and his brother's, in Bulgaria. It follows the Greek letters and adds new ones for the sounds of the Slavs." },
  { name: "Mongolian", when: "1204", line: "aramaic", n: 5, x: 0.5, e: B, after: "Arabic", tells: "Mongolian. It is told that in 1204 Genghis Khan caught the keeper of a beaten king's seal, and had him teach his sons to write. It runs from top to bottom: an Aramaic line, stood on its end." },
  { name: "Devanagari", when: "about 1000", line: "brahmi", n: 5, x: 0.575, e: A, after: "Tibetan", tells: "Devanagari, in which Hindi, Marathi, Nepali and Sanskrit are written. The letters hang from a line, like washing. This one is a short a, which every consonant carries along unless it is told not to." },
  { name: "Hangul", when: "1443", line: "own", n: 5, x: 0.42, e: 2.45, tells: "Hangul. King Sejong of Korea wanted everybody to be able to read, and in 1443 he had an alphabet ready. Its consonants show the mouth and the tongue as they make the sound. Here the circle is silent, and the a follows." },
  { name: "Cherokee", when: "about 1821", line: "own", n: 6, x: -0.575, e: 2.24, after: "Hangul", tells: "Cherokee. Sequoyah could not read, but he had seen that others talked through marks on paper. So he made a sign for each syllable of his language. Within a few years most Cherokee could read." },
  { name: "Braille", when: "1824", line: "own", n: 6, x: -0.3, e: 2.0, after: "Cherokee", tells: "Braille. Louis Braille lost his sight as a small child. He was 15 when he found out how six dots are enough for every letter, because one fingertip can feel them all at once. One dot is an a." },
  { name: "Vai", when: "about 1833", line: "own", n: 6, x: -0.02, e: 1.76, after: "Braille", tells: "Vai, from Liberia. Momolu Duwalu Bukele said that it had come to him in a dream. Each sign is a syllable. People taught it to one another, without any school, and they still do." },
  { name: "N'Ko", when: "1949", line: "own", n: 6, x: 0.28, e: 1.76, after: "Vai", tells: "N'Ko. Solomana Kanté of Guinea had read that African languages could not be written. On 14 April 1949 his alphabet was ready. The name means: I say. Its a is a single stroke again." },
  { name: "Adlam", when: "1989", line: "own", n: 6, x: 0.58, e: 1.76, after: "N'Ko", tells: "Adlam. Ibrahima and Abdoulaye Barry, two brothers in Guinea, were 14 and 10 when they made an alphabet for Fulani, the language of their family. Now it is on telephones all over the world." },
  { name: "Unicode", when: "1991: all lines meet", line: "own", n: 7, x: 0, e: 1.32, after: "Adlam", tells: "All lines meet here. Unicode gives each sign of every script a number, so that they can travel together: 159,801 signs from 172 scripts so far. This one has the number 1F402. It is an ox." },
];
export const stop = (name: string) => STOPS.findIndex((s) => s.name === name);
/** The board hangs on the wall that neither door covers when it is open. */
export const BOARDED = 1, SHUT_AT = 2;
/** The stations that nobody can read, and one that is open again: one over the other, where the open door to the ring leaves room. */
export const SHUT: { name: string; when: string; x: number; y: number; tells: string }[] = [
  { name: "Indus", when: "about 2600 BC", x: -0.44, y: 2.01, tells: "The Indus script, from cities of what is now Pakistan and India. It stands on thousands of small seals, mostly five signs or so on each. Nobody can read it, and some doubt that it is writing at all." },
  { name: "Linear A", when: "about 1800 BC", x: -0.44, y: 1.64, tells: "Linear A, from Crete. Its younger sister, Linear B, was read in 1952 and turned out to be Greek. So we have an idea of how these signs sounded, but not of what they say." },
  { name: "Rongorongo", when: "Easter Island", x: -0.44, y: 1.27, tells: "Rongorongo, from Easter Island: rows of small figures, cut in wood. After each line the reader had to turn the board upside down. Some two dozen pieces are left, and nobody can read them." },
  { name: "Maya", when: "open again since 1952", x: -0.44, y: 0.9, tells: "Maya. It was closed in the 16th century, when nearly all its books were burned. In 1952 Yuri Knorozov showed that many of the signs are syllables, and today most of them can be read again. This one means sun, and also day." },
];
const sAt = (s: Stop) => (s.n + 0.5) * WIDE + s.x;
/** The way of a line on the flat map: along the stairs, and height above them. */
export interface Run { to: number; line: keyof typeof COLOURS; way: V2[] }
export const RUNS: Run[] = (() => {
  const out: Run[] = [], at = (name: string): V2 => { const s = STOPS[stop(name)]; return [sAt(s), s.e]; }, on = (n: number, x: number) => (n + 0.5) * WIDE + x;
  for (const [i, s] of STOPS.entries()) { if (!s.after || s.name === "Unicode") continue; const a = at(s.after), b = at(s.name), d = Math.abs(b[1] - a[1]), way: V2[] = [a]; if (d > 0.01) { const room = b[0] - a[0] - 0.16, l = Math.min(d, room), x = s.early ? a[0] + 0.1 : b[0] - 0.06 - l; way.push([x, a[1]], [x + l, b[1]]); }
    // The lowest line makes room for the window.
    if (s.name === "Devanagari") way.push([on(5, -0.46), A], [on(5, -0.22), 1.36], [on(5, 0.12), 1.36], [on(5, 0.36), A]); way.push(b); out.push({ to: i, line: s.line, way }); }
  // From the last station of each, all of them come together and run side by side to the end.
  const end = at("Unicode"), to = stop("Unicode"); (([["Devanagari", "brahmi", 0.66], ["Mongolian", "aramaic", 0.62], ["Cyrillic", "ox", 0.4], ["Runes", "latin", 0.22], ["Ethiopic", "ethiopic", 0.04], ["Kana", "chinese", -0.14], ["Adlam", "own", 0.72 + WIDE]]) as [string, Run["line"], number][]).forEach(([name, line, x], k) => { const a = at(name), e = 1.17 + 0.05 * k, go = on(5, x); out.push({ to, line, way: [a, [go, a[1]], [go + Math.abs(a[1] - e), e], [end[0], e]] }); });
  return out;
})();
/** The stations that one passes on the way to another, from the beginning of its line. */
export const wayTo = (i: number): number[] => { const out: number[] = []; for (let k: number | -1 = i; k >= 0; k = STOPS[k].after ? stop(STOPS[k].after!) : -1) out.unshift(k); return out; };

// ---- The signs, and where they lie on their sheet ----

export const SHEET = { w: 4096, h: 2048 }, BOARD = { w: 1.24, h: 1.0, y: 1.4 }, PLATE = { w: 0.3, h: 0.078 };
/** What is painted: its breadth and height in metres, and in dots. */
const SIGNS: [id: string, w: number, h: number, dots: number][] = [["board", BOARD.w, BOARD.h, 1000], ["entrance", 1.06, 0.2, 1400], ["closed", 0.54, 0.13, 1300], ["o:Unicode", 0.34, 0.34, 1300], ["p:Unicode", 0.46, 0.11, 1300], ...SHUT.flatMap((s): [string, number, number, number][] => [[`o:${s.name}`, 0.22, 0.22, 1300], [`p:${s.name}`, 0.36, 0.084, 1300]]), ...STOPS.filter((s) => s.name !== "Unicode").flatMap((s): [string, number, number, number][] => [[`o:${s.name}`, 0.172, 0.172, 1300], [`p:${s.name}`, PLATE.w, PLATE.h, 1300]])];
export const SPOTS: Record<string, { x: number; y: number; w: number; h: number; size: V2 }> = (() => {
  // The tallest first, each as high up on the sheet as it can go.
  const out: Record<string, { x: number; y: number; w: number; h: number; size: V2 }> = {}; let roof: [x: number, y: number][] = [[4, 4]]; const at = (x: number, w: number) => Math.max(...roof.filter(([a], i) => a < x + w && (roof[i + 1]?.[0] ?? SHEET.w) > x).map(([, y]) => y));
  for (const [id, w, h, d] of [...SIGNS].sort((p, q) => q[2] * q[3] - p[2] * p[3])) { const W = Math.round(w * d), T = Math.round(h * d), [x, y] = roof.map(([x]): [number, number] => [x, at(x, W + 6)]).filter(([x]) => x + W + 4 <= SHEET.w).sort((p, q) => p[1] - q[1] || p[0] - q[0])[0]; out[id] = { x, y, w: W, h: T, size: [w, h] }; const end = x + W + 6, after = [...roof].reverse().find(([a]) => a <= end)!; roof = [...roof.filter(([a]) => a < x || a > end), [x, y + T + 6] as [number, number], ...(end < SHEET.w ? [[end, after[1]] as [number, number]] : [])].sort((p, q) => p[0] - q[0]); }
  return out; })();

// ---- What lights the way ----

/** How far the line that leads to each station is lit, from 0 to 1, and how brightly. */
export const WAY = { uWay: { value: new Float32Array(STOPS.length) }, uWayOn: { value: 0 } };
const lit = { way: [] as number[], left: 0 };
/** Light the way to a station; to the last one, all of them. */
export function light(i: number) { WAY.uWay.value.fill(0); WAY.uWayOn.value = 1; lit.way = i === STOPS.length - 1 ? STOPS.map((_, k) => k) : wayTo(i); lit.left = 22; }
/** The light goes on from station to station, and out again after a while. */
export function glide(dt: number, still: boolean) {
  if (WAY.uWayOn.value <= 0) return; const way = WAY.uWay.value, all = lit.way.length === STOPS.length; lit.left -= dt; if (lit.left < 0) { WAY.uWayOn.value = Math.max(0, WAY.uWayOn.value - dt * 0.8); return; }
  if (still) { for (const k of lit.way) way[k] = 1; return; } let d = dt * 1.9; for (const k of lit.way) { if (way[k] >= 1) continue; const run = RUNS.find((r) => r.to === k), l = run ? Math.max(0.5, run.way[run.way.length - 1][0] - run.way[0][0]) : 0.4; way[k] = Math.min(1, way[k] + d / l); if (!all) break; d = dt * 1.1; }
}

// ---- What is built ----

const ENAMEL = 0.16, IRON = pack("#1f4f3e");
type Place = (s: number, y: number, z: number) => { p: V3; n: V3 };
/** A flat band of enamel along a way, with rounded corners. `at`: where a place on the flat map is; `cuts`: where it has to bend round a corner. */
function band(R: Part, pts: V2[], w: number, thick: number, at: Place, colour: number, to: number, from_: number, round: number, cuts: number[]) {
  const line: V2[] = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(round, la * 0.45, lc * 0.45), p: V2 = [b[0] + ((a[0] - b[0]) * r) / la, b[1] + ((a[1] - b[1]) * r) / la], q: V2 = [b[0] + ((c[0] - b[0]) * r) / lc, b[1] + ((c[1] - b[1]) * r) / lc]; for (let k = 0; k <= 5; k++) { const u = k / 5; line.push([0, 1].map((o) => p[o] * (1 - u) ** 2 + 2 * u * (1 - u) * b[o] + q[o] * u * u) as V2); } } line.push(pts[pts.length - 1]);
  const all: V2[] = []; for (const [i, p] of line.entries()) { const o = line[i - 1]; if (o) for (const c of cuts) if (o[0] < c - 1e-6 && p[0] > c + 1e-6) { const u = (c - o[0]) / (p[0] - o[0]); all.push([c, o[1] + (p[1] - o[1]) * u]); } all.push(p); }
  let long = 0; for (let i = 1; i < all.length; i++) long += Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]); let d = 0; const side = (i: number): V2 => { const a = all[Math.max(0, i - 1)], c = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; }, f: Finish = { seed: 0.5 };
  for (let i = 1; i < all.length; i++) { const a = all[i - 1], b = all[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const na = side(i - 1), nb = side(i), put = (p: V2, n: V2, o: number, z: number) => at(p[0] + n[0] * o * (w / 2), p[1] + n[1] * o * (w / 2), z), share = (v: number) => to + 0.01 + 0.97 * (v / long); 
    const quad = (c: [V2, V2, number, number, number][], n: V3) => { const first = R.p.length / 3; for (const [p, m, o, z, v] of c) R.vertex(put(p, m, o, z).p, n, [from_ + v, o], f, [colour, share(v)]); R.i.push(first, first + 1, first + 2, first, first + 2, first + 3); }, N = at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0).n, up = (s: number): V3 => { const q = put(a, na, s, 0).p, o = put(a, na, 0, 0).p, v = [0, 1, 2].map((k) => q[k] - o[k]) as V3, m = Math.hypot(...v); return v.map((c) => c / m) as V3; };
    quad([[a, na, -1, thick, d], [b, nb, -1, thick, d + l], [b, nb, 1, thick, d + l], [a, na, 1, thick, d]], N); quad([[a, na, 1, thick, d], [b, nb, 1, thick, d + l], [b, nb, 1, 0, d + l], [a, na, 1, 0, d]], up(1)); quad([[a, na, -1, 0, d], [b, nb, -1, 0, d + l], [b, nb, -1, thick, d + l], [a, na, -1, thick, d]], up(-1)); d += l; }
  return from_ + long;
}
/** The colour of a button or a small lamp, which lights up as a whole: less than nothing, so that it can be told from a line. */
const knob = (hex: string) => -pack(hex) - 1;
/** A round sign, or a lamp: its face has the finish `f`, with `of` a picture from the sheet. */
function round(R: Part, m: Matrix4, x: number, y: number, z: number, r: number, f: Finish, extra: V2, of?: string, sides = 30) { const e = m.elements, n: V3 = [e[8], e[9], e[10]], first = R.p.length / 3, s = of ? SPOTS[of] : null, uv = (u: number, v: number): V2 => (s ? [(s.x + s.w * (0.5 + u / 2)) / SHEET.w, 1 - (s.y + s.h * (0.5 - v / 2)) / SHEET.h] : [u, v]); R.vertex(from(m, [x, y, z]), n, uv(0, 0), f, extra); for (let k = 0; k <= sides; k++) { const a = (k / sides) * TAU, c = Math.cos(a), q = Math.sin(a); R.vertex(from(m, [x + c * r, y + q * r, z]), n, uv(c, q), f, extra); if (k) R.i.push(first, first + k, first + k + 1); } }
/** A sign from the sheet on a plate of blue enamel. */
function plate(P: Kit, m: Matrix4, id: string, x: number, y: number, z: number, thick = 0.008, colour = "#16386b", lit = 0) { const s = SPOTS[id], [w, h] = s.size, q = m.clone().multiply(move(x, y, z)), e = q.elements, n: V3 = [e[8], e[9], e[10]], first = P.chart.p.length / 3; P.hue.box(0, 0, thick / 2 - 0.001, w, h, thick - 0.002, q, { seed: 0.4, extra: [pack(colour), ENAMEL], bevel: 0.002 }); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) P.chart.vertex(from(q, [(a - 0.5) * (w - 0.002), (b - 0.5) * (h - 0.002), thick]), n, [(s.x + a * s.w) / SHEET.w, 1 - (s.y + (1 - b) * s.h) / SHEET.h], { seed: 0.4 }, [lit, 0]); P.chart.i.push(first, first + 1, first + 2, first, first + 2, first + 3); }
const disc = (P: Kit, m: Matrix4, id: string, x: number, y: number, r: number, colour: string, i: number) => { P.hue.lathe([[r + 0.004, 0], [r + 0.004, 0.02], [r - 0.002, 0.024]], 30, m.clone().multiply(move(x, y, 0)).multiply(new Matrix4().makeRotationX(PI / 2)), { seed: 0.4, extra: [pack(colour), ENAMEL] }); round(P.chart, m, x, y, 0.0235, r - 0.001, { seed: 0.4 }, [i < 0 ? 0 : 1, Math.max(0, i) + 0.5], id); };

/** Where the buttons are on the board: seven in a row, in the order of their age; the two ends of lines have none. */
export const BUTTONS: [stop: number, x: number, y: number][] = STOPS.map((_, i) => i).filter((i) => !STOPS[i].letter).map((i, k) => [i, -0.498 + (k % 7) * 0.166, -0.115 - Math.floor(k / 7) * 0.093]);
/** The map once more, small, on the board. */
export const SMALL_MAP = { x: -0.56, y: 0.012, sx: 1.12 / (7.66 * WIDE), sy: 0.165, e0: 0.98 };
const onBoard = (s: number, e: number): V2 => [SMALL_MAP.x + s * SMALL_MAP.sx, SMALL_MAP.y + (e - SMALL_MAP.e0) * SMALL_MAP.sy];

export function metro(P: Kit) {
  const walls = Array.from({ length: 8 }, (_, n) => wall(LETTERED, (n + 4) % 8)), cuts = Array.from({ length: 7 }, (_, n) => (n + 1) * WIDE), R = P.route;
  const at: Place = (s, e, z) => { const n = Math.min(7, Math.max(0, Math.floor(s / WIDE))); return { p: from(walls[n], [s - (n + 0.5) * WIDE, e, z]), n: walls[n].elements.slice(8, 11) as unknown as V3 }; };
  // The lines are drawn on the walls as they are, so the flat map is bent along the stairs first. Each begins with its own number of metres, for the trains.
  const begun = new Map<number, number>(), tall = ([s, e]: V2): V2 => [s, stairAt(s) + e], m2 = wall(LETTERED, BOARDED), face: Place = (x, y, z) => ({ p: from(m2, [x, BOARD.y + y, 0.052 + z]), n: m2.elements.slice(8, 11) as unknown as V3 });
  for (const r of RUNS) { const start = STOPS.findIndex((s) => Math.abs(sAt(s) - r.way[0][0]) < 1e-6 && Math.abs(s.e - r.way[0][1]) < 1e-6), d = begun.get(start) ?? start * 0.7, colour = pack(COLOURS[r.line]), last = r.to === STOPS.length - 1;
    const end = band(R, r.way.map(tall), 0.034, last ? 0.0065 : 0.0075, at, colour, r.to, d, 0.075, cuts); if (!last) begun.set(r.to, end); band(R, r.way.map(([s, e]) => onBoard(s, e)), 0.0066, 0.002, face, colour, r.to, d, 0.01, []); }
  for (const [i, s] of STOPS.entries()) { const w = walls[s.n], y = stairAt(sAt(s)) + s.e, big = s.name === "Unicode", r = big ? 0.17 : 0.086, [x2, y2] = onBoard(sAt(s), s.e); disc(P, w, `o:${s.name}`, s.x, y, r, COLOURS[s.line], i); plate(P, w, `p:${s.name}`, s.x, big ? y + r + 0.066 : y - r - 0.05, 0); if (s.letter) P.hue.box(s.x + 0.145, y, 0.006, 0.03, 0.11, 0.012, w, { seed: 0.4, extra: [pack(COLOURS[s.line]), ENAMEL], bevel: 0.002 });
    round(R, m2, x2, BOARD.y + y2, 0.0565, 0.0105, { seed: 0.4 }, [knob("#2b2b2b"), i + 0.5], undefined, 18); round(R, m2, x2, BOARD.y + y2, 0.0575, 0.0076, { seed: 0.4 }, [knob("#f4efe0"), i + 0.5], undefined, 18); }
  // The board: a cabinet of green iron, the map above and the buttons below.
  { const { w, h, y } = BOARD, iron: Finish = { seed: 0.4, extra: [IRON, 0.3], bevel: 0.006 }; P.hue.box(0, y, 0.024, w + 0.02, h + 0.02, 0.046, m2, iron); for (const s of [-1, 1]) { P.hue.box((s * (w + 0.05)) / 2, y, 0.034, 0.05, h + 0.1, 0.068, m2, iron); P.hue.box(0, y + (s * (h + 0.05)) / 2, 0.034, w, 0.05, 0.068, m2, iron); } plate(P, m2, "board", 0, y, 0.044, undefined, undefined, 2);
    for (const [i, x, v] of BUTTONS) { const q = m2.clone().multiply(move(x, y + v, 0.052)).multiply(new Matrix4().makeRotationX(PI / 2)); P.brass.lathe([[0.0175, 0], [0.0175, 0.005], [0.0155, 0.008], [0.0135, 0.0075]], 20, q, { seed: 0.3 }); R.lathe([[0.0135, 0.004], [0.0125, 0.011], [0.0085, 0.0135], [0, 0.0145]], 18, q, { seed: 0.4, extra: [knob("#e6dcbc"), i + 0.5] }); } }
  // The stations that are shut.
  { const m1 = wall(LETTERED, SHUT_AT); plate(P, m1, "closed", -0.44, 2.245, 0); for (const s of SHUT) { const open = s.name === "Maya"; disc(P, m1, `o:${s.name}`, s.x, s.y, 0.11, open ? "#2f8f57" : "#6d6f70", -1); plate(P, m1, `p:${s.name}`, s.x, s.y - 0.166, 0, 0.008, open ? "#16386b" : "#4b4e50"); } }
  // The name of the line over both doors; over the one from the ring, two iron stalks with a lamp in bloom. They grow out of the wall above the door, since it swings back to where they would stand.
  plate(P, wall(LETTERED, 0), "entrance", 0, 2.44, 0, 0.012, "#1f4f3e"); { const m = wall(LETTERED, 3), iron: Finish = { seed: 0.4, extra: [IRON, 0.3] }; plate(P, m, "entrance", 0, 2.66, 0.02, 0.012, "#1f4f3e");
    for (const s of [-1, 1]) { const q = (p: V3[]) => new CatmullRomCurve3(p.map(([x, y, z]) => new Vector3(x * s, y, z))).getPoints(p.length * 5).map((v): V3 => [v.x, v.y, v.z]); P.hue.lathe([[0.036, -0.004], [0.036, 0.006], [0.02, 0.014], [0, 0.016]], 16, m.clone().multiply(move(0.645 * s, 2.3, 0)).multiply(new Matrix4().makeRotationX(PI / 2)), iron); P.hue.tube(q([[0.645, 2.3, 0.005], [0.66, 2.36, 0.045], [0.65, 2.55, 0.05], [0.645, 2.75, 0.05], [0.6, 3.02, 0.085], [0.5, 3.13, 0.13], [0.405, 3.1, 0.165], [0.36, 3.02, 0.18]]), 0.016, 9, m, iron); P.hue.tube(q([[0.642, 2.6, 0.045], [0.56, 2.84, 0.05], [0.44, 2.86, 0.05], [0.36, 2.81, 0.05]]), 0.009, 7, m, iron); const f = m.clone().multiply(move(0.36 * s, 3.0, 0.18)); P.hue.lathe([[0.016, 0.05], [0.034, 0.02], [0.04, -0.006], [0.03, -0.004]].reverse() as V2[], 14, f, iron); P.globe.lathe([[0, -0.085], [0.02, -0.07], [0.033, -0.038], [0.03, 0], [0, 0.006]], 14, f, { seed: 0.3 }); } }
  // A cast-iron column holds the stairs.
  { const t = TURRETS[LETTERED], c = new Matrix4().makeTranslation(t.x, 0, t.z), { pole } = TURRET, rings: V2[] = [[pole * 1.5, 0], [pole * 1.5, 0.05], [pole * 1.15, 0.09], [pole, 0.13]]; for (let y = 0.9; y < DECK + 0.5; y += 1.16) rings.push([pole, y - 0.05], [pole * 1.13, y - 0.03], [pole * 1.13, y + 0.03], [pole, y + 0.05]); rings.push([pole, DECK + 0.86], [pole * 1.35, DECK + 0.95], [pole * 1.35, DECK + 1.02], [pole * 0.8, DECK + 1.08], [0, DECK + 1.14]); P.hue.lathe(rings, 26, c, { seed: 0.5, extra: [IRON, 0.34] }); }
}
/** A lamp of milk glass: on a rod from above, or on a bracket. */
export function opal(P: Kit, m: Matrix4, k: number, chain: number) { const r = 0.155 * k; if (chain > 0) P.hue.tube([[0, r, 0], [0, chain, 0]], 0.011, 7, m, { seed: 0.4, extra: [IRON, 0.3] }); P.globe.lathe(Array.from({ length: 13 }, (_, i): V2 => { const a = -PI / 2 + (i / 12) * PI; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r]; }), 22, m, { seed: 0.3 }); P.brass.lathe([[r * 0.52, r * 0.8], [r * 0.55, r * 0.95], [r * 0.3, r * 1.12], [0, r * 1.2]], 18, m, { seed: 0.3 }); }

/** What one can ask about: each station, each button, the shut ones. */
export const metroTold = (): Told[] => { const m2 = wall(LETTERED, BOARDED), m1 = wall(LETTERED, SHUT_AT); return [
  ...STOPS.map((s, i): Told => { const y = stairAt(sAt(s)) + s.e, r = s.name === "Unicode" ? 0.17 : 0.09; const big = r > 0.1; return { m: wall(LETTERED, (s.n + 4) % 8), lo: [s.x - Math.max(r, 0.13), y - r - (big ? 0 : 0.085), -0.02], hi: [s.x + Math.max(r, 0.13), y + r + (big ? 0.12 : 0), 0.03], says: `${s.name}, ${s.when}`, tells: s.tells, lights: i }; }),
  ...BUTTONS.map(([i, x, y]): Told => ({ m: m2, lo: [x - 0.08, BOARD.y + y - 0.04, 0.03], hi: [x + 0.08, BOARD.y + y + 0.035, 0.07], says: `The way to ${STOPS[i].name}`, tells: STOPS[i].tells, lights: i })),
  { m: m2, lo: [-0.6, BOARD.y, 0.02], hi: [0.6, BOARD.y + 0.5, 0.06], says: "The map of the Alphabet line", tells: "Press a button, and the lamps show how the alphabet travelled there. Everything in red, purple, blue, orange and pink comes from the same ox. The map goes on up the stairs, and the lights with it." },
  ...SHUT.map((s): Told => ({ m: m1, lo: [s.x - 0.18, s.y - 0.21, -0.02], hi: [s.x + 0.18, s.y + 0.11, 0.03], says: `${s.name}, ${s.when}`, tells: s.tells }))]; };

// ---- Its surfaces ----

const f = (v: number) => v.toFixed(5), TW = WIDE / 10, TH = WIDE / 20;
/** White tiles with a bevelled edge, in a bond. Green ones go up beside the steps and round the floor, and blue ones on top of them. */
export const METRO = /* glsl */ `${ALONG(LETTERED)}
    const vec2 T = vec2(${f(TW)},${f(TH)}); vec2 q = vec2(across+${f(WIDE / 2)}, vP.y); float d = length(c_), sc = s, turns = 10.;
    if(over){ float L = d < .9 ? d*1.014 : d < 1.6 ? .9126+(d-.9)*1.189 : 1.745+(d-1.6)*1.72, k = floor(L/T.y); turns = max(4.,floor(6.2831853*(k+.5)*T.y*.93/T.x)); q = vec2(fract(atan(c_.y,c_.x)/6.2831853)*turns*T.x, L); }
    float row = floor(q.y/T.y), col = floor(q.x/T.x+.5*mod(row,2.)); vec2 u = vec2(q.x/T.x+.5*mod(row,2.)-col-.5, q.y/T.y-row-.5)*T, m = T*.5-abs(u); float px = max(fwidth(q.y),fwidth(vP.x)+fwidth(vP.z))*.7; col = mod(col,turns); float h = hash(vec2(col+side*17.,row));
    float e = (row+.5)*T.y-(stair-u.x*${f(RISE / WIDE)}); bool green = !over && ((e > -.02 && e < .17) || (row < 3. && e < -.02)), blue = !over && ((e >= .17 && e < .17+T.y) || row == 90. || row == 92. || (row == 3. && e < -.1)); if(row == 91. && !over) green = true;
    vec3 c = vec3(.72,.71,.665)*(.93+.11*h); if(green) c = vec3(.018,.095,.065)*(.8+.45*h); if(blue) c = vec3(.016,.055,.2)*(.8+.45*h);
    float far_2 = smoothstep(.2,.6,px/T.y), joint = smoothstep(.0008+px,.0004,min(m.x,m.y)); vec2 tilt = vec2(m.x < .011 && m.x < m.y ? sign(u.x) : 0., m.y < .011 && m.y <= m.x ? sign(u.y) : 0.)*smoothstep(-.001,.0015,.011-min(m.x,m.y));
    vec4 t = texture(uTex, q*.7+h*3.); albedo = mix(c*(.96+.08*t.z), vec3(.3,.285,.25), mix(joint,.07,far_2)); rough = mix(.085+.05*t.w, .7, joint*(1.-far_2)); rough = mix(rough, .3, far_2); n = bumped(n, q, (-tilt*.36+(t.xy*2.-1.)*.025)*(1.-far_2)); ao = vD.x;`;
/** A line of enamel. Small lights glide along it, like trains; and when somebody asks for a way, it lights up as far as the light has come. vU: metres, across. vX: the colour, and the number of the station that it leads to with the part of the way to it. A button, whose colour is less than nothing, lights up as a whole. */
export const ROUTE = /* glsl */ ` bool knob = vD.z < 0.; int k = int(vX.y); float u = knob ? .9 : (vX.y-float(k)-.01)/.97, edge = smoothstep(.75,1.,abs(vU.y)); vec3 c = hue(knob ? -1.-vX.x : vX.x); albedo = c*(knob ? 1. : 1.-.25*edge); rough = .16; ao = vD.x;
    float w = uWay[k], on = uWayOn*smoothstep(0.,.03,w*1.04-u); glow = on*(knob ? vec3(1.7,1.4,.9) : c*2.6+vec3(.2,.16,.1)); if(!knob && w > 0. && w < 1.) glow += uWayOn*vec3(3.2,2.7,1.8)*smoothstep(.06,.0,abs(w-u));
    if(!knob){ float at = mod(vU.x-uTime*.2, 2.9); glow += vec3(1.5,1.3,.95)*smoothstep(.05,.03,abs(at-.06))*smoothstep(.8,.5,abs(vU.y))*(1.-on); }`;
/** A sign of enamel. vX: whether it is the face of a station, and of which. */
export const CHART = /* glsl */ ` vec4 t = texture(uTex, vP.xy*1.3+vP.z); albedo = texture(uChart, vU).rgb*(.95+.08*t.z); rough = .15+.08*t.w; ao = vD.x; if(vX.x > 1.5) glow = albedo*vec3(1.,.84,.6)*.35*LAMPS_ON; else if(vX.x > .5){ float on = uWayOn*smoothstep(.93,1.,uWay[int(vX.y)]); glow = albedo*on*vec3(1.5,1.25,.85); }`;
export const METRO_NEEDS: Record<string, string> = { route: `${HUE} uniform float uWay[${STOPS.length}]; uniform float uWayOn;`, chart: `uniform sampler2D uChart; uniform float uWay[${STOPS.length}]; uniform float uWayOn;` };
