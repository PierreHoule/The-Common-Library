// Balusters for whoever stands beside them. There are nearly nine hundred of them along the terrace and the gallery, turned with nine sides each,
// which is enough from a few steps away. Those within reach get a round one over their own: the plain one lies within it, and nothing else has to change.

import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, type Mesh, type ShaderMaterial, Vector3 } from "three";
import { ROOM_VERTEX } from "./shaders.ts";
import { put, U } from "./stage.ts";

type V2 = [number, number];
const SIDES = 26, FINER = 4;
/** A curve through the places of a plain profile that never falls inside of it, with the length along the plain one, for the grain of the stone. */
export function rounder(plain: V2[]): [number, number, number][] {
  const out: [number, number, number][] = []; let run = 0;
  for (let k = 0; k + 1 < plain.length; k++) {
    const [p, a, b, q] = [plain[Math.max(0, k - 1)], plain[k], plain[k + 1], plain[Math.min(plain.length - 1, k + 2)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = b[1] - a[1], sa = (b[0] - p[0]) / Math.max(1e-6, b[1] - p[1]), sb = (q[0] - a[0]) / Math.max(1e-6, q[1] - a[1]), steep = (s: number) => Math.max(-1.2, Math.min(1.2, s));
    for (let j = 0; j < FINER; j++) { const t = j / FINER, t2 = t * t, t3 = t2 * t, r = (2 * t3 - 3 * t2 + 1) * a[0] + (t3 - 2 * t2 + t) * h * steep(sa) + (3 * t2 - 2 * t3) * b[0] + (t3 - t2) * h * steep(sb), line = a[0] + (b[0] - a[0]) * t; out.push([Math.max(r, line), a[1] + h * t, run + l * t]); }
    run += l;
  }
  const end = plain[plain.length - 1]; out.push([end[0], end[1], run]); return out;
}
/** What the corners of one go through. */
const VERTEX = ROOM_VERTEX.replace("in vec4 data;", "in vec4 data, iAt; in vec2 iTurn;").replace("vP = (modelMatrix*vec4(position,1.)).xyz; vN = mat3(modelMatrix)*normal; vU = uv; vD = data;", "mat3 turn_ = mat3(iTurn.x,0.,iTurn.y, 0.,1.,0., -iTurn.y,0.,iTurn.x); vP = turn_*position+iAt.xyz; vN = turn_*normal; vU = uv+vec2(iAt.w*3.,0.); vD = vec4(data.x,iAt.w,data.zw);").replaceAll("data.y", "iAt.w");

export class Turned {
  readonly mesh: Mesh; private data: Float32Array; private at: InstancedBufferAttribute; private turn: InstancedBufferAttribute; private g = new InstancedBufferGeometry(); private eye = new Vector3(NaN, 0, 0); private lens = 1; private reach: number;
  /** `data`: six numbers for each: see `stands` in build.ts. `extra`: what the material wants to know about each corner. */
  constructor(data: Float32Array, plain: V2[], skin: (vertex: string) => ShaderMaterial, layer: number, extra: V2 = [0, 0], reach = 7) {
    this.data = data; this.reach = reach; const line = rounder(plain), p: number[] = [], n: number[] = [], u: number[] = [], d: number[] = [], index: number[] = [], w = SIDES + 1;
    line.forEach(([r, y, run], k) => { const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let s = 0; s <= SIDES; s++) { const g = (s / SIDES) * Math.PI * 2, c = Math.cos(g), z = Math.sin(g); p.push(c * (r + 0.0006), y, z * (r + 0.0006)); n.push((c * (b[1] - a[1])) / l, -(b[0] - a[0]) / l, (z * (b[1] - a[1])) / l); u.push(run, g * Math.max(r, 0.02)); d.push(1, 0, ...extra); if (k && s) { const o = k * w + s; index.push(o - w - 1, o - 1, o - w, o - w, o - 1, o); } } });
    const g = this.g, f = (a: number[], size: number) => new BufferAttribute(new Float32Array(a), size); g.setAttribute("position", f(p, 3)); g.setAttribute("normal", f(n, 3)); g.setAttribute("uv", f(u, 2)); g.setAttribute("data", f(d, 4)); g.setIndex(index); const many = data.length / 6;
    this.at = new InstancedBufferAttribute(new Float32Array(many * 4), 4); this.turn = new InstancedBufferAttribute(new Float32Array(many * 2), 2); for (const a of [this.at, this.turn]) a.setUsage(DynamicDrawUsage); g.setAttribute("iAt", this.at); g.setAttribute("iTurn", this.turn); g.instanceCount = 0;
    this.mesh = put(g, skin(VERTEX), undefined, layer); this.mesh.visible = false;
  }
  /** Which of them are within reach of the eye, once it has moved a little. */
  update(x: number, y: number, z: number) {
    const lens = U.uLens.value as number; if (Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z) < 0.5 && lens === this.lens) return; this.eye.set(x, y, z); this.lens = lens;
    let c = 0; for (let o = 0; o < this.data.length; o += 6) { const d = this.data; if (Math.hypot(d[o] - x, d[o + 1] - y, d[o + 2] - z) * lens > this.reach) continue; this.at.setXYZW(c, d[o], d[o + 1], d[o + 2], d[o + 5]); this.turn.setXY(c, d[o + 3], d[o + 4]); c++; }
    this.g.instanceCount = c; this.mesh.visible = c > 0; if (c) this.at.needsUpdate = this.turn.needsUpdate = true;
  }
}
