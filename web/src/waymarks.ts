// What stands on the observatory's hill for whoever wants to know: where we are in the galaxy of flowers, and what grows in the white
// garden. Their shapes, their plates and their words.

import { CanvasTexture, LinearMipmapLinearFilter, Matrix4, PlaneGeometry, SRGBColorSpace } from "three";
import type { Told } from "./climb.ts";
import { arms, GALAXY, HERE, LABEL } from "./hillgarden.ts";
import { brass, joiner, Labels, V, type Stuff } from "./joiner.ts";
import { HILL } from "./observatoryplan.ts";
import { carve, lost, SHEET } from "./lostbooks.ts";
import { land } from "./ring.ts";
import type { Kit } from "./shell.ts";

type Pen = CanvasRenderingContext2D;
const SIZE = SHEET, FACE = "Georgia, 'Times New Roman', serif", INK = "#1c1206", GROUND = "#d0a24e";
/** Where the plates lie on their sheet: x, y, breadth, height. */
const PLATE = { galaxy: [1004, 0, 1000, 700], white: [1004, 704, 600, 300] } as const;
const show = (g: PlaneGeometry, [x, y, w, h]: readonly number[]) => { const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (x + u.getX(k) * w) / SIZE.w, 1 - (y + (1 - u.getY(k)) * h) / SIZE.h); return g; };
function words(c: Pen, w: number, h: number, all: [string, number, number][]) { c.fillStyle = GROUND; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = INK; c.lineWidth = 3; const e = h * 0.045; c.strokeRect(e, e, w - 2 * e, h - 2 * e); c.textAlign = "center"; c.textBaseline = "middle"; for (const [s, y, size] of all) { c.font = `600 ${size}px ${FACE}`; c.fillText(s, w / 2, y); } }
/** The galaxy as it is planted, seen from above, with the place of the sun. It lies as the hill does for whoever reads it from the path. */
function map(c: Pen, x: number, y: number, R: number) {
  const k = GALAXY.to / R; c.fillStyle = INK; for (let j = -R; j <= R; j += 7) for (let i = -R; i <= R; i += 7) { const a = i + 3 * Math.sin(j * 5.1), b = j + 3 * Math.sin(i * 3.7), d = Math.hypot(a, b) * k; if (d > GALAXY.to) continue; const { crest } = arms(HILL.x + (a + b) * k * Math.SQRT1_2, HILL.z + (b - a) * k * Math.SQRT1_2), q = d < 9 ? 3.1 : d < GALAXY.from ? 1.2 : crest > 0.1 ? 1.4 + 2 * crest : 0; if (q) { c.beginPath(); c.arc(x + a, y + b, q, 0, 7); c.fill(); } }
  const dx = HERE.x - HILL.x, dz = HERE.z - HILL.z, a = x + ((dx - dz) * Math.SQRT1_2) / k, b = y + ((dx + dz) * Math.SQRT1_2) / k; c.fillStyle = GROUND; c.beginPath(); c.arc(a, b, 17, 0, 7); c.fill(); c.fillStyle = "#8c1a10"; c.beginPath(); c.arc(a, b, 9, 0, 7); c.fill();
}
/** All the plates on one sheet. */
export function posted() {
  const c = Object.assign(document.createElement("canvas"), { width: SIZE.w, height: SIZE.h }), k = c.getContext("2d")!, at = ([x, y, w, h]: readonly number[], draw: (k: Pen, w: number, h: number) => void) => { k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.translate(x, y); draw(k, w, h); k.restore(); };
  k.fillStyle = GROUND; k.fillRect(0, 0, SIZE.w, SIZE.h); carve(k);
  at(PLATE.galaxy, (p, w, h) => { p.fillStyle = GROUND; p.fillRect(0, 0, w, h); map(p, 690, h / 2, 280); p.strokeStyle = p.fillStyle = INK; p.lineWidth = 3; p.strokeRect(30, 30, w - 60, h - 60); p.textAlign = "left"; p.textBaseline = "middle"; for (const [s, y, size] of [["YOU ARE", 150, 62], ["HERE", 222, 62], ["in our galaxy,", 340, 44], ["the Milky Way,", 396, 44], ["planted with", 452, 44], ["flowers", 508, 44]] as [string, number, number][]) { p.font = `600 ${size}px ${FACE}`; p.fillText(s, 74, y); } });
  at(PLATE.white, (p, w, h) => words(p, w, h, [["WHITE GARDEN", 105, 54], ["These flowers glow at night.", 200, 38]]));
  return Object.assign(new CanvasTexture(c), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 16 });
}

/** Put them into the garden. */
export function placeMarks(K: Kit) {
  const J = joiner(1781, new Labels()), { add, box, group, rod } = J, iron: Stuff = ["iron"];
  /** A plate on a sloping top, whose lower edge is towards the reader. */
  const top = (g: ReturnType<typeof group>, y: number, w: number, h: number, at: readonly number[], lean = 0.62) => { const t = group(V(0, y, 0), 0, g); t.rotation.x = lean; box(t, 0, -0.012, 0, w + 0.03, 0.024, h + 0.03, brass); const p = show(new PlaneGeometry(w, h).rotateX(-Math.PI / 2) as PlaneGeometry, at); add(p, ["inked", 1], V(0, 0.0015, 0), t); return t; };
  const stake = (x: number, z: number, turn: number, high: number, w: number, h: number, at: readonly number[]) => { const g = group(V(x, land(x, z), z), turn); for (const s of w > 0.5 ? [-1, 1] : [0]) rod(V(s * w * 0.36, -0.3, 0), V(s * w * 0.36, high, 0), 0.014, iron, g); top(g, high + 0.02, w, h, at, 0.72); };
  stake(HERE.x, HERE.z, Math.PI / 4, 0.86, 0.6, 0.42, PLATE.galaxy); stake(LABEL.x, LABEL.z, Math.PI / 4 - 0.5, 0.56, 0.36, 0.18, PLATE.white);
  J.finish(K, new Matrix4());
}

let all: Told[] | null = null;
/** What can be pointed at, and what one is told. */
export const marks = (): Told[] => (all ??= [
  { m: new Matrix4().makeRotationY(Math.PI / 4).setPosition(HERE.x, land(HERE.x, HERE.z), HERE.z), lo: [-0.34, 0, -0.24], hi: [0.34, 1.1, 0.24], says: "Where we are in the Milky Way", tells: `The flowers of this hill grow in the shape of our galaxy, drawn simply, with two arms. Yellow ones stand for its old stars, blue ones for young stars, and pink ones for the clouds in which stars are born. One metre is ${GALAXY.years.toLocaleString("en")} light years. The sun belongs here, about half-way out.` },
  { m: new Matrix4().makeRotationY(Math.PI / 4 - 0.5).setPosition(LABEL.x, land(LABEL.x, LABEL.z), LABEL.z), lo: [-0.22, 0, -0.16], hi: [0.22, 0.75, 0.16], says: "The white garden", tells: "These flowers are pale, so that they still show when it is dark. Here they even glow a little, which real ones do not. Jasmine tobacco and evening primrose open at dusk and smell most strongly then, for the moths that visit them." },
  ...lost(),
]);
