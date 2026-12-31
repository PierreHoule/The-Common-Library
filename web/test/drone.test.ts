import assert from "node:assert/strict";
import { test } from "node:test";
import { coming, DRONE, FLIGHT, fly, homing, level, parked, rest, soften, surveyor, type Drone, type Heights, type Survey, type Wish } from "../src/droneplan.ts";
import { dice, DECK, drone, floor_, land, PADS, WATER } from "./grounds.ts";

// A rough copy of the grounds: the lawn, the ring with its balustrade, the glass, the drum, some trees and lamp posts.
const r = dice(5), trees = Array.from({ length: 60 }, () => { const a = r() * 6.283, d = 48 + r() * 80; return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: 9 + r() * 11, w: 3 + r() * 4 }; }).filter((t) => Math.hypot(t.x - PADS[1].x, t.z - PADS[1].z) > 13 && !(t.x < 0 && Math.abs(t.z) < 14));
const height = (x: number, z: number) => {
  const q = Math.hypot(x, z); let h = land(x, z); if (q < 26.1) h = q > 25.7 ? 6.9 : DECK; if (q < 13.4) h = 8.1 + (13.4 - q) * 0.45; if (q < 8.6) h = 14 + Math.sqrt(Math.max(0, 74 - q * q)) * 0.7;
  for (const p of PADS) if (Math.hypot(x - p.x, z - p.z) < p.r) h = p.y; if (Math.hypot(x + 38, z - 12) < 0.25) h = land(x, z) + 3.3;
  for (const t of trees) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.w) h = Math.max(h, land(x, z) + t.h * (0.45 + 0.55 * Math.sqrt(1 - (d / t.w) ** 2))); } return h; };
const map = (half: number, n: number): Heights => { const h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = height(((i + 0.5) / n) * 2 * half - half, ((j + 0.5) / n) * 2 * half - half); return { half, n, h }; };
const survey: Survey = surveyor(map(46, 700), map(176, 1000), WATER), still: Wish = { side: 0, ahead: 0, up: 0, look: 0, speed: FLIGHT.speed };
const go = (d: Drone, w: Partial<Wish>, seconds: number, each?: () => void) => { for (let k = 0; k < seconds * 60; k++) { fly(d, { ...still, ...w }, 1 / 60, survey); each?.(); } };
const clear = (d: Drone) => d.y - survey(d.x, d.z, DRONE.reach - 0.12).hi;

test("on both pads there is room for the drone, and it stands on them", () => { for (const p of PADS) { const u = survey(p.x, p.z, DRONE.reach); assert.ok(level(u)); assert.ok(Math.abs(u.hi - p.y) < 0.01, `${p.name} ${u.hi} ${p.y}`); assert.equal(typeof floor_(p.x + 2, p.z, p.y), "number"); } });
test("nobody walks through it where it stands, but one can step up to its seat from either side", () => {
  for (const p of PADS) { Object.assign(drone, { x: p.x, y: p.y, z: p.z, yaw: p.look, here: true }); const c = Math.cos(p.look), s = Math.sin(p.look), at = (a: number, b: number) => floor_(p.x + a * c - b * s, p.z + a * s + b * c, p.y);
    for (const [a, b] of [[0, 0], [0, -1.4], [0, 1.4], [1.13, -0.98], [-1.13, 1.02], [1.6, -1.3]]) assert.equal(at(a, b), null, `${p.name} ${a} ${b}`); for (const [a, b] of [[DRONE.side, 0], [-DRONE.side, 0], [0, -2.25], [0, 2.25]]) assert.equal(typeof at(a, b), "number", `${p.name} ${a} ${b}`); }
  drone.here = false; assert.equal(typeof floor_(PADS[0].x, PADS[0].z, PADS[0].y), "number");
});
test("it stays where it is until a key wakes it, rises, and comes to rest by itself", () => {
  const d = parked(PADS[0]); go(d, {}, 3); assert.ok(d.landed && d.y === PADS[0].y); go(d, { up: 1 }, 5); const y = d.y; assert.ok(!d.landed && y > PADS[0].y + 8); go(d, {}, 5); assert.ok(Math.abs(d.vy) < 0.02 && d.y > y && d.y < y + 4);
  go(d, { ahead: 1, look: -Math.PI / 2 }, 4); const fast = Math.hypot(d.vx, d.vz), x = d.x; assert.ok(fast > 7.5 && d.vx < 0); go(d, {}, 1); const later = Math.hypot(d.vx, d.vz); assert.ok(later > 2 && later < 6, `${later}`); go(d, {}, 9); assert.ok(Math.hypot(d.vx, d.vz) < 0.05 && x - d.x > 6 && x - d.x < 14, `${x - d.x}`); assert.ok(!d.landed);
});
test("the way one looks is the way one flies, and the hull follows", () => { const d = parked(PADS[1]); go(d, { up: 1 }, 8); go(d, { ahead: 1, look: 0 }, 2); assert.ok(d.vz < -5 && Math.abs(d.vx) < 0.5); go(d, { side: 1, look: 0 }, 3); assert.ok(d.vx > 5); assert.ok(Math.abs(d.yaw) < 0.1); });
test("it comes down softly on what is level, and hovers over what is not", () => {
  const d = parked(PADS[1]); go(d, { up: 1 }, 6); let fell = 0; go(d, { up: -1 }, 9, () => { if (d.y - PADS[1].y < 0.1 && !d.landed) fell = Math.min(fell, d.vy); }); assert.ok(d.landed && d.y < PADS[1].y + 0.02); assert.ok(fell > -1, `${fell}`);
  const t = trees[0], e = { ...parked(PADS[0]), x: t.x, z: t.z, y: 40, landed: false, run: 1 }; go(e, { up: -1 }, 20); assert.ok(!e.landed && clear(e) > 0.6, `${clear(e)}`);
  const lake = { ...parked(PADS[0]), x: -76, z: -2, y: 12, landed: false, run: 1 }; go(lake, { up: -1 }, 12); assert.ok(!lake.landed && lake.y > WATER + 0.5);
});
test("it hits nothing, however wildly it is flown", () => {
  const q = dice(11); for (let k = 0; k < 40; k++) {
    const d = parked(PADS[k % 2]); go(d, { up: 1 }, 1.5 + q() * 4); let worst = 9;
    for (let j = 0; j < 14; j++) go(d, { ahead: q() < 0.8 ? 1 : -1, side: Math.round(q() * 2 - 1), up: q() < 0.45 ? -1 : q() < 0.5 ? 1 : 0, look: q() * 6.283, speed: q() < 0.4 ? FLIGHT.most : FLIGHT.speed }, 0.6 + q() * 4, () => { worst = Math.min(worst, clear(d)); assert.ok(Math.hypot(d.x, d.z) < FLIGHT.range + 1 && d.y < FLIGHT.ceiling + 0.1); assert.ok(Number.isFinite(d.x + d.y + d.z + d.yaw)); });
    assert.ok(worst > -0.16, `${k}: ${worst}`);
  }
});
test("before a wall it slows down rather than stopping dead", () => { const d = { ...parked(PADS[0]), x: -60, z: 0, y: 3, landed: false, run: 1 }; let worst = 0, was = 0; go(d, { ahead: 1, look: Math.PI / 2, speed: FLIGHT.most }, 12, () => { const v = Math.hypot(d.vx, d.vz); worst = Math.max(worst, was - v); was = v; }); assert.ok(Math.hypot(d.x, d.z) > 26.1 + DRONE.reach - 0.2); assert.ok(worst * 60 < 14, `${worst * 60}`); });
test("over the balustrade it lifts itself", () => { const d = parked(PADS[0]); go(d, { ahead: 1, look: -Math.PI / 2 }, 9); assert.ok(d.x < -32, `${d.x}`); });
test("from anywhere it finds its way to either pad", () => {
  for (const [x, z, y] of [[60, 60, 30], [-20, 5, 8], [100, -40, 30], [-90, 10, 5], [0, 0, 25]] as const) for (const p of PADS) { const d = { ...parked(p), x, z, y: Math.max(y, survey(x, z, DRONE.reach).hi + 1), landed: false, run: 1 }; let s = 0; for (; s < 90 && !d.landed; s += 1 / 60) fly(d, homing(d, p, survey), 1 / 60, survey); assert.ok(d.landed && Math.hypot(d.x - p.x, d.z - p.z) < 0.35 && Math.abs(d.yaw % 6.283 - p.look) < 6.3, `${x},${z} to ${p.name}: ${d.x.toFixed(1)} ${d.y.toFixed(1)} ${d.z.toFixed(1)} after ${s.toFixed(0)}`); }
});
test("called from the other pad it comes by itself, and waits above whoever stands there", () => {
  for (const [from, to] of [[PADS[0], PADS[1]], [PADS[1], PADS[0]], [{ ...PADS[0], x: 30, z: 45, y: survey(30, 45, DRONE.reach).hi }, PADS[0]]]) {
    const d = parked(from); let s = 0; for (; s < 60; s += 1 / 60) fly(d, coming(d, to, survey, true), 1 / 60, survey); assert.ok(!d.landed && Math.hypot(d.x - to.x, d.z - to.z) < 0.5 && d.y - to.y > 2.9 && d.y - to.y < 5, `${d.x} ${d.y - to.y} ${d.z}`);
    for (s = 0; s < 40 && !d.landed; s += 1 / 60) fly(d, coming(d, to, survey, false), 1 / 60, survey); assert.ok(d.landed && Math.hypot(d.x - to.x, d.z - to.z) < 0.35 && Math.abs(d.y - to.y) < 0.03);
  }
});
test("it touches down without a jolt, as one sees it, and then stands level", () => {
  const p = PADS[1], d = parked(PADS[0]), seen: Parameters<typeof soften>[0] = { x: [d.x, d.x], y: [d.y, d.y], z: [d.z, d.z] }; let was = d.y, step = 0, worst = 0, down = 0;
  for (let s = 0; s < 90 && down < 3; s += 1 / 60) { const up = !d.landed || s < 3; if (up) fly(d, coming(d, p, survey, false), 1 / 60, survey); else { rest(d, 1 / 60); down += 1 / 60; } soften(seen, d, 1 / 60); const now = seen.y[1] - was; if (s > 5 && d.y - p.y < 1) worst = Math.max(worst, Math.abs(now - step)); step = now; was = seen.y[1]; }
  assert.ok(down >= 3 && worst < 0.004, `${worst}`); assert.ok(Math.abs(seen.y[1] - p.y) < 0.001 && Math.abs(d.pitch) < 0.002 && d.run < 0.1, `${d.pitch} ${d.run}`);
});
