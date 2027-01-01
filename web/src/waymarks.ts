// What stands by the way up to the observatory and on its hill, for whoever wants to know: the sun and the planets on stones, in their
// true places; where we are in the galaxy of flowers; and what grows in the white garden. Their shapes, their plates and their words.

import { CanvasTexture, LinearMipmapLinearFilter, Matrix4, SphereGeometry, PlaneGeometry, SRGBColorSpace } from "three";
import type { Told } from "./climb.ts";
import { arms, GALAXY, HERE, LABEL, PLANETS, SCALE, STONES } from "./hillgarden.ts";
import { brass, D, joiner, Labels, std, V, type Stuff } from "./joiner.ts";
import { HILL } from "./observatoryplan.ts";
import { carve, lost, SHEET } from "./lostbooks.ts";
import { land } from "./ring.ts";
import type { Kit } from "./shell.ts";

type Pen = CanvasRenderingContext2D;
const SIZE = SHEET, FACE = "Georgia, 'Times New Roman', serif", INK = "#1c1206", GROUND = "#d0a24e", TURN = -135 * D, slab: Stuff = ["dressed", 1, 0];
/** Where the plates lie on their sheet: x, y, breadth, height. Those of the planets follow one another. */
const PLATE = { sun: [0, 0, 1000, 700], galaxy: [1004, 0, 1000, 700], white: [1004, 704, 600, 300], planet: (k: number) => [(k % 4) * 251, 704 + Math.floor(k / 4) * 161, 248, 158] } as const;
const show = (g: PlaneGeometry, [x, y, w, h]: readonly number[]) => { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (x + u.getX(k) * w) / SIZE.w, 1 - (y + (1 - u.getY(k)) * h) / SIZE.h); return g; };
function words(c: Pen, w: number, h: number, all: [string, number, number][]) { c.fillStyle = GROUND; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = INK; c.lineWidth = 3; const e = h * 0.045; c.strokeRect(e, e, w - 2 * e, h - 2 * e); c.textAlign = "center"; c.textBaseline = "middle"; for (const [s, y, size] of all) { c.font = `600 ${size}px ${FACE}`; c.fillText(s, w / 2, y); } }
/** The galaxy as it is planted, seen from above, with the place of the sun. It lies as the hill does for whoever reads it from the path. */
function map(c: Pen, x: number, y: number, R: number) {
  const k = GALAXY.to / R; c.fillStyle = INK; for (let j = -R; j <= R; j += 7) for (let i = -R; i <= R; i += 7) { const a = i + 3 * Math.sin(j * 5.1), b = j + 3 * Math.sin(i * 3.7), d = Math.hypot(a, b) * k; if (d > GALAXY.to) continue; const { crest } = arms(HILL.x + (a + b) * k * Math.SQRT1_2, HILL.z + (b - a) * k * Math.SQRT1_2), q = d < 9 ? 3.1 : d < GALAXY.from ? 1.2 : crest > 0.1 ? 1.4 + 2 * crest : 0; if (q) { c.beginPath(); c.arc(x + a, y + b, q, 0, 7); c.fill(); } }
  const dx = HERE.x - HILL.x, dz = HERE.z - HILL.z, a = x + ((dx - dz) * Math.SQRT1_2) / k, b = y + ((dx + dz) * Math.SQRT1_2) / k; c.fillStyle = GROUND; c.beginPath(); c.arc(a, b, 17, 0, 7); c.fill(); c.fillStyle = "#8c1a10"; c.beginPath(); c.arc(a, b, 9, 0, 7); c.fill();
}
const far = (v: number) => (v < 1000 ? `${Math.round(v)} million km` : `${(v / 1000).toFixed(1)} billion km`);
/** All the plates on one sheet. */
export function posted() {
  const c = Object.assign(document.createElement("canvas"), { width: SIZE.w, height: SIZE.h }), k = c.getContext("2d")!, at = ([x, y, w, h]: readonly number[], draw: (k: Pen, w: number, h: number) => void) => { k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.translate(x, y); draw(k, w, h); k.restore(); };
  k.fillStyle = GROUND; k.fillRect(0, 0, SIZE.w, SIZE.h); carve(k);
  at(PLATE.sun, (p, w, h) => { words(p, w, h, [["THE SUN AND ITS PLANETS", 120, 62], ["The small ball is the sun.", 255, 52], [`One metre is ${SCALE} million km.`, 345, 52], ["The stones stand where", 470, 52], ["the planets belong.", 540, 52]]); });
  at(PLATE.galaxy, (p, w, h) => { p.fillStyle = GROUND; p.fillRect(0, 0, w, h); map(p, 690, h / 2, 280); p.strokeStyle = p.fillStyle = INK; p.lineWidth = 3; p.strokeRect(30, 30, w - 60, h - 60); p.textAlign = "left"; p.textBaseline = "middle"; for (const [s, y, size] of [["YOU ARE", 150, 62], ["HERE", 222, 62], ["in our galaxy,", 340, 44], ["the Milky Way,", 396, 44], ["planted with", 452, 44], ["flowers", 508, 44]] as [string, number, number][]) { p.font = `600 ${size}px ${FACE}`; p.fillText(s, 74, y); } });
  at(PLATE.white, (p, w, h) => words(p, w, h, [["WHITE GARDEN", 105, 54], ["Pale flowers show at night.", 200, 38]]));
  PLANETS.forEach((q, n) => at(PLATE.planet(n), (p, w, h) => { words(p, w, h, [[q.name.toUpperCase(), 58, 34], [far(q.far), 108, 25]]); }));
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 });
}

/** Put them into the garden. */
export function placeMarks(K: Kit) {
  const J = joiner(1781, new Labels()), { add, box, group, rod } = J, iron: Stuff = ["iron"];
  /** A plate on a sloping top, whose lower edge is towards the reader. */
  const top = (g: ReturnType<typeof group>, y: number, w: number, h: number, at: readonly number[], lean = 0.62) => { const t = group(V(0, y, 0), 0, g); t.rotation.x = lean; box(t, 0, -0.012, 0, w + 0.03, 0.024, h + 0.03, brass); const p = show(new PlaneGeometry(w, h).rotateX(-Math.PI / 2) as PlaneGeometry, at); add(p, ["inked", 1], V(0, 0.0015, 0), t); return t; };
  STONES.forEach(({ x, z }, k) => {
    const g = group(V(x, land(x, z), z), TURN), high = k ? 0.52 : 0.62, w = k ? 0.19 : 0.36; box(g, 0, high / 2 - 0.15, 0, w, high + 0.3, k ? 0.19 : 0.28, slab); box(g, 0, 0.02, 0, w + 0.06, 0.1, (k ? 0.19 : 0.28) + 0.06, slab);
    top(g, high + (k ? 0.045 : 0.075), k ? 0.2 : 0.4, k ? 0.1274 : 0.28, k ? PLATE.planet(k - 1) : PLATE.sun, 0.5); box(g, 0, high + 0.012, 0, w * 0.8, 0.06, 0.12, slab);
    // The sun itself, one centimetre across, on a pin.
    if (!k) { rod(V(0, high + 0.14, -0.13), V(0, high + 0.235, -0.13), 0.0016, brass, g); add(new SphereGeometry(0.00497, 20, 14), std("#ffcf5a", 0.3, { metalness: 1 }), V(0, high + 0.24, -0.13), g); }
  });
  const stake = (x: number, z: number, turn: number, high: number, w: number, h: number, at: readonly number[]) => { const g = group(V(x, land(x, z), z), turn); for (const s of w > 0.5 ? [-1, 1] : [0]) rod(V(s * w * 0.36, -0.3, 0), V(s * w * 0.36, high, 0), 0.014, iron, g); top(g, high + 0.02, w, h, at, 0.72); };
  stake(HERE.x, HERE.z, Math.PI / 4, 0.86, 0.6, 0.42, PLATE.galaxy); stake(LABEL.x, LABEL.z, Math.PI / 4 - 0.5, 0.56, 0.36, 0.18, PLATE.white);
  J.finish(K, new Matrix4());
}

const TELLS: Record<string, string> = {
  Sun: `The sun, one centimetre across. On this path one metre is ${SCALE} million kilometres, and every stone stands where its planet belongs. Whoever walks here goes some 600 times faster than light.`,
  Mercury: "Mercury goes round the sun in 88 days. Here it is 41 centimetres away from it.",
  Venus: "Venus is nearly as large as the earth, and the hottest planet of all: about 465 degrees under its clouds.",
  Earth: "The earth, a grain of dust less than a tenth of a millimetre wide. The moon, as far as anybody has ever travelled, is not quite three millimetres away from it.",
  Mars: "Mars is half as wide as the earth. Machines from here have driven over it, and one of them has flown there.",
  Jupiter: "Jupiter is the largest planet: one millimetre wide here. It weighs more than twice as much as all the others together.",
  Saturn: "Saturn, with rings that are twice as wide as the planet itself, and in most places only some ten metres thick.",
  Uranus: "Uranus lies on its side as it goes round the sun. William Herschel found it in 1781, from his garden in Bath.",
  Neptune: "Neptune was found in 1846 by arithmetic. Le Verrier worked out where it had to be, and in Berlin they saw it on the first night they looked. The nearest star would stand 287 kilometres from here.",
};
let all: Told[] | null = null;
/** What can be pointed at, and what one is told. */
export const marks = (): Told[] => (all ??= [
  ...STONES.map(({ name, x, z }, k): Told => ({ m: new Matrix4().makeRotationY(TURN).setPosition(x, land(x, z), z), lo: [k ? -0.13 : -0.22, 0, k ? -0.13 : -0.2], hi: [k ? 0.13 : 0.22, k ? 0.66 : 0.9, k ? 0.13 : 0.2], says: k ? `${name} · ${far(PLANETS[k - 1].far)} from the sun` : "The sun and its planets, in their true places", tells: TELLS[name] })),
  { m: new Matrix4().makeRotationY(Math.PI / 4).setPosition(HERE.x, land(HERE.x, HERE.z), HERE.z), lo: [-0.34, 0, -0.24], hi: [0.34, 1.1, 0.24], says: "Where we are in the Milky Way", tells: `The flowers of this hill grow in the shape of our galaxy, drawn simply, with two arms. Yellow ones stand for its old stars, blue ones for young stars, and pink ones for the clouds in which stars are born. One metre is ${GALAXY.years.toLocaleString("en")} light years. The sun belongs here, about half-way out.` },
  { m: new Matrix4().makeRotationY(Math.PI / 4 - 0.5).setPosition(LABEL.x, land(LABEL.x, LABEL.z), LABEL.z), lo: [-0.22, 0, -0.16], hi: [0.22, 0.75, 0.16], says: "The white garden", tells: "These flowers are pale, so that they still show when it is dark. Jasmine tobacco and evening primrose open at dusk and smell most strongly then, for the moths that visit them." },
  ...lost(),
]);
