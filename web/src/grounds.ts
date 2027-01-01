// What people have put in the garden: benches, lamp posts and the round temple across the water. Pure geometry.

import { CatmullRomCurve3, Matrix4, Vector3 } from "three";
import { dice, type Finish } from "./build.ts";
import { pads } from "./dronebuild.ts";
import { placeObservatory } from "./observatory.ts";
import { move } from "./room.ts";
import { SEATS } from "./hillgarden.ts";
import { placeMaze } from "./maze.ts";
import { placePortals } from "./portals.ts";
import { placeMarks } from "./waymarks.ts";
import { named } from "./words.ts";
import { placeLost } from "./lostbooks.ts";
import { BENCHES, POSTS, TEMPLE, templeFloor } from "./ring.ts";
import { column, kit, lantern, outward, rotY, rotZ, type Kit, type V2, type V3 } from "./shell.ts";

const PI = Math.PI, TAU = PI * 2;

/** An oak bench gone grey, with a back that rises in the middle and arms that roll over. It looks along z. */
function bench(P: Kit, m: Matrix4, r: () => number) {
  const w = 1.86, f = (more: Finish = {}): Finish => ({ seed: r(), grain: 0, bevel: 0.006, ...more }), up = () => f({ grain: 1 }), T = P.teak;
  // The line of the back: level at the ends, then a curve up to the middle.
  const crest = (x: number) => { const t = Math.min(1, Math.abs(x) / (w / 2)); return 0.86 + 0.2 * (0.5 + 0.5 * Math.cos(Math.min(1, t * 1.25) * PI)) + 0.04 * Math.max(0, t - 0.8) * 5; }, lean = (y: number) => -0.23 - (y - 0.42) * 0.17;
  P.dressed.box(0, -0.06, 0.02, 2.3, 0.18, 0.92, m, { seed: r(), extra: [1, 0], bevel: 0.015 });
  for (const s of [-1, 1]) {
    T.box(s * (w / 2 - 0.035), 0.345, 0.25, 0.07, 0.63, 0.07, m, up()); T.box(s * (w / 2 - 0.035), 0.24, -0.23, 0.07, 0.42, 0.07, m, up());
    T.box(s * (w / 2 - 0.035), 0.66, -0.23 - 0.045, 0.066, 0.52, 0.066, m, up()); T.box(s * (w / 2 - 0.035), 0.17, 0.01, 0.045, 0.05, 0.42, m, f({ grain: 2 })); T.box(s * (w / 2 - 0.035), 0.37, 0.01, 0.05, 0.08, 0.42, m, f({ grain: 2 }));
    // An arm ends in a scroll, before and behind.
    T.box(s * (w / 2 - 0.03), 0.665, 0.0, 0.085, 0.035, 0.6, m, f({ grain: 2 })); const q = m.clone().multiply(move(s * (w / 2 - 0.03), 0.645, 0.3)).multiply(rotZ(PI / 2)); T.lathe([[0, -0.045], [0.038, -0.045], [0.044, -0.03], [0.044, 0.03], [0.038, 0.045], [0, 0.045]], 14, q, f());
    for (const z of [-0.09, 0.05]) T.box(s * (w / 2 - 0.035), 0.53, z, 0.03, 0.25, 0.022, m, up());
  }
  for (const z of [0.25, -0.23]) T.box(0, 0.375, z, w - 0.14, 0.075, 0.035, m, f()); T.box(0, 0.17, 0.0, w - 0.1, 0.045, 0.04, m, f());
  for (let k = 0; k < 7; k++) T.box(0, 0.43 - Math.sin((k / 6) * PI) * 0.012, 0.275 - k * 0.077, w, 0.024, 0.062, m, f());
  // The back: a low rail, upright slats, and the crest in short lengths that follow the curve.
  T.box(0, 0.53, lean(0.53), w - 0.1, 0.05, 0.034, m, f());
  for (let k = 1; k < 19; k++) { const x = -w / 2 + (k * w) / 19, y1 = crest(x) - 0.02, y0 = 0.55; T.poly([[x - 0.022, y0, lean(y0) + 0.01], [x + 0.022, y0, lean(y0) + 0.01], [x + 0.022, y1, lean(y1) + 0.01], [x - 0.022, y1, lean(y1) + 0.01]], [0, 0.17, 1], m, up()); T.poly([[x - 0.022, y0, lean(y0) - 0.01], [x + 0.022, y0, lean(y0) - 0.01], [x + 0.022, y1, lean(y1) - 0.01], [x - 0.022, y1, lean(y1) - 0.01]], [0, -0.17, -1], m, up()); for (const s of [-1, 1]) T.poly([[x + s * 0.022, y0, lean(y0) - 0.01], [x + s * 0.022, y0, lean(y0) + 0.01], [x + s * 0.022, y1, lean(y1) + 0.01], [x + s * 0.022, y1, lean(y1) - 0.01]], [s, 0, 0], m, up()); }
  const n = 26, seed = r(); for (let k = 0; k < n; k++) {
    const x0 = -w / 2 + (k * w) / n, x1 = x0 + w / n, a = crest(x0), b = crest(x1), at = (x: number, y: number, dy: number, dz: number): V3 => [x, y + dy, lean(y) + dz], F: Finish = { seed, grain: 0 };
    T.poly([at(x0, a, 0.04, 0.024), at(x1, b, 0.04, 0.024), at(x1, b, 0.04, -0.024), at(x0, a, 0.04, -0.024)], [-(b - a), x1 - x0, 0], m, F); T.poly([at(x0, a, -0.04, 0.024), at(x1, b, -0.04, 0.024), at(x1, b, -0.04, -0.024), at(x0, a, -0.04, -0.024)], [b - a, -(x1 - x0), 0], m, F);
    for (const s of [-1, 1]) T.poly([at(x0, a, -0.04, s * 0.024), at(x1, b, -0.04, s * 0.024), at(x1, b, 0.04, s * 0.024), at(x0, a, 0.04, s * 0.024)], [0, 0, s], m, F);
  }
}

/** A cast-iron lamp post. Its light is 2.72 m above the ground. */
function post(P: Kit, m: Matrix4, r: () => number, hue = 0) {
  const f = (): Finish => ({ seed: r() });
  P.dressed.box(0, -0.08, 0, 0.5, 0.24, 0.5, m, { seed: r(), extra: [1, 0], bevel: 0.02 });
  P.iron.lathe([[0.17, 0.04], [0.17, 0.09], [0.145, 0.12], [0.135, 0.34], [0.15, 0.37], [0.15, 0.4], [0.105, 0.44], [0.08, 0.52]] as V2[], 8, m, f());
  P.iron.lathe([[0.075, 0.5], [0.085, 0.54], [0.062, 0.6], [0.05, 0.7], [0.04, 1.7], [0.05, 1.73], [0.058, 1.77], [0.044, 1.81], [0.034, 1.9], [0.03, 2.12], [0.05, 2.16], [0.056, 2.2], [0.03, 2.24]] as V2[], 16, m, f());
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; P.iron.tube([[Math.cos(a) * 0.053, 0.66, Math.sin(a) * 0.053], [Math.cos(a) * 0.041, 1.68, Math.sin(a) * 0.041]], 0.007, 5, m); }
  // The bar for the lamplighter's ladder, and the four arms that hold the lamp.
  P.iron.tube([[-0.26, 2.02, 0], [0.26, 2.02, 0]], 0.013, 7, m); for (const s of [-1, 1]) P.iron.lathe([[0, -0.03], [0.022, -0.018], [0.026, 0], [0.022, 0.018], [0, 0.03]] as V2[], 10, m.clone().multiply(move(s * 0.27, 2.02, 0)).multiply(rotZ(PI / 2)));
  for (let k = 0; k < 4; k++) { const q = m.clone().multiply(rotY((k * PI) / 2 + PI / 4)); P.iron.tube(new CatmullRomCurve3([[0.03, 2.2, 0], [0.12, 2.24, 0], [0.18, 2.34, 0], [0.165, 2.45, 0]].map(([x, y, z]) => new Vector3(x, y, z))).getPoints(8).map((p): V3 => [p.x, p.y, p.z]), 0.009, 5, q); }
  lantern(P, m.clone().multiply(move(0, 2.72, 0)), 1.5, 0, hue); P.iron.lathe([[0, 3.32], [0.018, 3.29], [0.03, 3.25], [0.012, 3.21], [0.02, 3.17]].reverse() as V2[], 10, m);
}

/** The round temple: three steps, eight columns, a beam, and a shallow dome of lead. */
function temple(P: Kit, r: () => number) {
  const m = move(TEMPLE.x, templeFloor, TEMPLE.z).multiply(rotY(0.06)), S = P.dressed, f = (more: Finish = {}): Finish => ({ seed: r(), extra: [1, 0], bevel: 0.015, ...more }), high = 3.05;
  for (const [k, R] of [3.5, 3.78, 4.06].entries()) S.lathe([[R - 0.02, -0.9], [R - 0.02, -0.055 - k * 0.168], [R + 0.02, -0.05 - k * 0.168], [R + 0.02, -0.012 - k * 0.168], [R, -k * 0.168], [R - 0.4, -k * 0.168]] as V2[], 72, m, f());
  P.paving.poly(Array.from({ length: 40 }, (_, k): V3 => [Math.cos((k / 40) * TAU) * 3.35, 0.003, Math.sin((k / 40) * TAU) * 3.35]), [0, 1, 0], m, { seed: 0.4 });
  for (let k = 0; k < 8; k++) { const a = (k * PI) / 4; column(S, move(TEMPLE.x + Math.cos(a) * TEMPLE.columns, templeFloor, TEMPLE.z + Math.sin(a) * TEMPLE.columns).multiply(rotY(-a + PI / 2)), 0.2, high, r()); }
  const c = TEMPLE.columns, y = high;
  S.lathe([[c - 0.2, y + 0.74], [c - 0.2, y], [c + 0.2, y], [c + 0.2, y + 0.12], [c + 0.225, y + 0.125], [c + 0.225, y + 0.24], [c + 0.25, y + 0.26], [c + 0.21, y + 0.29], [c + 0.21, y + 0.62], [c + 0.3, y + 0.68], [c + 0.32, y + 0.72], [c + 0.46, y + 0.76], [c + 0.48, y + 0.84], [c + 0.42, y + 0.9], [c + 0.1, y + 0.94]] as V2[], 72, m, f());
  for (let k = 0; k < 66; k++) S.box(0, y + 0.695, c + 0.27, 0.09, 0.07, 0.11, m.clone().multiply(rotY((k / 66) * TAU)), f({ bevel: 0.006 }));
  // The dome, with ribs over the lead, and coffers within.
  const R = c + 0.12, rise = 1.6, arc = (k: number, n: number, d = 0): V2 => [Math.cos((k / n) * (PI / 2)) * (R + d), y + 0.94 + Math.sin((k / n) * (PI / 2)) * (rise + d)];
  P.lead.lathe([[R, y + 0.92], ...Array.from({ length: 15 }, (_, k) => arc(k, 14))] as V2[], 64, m, { seed: 0.3 });
  for (let k = 0; k < 16; k++) P.lead.tube(Array.from({ length: 12 }, (_, j): V3 => { const [d, h] = arc(j, 12, 0.012); return [d, h, 0]; }), 0.028, 5, m.clone().multiply(rotY((k / 16) * TAU)), { seed: r() });
  const inner = (k: number): V2 => [Math.cos((k / 14) * (PI / 2)) * (c - 0.2), y + 0.72 + Math.sin((k / 14) * (PI / 2)) * (rise - 0.12)]; S.lathe(Array.from({ length: 15 }, (_, k) => inner(k)).reverse(), 48, m, f({ ao: 0.8 }));
  for (let j = 1; j < 10; j += 2) { const [d, h] = inner(j); S.tube(Array.from({ length: 48 }, (_, k): V3 => [Math.cos((k / 48) * TAU) * (d - 0.02), h - 0.02, Math.sin((k / 48) * TAU) * (d - 0.02)]), 0.032, 6, m, f({ ao: 0.8 }), true); }
  for (let k = 0; k < 16; k++) S.tube(Array.from({ length: 9 }, (_, j): V3 => { const [d, h] = inner(1 + j); return [d - 0.02, h - 0.02, 0]; }), 0.028, 6, m.clone().multiply(rotY((k / 16) * TAU)), f({ ao: 0.8 }));
  P.gilt.lathe([[0.12, 0], [0.16, 0.03], [0.1, 0.08], [0.06, 0.12], [0.11, 0.18], [0.14, 0.27], [0.12, 0.38], [0.06, 0.48], [0, 0.54]] as V2[], 18, m.clone().multiply(move(0, y + 0.92 + rise, 0)), { seed: 0.2 });
  // Its name, three times round the beam, with a star between.
  for (let k = 0; k < 3; k++) { const a = TEMPLE.front + (k * TAU) / 3, q = (g: number) => outward(g, c + 0.214).premultiply(move(TEMPLE.x, templeFloor + y + 0.455, TEMPLE.z)); named(P.written, "MEMORIAL TO LOST BOOKS", q(a), 4.5, 1, c + 0.214); for (let j = 0; j < 8; j++) P.gilt.poly([[-0.02, 0, 0.012], [0.02, 0, 0.012], [0, j % 2 ? 0.06 : 0.11, 0.004]], [0, 0, 1], q(a + PI / 3).multiply(rotZ((j / 8) * TAU)), { seed: 0.4 }); }
}

export function buildGrounds(): Kit {
  const P = kit(), r = dice(1753);
  const later = dice(1610); BENCHES.forEach((b, k) => bench(P, outward(b.look, 0).setPosition(b.x, b.y, b.z), k < BENCHES.length - SEATS.length ? r : later));
  for (const p of POSTS) post(P, move(p.x, p.y, p.z).multiply(rotY(r() * TAU)), r, p.hue);
  temple(P, r); pads(P); placeObservatory(P); placeMarks(P); placePortals(P); placeMaze(P); placeLost(P); return P;
}
