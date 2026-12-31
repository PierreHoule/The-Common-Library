// Everything that is written on the furniture: brass plates, cards on shelf edges, and gilt names. One sheet holds the words of a room.

import { CanvasTexture, ClampToEdgeWrapping, LinearMipmapLinearFilter, Matrix4, Vector3 } from "three";
import { caseTop, type shelve } from "./books.ts";
import { frame, Part } from "./build.ts";
import { ARCHES, CASE, EDGE, LECTERN, LIFT, STEP } from "./plan.ts";
import { footSign, headSign, slope } from "./room.ts";
import { put, ROTUNDA, surface, tex } from "./stage.ts";
import { at } from "./posts.ts";

const SERIF = '"Palatino Linotype",Palatino,Georgia,serif';
class Sheet {
  part = new Part(); c: CanvasRenderingContext2D; private x = 0; private y = 0; private tall = 0; private size: number;
  constructor(size: number) {
    this.size = size;
    this.c = Object.assign(document.createElement("canvas"), { width: size, height: size }).getContext("2d")!;
    const { c } = this;
    c.fillStyle = "#000"; c.fillRect(0, 0, size, size); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
  }
  /** A sign of w by h metres, W by H pixels on the sheet. `kind`: 0 is a brass plate, 0.5 a card, 1 gilt on whatever is behind it. */
  sign(kind: number, w: number, h: number, W: number, H: number, m: Matrix4, where: [number, number, number], draw: () => void) {
    const { c, part, size } = this;
    if (this.x + W > size) { this.x = 0; this.y += this.tall; this.tall = 0; }
    this.tall = Math.max(this.tall, H);
    const { x, y } = this;
    c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.translate(x + W / 2, y + H / 2); draw(); c.restore();
    const o = part.p.length / 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => new Vector3(where[0] + (i * w) / 2, where[1] + (j * h) / 2, where[2]).applyMatrix4(m)), n = new Vector3(0, 0, 1).transformDirection(m);
    q.forEach((v, k) => part.vertex([v.x, v.y, v.z], [n.x, n.y, n.z], [v.x * 0.7 + v.z * 0.7, v.y], { ao: kind, seed: 0.5 }, [(x + (k === 1 || k === 2 ? W : 0)) / size, 1 - (y + (k < 2 ? H : 0)) / size]));
    part.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    this.x += W;
  }
  line(text: string, font: string, width: number, dy: number, spacing = "0px") {
    const { c } = this;
    c.font = font; c.letterSpacing = spacing; const k = Math.min(1, width / c.measureText(text).width);
    c.save(); c.translate(0, dy); c.scale(k, k); c.fillText(text, 0, 0); c.restore();
  }
  hang(layer: number) {
    if (this.y + this.tall > this.size) console.warn("The sign sheet is full");
    const t = Object.assign(new CanvasTexture(this.c.canvas), { anisotropy: 8, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, wrapS: ClampToEdgeWrapping });
    return put(this.part.geometry(), surface("plate", [tex.stone, t]), undefined, layer);
  }
}

/** Brass plates over the cases, cards on the shelf edges and gilt names over the arches. */
export function signs(shelving: ReturnType<typeof shelve>) {
  const s = new Sheet(4096), { c } = s;
  for (const a of ARCHES) s.sign(1, 3.2, 0.2, 2048, 128, frame(a.corner * STEP, EDGE - 0.2), [0, 3.13, 0.0115], () => s.line(a.name, `500 92px ${SERIF}`, 1960, 6, "16px"));
  for (const k of shelving.cases) {
    const m = frame((k.facet + 0.5) * STEP, CASE), few = k.topics.slice(0, 2).map((t) => t[0]), more = k.topics.length > 2 ? " & others" : "";
    s.sign(0, 0.62, 0.1, 1024, 160, m, [0, caseTop(k.level) + 0.115, -0.0225], () => { c.lineWidth = 3; c.strokeStyle = "#fff"; c.strokeRect(-498, -66, 996, 132);
      s.line(few.join(" · ").toUpperCase() + more, `600 54px ${SERIF}`, 920, -18, "5px"); s.line(k.formats.slice(0, 2).map((f) => f[0]).join(" · "), `italic 34px ${SERIF}`, 900, 36); });
  }
  for (const [m, big, small] of [[footSign(), "TO THE GALLERY", "À la galerie"], [headSign(), "TO THE GROUND FLOOR", "Au rez-de-chaussée"]] as const) for (const turn of [0, Math.PI]) s.sign(1, 0.62, 0.155, 1024, 256, m.clone().multiply(new Matrix4().makeRotationY(turn)), [0, 0, 0.0238], () => {
    c.lineWidth = 5; c.strokeStyle = "#fff"; c.strokeRect(-498, -114, 996, 228); s.line(big, `600 96px ${SERIF}`, 930, -28, "7px"); s.line(small, `italic 64px ${SERIF}`, 900, 62); });
  s.sign(1, 0.98, 0.15, 1024, 160, at(-0.8, 0, LIFT.z, Math.PI / 2), [0, LIFT.high + 0.143, 0.0062], () => s.line("CLOSED STACKS", `500 96px ${SERIF}`, 980, 6, "14px"));
  s.sign(1, 0.2, 0.036, 1024, 160, slope(), [LECTERN.back.x + 0.022, 0, 0.1366], () => s.line("RETURNS", `600 76px ${SERIF}`, 900, 5, "22px"));
  for (const k of shelving.shelves) s.sign(0.5, 0.15, 0.019, 512, 64, frame((k.slot.facet + 0.5) * STEP, CASE), [0, k.slot.y - 0.0145, -0.004], () => s.line(k.site, `500 44px ${SERIF}`, 480, 3));
  return s.hang(ROTUNDA);
}
