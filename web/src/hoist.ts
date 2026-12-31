// The librarian's way up to the gallery: a round of oak in the floor that rises on a telescopic ram, and a brass gate
// in the balustrade that opens for it. Such rams, worked by water pressure, were common in the libraries of the 1890s.

import { Matrix4, Vector4, type Mesh } from "three";
import { frame, Part, type Finish } from "./build.ts";
import { EDGE, GALLERY, HOIST } from "./plan.ts";
import { mix, place, put, smooth, surface, tex, tween } from "./stage.ts";
import { others } from "./walk.ts";

const I = new Matrix4(), AT = frame(HOIST.angle, HOIST.d), LEAF = 0.385, STAGES = [0.046, 0.058, 0.07];
const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

export class Hoist {
  /** How high the platform stands. */
  y = 0; x = Math.cos(HOIST.angle) * HOIST.d; z = Math.sin(HOIST.angle) * HOIST.d;
  private open = 0; private deck: Mesh[]; private ram: Mesh[]; private leaves: Mesh[]; private post = { x: this.x, y: 0, z: this.z, r: 0 };

  constructor() {
    const brass = surface("figure", [tex.stone, tex.stone], { uTex3: { value: tex.leather }, uLook: { value: new Vector4() } }), oak = surface("oak", [tex.oak]), iron = surface("iron", [tex.stone]), metal: Finish = { ao: 2, seed: 0.4, extra: [-1, 0] };
    const part = (m: typeof brass, fill: (p: Part) => void) => { const p = new Part(); fill(p); return put(p.geometry(), m); };
    const R = HOIST.r, wood = (p: Part) => {
      // Eight wedges of oak, the grain running outwards, round a brass boss.
      for (let k = 0; k < 8; k++) { const m = new Matrix4().makeRotationY((k / 8) * Math.PI * 2), at: [number, number, number][] = [[0.05, 0.0065, 0]]; for (let j = 0; j <= 6; j++) { const a = (j / 6) * Math.PI / 4; at.push([Math.cos(a) * (R - 0.02), 0.0065, -Math.sin(a) * (R - 0.02)]); } at.push([Math.cos(Math.PI / 4) * 0.05, 0.0065, -Math.sin(Math.PI / 4) * 0.05]); p.poly(at, [0, 1, 0], m, { seed: 0.2 + k * 0.09, grain: 0 }); }
    };
    this.deck = [part(oak, wood), part(brass, (p) => {
      p.lathe([[R - 0.001, -0.045], [R, 0.004], [R - 0.004, 0.0085], [R - 0.02, 0.0085], [R - 0.0205, 0.006]], 72, I, metal);
      p.lathe([[0.056, 0.006], [0.054, 0.0085], [0.03, 0.0095], [0, 0.0095]], 32, I, metal);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; p.box((R + 0.03) / 2, 0.0068, 0, R - 0.07, 0.0016, 0.003, new Matrix4().makeRotationY(a), { ...metal, bevel: 0.0004 }); }
    }), part(iron, (p) => { p.lathe([[0, -0.05], [R - 0.03, -0.046], [R - 0.001, -0.045]], 48, I); p.lathe([[0.046, -0.12], [0.09, -0.055], [0.13, -0.047]], 32, I); })];
    this.ram = STAGES.map((r, k) => part(brass, (p) => { p.lathe([[r, -1.25], [r, 0]], 32, I, metal); if (k) p.lathe([[r, -0.03], [r + 0.007, -0.026], [r + 0.007, -0.004], [r, 0.001], [STAGES[k - 1], 0.001]], 32, I, metal); }));
    // Let into the floor for good: a brass collar and the dark of the pit.
    for (const m of [part(brass, (p) => p.lathe([[R + 0.034, 0], [R + 0.032, 0.004], [R + 0.004, 0.004], [R + 0.003, -0.01]], 72, I, metal)), part(iron, (p) => p.lathe([[R + 0.004, 0.0012], [0, 0.0012]], 48, I))]) place(m, AT);
    this.leaves = [-1, 1].map((s) => part(brass, (p) => {
      // A leaf hangs from its post at x = 0 and reaches towards the middle.
      const x = (v: number) => -s * v, bar = (at: [number, number, number][], r = 0.0085) => p.tube(at, r, 8, I, metal);
      bar([[x(0), 0.07, 0], [x(0), 0.9, 0]], 0.012); bar([[x(LEAF), 0.09, 0], [x(LEAF), 0.87, 0]]); bar([[x(0), 0.87, 0], [x(LEAF), 0.87, 0]], 0.011); bar([[x(0), 0.12, 0], [x(LEAF), 0.12, 0]]);
      for (let k = 1; k < 5; k++) bar([[x((LEAF * k) / 5), 0.12, 0], [x((LEAF * k) / 5), 0.87, 0]], 0.0045);
      const ring = (cx: number, cy: number, r: number) => p.tube(Array.from({ length: 32 }, (_, j) => [x(cx + Math.cos((j / 32) * Math.PI * 2) * r), cy + Math.sin((j / 32) * Math.PI * 2) * r, 0.004] as [number, number, number]), 0.005, 6, I, metal, true);
      ring(LEAF / 2, 0.5, 0.13); ring(LEAF / 2, 0.5, 0.075);
      p.lathe([[0.012, 0.9], [0.018, 0.905], [0.018, 0.915], [0.008, 0.925], [0.013, 0.94], [0, 0.955]], 14, I, metal);
    }));
    others.push(this.post);
    this.settle();
  }
  private settle() {
    for (const m of this.deck) place(m, AT.clone().multiply(move(0, this.y, 0)));
    this.ram.forEach((m, k) => { m.visible = this.y > 0.02; place(m, AT.clone().multiply(move(0, Math.min(this.y - 0.05, this.y * (1 - k / 3)), 0))); });
    this.post.r = this.y > 0.4 ? STAGES[2] : 0;
    this.leaves.forEach((m, k) => { const s = k ? 1 : -1; place(m, frame(HOIST.angle, (EDGE + 0.07) / Math.cos(Math.PI / 24), GALLERY).multiply(move(s * 0.4, 0, 0)).multiply(new Matrix4().makeRotationY(-s * this.open * 1.5))); });
  }
  /** Up to the gallery or down to the floor, with whoever stands on it. */
  async travel(up: boolean, carry: (y: number) => void) {
    const from = this.y, to = up ? GALLERY : 0, long = Math.abs(to - from);
    if (long > 0.01) await tween(0.9 + long * 1.35, (k) => { this.y = mix(from, to, smooth(k)); carry(this.y); this.settle(); });
  }
  async gate(open: boolean) { const from = this.open; if (from !== Number(open)) await tween(0.9, (k) => { this.open = mix(from, Number(open), smooth(k)); this.settle(); }); }
}
