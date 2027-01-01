// The words that are laid on walls, doors and beams, one below another on a sheet of their own, and the shapes that show them.

import { Matrix4, Vector3 } from "three";
import type { Finish, Part } from "./build.ts";

type V3 = [number, number, number];
/** The rooms for the androids and their machines, behind doors in the inner wall: where each is, seen from the middle. The androids' own room is entered from the Sorting Hall. */
export const ROOMS: [number, string][] = [[-30, "Stores"], [30, "Androids"], [165, "Lift maintenance"], [195, "Lamp room"], [240, "Lamp room"], [300, "Post room"]];
/** The names of the four wings, as they are written on the signs in the arches between them. */
export const SIGNS = ["Winter Garden", "SORTING HALL", "LOBBY", "SELECTED COLLECTION"];
/** The names over the porch of the observatory and round the temple. */
export const NAMES = ["OBSERVATORY", "MEMORIAL TO LOST BOOKS"];
export const WORDS = [...ROOMS.map(([, name]) => name), ...SIGNS, ...NAMES];
/** A rectangle that shows one of those words. */
export function word(P: Part, k: number, corners: V3[], n: V3, m: Matrix4, tone = 1) { const f: Finish = { seed: 0.5, extra: [tone, 0] }, a = new Vector3(), first = P.p.length / 3, N = new Vector3(...n).transformDirection(m), row = 1 - k / WORDS.length, low = row - 1 / WORDS.length; ([[0, low], [1, low], [1, row], [0, row]] as [number, number][]).forEach((uv, j) => { a.set(...corners[j]).applyMatrix4(m); P.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], uv, f); }); P.i.push(first, first + 1, first + 2, first, first + 2, first + 3); }
/** How much of a row the capitals take: they stand in the middle of it. */
const USED = 0.62;
/** A name on a beam that looks along z, `wide` for the whole row. `bent`: how far the middle of a round beam lies behind it, or nothing for a straight one. */
export function named(P: Part, name: string, m: Matrix4, wide: number, tone = 1, bent = 0) {
  const k = WORDS.indexOf(name), h = ((wide / 1024) * 128 * USED) / 2, n = bent ? 24 : 1, mid = 1 - (k + 0.5) / WORDS.length, dv = USED / 2 / WORDS.length, f: Finish = { seed: 0.5, extra: [tone, 0] }, first = P.p.length / 3, a = new Vector3(), N = new Vector3();
  for (let j = 0; j <= n; j++) for (const s of [-1, 1]) { const x = (j / n - 0.5) * wide, g = bent ? x / bent : 0; if (bent) a.set(Math.sin(g) * bent, s * h, Math.cos(g) * bent - bent); else a.set(x, s * h, 0); a.applyMatrix4(m); N.set(Math.sin(g), 0, Math.cos(g)).transformDirection(m); P.vertex([a.x, a.y, a.z], [N.x, N.y, N.z], [j / n, mid + s * dv], f); }
  for (let j = 0; j < n; j++) { const o = first + j * 2; P.i.push(o, o + 2, o + 3, o, o + 3, o + 1); }
}
