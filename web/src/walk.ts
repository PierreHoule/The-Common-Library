// Where a visitor can stand, and how they move. Plain arithmetic, so it can be tested without a browser.

import { ARCHES, byLanding, CABINETS, CASE, depth, DESK, EDGE, FACETS, GALLERY, LANDING, LECTERN, LIFT, STAIR, STAIR_X, STAIR_Z, STEP } from "./plan.ts";
import { car, outer } from "./ring.ts";

const BODY = 0.24, TAU = Math.PI * 2;
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;

/** Position on the stair: distance from its pole, and angle climbed from the foot. */
function onStair(x: number, z: number) {
  const dx = x - STAIR_X, dz = z - STAIR_Z;
  return { r: Math.hypot(dx, dz), climbed: wrap(Math.atan2(dz, dx) - (STAIR.angle - STAIR.steps * STAIR.turn)) };
}
const LAST = STAIR.steps * STAIR.turn;

/** Set while the visitor is in the Closed Stacks, which have a plan of their own. */
export const world = { ground: null as ((x: number, z: number, y: number) => number | null) | null };

/** The floor height at a point for someone whose feet are at `y`, or null if they cannot stand there. */
export function floor(x: number, z: number, y: number): number | null {
  if (world.ground) return world.ground(x, z, y);
  // The sun room, the wings and the garden have a plan of their own.
  const o = outer(x, z, y); if (o !== undefined) return o;
  // Into the car of the lift, whose gates open for whoever comes near.
  if (x < -0.7 && z > 9 && z < 12) return y < 0.42 && ((Math.abs(car.y) < 0.05 && Math.hypot(x - LIFT.x, z - LIFT.z) < LIFT.car - BODY - 0.05) || (x > (Math.abs(car.y) < 0.05 ? LIFT.x : -1.06) && Math.abs(z - LIFT.z) < LIFT.half - BODY + 0.06)) ? 0 : null;
  const s = onStair(x, z), d = depth(x, z);
  if (y > LANDING.y - 0.42) {
    // The gap over the landing widens from between its posts to the walk behind them, so that whoever turns out of it is never on ground that does not count.
    const [a, b] = byLanding(x, z), near = Math.hypot(x - STAIR_X, z - STAIR_Z) < 2.2, aside = Math.abs(a - LANDING.mid);
    if (y > GALLERY - 0.42 && d < CASE - BODY && d > EDGE + (near ? Math.min(0.12 + BODY, Math.max(-0.1, (aside - 0.2) * 5 - 0.1)) : 0.12 + BODY)) return GALLERY;
    if (a > 0 && b > -0.05 && (a / (LANDING.wide - 0.2)) ** 2 + (b / (LANDING.deep - 0.2)) ** 2 < 1) return LANDING.y;
  }
  if (s.r < STAIR.outer + 0.16) {
    if (s.climbed < LAST) {
      const h = Math.min(LANDING.y, (s.climbed / STAIR.turn + 0.5) * STAIR.rise);
      if (Math.abs(h - y) < 0.42) return s.r > 0.27 && (s.r < STAIR.outer - 0.2 || s.climbed < 0.35) ? h : null;
      return null;
    }
    if (y < 0.42) return s.r > 0.27 ? 0 : null;               // the open side, at the foot, under the landing
    return null;
  }
  if (y > 0.42) return null;
  const r = Math.hypot(x, z);
  for (const a of ARCHES) {
    const g = a.corner * STEP, along = x * Math.cos(g) + z * Math.sin(g), across = -x * Math.sin(g) + z * Math.cos(g);
    if (along > CASE - BODY - 0.3) return Math.abs(across) < 1 - BODY - 0.05 && along < 12.8 ? 0 : along < 7.1 && d < CASE - BODY ? 0 : null;
  }
  if (d > CASE - BODY) return null;
  for (let k = 1; k < FACETS; k += 2) if (Math.hypot(x - Math.cos(k * STEP) * (EDGE + 0.1), z - Math.sin(k * STEP) * (EDGE + 0.1)) < 0.12 + BODY) return null;
  const a = wrap(Math.atan2(z, x)), gap = a > (DESK.gap[0] + 0.45) * STEP && a < (DESK.gap[1] + 0.55) * STEP;
  if (r > DESK.inner - BODY && r < DESK.outer + BODY + 0.05 && !gap) return null;
  for (const c of CABINETS) {
    const along = x * Math.cos(c.angle) + z * Math.sin(c.angle) - c.d, across = -x * Math.sin(c.angle) + z * Math.cos(c.angle);
    if (Math.abs(along) < 0.36 + BODY && Math.abs(across) < 1.04 + BODY) return null;
  }
  const lx = Math.cos(LECTERN.angle), lz = Math.sin(LECTERN.angle), across = z * lx - x * lz;
  if (Math.abs(x * lx + z * lz - LECTERN.d) < LECTERN.half + BODY && across > LECTERN.left - BODY && across < LECTERN.right + BODY) return null;
  return 0;
}

/** What stands in the way but does not stay in one place: the librarian, and the ram of their platform. */
export const others: { x: number; y: number; z: number; r: number }[] = [];
/** Nobody walks into them, but anybody already too near may step away. */
const met = (x: number, z: number, from: { x: number; y: number; z: number }) => !world.ground && others.some((o) => { if (o.r <= 0 || Math.abs(o.y - from.y) > 1) return false; const d = Math.hypot(x - o.x, z - o.z); return d < o.r + BODY && d < Math.hypot(from.x - o.x, from.z - o.z); });

/** Move by (dx, dz), sliding along whatever is in the way. */
export function step(p: { x: number; y: number; z: number }, dx: number, dz: number) {
  const length = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(length / 0.05));
  for (let k = 0; k < n; k++) {
    let moved = false;
    for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.3, -1.3]) {
      const c = Math.cos(turn), s = Math.sin(turn), x = p.x + ((dx * c - dz * s) * c) / n, z = p.z + ((dx * s + dz * c) * c) / n, y = met(x, z, p) ? null : floor(x, z, p.y);
      if (y !== null) { p.x = x; p.z = z; p.y = y; moved = true; break; }
    }
    if (!moved) return k > 0;
  }
  return true;
}
