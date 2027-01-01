// The first letter of many scripts, each drawn here in a few strokes on a square of 100 by 100, so that no font is needed: most of them
// are the head of the same ox. For the Alphabet line (metro.ts).

import { stroke, TAU, type Pen } from "./keeppaint.ts";

type Draw = (k: Pen, ink: string) => void;
/** Strokes of one breadth. */
const pen = (d: string, w = 9.5, cap: CanvasLineCap = "butt"): Draw => (k, ink) => { k.strokeStyle = ink; k.lineWidth = w; k.lineCap = cap; k.lineJoin = cap === "round" ? "round" : "miter"; k.stroke(new Path2D(d)); };
const fill = (d: string): Draw => (k, ink) => { k.fillStyle = ink; k.fill(new Path2D(d)); };
const all = (...of: Draw[]): Draw => (k, ink) => { for (const d of of) d(k, ink); };
const dots = (r: number, ...at: number[]): Draw => (k, ink) => { k.fillStyle = ink; for (let i = 0; i < at.length; i += 2) { k.beginPath(); k.arc(at[i], at[i + 1], r, 0, TAU); k.fill(); } };
const hollow = (r: number, ...at: number[]): Draw => (k, ink) => { k.strokeStyle = ink; k.lineWidth = 1.6; for (let i = 0; i < at.length; i += 2) { k.beginPath(); k.arc(at[i], at[i + 1], r, 0, TAU); k.stroke(); } };

export const LETTERS: Record<string, Draw> = {
  // An ox's head on its side: the horns to the left, the muzzle to the right.
  Cuneiform: all(...["M6 24L9 31L9 46C26 40 44 37 62 37L62 34C44 34 26 31 6 24Z", "M6 66L9 73L9 86C26 80 44 77 62 77L62 73C44 73 26 71 6 66Z", "M52 20L64 9L96 54L95 56L64 96L54 88C66 76 80 66 90 55C80 44 66 34 52 20Z", "M55 24L66 26L62 78L59 78Z"].map(fill)),
  // The same from Egypt: the face from the side, the horns from the front.
  Hieroglyphs: all(fill("M14 12C32 12 30 42 36 46C44 51 56 51 64 46C70 42 68 12 86 12C76 16 75 34 69 46C62 56 38 56 31 46C25 34 24 16 14 12Z"), pen("M36 50C30 62 20 72 17 84L27 93C34 92 42 87 50 90L60 95L78 94C83 82 82 64 74 56", 4.6, "round"), pen("M64 60C72 50 80 46 83 50C84 56 74 60 69 66M64 51L74 48", 4.4, "round"), fill("M37 62L43 65.5L38 69Z")),
  "Ox's head": all(pen("M28 40H72L54 86H46Z", 7, "round"), pen("M28 40C14 36 10 22 18 10M72 40C86 36 90 22 82 10", 7, "round"), dots(4, 41, 54, 59, 54)),
  Chinese: all(pen("M20 12C20 34 30 46 50 46C70 46 80 34 80 12M50 46V92", 8.5, "round"), pen("M30 56C36 64 44 66 50 66C56 66 64 64 70 56", 7.5, "round")),
  Phoenician: pen("M84 22L15 49L84 76M48 12V90", 10),
  Aramaic: pen("M28 18L74 86M76 18C73 38 64 47 48 51C35 54 29 61 25 74", 10),
  "South Arabian": pen("M35 8V29H53V49M28 92V49H72V92", 10),
  Greek: pen("M20 90L52 10L78 90M32 62L72 52", 10, "round"),
  Latin: fill("M4 90V86C11 85 13 83 17 74L44 10H53L81 76C84 83 87 85 95 86V90H62V86C70 85 71 83 68 76L62 61H30L25 74C22 82 23 85 32 86V90ZM32 56H60L46 23Z"),
  Hebrew: pen("M26 16L78 90M74 16V34C74 46 66 54 56 58M28 90V66C28 54 34 46 44 41", 10.5),
  Brahmi: pen("M28 10V30C28 44 38 50 50 50H74M28 90V70C28 56 38 50 50 50M74 10V90", 10),
  Runes: pen("M36 6V94M36 12L68 28M36 38L68 54", 9.5),
  Ethiopic: pen("M36 8V28H54L40 52C32 66 30 76 29 92M42 48H62C70 60 75 74 77 92", 10),
  Armenian: pen("M20 10V58C20 92 68 92 68 58V10M68 60C82 58 88 66 88 86", 10),
  Arabic: fill("M43 10L55 7C56 34 56 62 52 90C50 94 47 93 46 88C47 62 46 36 43 10Z"),
  Khmer: all(...[0, 46].map((x) => all(fill(`M${4 + x} 30L${17 + x} 18L${23 + x} 19L${33 + x} 25L${27 + x} 31C${22 + x} 27 ${15 + x} 27 ${13 + x} 30C${20 + x} 29 ${25 + x} 33 ${25 + x} 39V84C${25 + x} 88 ${22 + x} 89 ${18 + x} 89C${8 + x} 89 ${4 + x} 82 ${4 + x} 74C${4 + x} 66 ${15 + x} 64 ${15 + x} 72C${15 + x} 76 ${9 + x} 75 ${10 + x} 79C${11 + x} 83 ${16 + x} 84 ${16 + x} 81V41C${16 + x} 35 ${9 + x} 37 ${6 + x} 36Z`))), pen("M22 53H64", 6)),
  Tibetan: all(fill("M10 14H34L30 24H22C16 36 14 46 17 54C22 62 30 56 36 46C42 36 46 30 50 24H38L42 14H68L64 24H58L54 30C66 34 72 50 62 64C52 76 34 80 20 74C4 66 4 42 14 24H6ZM50 38C44 50 36 62 26 66C38 70 50 66 56 56C60 48 56 40 50 38Z"), fill("M74 14H94L90 24V92C86 78 80 66 66 58C74 54 80 46 80 34C80 29 77 26 74 24Z")),
  Kana: pen("M18 29C38 31 60 29 82 23M43 9C39 38 40 62 50 86M70 38C64 62 44 82 27 79C10 73 20 50 52 45C88 42 92 76 60 89", 8, "round"),
  Cyrillic: pen("M30 10L80 90M62 60C44 46 22 54 20 72C20 88 46 88 56 56L44 30", 9.5, "round"),
  Mongolian: fill("M12 40C20 32 24 22 32 22C40 22 42 32 42 40H58V46C58 58 62 68 68 76C72 50 84 30 88 20C90 14 88 8 90 2L104 26C88 46 80 64 76 96C62 88 52 74 50 54H44C44 66 44 76 41 86L36 84C32 72 32 60 33 48C34 40 32 34 26 36C22 38 18 42 16 44Z"),
  Devanagari: all(pen("M22 24C32 12 56 14 54 32C53 42 44 46 34 46C50 46 60 54 58 68C54 88 28 86 18 66C14 59 12 53 10 46M58 62C66 60 72 52 78 50", 8.5, "round"), pen("M80 14V92M68 18H96", 9)),
  Hangul: all(pen("M32 20C48 20 52 34 52 50C52 66 48 80 32 80C16 80 12 66 12 50C12 34 16 20 32 20Z", 9), pen("M74 6V96M74 48H94", 9.5)),
  Cherokee: fill("M16 12H52C80 12 90 30 90 50C90 70 80 88 52 88H16V83H25V17H16ZM38 18V82H50C68 82 75 68 75 50C75 32 68 18 50 18Z"),
  Braille: all(dots(11, 32, 20), hollow(7.5, 68, 20, 32, 50, 68, 50, 32, 80, 68, 80)),
  Vai: all((k, ink) => { k.strokeStyle = ink; k.lineWidth = 9; k.beginPath(); k.arc(50, 27, 19, 0, TAU); k.stroke(); }, pen("M50 46V94", 9.5), dots(6, 28, 60, 28, 82, 72, 60, 72, 82)),
  "N'Ko": pen("M50 10V90", 10),
  Adlam: pen("M26 10V58C26 98 76 94 76 58C76 50 74 44 70 38M42 40C58 43 72 40 82 32", 10),
  // Three that nobody can read, and one that people can read again.
  Indus: all(pen("M50 8C78 26 78 58 50 78C22 58 22 26 50 8ZM50 78L34 95M50 78L66 95", 6.5, "round"), pen("M28 40L10 30M72 40L90 30", 6, "round"), pen("M36 46H64", 5)),
  "Linear A": pen("M50 6V94M50 50L16 24V76L50 50L84 24V76Z", 7, "round"),
  Rongorongo: all(pen("M46 10C34 10 32 26 44 28L58 24L46 18M46 28C38 40 36 52 42 66L36 92M42 66L58 90M30 92H42M54 91H66", 6, "round"), pen("M40 38C26 40 18 52 14 70M44 38C60 42 74 36 86 20M50 40C64 50 76 50 88 42", 6, "round"), dots(3, 43, 18)),
  Maya: all(pen("M22 8H78C92 8 94 20 94 50C94 80 92 92 78 92H22C8 92 6 80 6 50C6 20 8 8 22 8Z", 6), fill("M50 47C40 38 38 22 50 18C62 22 60 38 50 47ZM50 53C40 62 38 78 50 82C62 78 60 62 50 53ZM47 50C38 40 22 38 18 50C22 62 38 60 47 50ZM53 50C62 40 78 38 82 50C78 62 62 60 53 50Z"), dots(4, 50, 50)),
};
/** The ox at the end of all lines, which has a number of its own: U+1F402. */
export const ox = (k: Pen) => {
  const line = "#4a2a18"; k.lineJoin = k.lineCap = "round"; const body = new Path2D("M8 34C6 28 14 24 20 24L26 18C30 17 36 20 42 22C58 20 74 18 86 24C96 30 95 50 94 72V82H84V66C80 60 74 62 66 62L54 63V82H43V60C36 56 32 50 30 44C24 50 12 48 8 40Z"); k.fillStyle = "#8e5a32"; k.strokeStyle = line; k.lineWidth = 3; k.fill(body); k.stroke(body);
  k.fillStyle = "#6b4022"; k.fill(new Path2D("M62 62H74V80H64Z")); k.fillStyle = "#d9b48e"; k.fill(new Path2D("M8 34C6 42 14 48 22 45C24 40 18 32 8 34Z")); k.fillStyle = "#f2dfae"; for (const d of ["M22 25C14 22 12 12 17 6C18 14 24 17 30 18Z", "M34 20C38 14 38 8 34 4C44 8 46 18 41 24Z"]) { k.fill(new Path2D(d)); k.lineWidth = 2; k.stroke(new Path2D(d)); } k.fillStyle = "#2a1810"; k.beginPath(); k.arc(25, 32, 2, 0, TAU); k.fill(); k.strokeStyle = line; k.lineWidth = 2.6; stroke(k, [94, 40, 97, 56, 96, 66]); k.fillStyle = "#4a2a18"; k.fillRect(43, 79, 11, 4); k.fillRect(84, 79, 10, 4);
};
