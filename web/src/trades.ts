// The six windows of the lobby: a scribe, a papermaker, a printer, a weaver at a loom that reads punched cards, a programmer of 1946,
// and the spider that gathers pages from the web. They are drawn like medieval glass, each in a niche of gold on a blue ground, with the
// name of the trade below. Used by stained.ts.

import { dice } from "./build.ts";
import { glazier } from "./glasswork.ts";

type C = CanvasRenderingContext2D;
/** From the villa's end of the lobby to that of the Sorting Hall, from the oldest to the newest. */
export const TRADES = ["scribe", "papermaker", "printer", "weaver", "programmer", "spider"] as const; export type Trade = (typeof TRADES)[number];
const BLUE = ["#2f5fc0", "#3a6fd0", "#2850a8", "#4a80dc", "#244894"], RUBY = "#c21e30", WINE = "#8f1830", GOLD = "#f2bb3e", HONEY = "#dc9430", LEAF = "#3a9a58", MOSS = "#2a7448", PALE = "#f6ecd2", SKIN = "#f3cfa4", WOOD = "#a8692f", BARK = "#7c4820", PLUM = "#8a4596", STEEL = "#8fa3b4", SLATE = "#4c5d70", HAIR = "#6a3a1a";
/** What each of them tells whoever asks. */
export const TOLD: Record<Trade, string> = {
  scribe: "Until about 1450 every book in Europe was written by hand, letter by letter.",
  papermaker: "Paper came from China by way of Baghdad and Spain. In Europe it was made of old rags: a mould was dipped into the pulp, and the sheets were hung up to dry.",
  printer: "With a press like this one, two printers made in a day what had taken a scribe months.",
  weaver: "From 1804 on, Jacquard's loom read its pattern from punched cards. Computers later took over the idea: some of their cards stand in the niches of this hall.",
  programmer: "In 1946 the programs of ENIAC were set up with cables and switches. Six women worked out how.",
  spider: "Programs that gather pages from the web are called spiders, or crawlers. One of them brought home every page in this library.",
};
/** What stands in the niche: everything between 18 and 82 across, with its feet at FLOOR. */
const FLOOR = 131;

/** `h`: how high the window is, when it is a hundred wide. */
export function trade(which: Trade, glass: C, lead: C, h: number) {
  const r = dice(900 + TRADES.indexOf(which) * 7), { both, P, disc, fill, came, strip, at } = glazier(glass, lead), pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const box = (x: number, y: number, w: number, d: number, colour: string, width?: number) => fill(P(`M${x} ${y}h${w}v${d}h${-w}Z`), colour, width), line = (d: string, width = 0.5) => came(P(d), width);
  // Ruby behind the niche, in rays, and in the niche a ground of blue lozenges.
  glass.fillStyle = RUBY; glass.fillRect(0, 0, 100, h); lead.fillStyle = "#fff"; lead.fillRect(0, 0, 100, h);
  for (let k = 0; k < 30; k++) { const a = Math.PI + (k / 30) * Math.PI, b = Math.PI + ((k + 1) / 30) * Math.PI, q = (g: number, R: number) => `${50 + Math.cos(g) * R} ${62 + Math.sin(g) * R}`; for (const [R0, R1, c] of [[0, 48, 0], [48, 74, 1]]) fill(P(`M${q(a, R0)}L${q(a, R1)}L${q(b, R1)}L${q(b, R0)}Z`), (k + c) % 2 ? "#cf2a3a" : WINE, 0.45); } for (let y = 62; y < h; y += 9) for (const x of [0, 82]) box(x, y, 18, 9, Math.round(y / 9) % 2 ? "#cf2a3a" : WINE, 0.45);
  const niche = P(`M18 ${FLOOR + 4}V60C18 45 26 34 36.5 32.5C37.5 23 43.5 15.5 50 12C56.5 15.5 62.5 23 63.5 32.5C74 34 82 45 82 60V${FLOOR + 4}Z`); both((c) => { c.save(); c.clip(niche); });
  for (let j = 0; j < 30; j++) for (let i = -1; i < 9; i++) { const x = 16 + (i + (j % 2) / 2) * 8.6, y = 10 + j * 4.7; fill(P(`M${x} ${y - 4.7}l4.3 4.7l-4.3 4.7l-4.3 -4.7Z`), pick(BLUE), 0.42); if (j % 4 === 0 && i % 2 === 0) fill(disc(x, y, 1), which === "spider" ? PALE : GOLD, 0.35); }
  for (let x = 16; x < 84; x += 8) box(x, FLOOR, 8, 5, Math.round(x / 8) % 2 ? LEAF : MOSS, 0.5);
  /** A head that looks to the right. `hair`: what lies round it. */
  const head = (x: number, y: number, hair: () => void, s = 1) => at(x, y, 0, s, () => { fill(P("M-3 6V11H3.6V5Z"), SKIN, 0.6); fill(P("M-4 -7C2 -9 6 -6 6.2 -2L8 1.4L6.2 2.4L6 6C4 8.2 -1 8 -4 5Z"), SKIN, 0.7); hair(); both((c) => { c.fillStyle = "#1a1410"; }); lead.fillStyle = "#000"; lead.fill(disc(3.6, -1.6, 0.75)); line("M1.8 -3.8q2 -1 4 -0.2M4 4.3h2", 0.42); });
  const hand = (x: number, y: number) => fill(disc(x, y, 1.9), SKIN, 0.55);

  if (which === "scribe") {
    box(22, 112, 24, FLOOR - 112, WOOD); for (const x of [25, 32.5, 40]) fill(P(`M${x} ${FLOOR}v-9a2.2 2.2 0 0 1 4.4 0v9Z`), BARK, 0.5);
    // Books on a shelf, and under it a horn for the ink.
    let x = 57; for (const [w, d, c] of [[3.4, 13, GOLD], [3, 11, RUBY], [4, 14, LEAF], [2.8, 10, PALE], [3.6, 12.4, PLUM], [3.2, 13.5, HONEY]] as const) { box(x, 62 - d, w, d, c, 0.55); line(`M${x} ${62 - d * 0.7}h${w}`, 0.35); x += w; } box(54, 62, 25, 2.6, WOOD, 0.6);
    fill(P(`M35 75C27 83 23.5 99 24.5 113L26 ${FLOOR}H61L59.5 113C58.5 107 53 105 47.5 105L50 90C50.5 81 46 74 40 73.5Z`), RUBY); line("M31 84C29 98 31 112 34 131M44 106C41 114 42 124 44 131M52 107C51 116 52 124 53 131", 0.55); fill(P("M35 75C38 79 44 79 46.5 76.5L44 72.5H37Z"), WINE, 0.6);
    fill(P("M66.5 96H70.5L71.5 128H78V131H59V128H65.5Z"), BARK, 0.7); fill(P("M55 101L79 84.5L81 87.5L57 104.5Z"), WOOD, 0.8); fill(P("M56 98L76 84.3L73 79.6L53 93.3Z"), PALE, 0.7); line("M57 94.4l14 -9.6M58.6 96l14 -9.6M55.4 92.8l14 -9.6", 0.32);
    fill(P("M36.5 79C36 91 42 99 52 98.5L62.5 93L60.8 88.6L52 92C48.5 92.5 47 88 46.8 82C45 77 38 75.5 36.5 79Z"), "#d9384a", 0.8); hand(63.6, 90); strip(P("M64 90.4L68.4 79"), PALE, 0.5, 1); fill(P("M67.4 81.5C66.4 75 69 68.5 74 64.5C75.4 71 73.4 77.5 68.6 81.8Z"), PALE, 0.55); line("M68 81.4L73.4 66", 0.35);
    head(42, 63.5, () => { fill(P("M6.2 -4C5 -9.6 -4 -10.6 -6.4 -4.4C-7.8 0.6 -6.6 5 -3.4 6C-3.6 1 -2.6 -2.4 1 -3.4Z"), HAIR, 0.6); fill(P("M-3.6 -7.8C-1 -10 3 -9.6 4.4 -7.2C2 -6.4 -1.6 -6.4 -3.6 -7.8Z"), SKIN, 0.45); });
  } else if (which === "papermaker") {
    // Sheets dry on a line.
    strip(P("M17 46Q50 51 83 44"), HONEY, 0.8, 1.6); for (const [x, y] of [[48, 48.4], [59.5, 48], [71, 46.9]]) { fill(P(`M${x} ${y}h9.6l0.5 16.5q-5 1.6 -10.2 0Z`), PALE, 0.6); line(`M${x + 3.2} ${y + 1}v14.6M${x + 6.5} ${y + 1}v14.6`, 0.28); box(x + 1.2, y - 1.4, 1.5, 2.8, WOOD, 0.4); box(x + 7, y - 1.4, 1.5, 2.8, WOOD, 0.4); }
    fill(P(`M31 74C25 82 23 98 24.5 110L22.5 ${FLOOR - 3}H30.5L34 112L37 ${FLOOR - 3}H44.5L44 106L47 90C48 80 43.5 73 37.5 72Z`), LEAF); line("M31 84C29.5 94 31 104 34 112M25 106C31 109 38 109 44 106", 0.55); fill(P(`M22.5 ${FLOOR - 3}h8v3h-9.6Z`), BARK, 0.5); fill(P(`M37 ${FLOOR - 3}h7.5l2.4 3h-10Z`), BARK, 0.5); fill(P("M26 96L45 97L44.6 101L25 100Z"), HONEY, 0.6);
    // The vat, the mould that he lifts out of it, and the water that runs off.
    fill(P(`M43 106H83L80 ${FLOOR}H46Z`), WOOD); for (let i = 1; i < 7; i++) line(`M${43 + i * 5.7} 106L${46 + i * 4.86} ${FLOOR}`, 0.45); for (const y of [111.5, 124]) fill(P(`M${43 + (y - 106) * 0.12} ${y}H${83 - (y - 106) * 0.12}v2.4H${43.3 + (y - 106) * 0.12}Z`), GOLD, 0.5); { const e = new Path2D(); e.ellipse(63, 106, 20, 3.6, 0, 0, 7); fill(e, "#a8d8ea", 0.8); line("M50 106q4 -1.6 8 0t8 0t8 0", 0.35); }
    fill(P("M51 88L76.5 80L81.5 91L56 99.5Z"), GOLD, 0.8); fill(P("M54 89.2L75.3 82.5L78.6 89.8L57.3 97Z"), PALE, 0.5); for (let i = 1; i < 7; i++) line(`M${54 + i * 3.04} ${89.2 - i * 0.96}l3.3 7.6`, 0.26); line("M55.6 92.9l21.4 -6.8", 0.26); for (const [x, y] of [[60, 100], [66, 98.4], [72, 96.6], [77, 95.6], [63.5, 102]]) fill(P(`M${x} ${y}q1.5 2.6 0 3.4q-1.5 -0.8 0 -3.4Z`), "#cfeaf4", 0.35);
    fill(P("M34.5 78C35 87 42 93.5 52 95L54 91.2C47.4 89 44.4 85 43.6 79.6C42 75 35.5 74 34.5 78Z"), "#54b06e", 0.8); hand(54.4, 93); fill(P("M43 80C50 81 62 80 71 78.6L71.6 82C62 84.4 50 85 44 84Z"), "#54b06e", 0.7); hand(72.6, 80.6);
    head(38.5, 62, () => { fill(P("M6.6 -4.4C6 -10.6 -4 -11.6 -6.6 -5.4C-8 -0.6 -7 3.4 -4 4.4C-4.4 0 -3 -2.4 0 -3.4C2.6 -4 5 -3.6 6.6 -4.4Z"), PALE, 0.6); fill(P("M6.8 -4.2C3 -3 -2 -3.6 -6.2 0.4L-6.8 -2.6C-3 -6.4 3 -6.6 6.6 -6.6Z"), HONEY, 0.5); });
  } else if (which === "printer") {
    // The press: two posts, the beams, the screw, and the plate that it pushes down.
    for (const x of [48.5, 75]) { box(x, 36, 5, FLOOR - 36, WOOD); line(`M${x + 2.5} 40V${FLOOR - 4}`, 0.35); } box(45, 33.5, 40, 5.5, BARK); box(48.5, 56, 31.5, 7.5, WOOD); box(45, FLOOR - 4, 40, 4, BARK); fill(P("M62.4 63.5H68.6V84H62.4Z"), GOLD, 0.7); for (let y = 65; y < 76; y += 2) line(`M62.4 ${y + 1.2}L68.6 ${y - 0.4}`, 0.42); fill(disc(65.5, 79, 4.4), HONEY, 0.7); fill(disc(65.5, 79, 1.7), STEEL, 0.5);
    fill(P("M56 85H75V90.5H56Z"), SLATE, 0.8); fill(P("M53.6 94.4L77 94.4L78.4 98.4H52.2Z"), PALE, 0.6); line("M57 95.7h6.4M57 97h6.4M66.6 95.7h7.4M66.6 97h7.4", 0.3); box(46.5, 98.4, 37.5, 5.2, STEEL, 0.8); box(56, 103.6, 4, FLOOR - 107.6, BARK, 0.6); box(71, 103.6, 4, FLOOR - 107.6, BARK, 0.6);
    for (let k = 0; k < 4; k++) fill(P(`M61 ${123 - k * 3.2}l9 -1.2l0.4 3l-9 1.2Z`), k % 2 ? PALE : "#e8dcb8", 0.45);
    // He pulls the bar with both arms, and leans back.
    fill(P(`M26 104L21 ${FLOOR - 3}H28L34.5 110L39 ${FLOOR - 3}H46L42.5 104Z`), RUBY); for (const x of [20, 38.5]) fill(P(`M${x} ${FLOOR - 3}h8l2 3h-11Z`), BARK, 0.5); fill(P("M26.5 75C21 84 22 96 24.5 106H43.5C45 96 44.6 85 40.5 76.5C37.5 72 30 71.5 26.5 75Z"), HONEY); fill(P("M32 82L42.8 82C44.6 92 44 104 43 114L29.5 113C31 104 32 94 32 82Z"), PALE, 0.7); line("M36 84L35 112M40 84L39.5 112", 0.35);
    strip(P("M62 79.4L42 83.6"), STEEL, 1.2, 2.1); fill(P("M30 77C32 83 37 86.6 45 86L46 82C41 82 38.6 80 37 76.4C34.6 73.6 29 73.4 30 77Z"), GOLD, 0.8); hand(46.4, 83.4); hand(50.8, 82); head(33.5, 64, () => { fill(P("M-3.4 6C-7 4 -7.6 -2 -5.6 -5L-1.4 -3.4C-3 0 -2.4 3.4 -3.4 6Z"), HAIR, 0.5); fill(P("M-7.4 -4C-7.6 -11.4 4 -13 7.4 -5.4C3 -4 -2.6 -2.8 -7.4 -4Z"), PLUM, 0.6); });
    strip(P("M18 47H46"), HONEY, 0.7, 1.4); for (const x of [22, 34]) { box(x, 47.6, 8.6, 6.6, PALE, 0.5); line(`M${x + 1.6} 49.6h5.4M${x + 1.6} 51h5.4M${x + 1.6} 52.4h3.6`, 0.3); }
  } else if (which === "weaver") {
    // The loom. A chain of cards runs over its top: where a card has a hole, a thread is lifted.
    for (const x of [46.5, 75]) box(x, 38, 4, FLOOR - 38, WOOD); box(44, 36, 37, 4.6, BARK); box(50, 26.5, 18, 9.5, HONEY); for (let i = 0; i < 6; i++) fill(disc(53 + i * 2.5, 31.2, 0.8), BARK, 0.25); for (let i = 0; i < 10; i++) { const x = 51 + i * 1.42; fill(P(`M${52.4 + i * 1.15} 40.6L${x} 92h1.42L${53.55 + i * 1.15} 40.6Z`), i % 2 ? PALE : "#d8e4ea", 0.3); } box(50.4, 74, 15.4, 2.4, GOLD, 0.5); box(50.4, 80, 15.4, 2.4, GOLD, 0.5);
    for (let k = 0; k < 13; k++) { const t = k / 12, x = 68 + 2.6 * Math.sin(t * 2.2), y = 29 + t * 62; at(x, y, 0.1 - t * 0.16, 1, () => { box(-4.7, -2.1, 9.4, 4.2, k % 2 ? "#f3e2b0" : PALE, 0.42); for (let i = 0; i < 5; i++) if (r() < 0.62) { lead.fillStyle = "#000"; lead.fill(disc(-3.2 + i * 1.6, r() < 0.5 ? -0.7 : 0.7, 0.42)); } }); }
    fill(P("M44 99L77 95.6V99.4L44 104Z"), PALE, 0.7); for (let i = 1; i < 4; i++) line(`M44 ${99 + i * 1.2}L77 ${95.6 + i * 0.95}`, 0.25); box(51, 86, 4, 16, BARK, 0.6); fill(disc(77, 99, 4), WOOD, 0.7);
    // What she wove hangs down in front: roses on gold.
    fill(P("M44 98.6H68V106.6H44Z"), BARK, 0.7); box(48, 105.6, 20, 23, GOLD, 0.8); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const x = 51.4 + i * 6.6, y = 108.9 + j * 5.5; for (let q = 0; q < 4; q++) fill(disc(x + Math.cos(q * 1.57 + 0.78) * 1.2, y + Math.sin(q * 1.57 + 0.78) * 1.2, 1.05), (i + j) % 2 ? RUBY : "#2850a8", 0.25); }
    box(19.5, 113, 17, 3, WOOD, 0.6); box(21, 116, 3, FLOOR - 116, BARK, 0.5); box(32, 116, 3, FLOOR - 116, BARK, 0.5); fill(P(`M29.5 75.5C24 82 21.5 98 22.5 113H36L36.5 ${FLOOR}H47.4L46 113C45 106.6 41 104.6 37.5 104.5C41 96 43 84 39 76.4C36.5 73 32 73 29.5 75.5Z`), PLUM); line("M28 84C26.5 94 28 104 31 112M38 106C40 114 40.6 122 41 131", 0.5); fill(P("M29 77L39.6 77L37.4 88L33 92Z"), PALE, 0.55); line("M34.4 78V90", 0.35);
    fill(P("M30.6 79.5C31 89 37 96 46 96.6L51.4 94L50 90.2L45.4 91.8C41.4 91 39.8 86 39 81C37.4 76.4 31.4 75.6 30.6 79.5Z"), "#a862b4", 0.8); hand(52.6, 91.6); head(34.8, 64.6, () => { fill(P("M6.4 -4.6C6 -11.4 -5 -12 -7.4 -5C-9 1 -8 6 -4.6 8.4C-4.6 3 -4 -1.4 0.4 -3.2Z"), PALE, 0.6); line("M-6.6 -4C-3 -5 2 -6 6 -5.4", 0.4); });
  } else if (which === "programmer") {
    // Panels full of dials and sockets. To give the machine a new task one joined them anew, with cables.
    for (let i = 0; i < 3; i++) { const x = 46 + i * 12; box(x, 40, 12, 87, i % 2 ? "#5d7186" : SLATE, 0.9); for (let q = 0; q < 10; q++) fill(disc(x + 2 + (q % 5) * 2, 44 + Math.floor(q / 5) * 2.4, 0.78), (q * 3 + i) % 4 ? "#ffb347" : "#fff0c0", 0.25); for (let j = 0; j < 4; j++) for (const e of [0, 1]) { const X = x + 3.3 + e * 5.4, Y = 54.4 + j * 6.4; fill(disc(X, Y, 2), PALE, 0.5); line(`M${X} ${Y}l${Math.cos(j * 2 + e + i) * 1.6} ${Math.sin(j * 2 + e + i) * 1.6}`, 0.5); } for (let j = 0; j < 5; j++) for (let e = 0; e < 4; e++) { lead.fillStyle = "#000"; lead.fill(disc(x + 2.4 + e * 2.4, 83 + j * 4.6, 0.72)); } } box(44, 127, 40, 4, BARK, 0.7);
    for (const [d, c] of [["M50.8 87.6C52 108 60 110 62.8 92.2", "#e8384a"], ["M53.2 83C56 104 70 106 72.4 83", GOLD], ["M60.4 96.8C62 118 75 116 77.2 92.2", LEAF], ["M65.2 87.6C67 100 74 102 74.8 87.6", "#f07a30"], ["M48.4 101.4C50 122 66 124 70 101.4", "#6aa4ec"]] as const) { strip(P(d), c, 1.15, 2); } for (const [x, y] of [[62.8, 92.2], [53.2, 83], [72.4, 83], [60.4, 96.8], [77.2, 92.2], [65.2, 87.6], [74.8, 87.6], [70, 101.4]]) fill(disc(x, y, 1.15), PALE, 0.45);
    for (const x of [29.6, 37]) { fill(P(`M${x} 114L${x + 0.8} ${FLOOR - 3}H${x + 4.4}L${x + 5} 114Z`), SKIN, 0.6); fill(P(`M${x - 0.2} ${FLOOR - 3.4}H${x + 4.6}L${x + 8.4} ${FLOOR}H${x - 0.4}Z`), BARK, 0.5); } fill(P("M29.6 75.5C26 81 27 92 29.4 98L23.4 117H46.6L42 98C44.6 90 44.4 81 40.6 76C37.6 73.4 32 73 29.6 75.5Z"), LEAF); line("M33 99L29.4 117M37.6 99L38.6 117", 0.5); fill(P("M29.2 96.6H42.4V99.4H29Z"), RUBY, 0.55); fill(P("M33 74.4L36.4 80L39.6 74.6Z"), PALE, 0.5);
    fill(P("M29.6 80C28 90 30.4 98 36 102L45 103.6L45.4 100L38.4 97C35.4 92 36 86 36.4 81.4C35.6 77 30.4 76.4 29.6 80Z"), "#54b06e", 0.75); fill(P("M43 92L54.6 96.4L51 107L39.6 102.6Z"), PALE, 0.55); line("M44.4 95l7.4 2.8M43.6 97.4l7.4 2.8M42.8 99.8l5 1.9", 0.32); hand(46, 101.8); fill(P("M37 77.4L46.8 84.8L44.8 88.4L34.6 82.4Z"), "#54b06e", 0.75); hand(47.6, 86.6); strip(P("M48.6 87L50.8 87.6"), "#e8384a", 0.7, 1.3);
    head(35, 64, () => { fill(P("M6.4 -4.4C7 -9 3 -11.4 -1 -10.6C-6 -11 -9 -6 -8 -1.6C-10.4 2 -8 7.6 -4 7.4C-0.8 7 -1.6 3 -2.6 1C-2.4 -2 0 -4 6.4 -4.4Z"), "#8c4a20", 0.6); line("M-7.4 -2C-5 -5 -1 -7 4 -7M-7.6 4.4C-6 5.6 -4 5 -3 3.4", 0.4); });
  } else {
    // The earth, and round it a web with pages in it.
    const X = 50, Y = 84; fill(disc(X, Y, 27), "#5c9fe4", 1); both((c) => { c.save(); c.clip(disc(X, Y, 27)); }); for (const d of ["M36 62C44 56 54 60 52 66C48 70 46 72 47 77C42 80 38 74 32 74C28 70 30 65 36 62Z", "M44 82C50 80 56 84 55 91C53 98 50 104 47 110C43 106 43 98 42 92C41 88 41 84 44 82Z", "M62 62C70 60 78 66 78 74C74 78 70 76 68 80C72 86 74 92 70 98C65 98 64 90 61 84C57 80 58 74 62 72C60 68 60 64 62 62Z"]) fill(P(d), LEAF, 0.7); both((c) => c.restore());
    const n = 14, way = (k: number, d: number) => { const a = (k / n) * Math.PI * 2 + 0.12, q = 1 + 0.05 * Math.sin(k * 2.3); return [X + Math.cos(a) * d * q * 0.98, Y + Math.sin(a) * d * q * 1.1]; }; for (let k = 0; k < n; k++) { const [x, y] = way(k, 46); strip(P(`M${X} ${Y}L${x} ${y}`), PALE, 0.62, 1.3); } for (const d of [6, 11.5, 17.5, 24, 31, 38]) { let s = ""; for (let k = 0; k <= n; k++) { const [x, y] = way(k, d); if (!k) s = `M${x} ${y}`; else { const [a, b] = way(k - 0.5, d * 0.87); s += `Q${a} ${b} ${x} ${y}`; } } strip(P(s), PALE, 0.55, 1.15); }
    for (const [k, d, a, c] of [[1, 24, 0.2, PALE], [3, 30, -0.3, "#f7d98a"], [5, 22, 0.25, PALE], [7, 30, -0.15, "#f5b8a8"], [8, 16, 0.3, PALE], [10, 27, 0.1, "#c8e6b8"], [11, 37, -0.2, PALE], [13, 31, 0.3, "#f7d98a"]] as const) { const [x, y] = way(k, d); at(x, y, a, 1, () => { box(-3.2, -4.2, 6.4, 8.4, c, 0.6); line("M-1.9 -2.4h3.8M-1.9 -0.9h3.8M-1.9 0.6h3.8M-1.9 2.1h2.2", 0.36); }); }
    for (const [k, d] of [[2, 17.5], [4, 38], [6, 11.5], [9, 24], [12, 17.5], [0, 31]]) { const [x, y] = way(k, d); fill(disc(x, y, 1.1), "#dff2fb", 0.4); }
    const [sx, sy] = way(11.5, 15); at(sx, sy, 0.5, 1.18, () => { for (const s of [-1, 1]) for (const [a, b, c, d] of [[-5, -7, -9, -3], [-7, -3, -11, 1], [-7, 2, -10, 7], [-4, 5, -7, 12]]) strip(P(`M0 ${a / 6}Q${s * a * -1} ${b} ${s * c * -1} ${d}`), GOLD, 0.7, 1.5); fill(P("M0 0C5 1 6 9 0 12C-6 9 -5 1 0 0Z"), GOLD, 0.8); fill(disc(0, -2, 2.7), HONEY, 0.7); fill(P("M-0.9 3h1.8v2h2v1.8h-2v3h-1.8v-3h-2v-1.8h2Z"), RUBY, 0.4); for (const s of [-1, 1]) { lead.fillStyle = "#000"; lead.fill(disc(s * 1, -3.2, 0.5)); } });
  }
  both((c) => c.restore());
  // The niche: two slender columns, and an arch with three curves.
  for (const x of [15.6, 81.4]) { for (let y = 64, k = 0; y < FLOOR + 3; y += 8.75, k++) box(x, y, 3, 8.75, k % 2 ? GOLD : PALE, 0.5); box(x - 1.2, 59.6, 5.4, 4.4, HONEY, 0.6); box(x - 1.2, FLOOR + 1, 5.4, 4, HONEY, 0.6); } strip(P("M17 60C17 44 25 33 36.5 31.4C37 22 43.5 14.6 50 10.6C56.5 14.6 63 22 63.5 31.4C75 33 83 44 83 60"), GOLD, 2, 3.3); for (const [x, y] of [[36.5, 31.4], [63.5, 31.4], [50, 10.8]]) { fill(disc(x, y, 2.7), RUBY, 0.6); fill(disc(x, y, 1.2), PALE, 0.35); }
  // The name, painted on pale glass.
  const top = FLOOR + 5; box(8, top, 84, h - top, GOLD, 0.7); fill(P(`M12 ${top + 1.5}H88V${top + 9.7}H12Z`), PALE, 0.7); lead.fillStyle = "#000"; lead.font = "bold 7.4px Georgia,serif"; lead.textAlign = "center"; lead.textBaseline = "middle"; lead.letterSpacing = "1.1px"; lead.fillText(which.toUpperCase(), 50.5, top + 5.95, 72); lead.letterSpacing = "0px";
  // No sheet of old glass is even.
  for (let k = 0; k < 420; k++) { glass.globalAlpha = 0.05 + 0.07 * r(); glass.fillStyle = r() < 0.55 ? "#1a1430" : "#fff6dc"; glass.beginPath(); glass.ellipse(r() * 100, r() * h, 1 + 5 * r(), 0.6 + 2.4 * r(), r() * 3, 0, 7); glass.fill(); } glass.globalAlpha = 1;
}
