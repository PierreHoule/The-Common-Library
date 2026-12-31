// A closed book that can be anywhere: on the librarian's tray, for one. It is dressed like its spine on the shelf and like
// the book on the lectern, so that one becomes the other unnoticed. x runs from spine to fore-edge, y up the book, z through it.

import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, Vector3, Vector4, type IUniform, type Mesh, type Scene, type Texture, type ShaderMaterial } from "three";
import { Part } from "./build.ts";
import { place, put, surface, tex } from "./stage.ts";

/** How a book is bound. */
export interface Binding { title: string; site: string; colour: number[]; hard: number; foil: number; wear: number; seed: number; width: number; height: number; thick: number }
/** Thickness of a cover. */
export const COVER = 0.003;
export const SERIF = '"Palatino Linotype","Iowan Old Style",Palatino,Georgia,serif';
/** What lies between the covers, and how far apart the covers are. */
export const depths = (b: Binding) => { const block = Math.max(0.008, b.thick - COVER * 2); return { block, whole: block + 2 * COVER + 0.0016 }; };

/** The gilt or ink on a front cover, white on black. */
export function letter(c: CanvasRenderingContext2D, b: Binding, W: number, H: number) {
  c.fillStyle = c.strokeStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "alphabetic";
  if (b.hard) { c.lineWidth = 5; c.strokeRect(38, 38, W - 76, H - 76); c.lineWidth = 2; c.strokeRect(52, 52, W - 104, H - 104); }
  let size = 74, lines: string[] = [];
  for (; size > 26; size -= 4) {
    c.font = `600 ${size}px ${SERIF}`; lines = [];
    for (const word of b.title.split(/\s+/)) { const last = lines[lines.length - 1]; if (last !== undefined && c.measureText(`${last} ${word}`).width < 540) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word); }
    if (lines.length * size * 1.18 < 500 && lines.every((l) => c.measureText(l).width < 560)) break;
  }
  lines = lines.slice(0, Math.floor(560 / (size * 1.18)));
  lines.forEach((l, k) => c.fillText(l, W / 2, 380 - ((lines.length - 1) * size * 1.18) / 2 + k * size * 1.18, 560));
  c.font = `italic 400 34px ${SERIF}`; c.fillText(b.site, W / 2, 850, 540);
  c.fillRect(W / 2 - 40, 790, 80, 3);
}

export class Tome {
  binding: Binding | null = null;
  private print: CanvasTexture; private bound: ShaderMaterial; private meshes: Mesh[];
  constructor(to?: Scene, look: (kind: string, textures: Texture[], more?: Record<string, IUniform>) => ShaderMaterial = surface) {
    this.print = new CanvasTexture(Object.assign(document.createElement("canvas"), { width: 1000, height: 1000 }));
    Object.assign(this.print, { colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
    this.bound = look("binding", [tex.leather, this.print], { uTint: { value: new Vector3() }, uLook: { value: new Vector4() }, uTex3: { value: tex.cloth } });
    this.meshes = [put(new Part().geometry(), this.bound, to), put(new Part().geometry(), look("edge", []), to)];
    this.show(false);
  }
  show(on: boolean) { for (const m of this.meshes) m.visible = on; }
  at(m: Matrix4) { for (const mesh of this.meshes) place(mesh, m); }

  /** Dress it as one book. */
  dress(b: Binding) {
    this.binding = b;
    const { block, whole } = depths(b), w = b.width, h = b.height, H = h + 0.008, I = new Matrix4(), cloth = new Part(), paper = new Part(), plain = { grain: 1 as const, seed: 0.5, bevel: 0.0008, extra: [-1, 0] as [number, number] };
    for (const z of [COVER / 2, whole - COVER / 2]) cloth.box(w / 2 + 0.002, 0, z, w + 0.004, H, COVER - 0.0002, I, plain);
    const face = ([[0, -1], [1, -1], [1, 1], [0, 1]] as const).map(([x, y]) => cloth.vertex([0.0002 + x * (w + 0.003), (y * H) / 2 - y * 0.001, whole + 0.0001], [0, 0, 1], [x * w, (y * h) / 2], { seed: 0.5 }, [x * 0.7, y / 2 + 0.5]));
    cloth.i.push(face[0], face[1], face[2], face[0], face[2], face[3]);
    const back = Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI, x = -0.0012 - 0.011 * Math.sin(a), z = whole * (0.5 - 0.5 * Math.cos(a)), u = Math.min(0.999, 0.7005 + 0.03 * k); return [-1, 1].map((y) => cloth.vertex([x, (y * H) / 2, z], [-Math.sin(a) - 0.01, 0, -Math.cos(a)], [z, (y * h) / 2], { seed: 0.5 }, [u, y / 2 + 0.5])); });
    for (let k = 0; k < 10; k++) cloth.i.push(back[k][0], back[k + 1][0], back[k + 1][1], back[k][0], back[k + 1][1], back[k][1]);
    const z0 = COVER, z1 = COVER + block, side = (at: [number, number, number][], n: [number, number, number], uv: [number, number][]) => { const v = at.map((p, k) => paper.vertex(p, n, uv[k], { ao: 0.88, seed: b.seed })); paper.i.push(v[0], v[1], v[2], v[0], v[2], v[3]); };
    side([[w, -h / 2, z0], [w, h / 2, z0], [w, h / 2, z1], [w, -h / 2, z1]], [1, 0, 0], [[-h / 2, z0], [h / 2, z0], [h / 2, z1], [-h / 2, z1]]);
    side([[0, h / 2, z0], [0, h / 2, z1], [w, h / 2, z1], [w, h / 2, z0]], [0, 1, 0], [[0, z0], [0, z1], [w, z1], [w, z0]]);
    side([[0, -h / 2, z0], [w, -h / 2, z0], [w, -h / 2, z1], [0, -h / 2, z1]], [0, -1, 0], [[0, z0], [w, z0], [w, z1], [0, z1]]);
    [cloth, paper].forEach((p, k) => { this.meshes[k].geometry.dispose(); this.meshes[k].geometry = p.geometry(); });
    this.bound.uniforms.uTint.value.set(...(b.colour as [number, number, number])); this.bound.uniforms.uLook.value.set(b.hard, b.wear, b.foil, b.seed);
    const c = (this.print.image as HTMLCanvasElement).getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#000"; c.fillRect(0, 0, 1000, 1000); letter(c, b, 700, 1000);
    // The spine's title reads downwards. The strip is squeezed across, so the letters are stretched to match.
    c.translate(850, 500); c.rotate(Math.PI / 2); c.scale(1, (H / 1000) / ((whole * 1.2) / 300)); c.textBaseline = "middle"; c.font = `600 52px ${SERIF}`; c.fillText(b.title, 0, 0, 720);
    this.print.needsUpdate = true;
  }
}
