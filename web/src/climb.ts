// Places on the eight walls of a turret, measured along the stairs: `s` runs along the walls from the left edge of the first that the
// stairs pass, upwards and to the right; `e` is the height above the stairs there. The painted garden, the Alphabet line and the red
// thread are all laid out with these.

import type { Matrix4 } from "three";
import { DECK, TURRET, TURRETS } from "./ring.ts";
import { rotY, turretSide, type V3 } from "./shell.ts";

const PI = Math.PI;
/** The breadth of a wall, the whole length of the eight, and how much the stairs rise from one to the next. */
export const WIDE = 2 * TURRET.inner * Math.tan(PI / 8), ROUND = WIDE * 8, RISE = (DECK * 45 * PI) / 180 / TURRET.climb;
/** How high the stairs are at the middle of a wall. The fourth is the first that they pass. */
export const tread = (k: number) => (DECK * (((k + 8 - 4) % 8) * 45 + 30)) / 390;
/** How high they are at a place along the walls. */
export const stairAt = (s: number) => tread(4) + RISE * (s / WIDE - 0.5);
/** The wall at a place along the stairs, and how far to the right of its middle that is. */
export const wallAt = (s: number) => { const n = Math.min(7, Math.max(0, Math.floor(s / WIDE))); return { k: (n + 4) % 8, x: s - (n + 0.5) * WIDE }; };
/** Where the middle of a wall is along the stairs. */
export const middle = (k: number) => (((k + 4) % 8) + 0.5) * WIDE;
/** A frame on a wall: x to the right of whoever looks at it, y up from the floor, z into the turret. */
export const wall = (turret: number, k: number): Matrix4 => turretSide(TURRETS[turret].a, k, TURRET.inner).multiply(rotY(PI));
/** A point in such a frame, in the world. */
export const from = (m: Matrix4, [x, y, z]: V3): V3 => { const e = m.elements; return [0, 1, 2].map((i) => e[i] * x + e[4 + i] * y + e[8 + i] * z + e[12 + i]) as V3; };
/** A place on the walls by its way along them and its height above the floor, so far before the wall. */
export const onWalls = (turret: number, s: number, y: number, z = 0): V3 => { const { k, x } = wallAt(s); return from(wall(turret, k), [x, y, z]); };

/** Something on a wall that one can ask about: a box in the wall's own frame, what it is called, and what one is told. */
export interface Told { m: Matrix4; lo: V3; hi: V3; says: string; tells: string; /** On the map of the Alphabet line: the station whose way lights up. */ lights?: number }

/** The same for a surface: `side` is the wall, `s` the way along, `across` from its middle, `stair` how high the stairs are there, and `way` the direction to the right. `ds` and `dt`: how `s` changes from one pixel to the next. */
export const ALONG = (turret: number) => { const t = TURRETS[turret], f = (v: number) => v.toFixed(5); return /* glsl */ `
    vec2 c_ = vP.xz-vec2(${f(t.x)},${f(t.z)}); float deg = mod(atan(c_.y,c_.x)-${f(t.a)}, 6.2831853)*57.29578, side = mod(floor(deg/45.+.5),8.), turn_ = side*.78539816+${f(t.a)}; vec3 way = vec3(-sin(turn_),0.,cos(turn_)); float across = dot(c_,way.xz), s = (mod(side+4.,8.)+.5)*${f(WIDE)}+across, stair = ${f(tread(4) - RISE / 2)}+s*${f(RISE / WIDE)}, ds = dot(dFdx(vP),way), dt = dot(dFdy(vP),way); bool over = abs(geo.y) > .2;`; };
