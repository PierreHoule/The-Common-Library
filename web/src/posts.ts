// Where in the Sorting Hall things are that move, change or can be clicked, each with the way it faces. The hall itself is in
// sorting.ts, its measures are in sortingplan.ts.

import { Matrix4 } from "three";
import { frame } from "./build.ts";
import { DESK } from "./plan.ts";
import { PARTY } from "./ring.ts";
import { move } from "./room.ts";
import { DEN, SORTING } from "./sortingplan.ts";

const D = Math.PI / 180, S = SORTING, turnY = (a: number) => new Matrix4().makeRotationY(a);
/** The whole hall, from the frame in which it was drawn: see joiner.ts. */
export const HALL = turnY(-Math.PI / 2);
/** A place in the room and the way it faces: x to the right of whoever looks at it, z towards them. 0 faces +z. */
export const at = (x: number, y: number, z: number, turn = 0) => move(x, y, z).multiply(turnY(turn));
/** A place in the hall by its angle and distance. z looks outwards, or towards the middle of the house. */
export const post = (t: number, r: number, y = 0, inwards = false) => HALL.clone().multiply(move(Math.cos(t * D) * r, y, Math.sin(t * D) * r)).multiply(turnY(Math.PI / 2 - t * D + (inwards ? Math.PI : 0)));
/** The middle of a side of the wall towards the Rotunda, seen from the hall. */
export const wallAt = (t: number) => post(t, S.inner);
/** The wall between the hall and the winter garden, seen from the hall: `r` from the middle of the house. */
const eastAt = (r: number, y: number, z: number) => HALL.clone().multiply(turnY(Math.PI / 4)).multiply(move(r, y, PARTY.thick + z));
/** The three trays on the counter: quotes, orders under way, orders filled. A slip lies across them. */
export const trayAt = (k: number) => post(-16.4 - k * 1.55, 21.35, 1.058, true).multiply(turnY(Math.PI / 2));
/** The dial for the disk, in the middle of the great case of pigeonholes. */
export const GAUGE = { y: S.gauge.y, r: 0.655 };
export const gaugeAt = () => eastAt(S.gauge.r, GAUGE.y, 0.4);
export const registerAt = () => wallAt(S.register.t).multiply(move(S.register.along, 1.43, 0.3)).multiply(new Matrix4().makeRotationX(0.4));
/** The door to the machine room of the lift, and the hatch by which goods come in. */
export const liftDoorAt = () => wallAt(S.lift.t);
export const hatchAt = () => wallAt(S.hatch.t);
/** The bells of the three: at the desk in the Rotunda, on the counter, and on the long table. */
export const BELLS = { librarian: () => frame(1.75, 2.02, DESK.height), registrar: () => post(-22.4, 21.25, 1.054, true).multiply(move(0.18, 0, 0)), cataloguer: () => post(24.25, 21.27, 0.954, true) };
/** The list of what lies in the Cellar: a ledger on Catalina's table. */
export const LEDGER = { t: 28.45, r: 21.28, y: 0.952 };
export const ledgerAt = () => post(LEDGER.t, LEDGER.r, LEDGER.y, true), LEDGER_BOX = [[-0.26, -0.02, -0.2], [0.26, 0.1, 0.24]];
/** An alcove of the androids' room, seen from the middle of the room. */
export const alcoveAt = (t: number) => post(t, DEN.alcove.r, 0, true);
/** From one number on the dial to the next, so that it holds at most twelve of them: 1, 2 or 5, or those with noughts. */
export function marks(most: number) { for (let ten = 1; ; ten *= 10) for (const n of [1, 2, 5]) if (most <= 12 * n * ten) return n * ten; }
