// The drone: how large it is and how it flies. Plain arithmetic, tested without a browser. Lengths are in metres. In its own
// coordinates it looks along -z, as whoever sits in it does when they have not turned their head, and stands on y = 0.

import type { Pad } from "./ring.ts";

/** Its hull, the four rings its propellers turn in, and where the eyes of whoever sits in it are. */
export const DRONE = { fans: { x: 1.13, front: -0.98, back: 1.02, r: 0.52, y: 0.8, deep: 0.17 }, hull: { front: -1.42, back: 1.5, wide: 0.47 }, eye: [0, 1.34, 0.12] as [number, number, number],
  /** So far from its middle nothing may be, and so far from it one stands to get in. */ reach: 2.2, side: 1.78 };
/** How fast it goes, how gently it gathers way and comes to rest, how hard it brakes before something, how far from the house it may go and how high. */
export const FLIGHT = { speed: 8.5, most: 18, rise: 3.8, gather: 0.85, rest: 1.25, brake: 6.5, range: 150, ceiling: 46, over: 0.8,
  /** In the air its nose hangs a little, always by as much, so that it hides less of what lies ahead and below. It levels out as it lands. */ trim: 0.17 };

/** What stands under a circle: the highest and the lowest of it, and whether that is water. */
export interface Under { hi: number; lo: number; wet: boolean }
export type Survey = (x: number, z: number, r: number) => Under;
export interface Drone { x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number; /** How far it leans, forward and to the side. */ pitch: number; roll: number; /** From 0, when its propellers stand still, to 1. */ run: number; landed: boolean }
/** What whoever sits in it wants: to the side, ahead and up, each from -1 to 1, seen the way they look. */
export interface Wish { side: number; ahead: number; up: number; look: number; speed: number; /** Turn the hull to where they look. */ turn?: boolean }

export const parked = (p: Pad): Drone => ({ x: p.x, y: p.y, z: p.z, yaw: p.look, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, run: 0, landed: true });
const swing = (a: number) => { const t = Math.PI * 2; return (((a + Math.PI) % t) + t) % t - Math.PI; };
/** Whether one could land there: on something level and dry. */
export const level = (u: Under) => !u.wet && u.hi - u.lo < 0.34;
/** How far down it may come over a place: on to it, if one can land there, and otherwise to a little above it. */
const least = (u: Under) => u.hi + (level(u) ? 0 : FLIGHT.over);

/** How it may turn aside where it all but touches something: as little as will do. */
const NUDGES = [0, 0.08, -0.08, 0.16, -0.16, 0.3, -0.3, 0.5, -0.5, 0.75, -0.75, 1, -1, 1.3, -1.3];
const STEP = 0.7, TURNS = [0, 0.3, -0.3, 0.62, -0.62, 0.95, -0.95, 1.3, -1.3];
/**
 * How fast it may go in a direction, given what lies there: what rises gently it can climb over, but it has to be up in time, and
 * before a wall it has to be able to stop. `up`: how high it should be on the way.
 */
function free(d: Drone, survey: Survey, dx: number, dz: number, speed: number) {
  const { brake, range } = FLIGHT, far = (speed * speed) / (2 * brake) + 1.2, here = survey(d.x, d.z, DRONE.reach).hi; let was = here, most = speed, up = -Infinity;
  const top = (s: number) => { const x = d.x + dx * s, z = d.z + dz * s; return Math.hypot(x, z) > range && Math.hypot(x, z) > Math.hypot(d.x, d.z) ? Infinity : survey(x, z, DRONE.reach + Math.min(0.4, s * 0.13)).hi; };
  for (let s = STEP * 0.5; s < far + STEP; s += STEP) {
    const hi = top(s);
    if (hi > d.y - 0.3) {
      // A wall, and how near it is.
      if (hi - was > 2.1) { let a = Math.max(0, s - STEP), b = s; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (top(m) - was > 2.1) b = m; else a = m; } const left = Math.max(0, a - 0.2); return { most: Math.min(most, Math.sqrt(2 * brake * left), left * 3.5 + 0.02), up }; }
      up = Math.max(up, hi + 0.7); most = Math.min(most, Math.max(0.5, (Math.max(0.1, s - 0.4) / Math.max(0.05, hi + 0.45 - d.y)) * FLIGHT.rise * 0.8));
    }
    was = hi;
  }
  return { most, up };
}

/** Fly on for a moment. */
export function fly(d: Drone, w: Wish, dt: number, survey: Survey) {
  const { rise, gather, rest, ceiling, brake } = FLIGHT, l = Math.hypot(w.side, w.ahead), under = survey(d.x, d.z, DRONE.reach), low = least(under), off = d.y - under.hi;
  if (d.landed) {
    d.vx = d.vz = d.vy = 0;
    // Any key but the one for down wakes it. It has to be off the ground before it goes anywhere.
    d.run = Math.max(0, Math.min(1, d.run + (l || w.up > 0 ? dt / 0.9 : -dt / 3.2))); lean(d, 0, 0, dt); if (!(l || w.up > 0) || d.run < 1) return; d.landed = false;
  }
  d.run = Math.min(1, d.run + dt);
  // Where they want to go, and what is in the way there.
  const c = Math.cos(w.look), s = Math.sin(w.look), lifting = l > 0 && off < 0.5, k = l ? (w.speed * Math.min(1, Math.max(0, (off - 0.15) / 0.9))) / l : 0, wx = (c * w.side + s * w.ahead) * k, wz = (s * w.side - c * w.ahead) * k;
  const ease = 1 - Math.exp(-dt / (l ? gather : rest)); let vx = d.vx + (wx - d.vx) * ease, vz = d.vz + (wz - d.vz) * ease, up = -Infinity;
  const v = Math.hypot(vx, vz);
  if (v > 0.02) {
    const ax = vx / v, az = vz / v; let best = -1, bx = 0, bz = 0;
    for (const t of TURNS) {
      const ct = Math.cos(t), st = Math.sin(t), dx = ax * ct - az * st, dz = ax * st + az * ct, f = free(d, survey, dx, dz, v * ct), got = f.most;
      if (got > best + 0.02) { best = got; bx = dx * got; bz = dz * got; up = f.up; }
      if (!t && got > v * 0.97) break;
      if (best > v * ct) break;                     // the others lead further round and are no faster
    }
    // It swerves smoothly, and brakes as hard as it has to.
    const turn = 1 - Math.exp(-dt * 7); vx += (bx - vx) * turn; vz += (bz - vz) * turn; const now = Math.hypot(vx, vz); const to = Math.max(Math.min(now, best), Math.hypot(d.vx, d.vz) - brake * 1.6 * dt); if (now > 0) { vx *= to / now; vz *= to / now; }
  }
  // Up and down.
  let wish = lifting ? Math.max(w.up, 0.55) : w.up; wish *= rise * (w.speed > 11 ? 1.6 : 1); let vy = d.vy + (wish - d.vy) * (1 - Math.exp(-dt / (wish ? 0.45 : 0.7)));
  if (up > d.y) vy = Math.max(vy, Math.min(rise, (up - d.y) * 2.4)); if (d.y < low) vy = Math.max(vy, Math.min(rise, (low - d.y) * 2.2));
  vy = Math.max(vy, -Math.sqrt(2 * 2.6 * Math.max(0, d.y - low)) - (level(under) && w.up < 0 ? 0.12 : 0)); vy = Math.min(vy, Math.sqrt(2 * 2.6 * Math.max(0, ceiling - d.y)));
  const leanX = (vx - d.vx) / dt, leanZ = (vz - d.vz) / dt; [d.vx, d.vy, d.vz] = [vx, vy, vz];
  // Whatever happens, it never goes where it does not fit.
  const y = d.y + vy * dt; let fits = false;
  for (const t of NUDGES) { const ct = Math.cos(t), st = Math.sin(t), gx = (vx * ct - vz * st) * ct, gz = (vx * st + vz * ct) * ct, x = d.x + gx * dt, z = d.z + gz * dt; if (Math.max(y, d.y) < survey(x, z, DRONE.reach).hi - 0.12 || (Math.hypot(x, z) > FLIGHT.range && Math.hypot(x, z) > Math.hypot(d.x, d.z))) continue; d.x = x; d.z = z; d.vx = gx; d.vz = gz; fits = true; break; }
  if (!fits) d.vx = d.vz = 0;
  const floor = survey(d.x, d.z, DRONE.reach); d.y = Math.max(y, floor.hi);
  if (d.y <= floor.hi + 0.004 && level(floor) && w.up <= 0 && !l && Math.hypot(d.vx, d.vz) < 0.6) { d.landed = true; d.y = floor.hi; d.vx = d.vy = d.vz = 0; }
  // The hull turns after the eyes, and leans into its way.
  if (l || w.turn) { const a = swing(w.look - d.yaw); d.yaw += Math.sign(a) * Math.min(Math.abs(a) * (1 - Math.exp(-dt * 2.6)), dt * 1.5); }
  const ch = Math.cos(d.yaw), sh = Math.sin(d.yaw), lx = d.vx * 0.55 + leanX * 0.45, lz = d.vz * 0.55 + leanZ * 0.45, low_ = Math.min(1, Math.max(0, d.y - floor.hi) / 1.2); lean(d, (FLIGHT.trim + (sh * lx - ch * lz) * 0.009) * low_, (ch * lx + sh * lz) * 0.021 * low_, dt);
}
/** It stands with nobody in it: its propellers run down, and it levels out. */
export function rest(d: Drone, dt: number) { d.run = Math.max(0, d.run - dt / 3.2); lean(d, 0, 0, dt); }
function lean(d: Drone, pitch: number, roll: number, dt: number) { const k = 1 - Math.exp(-dt * 2.4), hold = (v: number, most: number) => Math.max(-most, Math.min(most, v)); d.pitch += (hold(pitch, FLIGHT.trim + 0.07) - d.pitch) * k; d.roll += (hold(roll, 0.17) - d.roll) * k; }

/**
 * Where it is seen, and where the eyes in it are: a seventh of a second behind, as if on two soft springs, one after the other. So whatever
 * it has to do at once, to pass a ledge, is not felt as a jolt. It is only where it has just been, or between, so it still touches nothing.
 */
export function soften(seen: Record<"x" | "y" | "z", [number, number]>, d: Drone, dt: number) {
  const k = Math.hypot(seen.x[1] - d.x, seen.y[1] - d.y, seen.z[1] - d.z) > 6 ? 1 : 1 - Math.exp(-dt * 14);
  for (const a of ["x", "y", "z"] as const) { const s = seen[a]; s[0] += (d[a] - s[0]) * k; s[1] += (s[0] - s[1]) * k; }
}

/** What a pilot who knew the way would want now, to bring it down on a pad: up over everything, straight across, and down. */
export function homing(d: Drone, p: Pad, survey: Survey): Wish {
  const dx = p.x - d.x, dz = p.z - d.z, far = Math.hypot(dx, dz), look = Math.atan2(dx, -dz); let top = -Infinity;
  for (let s = 0; s <= far; s += 1.5) top = Math.max(top, survey(d.x + (dx * s) / (far || 1), d.z + (dz * s) / (far || 1), DRONE.reach).hi);
  const high = Math.min(FLIGHT.ceiling - 0.5, top + 2.5);
  if (far > 0.6 && d.y < high - 0.6) return { side: 0, ahead: 0, up: 1, look, speed: FLIGHT.speed, turn: true };
  if (far > 0.1) return { side: 0, ahead: 1, up: far > 0.6 ? Math.max(-1, Math.min(1, (high - d.y) * 0.5)) : 0, look, speed: Math.max(0.35, Math.min(FLIGHT.speed * 1.3, far * 0.62)) };
  return { side: 0, ahead: 0, up: -Math.min(1, Math.max(0.045, (d.y - p.y) * 0.3)), look: p.look, speed: 1, turn: true };
}

/** The same with nobody in it, for whoever has called it. `taken`: somebody stands on the pad, and it waits above them until they step aside. */
export function coming(d: Drone, p: Pad, survey: Survey, taken: boolean): Wish {
  const w = homing(d, p, survey), high = d.y - p.y; if (taken && Math.hypot(p.x - d.x, p.z - d.z) < 1 && w.up < 0 && high < 3.6) w.up = high < 3.2 ? 0.4 : 0; return w;
}

/** What a survey of the grounds tells: two squares of heights, the finer one round the house. */
export interface Heights { half: number; n: number; h: Float32Array }
/** Read them. `water`: how high the lake stands. */
export function surveyor(fine: Heights, wide: Heights, water: number): Survey {
  return (x, z, r) => {
    const m = Math.max(Math.abs(x), Math.abs(z)) + r < fine.half ? fine : wide, k = m.n / (2 * m.half), cx = (x + m.half) * k - 0.5, cz = (z + m.half) * k - 0.5, R = r * k; let hi = -Infinity, lo = Infinity;
    for (let j = Math.max(0, Math.ceil(cz - R)); j <= Math.min(m.n - 1, cz + R); j++) { const w = Math.sqrt(R * R - (j - cz) ** 2); for (let i = Math.max(0, Math.ceil(cx - w)), e = Math.min(m.n - 1, cx + w); i <= e; i++) { const h = m.h[j * m.n + i]; if (h > hi) hi = h; if (h < lo) lo = h; } }
    return { hi: Math.max(hi, water), lo: Math.max(lo, water), wet: lo < water + 0.05 };
  };
}
