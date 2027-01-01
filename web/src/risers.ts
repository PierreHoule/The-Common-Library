// The stair from the gallery up to the sun room, over the passage to the north. Pure geometry.

import { Matrix4 } from "three";
import { frame, type Finish, type Part } from "./build.ts";
import { DECK, RISE, riseAt } from "./ring.ts";

/** The stair from the gallery to the sun room. It is lit with the Rotunda, whose light reaches it. */
export function risers(P: { stone: Part; brass: Part; glow: Part }, r: () => number) {
  const n = 13, run = (RISE.to - RISE.from) / (n - 1), up = (DECK - 3.3) / n, h = RISE.half + 0.1;
  {
    const m = frame(RISE.angle, 0).multiply(new Matrix4().makeRotationY(Math.PI)), f = (): Finish => ({ seed: r(), extra: [1, 0], bevel: 0.012 }), z0 = 7.72, top = DECK - 0.02;
    for (let k = 0; k < n; k++) P.stone.box(0, 3.3 + (k + 1) * up - 0.12, RISE.from + k * run + run / 2 + 0.012, h * 2, 0.24, run + 0.03, m, f());
    P.stone.poly([[-h, 3.302, z0], [h, 3.302, z0], [h, 3.302, RISE.from + 0.03], [-h, 3.302, RISE.from + 0.03]], [0, 1, 0], m, f());
    // A lamp under the ceiling, where one leaves the gallery.
    const l = frame(RISE.angle, 7.98, 5.4); P.brass.lathe([[0, 0.2], [0.075, 0.2], [0.08, 0.185], [0.05, 0.165], [0.016, 0.15], [0.016, 0.1], [0.07, 0.07], [0.074, 0.05], [0.0, 0.06]].reverse() as [number, number][], 16, l); P.glow.lathe(Array.from({ length: 15 }, (_, k): [number, number] => [Math.sin((k / 14) * Math.PI) * 0.066, -0.005 - Math.cos((k / 14) * Math.PI) * 0.066]), 28, l, { extra: [0.45, 0] });
    // The walls on either side, and the ceiling as far as the opening. A brass rail goes up with the steps.
    for (const s of [-1, 1]) { P.stone.poly([[s * h, 3.25, z0], [s * h, 3.25, RISE.to + 0.2], [s * h, top, RISE.to + 0.2], [s * h, top, z0]], [-s, 0, 0], m, { seed: r() }); P.brass.tube([[s * (h - 0.05), 4.18, 8.05], [s * (h - 0.05), 4.18, RISE.from], [s * (h - 0.05), riseAt(RISE.to) + 0.88, RISE.to]], 0.017, 8, m); for (let k = 0; k < 4; k++) { const z = RISE.from + 0.25 + k * 0.72; P.brass.tube([[s * (h - 0.05), riseAt(z) + 0.87, z], [s * (h - 0.04), riseAt(z) + 0.8, z], [s * h, riseAt(z) + 0.79, z]], 0.008, 6, m); } }
    P.stone.poly([[-h, 5.62, z0], [h, 5.62, z0], [h, 5.62, RISE.open], [-h, 5.62, RISE.open]], [0, -1, 0], m, f()); P.stone.poly([[-h, 5.62, RISE.open], [h, 5.62, RISE.open], [h, top, RISE.open], [-h, top, RISE.open]], [0, 0, 1], m, f()); P.stone.poly([[-h, top - 0.4, RISE.to + 0.05], [h, top - 0.4, RISE.to + 0.05], [h, top, RISE.to + 0.05], [-h, top, RISE.to + 0.05]], [0, 0, -1], m, f());
  }
}

