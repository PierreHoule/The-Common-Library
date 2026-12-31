// A drawing that lies rolled up on a table and is unrolled, for the film: see `sheet` in filmplan.ts. The library itself has none.

import { BufferAttribute, BufferGeometry, SRGBColorSpace, TextureLoader, type Mesh } from "three";
import type { Shot } from "./filmplan.ts";
import { ANNEXE, put, scene, surface } from "./stage.ts";

const FINE = 480, /** How tightly it is rolled in the middle, and how far apart two turns are, in metres. */ CORE = 0.0065, TURN = 0.0011;
export class Sheet {
  private mesh: Mesh; private g = new BufferGeometry(); private own: NonNullable<Shot["sheet"]>;
  private constructor(own: NonNullable<Shot["sheet"]>, mesh: (g: BufferGeometry) => Mesh) {
    this.own = own; const uv: number[] = [], data: number[] = [], index: number[] = [];
    for (let k = 0; k <= FINE; k++) for (const v of [0, 1]) { uv.push(k / FINE, v); data.push(1, 0.5, 0, 0); if (k < FINE) { const a = 2 * k; if (!v) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    this.g.setAttribute("position", new BufferAttribute(new Float32Array(6 * (FINE + 1)), 3)); this.g.setAttribute("normal", new BufferAttribute(new Float32Array(6 * (FINE + 1)), 3));
    this.g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); this.g.setAttribute("data", new BufferAttribute(new Float32Array(data), 4)); this.g.setIndex(index);
    this.mesh = mesh(this.g); this.mesh.matrix.makeRotationY((own.turn * Math.PI) / 180).setPosition(...own.at); this.mesh.matrixWorldNeedsUpdate = true;
  }
  static async lay(own: NonNullable<Shot["sheet"]>, sharp: number) {
    const t = await new TextureLoader().loadAsync(own.picture); t.colorSpace = SRGBColorSpace; t.anisotropy = sharp;
    return new Sheet(own, (g) => put(g, surface("drawn", [t]), scene, ANNEXE));
  }
  /** Unroll it, from the reader's left: 0 is all rolled up, 1 lies flat. */
  open(out: number) {
    const [w, h] = this.own.size, flat = Math.max(0.012, Math.min(1, out) * w), rest = w - flat, R = Math.sqrt(CORE * CORE + (TURN * rest) / Math.PI), p = this.g.getAttribute("position") as BufferAttribute, n = this.g.getAttribute("normal") as BufferAttribute;
    for (let k = 0; k <= FINE; k++) {
      const a = (k / FINE) * w - flat; let x = flat + a, y = 0, s = 0, c = 1;
      if (a > 0) { const r = Math.sqrt(Math.max(R * R - (TURN * a) / Math.PI, 1e-8)), o = ((R - r) * 2 * Math.PI) / TURN; s = Math.sin(o); c = Math.cos(o); x = flat + r * s; y = R - r * c; }
      for (const v of [0, 1]) { p.setXYZ(2 * k + v, x - w / 2, y, (0.5 - v) * h); n.setXYZ(2 * k + v, -s, c, 0); }
    }
    p.needsUpdate = n.needsUpdate = true;
  }
  away() { this.mesh.removeFromParent(); this.g.dispose(); }
}
