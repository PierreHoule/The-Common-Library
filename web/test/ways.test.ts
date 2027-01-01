import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { abroad, bays, BAY, ground, heading, LEVEL, SPIRAL, START, type Aisle } from "../src/deep.ts";
import { CASE, EYE, GALLERY, slots, STAIR_X, STAIR_Z, STEP } from "../src/plan.ts";
import { DECK, TURRET, TURRETS } from "../src/ring.ts";
import { type Point } from "../src/route.ts";
import { keys, visitor, advance, follow, look } from "../src/visitor.ts";
import { floor, world } from "../src/walk.ts";
import { caseBefore, eyesFor, onStair, pointed, toLift, under, wholeWay, Way } from "../src/ways.ts";

const PLAN: Aisle[][] = Array.from({ length: 5 }, () => Array.from({ length: 6 }, () => ({ rows: 40_000, first: "a", last: "b" })));
const below = (car = -1) => { under.plan = PLAN; world.ground = (x, z, y) => ground(PLAN, x, z, y, car); };
afterEach(() => { under.plan = null; world.ground = null; keys.clear(); visitor.rail = null; visitor.bend = 0; visitor.crouched = false; visitor.stoops = true; visitor.hold = [0, 0]; });
const put = (p: Point, yaw: number, pitch = 0) => Object.assign(visitor, { x: p[0], y: p[1], z: p[2], yaw, pitch, eye: p[1] + EYE, bend: 0, vx: 0, vz: 0, goal: null, rail: null, air: null });
const towards = (p: Point, x: number, z: number) => Math.atan2(x - p[0], p[2] - z);
/** Hold some keys for a while, and see that nobody is ever jolted or spun round. */
function hold(seconds: number, ...held: string[]) {
  held.forEach((k) => keys.add(k)); let spin = 0, jolt = 0;
  for (let t = 0; t < seconds; t += 1 / 60) { const [x, y, z, yaw] = [visitor.x, visitor.eye, visitor.z, visitor.yaw]; advance(1 / 60, 1.9); spin = Math.max(spin, Math.abs(visitor.yaw - yaw) * 60); jolt = Math.max(jolt, Math.hypot(visitor.x - x, visitor.eye - y, visitor.z - z) * 60); }
  held.forEach((k) => keys.delete(k)); assert.ok(spin < 3.6, `turned at ${spin} radians a second`); assert.ok(jolt < 3.8, `moved at ${jolt} m/s`);
}
/** Keep walking, until one has come out in the gallery. */
function ascend(seconds: number) { for (let t = 0; t < seconds && (visitor.y !== GALLERY || visitor.rail); t += 0.1) hold(0.1, "KeyW"); assert.equal(visitor.y, GALLERY, `ended at ${visitor.x}, ${visitor.y}, ${visitor.z}`); assert.equal(visitor.rail, null); }
/** Every place of a way can be stood on, at the height it says. */
function sound(way: Way, slack = 0.31, except: (p: Point) => boolean = () => false) { for (const p of way.p) { if (except(p)) continue; const h = floor(p[0], p[2], p[1]); assert.ok(h !== null && Math.abs(h - p[1]) < slack, `${p.map((v) => v.toFixed(2))} is ${h}`); } }

test("whoever walks at the foot of the iron stair and keeps walking arrives in the gallery, from every side", () => {
  for (const from of [[0, 0, 6.2], [1.2, 0, 4.4], [2.2, 0, 6.6], [0.6, 0, 6.6]] as Point[]) {
    put(from, towards(from, 2.35, 5.3)); ascend(14);
  }
  // Straight at its side, from the middle of the room.
  const from: Point = [1.7, 0, 2.9]; put(from, towards(from, STAIR_X, STAIR_Z)); ascend(18);
});
test("and from the gallery down again, looking round, stopping and turning back on the way", () => {
  const g = 4 * STEP, top: Point = [Math.cos(g) * 7.1, GALLERY, Math.sin(g) * 7.1];
  put(top, towards(top, STAIR_X, STAIR_Z)); hold(4, "KeyW");
  const y = visitor.y; assert.ok(y > 0.3 && y < GALLERY - 0.3, `${y}`);
  hold(1); const rest = visitor.y; hold(2); assert.equal(visitor.y, rest);
  look(1.2, 0.3); hold(0.8, "KeyW"); assert.ok(visitor.y < rest, "looking aside does not change the way");
  const lower = visitor.y; hold(1, "KeyS"); assert.ok(visitor.y > lower, "S goes back");
  hold(0.5); look(Math.PI - 1.2, 0); const turned = visitor.y; hold(1, "KeyW"); assert.ok(visitor.y > turned, "whoever turned round goes the other way");
  ascend(12);
});
test("nobody gets stuck on the way: wherever one stops, one can go on, whichever way one looks", () => {
  for (const up of [true, false]) { const way = wholeWay(up ? [0, 0, 6.2] : [-6.1, GALLERY, 3.6], up); for (let s = 0.2; s < way.long; s += 0.1) {
    const p = way.place(s); if (p[1] < 0.2 && Math.hypot(p[0] - STAIR_X, p[2] - STAIR_Z) > 1) continue; assert.notEqual(floor(p[0], p[2], p[1]), null, `${p}`);
    let free = 0; for (let k = 0; k < 16; k++) { put(p, (k * Math.PI) / 8); hold(1.2, "KeyW"); free += Number(Math.hypot(visitor.x - p[0], visitor.y - p[1], visitor.z - p[2]) > 0.15); }
    assert.ok(free >= (onStair(p) ? 16 : 11), `at ${p.map((v) => v.toFixed(2))} only ${free} of 16 directions lead anywhere`);
  } }
});
test("walking past the stair, below or along the gallery, takes nobody onto it", () => {
  for (const [a, b] of [[[0.2, 0, 5.2], [0.2, 0, 1]], [[1.35, 0, 6.35], [1.35, 0, 2.9]]] as [Point, Point][]) { put(a, towards(a, b[0], b[2])); hold(1.6, "KeyW"); assert.equal(visitor.y, 0); assert.equal(visitor.rail, null); }
  for (const way of [1, -1]) { const g = 4 * STEP - way * 0.3, p: Point = [Math.cos(g) * 7.12, GALLERY, Math.sin(g) * 7.12]; put(p, g + Math.PI / 2 + (way > 0 ? Math.PI / 2 : -Math.PI / 2)); hold(2, "KeyW"); assert.equal(visitor.y, GALLERY); assert.equal(visitor.rail, null); }
});
test("a click takes one all the way, and a key stops it there", async () => {
  for (const [from, up] of [[[-3.9, 0, -0.9], true], [[-6.1, GALLERY, 3.6], false], [[0, 0, 6.2], true]] as [Point, boolean][]) {
    put(from, 0); const way = wholeWay(from, up); sound(way, 0.31, (p) => p[1] > 3.2 && Math.hypot(p[0] - Math.cos(4 * STEP) * 6.8, p[2] - Math.sin(4 * STEP) * 6.8) < 0.4); const done = follow(way); hold(60); assert.equal(await done, true); assert.equal(visitor.y, up ? GALLERY : 0);
  }
  put([0, 0, 6.2], 0); const done = follow(wholeWay([0, 0, 6.2], true)); for (let k = 0; k < 3000 && visitor.y < 1.4; k++) advance(1 / 60, 1.9);
  hold(0.1, "KeyA"); assert.equal(await done, false); const y = visitor.y; hold(1); assert.ok(Math.abs(visitor.y - y) < 0.12 && y > 1);
  const on = follow(wholeWay([visitor.x, visitor.y, visitor.z], false)); hold(20); assert.equal(await on, true); assert.equal(visitor.y, 0);
});
test("pointing at the stair says which way it goes", () => {
  const eye: Point = [0.6, EYE, 2.2], d = (t: Point): { x: number; y: number; z: number } => { const v = t.map((q, k) => q - eye[k]), l = Math.hypot(...v); return { x: v[0] / l, y: v[1] / l, z: v[2] / l }; };
  assert.equal(pointed([0.6, 0, 2.2], eye, d([STAIR_X, 1.5, STAIR_Z]))?.up, true); assert.equal(pointed([0.6, 0, 2.2], eye, d([-3, 1.5, 5])), null);
});

const corner = (w: number) => heading(w) + Math.PI / 6, at = (c: number, d: number, f: number): Point => [Math.cos(c) * d, 0 - f * LEVEL, Math.sin(c) * d];
test("in the stacks one goes in to the left for up and to the right for down, and on round for as long as one likes", () => {
  below();
  for (const w of [0, 2, 5]) {
    const c = corner(w), yaw = c + Math.PI / 2, p = at(c, 15.6, 2);
    put(p, yaw - 0.25); hold(3.5, "KeyW"); assert.ok(visitor.y > -2 * LEVEL + 0.3, "up"); hold(14, "KeyW"); assert.ok(!visitor.rail && Math.abs(visitor.y) < 1e-6 && Math.hypot(visitor.x, visitor.z) < 17.2, "out at the top");
    put(p, yaw + 0.25); hold(20, "KeyW"); assert.ok(Math.abs(visitor.y + 4 * LEVEL) < 1e-6 && !visitor.rail, `out at the bottom, not at ${visitor.y}`);
  }
});
test("and out at a floor on the way", () => {
  below(); const c = corner(1), p = at(c, 15.6, 1); put(p, c + Math.PI / 2 + 0.25); keys.add("KeyW");
  for (let k = 0; k < 3000 && visitor.y > -2 * LEVEL + 0.03; k++) advance(1 / 60, 1.9);
  keys.clear(); hold(0.6); assert.ok(onStair([visitor.x, visitor.y, visitor.z])); visitor.yaw = c - Math.PI / 2; hold(2, "KeyW");
  assert.ok(!visitor.rail && Math.abs(visitor.y + 2 * LEVEL) < 1e-6 && Math.hypot(visitor.x, visitor.z) < 16, `${visitor.x} ${visitor.y} ${visitor.z}`);
});
test("a click on a stair of the stacks takes one a floor up or down and out to its gallery", async () => {
  below();
  for (const [f, up] of [[1, true], [1, false], [3, true], [3, false], [4, true], [0, false]] as [number, boolean][]) { const p = at(corner(3), 15.7, f), way = wholeWay(p, up); sound(way); put(p, 0); const done = follow(way); hold(20); assert.equal(await done, true); assert.ok(Math.abs(visitor.y + (f + (up ? -1 : 1)) * LEVEL) < 1e-6); }
});
test("from anywhere in the stacks there is a way on foot to the lift", () => {
  for (let f = 0; f < 5; f++) { below(f); for (let w = 0; w < 6; w++) {
    const end = START + bays(40_000) * BAY, spots = [[3.5, 40], [-3.5, 16.5], [3.2, end - 1], [0, START + 24 * BAY], [0, 14], [7, 14.2], [-6, 13.8], ...((w - (f % 3) + 6) % 3 ? [] : [[0, 9], [0.3, 13.2]])];
    for (const [u, v] of spots) { const [x, z] = abroad(w, u, v), p: Point = [x, 0 - f * LEVEL, z]; assert.notEqual(floor(x, z, p[1]), null); const way = toLift(p); sound(new Way(way)); const e = way.at(-1)!; assert.ok(Math.hypot(e[0], e[2]) < 2.3); sound(new Way([e, [0, p[1], 0]])); }
    const c = corner(w); if (f < 4) { const a = c + Math.PI + 2, y = -(f + 1) * LEVEL + (2 / (Math.PI * 2)) * LEVEL, p: Point = [Math.cos(c) * SPIRAL.at + Math.cos(a) * 0.6, y, Math.sin(c) * SPIRAL.at + Math.sin(a) * 0.6]; below(f + 1); sound(new Way(toLift(p))); below(f); }
  } }
});

test("the eyes sink before a low shelf until they face it, what is pointed at stays put, and they rise again", () => {
  for (const s of slots().filter((s) => s.row === 0 && s.facet % 5 === 2)) for (const my of [0, 0.35, -0.3]) {
    const g = (s.facet + 0.5) * STEP, y = s.level ? GALLERY : 0, high = s.y - y + 0.15, p: Point = [Math.cos(g) * (CASE - 0.95), y, Math.sin(g) * (CASE - 0.95)];
    if (floor(p[0], p[2], y) !== y) continue;
    const tall = Math.tan((31 * Math.PI) / 180); put(p, g + Math.PI / 2, Math.atan2(high - EYE, 0.95) - Math.atan(my * tall)); visitor.hold = [0, my]; hold(3);
    const eye = visitor.eye - visitor.bend - y, seen = eye + 0.95 * Math.tan(visitor.pitch + Math.atan(my * tall));
    assert.ok(Math.abs(seen - high) < 0.02, `the title moved from ${high} to ${seen}`); if (!my) assert.ok(Math.atan2(eye - high, 0.95) < 0.38, `still ${Math.atan2(eye - high, 0.95)} above it`);
    look(0, 1.1); hold(3); assert.ok(visitor.bend < 0.01, "looking up straightens the back");
  }
});
test("nobody bends for the floor in the open, before high shelves, or when it is switched off, but X does it by hand", () => {
  put([0, 0, 4], 0, -1); hold(1); assert.equal(visitor.bend, 0);
  const s = slots().find((q) => q.row === 0 && q.level === 0)!, g = (s.facet + 0.5) * STEP, p: Point = [Math.cos(g) * 6.65, 0, Math.sin(g) * 6.65];
  put(p, g + Math.PI / 2, -0.15); hold(1); assert.ok(visitor.bend < 0.01);
  visitor.stoops = false; put(p, g + Math.PI / 2, -0.7); hold(1); assert.equal(visitor.bend, 0); visitor.crouched = true; hold(2); assert.ok(visitor.bend > 0.5);
  hold(3, "KeyS"); hold(2); assert.ok(visitor.bend < 0.01 && !visitor.crouched, "and walking away ends it");
});
test("in the stacks too, along an aisle but not on its bridges", () => {
  below(); const [x, z] = abroad(1, 3.2, 40), p: Point = [x, -LEVEL, z]; assert.ok(caseBefore(p, heading(1) + Math.PI)); assert.equal(caseBefore(p, heading(1)), null); assert.equal(caseBefore(p, heading(1) + Math.PI / 2), null);
  assert.ok(eyesFor(0.34) < 0.75 && eyesFor(1.4) === EYE);
});
test("at the top of the stacks one can stand on the landing, and leave it by the steps or by the doorway, but not through its railing", () => {
  below(); const c = heading(0) + Math.PI / 6, on = (a: number, r: number): Point => [Math.cos(c) * SPIRAL.at + Math.cos(c + Math.PI + a) * r, 0, Math.sin(c) * SPIRAL.at + Math.sin(c + Math.PI + a) * r], door: Point = [Math.cos(c) * 16, 0, Math.sin(c) * 16];
  let places = 0;
  for (let a = 0.3; a < SPIRAL.rest; a += 0.1) for (let r = 0.35; r < 0.98; r += 0.1) {
    const p = on(a, r); if (ground(PLAN, p[0], p[2], 0) === null) continue; places++; assert.equal(onStair(p), false);
    let free = 0; for (let k = 0; k < 16; k++) {
      put(p, (k * Math.PI) / 8); hold(1.2, "KeyW"); free += Number(Math.hypot(visitor.x - p[0], visitor.y, visitor.z - p[2]) > 0.15);
      const q = Math.atan2(visitor.z - Math.sin(c) * SPIRAL.at, visitor.x - Math.cos(c) * SPIRAL.at) - c - Math.PI, turn = ((q % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), near = Math.hypot(visitor.x - Math.cos(c) * SPIRAL.at, visitor.z - Math.sin(c) * SPIRAL.at) < 0.98;
      assert.ok(!(near && visitor.y > -0.1 && turn > SPIRAL.rest && turn < Math.PI), "nobody goes through the railing");
    }
    assert.ok(free >= 8, `from ${a.toFixed(1)}, ${r.toFixed(2)} only ${free} of 16 directions lead anywhere`);
    put(p, towards(p, ...([on(-0.6, 0.6)[0], on(-0.6, 0.6)[2]] as [number, number]))); hold(9, "KeyW"); assert.ok(visitor.y < -2, `the steps lead down from ${a.toFixed(1)}, ${r.toFixed(2)}: ${visitor.y}`);
    put(p, 0); const w = wholeWay(p, false); follow(w); hold(25); assert.equal(visitor.y, -LEVEL);
  }
  assert.ok(places > 25, `${places} places to stand`);
  // Out again by the doorway, and in to the left of it.
  const p = on(0.7, 0.75); put(p, towards(p, door[0], door[2])); hold(2, "KeyW"); assert.equal(visitor.y, 0); assert.ok(Math.hypot(visitor.x, visitor.z) < 17);
  const q = on(1.0, 0.6), d: Point = [Math.cos(c) * 16.75 , 0, Math.sin(c) * 16.75]; put(d, towards(d, q[0], q[2])); hold(1.6, "KeyW"); assert.equal(visitor.y, 0);
  // Straight in still leads down, and whoever comes up comes out.
  put(door, towards(door, Math.cos(c) * SPIRAL.at, Math.sin(c) * SPIRAL.at)); hold(8, "KeyW"); assert.ok(visitor.y < -2);
  for (const side of [-1.2, -0.7, 0.7, 1.2]) { const o = 15.6, f: Point = [Math.cos(c) * o - Math.sin(c) * side, 0, Math.sin(c) * o + Math.cos(c) * side]; put(f, towards(f, Math.cos(c) * SPIRAL.at, Math.sin(c) * SPIRAL.at)); hold(9, "KeyW"); assert.ok(visitor.y < -2, `from ${side} m aside: ${visitor.y}`); }
  // On the floors below there is no landing.
  const l = on(1.0, 0.6); assert.notEqual(ground(PLAN, l[0], l[2], -LEVEL), -LEVEL);
});
test("on the way up a turret one looks up, at the steps and at the walls, and on the way down at both as before", () => {
  for (const t of TURRETS) { const at = (g: number): Point => [t.x + Math.cos(t.a + g) * TURRET.walk, 0, t.z + Math.sin(t.a + g) * TURRET.walk], way = (stairs: Point[]) => new Way(stairs);
    const p: Point[] = []; for (let k = 0; k <= 110; k++) { const q = at(TURRET.foot + (TURRET.climb * k) / 110); p.push([q[0], (DECK * k) / 110, q[2]]); }
    for (const up of [true, false]) { const w = way(up ? p : [...p].reverse()); put(w.p[0], w.heading(0), 0); void follow(w); let last = 9; for (let s = 0; s < 9; s += 1 / 60) { advance(1 / 60, 1.9); last = visitor.rail ? visitor.pitch : last; } if (up) assert.ok(last > 0.35 && last < 0.45, `up: ${last}`); else assert.ok(last < -0.6, `down: ${last}`); visitor.rail = null; } }
});
test("off the stairs of a turret one looks as high as before them, above and below, unless one looks elsewhere", () => {
  const t = TURRETS[0], D = Math.PI / 180, at = (g: number, r = TURRET.walk): Point => [t.x + Math.cos(t.a + g) * r, 0, t.z + Math.sin(t.a + g) * r], rest = (s: number) => { for (let k = 0; k < s * 60; k++) frame(); };
  /** One picture. The view never starts or stops turning at one stroke. */
  let was = 0; const frame = () => { const p = visitor.pitch; advance(1 / 60, 1.9); const v = (visitor.pitch - p) * 60; assert.ok(Math.abs(v - was) < 0.07, `the view jerks from ${was} to ${v} radians a second at height ${visitor.y}`); was = v; };
  /** Up or down with one key held, as far as the other end. */
  const walk = (up: boolean) => { let most = visitor.pitch, least = most; keys.add("KeyW"); for (let k = 0; k < 40 * 60 && (k < 60 || visitor.rail); k++) { frame(); most = Math.max(most, visitor.pitch); least = Math.min(least, visitor.pitch); } keys.delete("KeyW"); assert.equal(visitor.y, up ? DECK : 0); return [least, most]; };
  const start = () => { const p = at(TURRET.foot - 30 * D), q = at(TURRET.foot); put(p, towards(p, q[0], q[2]), 0.09); };
  start(); assert.ok(walk(true)[1] > 0.35, "the view rises on the way"); rest(6); assert.ok(Math.abs(visitor.pitch - 0.09) < 0.01, `on the landing: ${visitor.pitch}`);
  const top = at(TURRET.top, 2.5); put([top[0], DECK, top[2]], towards(top, t.x, t.z), -0.1); assert.ok(walk(false)[0] < -0.6, "the view sinks on the way"); rest(6); assert.ok(Math.abs(visitor.pitch + 0.1) < 0.01, `on the floor: ${visitor.pitch}`);
  // Whoever turns the view themselves once they are there keeps it as they want it.
  start(); walk(true); look(0, 0.2); const own = visitor.pitch; rest(4); assert.equal(visitor.pitch, own);
  // Turning sideways on the way, and again above, with a hand that is not quite steady, changes none of this.
  start(); keys.add("KeyW"); let most = 0, n = 0; const shaky = () => { look(0.01, n++ % 2 ? 0.004 : -0.004); was = 0; const q = visitor.pitch; advance(1 / 60, 1.9); was = (visitor.pitch - q) * 60; };
  for (let k = 0; k < 40 * 60 && (k < 60 || visitor.rail); k++) { if (k % 120 < 20) shaky(); else frame(); most = Math.max(most, visitor.pitch); } keys.delete("KeyW"); assert.ok(most > 0.35, `with turns of the head: ${most}`);
  for (let k = 0; k < 30; k++) shaky(); rest(6); assert.ok(Math.abs(visitor.pitch - 0.09) < 0.02, `after turns of the head: ${visitor.pitch}`);
  // Up arrow held, and the left arrow to steer: on the way in, on the first steps, and again just before the top.
  for (const t of TURRETS) for (const late of [0, 0.5, 1.2]) {
    const on = (g: number, r = TURRET.walk): Point => [t.x + Math.cos(t.a + g) * r, 0, t.z + Math.sin(t.a + g) * r], p = on(TURRET.foot - 50 * D), q = on(TURRET.foot); was = 0; put(p, towards(p, q[0], q[2]) + 0.35, 0.09); keys.add("ArrowUp"); let high = 0, aside = 0, on_ = 0;
    for (let k = 0; k < 40 * 60 && (k < 120 || visitor.rail); k++) { const r = visitor.rail; if (r) on_ += 1 / 60; if ((!r && k < 14) || (r && on_ > late && on_ < late + 0.3) || visitor.y > DECK - 0.5) keys.add("ArrowLeft"); else keys.delete("ArrowLeft"); frame(); high = Math.max(high, visitor.pitch); if (r && on_ > late + 4.5 && visitor.y < DECK - 0.6) aside = Math.max(aside, Math.abs(Math.sin((visitor.yaw - r.way.heading(r.s)) / 2))); }
    keys.clear(); assert.equal(visitor.y, DECK, `turret ${TURRETS.indexOf(t)}`); assert.ok(high > 0.35, `steering with the arrows: ${high}`); assert.ok(aside < 0.15, `looks along the stairs: ${aside}`); rest(6); assert.ok(Math.abs(visitor.pitch - 0.09) < 0.01, `after steering: ${visitor.pitch}`);
  }
  // Whoever clicks the stairs is taken along them, and the view comes back as well.
  start(); void follow(wholeWay([visitor.x, visitor.y, visitor.z], true)); most = 0; for (let k = 0; k < 40 * 60 && visitor.rail; k++) { frame(); most = Math.max(most, visitor.pitch); }
  assert.equal(visitor.y, DECK); assert.ok(most > 0.35); rest(6); assert.ok(Math.abs(visitor.pitch - 0.09) < 0.01, `after a click: ${visitor.pitch}`);
});
