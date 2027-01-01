// The painted walls of the turret between the lobby and the villa: great libraries, and how they were lost. Seven pictures go up with the
// stairs, and two more at the top show what was saved. Here is where they hang; friezepaint.ts paints them, and `fresco` in
// outshade.ts paints the walls between them and the sky over them.

import { Matrix4 } from "three";
import { DECK, STORIED, TURRET, TURRETS } from "./ring.ts";
import { rotY, turretSide, type Kit } from "./shell.ts";

/** The sheet, and where the pictures lie on it: seven squares, and in the place of an eighth two narrow ones and two ribbons with words. */
export const WALLS = { w: 6144, h: 3072 }, CELL = 1536;
const square = (k: number): [number, number, number, number] => [(k % 4) * CELL + 2, Math.floor(k / 4) * CELL + 2, CELL - 4, CELL - 4];
export const PLACES = { nineveh: square(0), xianyang: square(1), alexandria: square(2), nalanda: square(3), baghdad: square(4), mani: square(5), sarajevo: square(6), dunhuang: [3 * CELL + 2, CELL + 2, 408, CELL - 4], timbuktu: [3 * CELL + 414, CELL + 2, 408, CELL - 4], lost: [3 * CELL + 826, CELL + 2, 706, 122], saved: [3 * CELL + 826, CELL + 128, 706, 122] } as const; export type Place = keyof typeof PLACES;
/** How high the stair is at the middle of a side of the turret: the fourth is the first that it passes. */
const tread = (k: number) => (DECK * (((k + 8 - 4) % 8) * 45 + 30)) / 390;
/** Where each hangs: the side of the turret, the middle of the picture across and upwards, and its size. */
export const HUNG: [Place, side: number, x: number, y: number, w: number, h: number][] = [
  ...(["nineveh", "xianyang", "alexandria", "nalanda", "baghdad", "mani", "sarajevo"] as Place[]).map((p, i): [Place, number, number, number, number, number] => { const k = (4 + i) % 8, s = k === 2 ? 1.12 : 1.24; return [p, k, 0, tread(k) + (k === 2 ? 1.74 : 2.06), s, s]; }),
  ["lost", 4, 0, tread(4) + 2.83, 1.14, 0.197], ["dunhuang", 3, -0.53, 7.42, 0.36, 1.35], ["timbuktu", 3, 0.53, 7.42, 0.36, 1.35], ["saved", 3, 0, 6.76, 0.62, 0.107],
];
/** The pictures, just before the walls. */
export function frieze(P: Kit) {
  const t = TURRETS[STORIED]; for (const [place, k, x, y, w, h] of HUNG) {
    const m = turretSide(t.a, k, TURRET.inner).multiply(rotY(Math.PI)) as Matrix4, [X, Y, W, H] = PLACES[place], first = P.inked.p.length / 3, z = 0.004, n = [0, 0, 1].map((_, i) => m.elements[8 + i]) as [number, number, number];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = m.elements, p = [x + (a * w) / 2, y + (b * h) / 2, z]; P.inked.vertex([0, 1, 2].map((i) => e[i] * p[0] + e[4 + i] * p[1] + e[8 + i] * p[2] + e[12 + i]) as [number, number, number], n, [(X + ((a + 1) / 2) * W) / WALLS.w, 1 - (Y + ((1 - b) / 2) * H) / WALLS.h], { seed: 0.3 }, [0, 0]); }
    P.inked.i.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}
