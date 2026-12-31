// A copy of a part of "Borrowed scenery", an earlier project: an aquarium after Takashi Amano. It has been adapted to stand in
// this library. One unit is 10 cm; the tank measures 12 by 5 by 5.
/* Behaviour. Nobody leads and nothing is scripted for the group: every fish decides for itself, one tail-kick at a time.

   The kick-and-glide scheme follows Calovi et al. 2018 (burst-and-coast swimming in rummy-nose tetras):
   about one kick every half second, speed then decaying with a time constant near 0.8 s, heading chosen at the kick
   from (a) attraction that turns to repulsion inside about one body length, (b) alignment that dominates out to
   about 2.5 body lengths, (c) wall avoidance within about 2 body lengths, and (d) noise of about 0.35 rad.
   Perception is limited to the seven nearest visible neighbours and is blind directly behind.
   Restlessness is contagious, so the group drifts between a loose shoal and a tight, aligned school on its own. */
import * as THREE from "three";
import { A } from "./core.js";
export default async function () {
const { mix, clamp, smooth, TANK, field: F, scape: S } = A, rr = (a, b) => a + (b - a) * Math.random();
const TAU = Math.PI * 2, wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
const X = TANK.x - .12, Z = TANK.z - .12, SURF = TANK.surf;

const KINDS = {
  cardinal: { n: 45, max: 90, L: [.4, .47], d0: 1.55, att: .22, ali: .62, range: 2.8, y: [1.6, 3.8], calm: .13, spark: .010, speed: [1.1, 4.4], rheo: .16, wallL: .9, noise: .3, shy: 1 },
  lemon: { n: 9, max: 30, L: [.44, .52], d0: 1.9, att: .15, ali: .3, range: 3.2, y: [1.15, 2.9], calm: .1, spark: .012, speed: [.9, 3.4], rheo: .1, wallL: .9, noise: .42, shy: .8 },
  cory: { n: 7, max: 20, L: [.54, .64], d0: 1.0, att: .3, ali: .4, range: 4.5, calm: .1, spark: .008, noise: .5, shy: .7 },
  hatchet: { n: 0, max: 20, L: [.4, .46], d0: 1.5, att: .16, ali: .34, range: 4, y: [SURF - .2, SURF - .13], calm: .05, spark: .006, speed: [.35, 4.6], rheo: .55, wallL: 1.1, noise: .22, shy: 1.2 },
  harlequin: { n: 9, max: 30, L: [.45, .52], d0: 1.5, att: .2, ali: .52, range: 3.2, y: [1.7, 3.3], calm: .11, spark: .010, speed: [.9, 3.5], rheo: .13, wallL: .9, noise: .34, shy: .9 }
};
const sim = A.sim = { all: [], kinds: {}, food: [], night: 0, t: 0, onPuff() { }, onRipple() { }, onGulp() { } };

const HOME = { cardinal: [2.0, 2.8, .7], lemon: [-3.4, 2.2, 1.6], cory: [1.8, 0, 1.6], hatchet: [2.6, SURF - .16, .3], harlequin: [-.4, 2.9, 1.3] };
/* A new fish. At the start each species begins as a loose group; later arrivals are let in at the surface and find their own way. */
const spawn = (K, late) => {
  const name = K.name, kind = sim.kinds[name], i = kind.born++, c0 = HOME[name]; let x, y, z, tries = 0;
  if (late) { do { x = rr(-4.6, 4.6); z = rr(.2, 1.9); y = SURF - .22; } while (F.dist(x, y, z) < .35 && tries++ < 60); }
  else do { x = c0[0] + gauss() * .8; z = clamp(c0[2] + gauss() * .55, -1.9, 2.1); y = c0[1] + (name === 'hatchet' ? 0 : gauss() * .35); tries++; } while (name !== 'cory' && F.dist(x, y, z) < .25 && tries < 60);
  const f = {
    K, i, L: rr(...K.L), x, y, z, yaw: late ? rr(-3, 3) : name === 'hatchet' ? Math.PI + rr(-.3, .3) : rr(-.6, .6) + (i % 2 ? 0 : .2), pitch: 0, roll: 0, v: .3, vy: 0, yawT: 0, pitT: 0, rate: 0,
    next: Math.random() * .8, burst: 0, peak: 0, phase: Math.random() * 6, amp: 0, bend: 0, pec: Math.random() * 6, pecA: .3, erect: .7, erectT: .7,
    a: Math.random() * .3, fear: 0, fearT: 9, seed: Math.random(), blink: 0, male: i % 2 === 0, state: 'swim', st: 0, cool: rr(...COOL) * Math.random(), pal: null, yp: Math.random(), sx: 0, sy: 0, sz: 0, gx: 0, gz: 0, air: rr(...AIR) * Math.random() + 8,
    bold: rr(.7, 1.35), cur: Math.random(), since: 99, home: 0, wan: 0, vT: .2, hi: .6, pitW: 0, browse: 0, nosed: 0, flick: 0, mem: name === 'cory' ? new Float32Array(60) : null,
    size: late ? .02 : 1, leaving: false, out: false
  };
  f.yawT = f.yaw; heading(f);
  if (name === 'cory') { if (late) { f.state = 'roam'; f.home = 1; } else { f.y = S.ground(x, z) + f.L * .1; f.state = 'forage'; f.st = rr(1, 5); } }
  if (late) { f.pitch = f.pitT = -.5; f.a = .5; sim.onRipple(x, z, .07); }
  sim.all.push(f); kind.fish.push(f); return f;
};
const heading = f => { const c = Math.cos(f.pitch); f.hx = c * Math.cos(f.yaw); f.hy = Math.sin(f.pitch); f.hz = -c * Math.sin(f.yaw); };
/* seconds between a cory's trips for air, and between a male lemon's displays */
const AIR = [160, 380], COOL = [170, 480];
for (const name in KINDS) { const K = KINDS[name]; K.name = name; sim.kinds[name] = { K, g: A.fish.makeSpecies(name, K.max + 20), fish: [], born: 0 }; for (let i = 0; i < K.n; i++) spawn(K); }
/* The forest is grown from the same seeded sequence. Spend what the first population used, so any stocking gives the same view. */
for (let i = 0; i < 362; i++) A.R();

/* stocking: how many of a species there are, and changing it while they swim */
sim.count = k => sim.kinds[k].fish.reduce((n, f) => n + !f.leaving, 0);
sim.setCount = (k, n) => {
  const { K, fish } = sim.kinds[k]; n = clamp(n, 0, K.max); let c = sim.count(k);
  for (; c < n && fish.length < K.max + 20; c++) spawn(K, true);
  /* the fish at the back slip away first, and never the one being followed while there is another */
  for (; c > n; c--) { let b = null; for (const f of fish) if (!f.leaving && (!b || f.z - (f === sim.star ? -99 : 0) < b.z - (b === sim.star ? -99 : 0))) b = f; b.leaving = true; }
};
const drop = f => { f.out = true; if (f.pal) f.pal.pal = null; for (const l of [sim.all, sim.kinds[f.K.name].fish]) l.splice(l.indexOf(f), 1); };

const D = { x: 0, y: 0, z: 0 }, G = { x: 0, y: 0, z: 0 }, near = [];

/* the seven nearest neighbours this fish can actually see */
const look = (f, range, flat) => {
  near.length = 0; const list = sim.kinds[f.K.name].fish; let sx = 0, sy = 0, sz = 0, n = 0;
  for (const o of list) {
    if (o === f) continue;
    const dx = o.x - f.x, dy = flat ? 0 : o.y - f.y, dz = o.z - f.z, d = Math.hypot(dx, dy, dz) + 1e-4;
    sx += o.x; sy += o.y; sz += o.z; n++;
    if (d > range) continue;
    const c = (dx * f.hx + dy * f.hy + dz * f.hz) / d; if (c < -.8 && d > f.L) continue;
    let k = near.length; if (k >= 7 && near[6].d <= d) continue;
    const e = { o, d, dx: dx / d, dy: dy / d, dz: dz / d, c };
    while (k > 0 && near[k - 1].d > d) k--; near.splice(k, 0, e); if (near.length > 7) near.pop();
  }
  near.cx = n ? sx / n : f.x; near.cy = n ? sy / n : f.y; near.cz = n ? sz / n : f.z;
};
const social = (f, wAtt, wAli) => {
  const K = f.K, tight = 1 + f.fear * .9;
  for (const e of near) {
    const d = e.d / f.L, o = e.o, d0 = K.d0 / (1 + f.fear * .35);
    let a = (d - d0) / (1 + (d / 6.6) ** 2); a = d < d0 ? a * 3.2 / d0 : a; a *= wAtt * tight * (1 + .35 * e.c);
    const l = wAli * tight * Math.exp(-((d / 3.6) ** 2)) * (.62 + .38 * e.c) * clamp(o.v / (o.L * 1.2), .15, 1.3);
    D.x += e.dx * a + o.hx * l; D.y += e.dy * a * .7 + o.hy * l * .5; D.z += e.dz * a + o.hz * l;
  }
  if (near.length < 3) { const dx = near.cx - f.x, dy = near.cy - f.y, dz = near.cz - f.z, d = Math.hypot(dx, dy, dz) + .01, w = .9 * (3 - near.length) / 3 * clamp(d / 1.5, 0, 1); D.x += dx / d * w; D.y += dy / d * w * .5; D.z += dz / d * w; }
};
const walls = (f, w) => {
  const l = f.K.wallL || 1, q = (r, n, h) => { const e = Math.exp(-((Math.max(r, 0) / l) ** 2)); return n * e * w * (.35 + Math.max(0, -h * n) * 2.2); };
  D.x += q(f.x + X, 1, f.hx) + q(X - f.x, -1, f.hx); D.z += q(f.z + Z, 1, f.hz) + q(Z - f.z, -1, f.hz);
};
const obstacles = (f, w) => {
  for (const s of [.7, 1.7]) {
    const x = f.x + f.hx * f.L * s, y = f.y + f.hy * f.L * s, z = f.z + f.hz * f.L * s, d = F.dist(x, y, z), m = .42;
    if (d < m) { F.grad(F.d, x, y, z, G); const k = w * (1 - d / m) * (s < 1 ? 1.5 : 1); D.x += G.x * k; D.y += G.y * k * .7; D.z += G.z * k; }
    const v = F.veg(x, y, z); if (v > .05) { F.grad(F.v, x, y, z, G); const k = w * v * 1.3; D.x -= G.x * k; D.y -= G.y * k * .6; D.z -= G.z * k; }
  }
};
const nearestFood = (f, range, floor) => { let b = null, bd = range; for (const c of sim.food) { if (floor !== undefined && c.rest !== floor) continue; const d = Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z); if (d < bd) { bd = d; b = c; } } return b; };

const kick = (f, peak, dur = .13) => { f.peak = peak; f.burst = dur; f.dur = dur; };
const aim = (f, dx, dy, dz, maxTurn = 2.2, maxPitch = .42) => {
  const h = Math.hypot(dx, dz) + 1e-5, t = wrap(Math.atan2(-dz, dx) - f.yaw);
  f.yawT = f.yaw + clamp(t, -maxTurn, maxTurn); f.pitT = clamp(Math.atan2(dy, h), -maxPitch, maxPitch);
};

/* ---------- open-water fish: one decision per kick ---------- */
const decide = f => {
  const K = f.K, night = sim.night;
  look(f, K.range); D.x = f.hx * .9; D.y = f.hy * .3; D.z = f.hz * .9;
  social(f, K.att * (1 - night * .35), K.ali * (.35 + .95 * smooth(.05, .5, f.a)) * (1 - night * .5));
  walls(f, 1.5); obstacles(f, 1.7);
  const lo = K.y[0] - night * .4, hi = K.y[1] - night * .5, yp = mix(lo, hi, .5 + .5 * Math.sin(sim.t * .031 + f.yp * 1.4 + K.L[0] * 40));
  if (K.name === 'hatchet') D.y = (mix(K.y[0], K.y[1], f.yp) - f.y) * 1.2;
  else D.y += (yp - f.y) * .13 + Math.max(0, lo - f.y) * .7 - Math.max(0, f.y - hi) * .7;
  D.x -= K.rheo * (1 - f.a) * 1.1 * (K.name === 'hatchet' ? smooth(.4, 2.8, f.x) * 1.25 - .25 : smooth(-4.6, -1.5, f.x));
  /* food overrides company */
  const c = sim.food.length ? nearestFood(f, K.name === 'hatchet' ? 2.6 : 3.4) : null; let eager = 0;
  if (c && !(K.name === 'hatchet' && c.y < SURF - .5) && c.y > .7) { const d = Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z) + .01; D.x = D.x * .3 + (c.x - f.x) / d * 2.4; D.y = D.y * .3 + (c.y - f.y) / d * 2.4; D.z = D.z * .3 + (c.z - f.z) / d * 2.4; eager = 1; f.a = Math.max(f.a, .6); }
  const nz = K.noise * (1 - .45 * f.a) * (eager ? .2 : 1), s = Math.hypot(D.x, D.z), an = Math.atan2(-D.z, D.x) + gauss() * nz;
  aim(f, Math.cos(an) * s, D.y + gauss() * nz * .25 * s, -Math.sin(an) * s, 2.3, K.name === 'hatchet' ? .12 + eager * .5 : .3 + eager * .7);
  const far = near.length ? clamp((near[0].d / f.L - K.d0 * 1.6) * .12, 0, .45) : .45;
  const pace = mix(K.speed[0], K.speed[1], clamp(f.a + far + eager * .25, 0, 1)) * f.L * (1 - night * .35);
  kick(f, pace * rr(.75, 1.2), rr(.1, .16));
  f.next = (mix(1.0, .42, smooth(.05, .5, f.a)) + night * .5) * rr(.65, 1.4) * (eager ? .6 : 1);
  f.erectT = f.fear > .3 ? .45 : K.name === 'lemon' ? rr(.62, .98) : rr(.55, .9);
};

/* restlessness: relaxes to calm, flares at random, and spreads through what neighbours are doing */
const mood = (f, dt) => {
  const K = f.K, calm = K.calm * (1 - .6 * sim.night); let m = 0, n = 0;
  for (const o of sim.kinds[K.name].fish) { if (o === f) continue; const d = Math.hypot(o.x - f.x, o.y - f.y, o.z - f.z); if (d < 1.7) { m += o.a; n++; } }
  if (n) f.a += (m / n - f.a) * .9 * dt; f.a += (calm - f.a) * .11 * dt;
  if (Math.random() < K.spark * dt * (1 - .8 * sim.night)) f.a = rr(.8, 1.3);
  f.a = clamp(f.a, 0, 1.2); f.fear *= Math.exp(-dt * .22);
};

/* a fast start away from danger; it spreads by sight, so the flight crosses the school as a wave */
const startle = (f, x, y, z, k) => {
  if (f.fearT < .8) return; const dx = f.x - x, dy = f.y - y, dz = f.z - z, d = Math.hypot(dx, dy, dz) + .01;
  f.fear = Math.min(1, f.fear + k); f.fearT = 0; f.srcx = x; f.srcy = y; f.srcz = z; f.a = 1; f.state = f.K.name !== 'cory' ? 'swim' : f.state === 'up' || f.state === 'roam' ? 'roam' : 'dash'; f.pal = null; f.st = rr(.5, 1);
  const s = Math.random() < .5 ? 1 : -1; f.yawT = Math.atan2(-dz - .5 * s * dx / d, dx - .5 * s * dz / d) + gauss() * .35; f.yawT = f.yaw + wrap(f.yawT - f.yaw);
  f.pitT = f.K.name === 'cory' ? 0 : clamp(dy / d * .7, -.5, .5); kick(f, f.L * rr(8, 11.5) * (.55 + .45 * k), .11); f.next = rr(.35, .6); f.whip = .16; f.erectT = .3;
};
const spread = f => { if (f.fearT < .03 || f.fearT > .16 || f.fear < .35) return; for (const o of sim.all) if (o !== f && o.fearT > 1.2 && Math.hypot(o.x - f.x, o.y - f.y, o.z - f.z) < 1.25 && Math.random() < .16 * o.K.shy) startle(o, f.srcx, f.srcy, f.srcz, f.fear * .86); };
sim.tap = (x, y, z) => { for (const f of sim.all) { const d = Math.hypot(f.x - x, f.y - y, f.z - z); if (d < 2.1 && Math.random() < 1.25 - d / 2.1) startle(f, x, y, z, clamp(1.15 - d / 3, .3, 1)); } };

/* ---------- lemon tetra males: fins raised, circling flank to flank, with ritual passes ---------- */
const display = (f, dt) => {
  const o = f.pal; f.st -= dt; f.erectT = 1.28;
  if (!o || o.pal !== f || f.st < 0 || f.fear > .3) { if (o) { o.pal = null; o.state = 'swim'; o.cool = rr(...COOL); } f.pal = null; f.state = 'swim'; f.cool = rr(...COOL); return; }
  if (f.i < o.i) { f.th += dt * (.75 + .5 * Math.sin(sim.t * .7)); o.th = f.th + Math.PI; f.pass = Math.max(0, f.pass - dt); if (f.pass === 0 && Math.random() < dt * .4) f.pass = .8; o.pass = f.pass; }
  const r = .27 - .13 * Math.sin(Math.min(1, f.pass / .8) * Math.PI), tx = f.ax + Math.cos(f.th) * r, tz = f.az - Math.sin(f.th) * r, ty = f.ay + (f.i < o.i ? .03 : -.03);
  f.x += (tx - f.x) * dt * 2.6; f.y += (ty - f.y) * dt * 1.6; f.z += (tz - f.z) * dt * 2.6; f.yawT = f.yaw + wrap(f.th + Math.PI / 2 - f.yaw); f.pitT = .1; f.v = .06;
  f.quiver = f.pass > 0 ? .075 : .03; f.next = .3;
};
const courtCheck = f => {
  if (!f.male || f.state !== 'swim' || f.cool > 0 || f.fear > .1 || sim.night > .6 || sim.food.length) return;
  for (const o of sim.kinds.lemon.fish) if (o !== f && o.male && o.state === 'swim' && o.cool <= 0 && Math.hypot(o.x - f.x, o.y - f.y, o.z - f.z) < 1.3) {
    const x = (f.x + o.x) / 2, y = (f.y + o.y) / 2, z = (f.z + o.z) / 2; if (F.dist(x, y, z) < .45 || Math.abs(z) > 2 || Math.abs(x) > 5.4) continue;
    for (const a of [f, o]) { a.state = 'show'; a.st = rr(9, 20); a.ax = x; a.ay = y; a.az = z; a.pass = 0; } o.st = f.st; f.pal = o; o.pal = f; f.th = Math.atan2(-(f.z - z), f.x - x); o.th = f.th + Math.PI; return;
  }
};

/* ---------- corys: sifting the sand, going on short outings together, and rushing up for air ----------
   They swim with inertia: a decision only sets a wished-for heading and speed, and the body eases towards both. */
const cells = new Map(), CELL = .4;
const solidsNear = f => {
  const x = Math.round(f.x / CELL), y = Math.round(f.y / CELL), z = Math.round(f.z / CELL), key = (x + 64) * 16384 + (y + 64) * 128 + z + 64; let l = cells.get(key);
  if (!l) { const c = { x: x * CELL, y: y * CELL, z: z * CELL }; cells.set(key, l = S.solid.filter(d => d(c) < .5)); } return l;
};
/* corys clamber over small stones and edge round the bigger ones: returns the belly height the pebbles underneath call for */
const beds = new Map(), pebblesNear = f => {
  const x = Math.round(f.x / .25), z = Math.round(f.z / .25), key = (x + 64) * 256 + z + 64; let l = beds.get(key);
  if (!l) beds.set(key, l = S.pebbles.filter(p => Math.hypot(p.x - x * .25, p.z - z * .25) < .72)); return l;
};
const clamber = f => {
  let top = -9; f.gx = f.gz = 0; const h = Math.hypot(f.hx, f.hz) + 1e-5, hx = f.hx / h, hz = f.hz / h, w = f.L * .075;
  for (const p of pebblesNear(f)) {
    const dx = f.x - p.x, dz = f.z - p.z, a = clamp(-(dx * hx + dz * hz), -.32 * f.L, .5 * f.L + f.v * .08), ex = dx + hx * a, ez = dz + hz * a, d = Math.hypot(ex, ez); if (d >= p.r + w) continue;
    const q = Math.max(0, d - w) / p.r; top = Math.max(top, p.top - p.r * (1 - Math.sqrt(1 - q * q)));
    if (p.r > .06) { const side = ex * -hz + ez * hx, k = (side < 0 ? -1 : 1) * f.L * 1.1 * (1 - d / (p.r + w)); f.gx -= hz * k; f.gz += hx * k; }
  }
  return top;
};
const floorBlock = (x, z) => F.dist(x, S.ground(x, z) + .36, z);
/* What a cory remembers: how well it knows each part of the tank. Knowledge builds while it is there and fades over a few minutes. */
const place = (x, z) => clamp((x + 6) | 0, 0, 11) + 12 * clamp((z + 2.5) | 0, 0, 4);
/* the drives. Curiosity builds on well-known ground and is stirred by others setting off; the wish to go home builds on the way,
   faster when alone, and is catching too. Nobody is told when to leave, where to go or whom to follow. */
const drives = (f, dt) => {
  const out = f.state === 'roam'; let going = 0, homing = 0, staying = 0, mates = 0; f.since += dt;
  for (const o of sim.kinds.cory.fish) { if (o === f || Math.hypot(o.x - f.x, o.z - f.z) > 2.6) continue; if (o.state !== 'roam') staying++; else { mates++; if (o.home >= 1) homing++; else if (o.since < 5) going++; } }
  for (let i = 0; i < 60; i++) f.mem[i] *= 1 - dt / 160; const c = place(f.x, f.z); f.mem[c] += (1 - f.mem[c]) * dt / (f.browse > 0 ? 4 : 9);
  if (out) f.home += dt * (mates ? .020 + .06 * homing / mates : .055) / f.bold * (1 + sim.night) + dt * f.fear * .1;
  else f.cur += dt * f.bold * (.006 + .010 * f.mem[c] + .07 * Math.min(going, 3) / (1 + .3 * staying)) * (1 - .7 * sim.night);
};
/* seven glances around: which way lies something it has not seen lately? */
const novelty = (f, w) => { for (let k = -3; k <= 3; k++) { const a = f.yaw + k * .6, x = f.x + Math.cos(a) * 1.5, z = f.z - Math.sin(a) * 1.5; if (Math.abs(x) > X - .3 || Math.abs(z) > Z - .3) continue; const n = (1 - f.mem[place(x, z)]) * w; D.x += Math.cos(a) * n; D.z -= Math.sin(a) * n; } };
const toSand = (f, w) => { const e = .15, gx = S.pathD(f.x + e, f.z) - S.pathD(f.x - e, f.z), gz = S.pathD(f.x, f.z + e) - S.pathD(f.x, f.z - e), l = Math.hypot(gx, gz) + 1e-4; D.x -= gx / l * w; D.z -= gz / l * w; };
/* the heading wanders smoothly instead of being redrawn at every decision */
const wander = (f, k, n) => { f.wan += -f.wan * k + gauss() * n; return f.wan; };

const coryFloor = f => {
  const go = f.state !== 'forage'; look(f, f.K.range, true); D.x = f.hx * 1.3; D.y = 0; D.z = f.hz * 1.3;
  social(f, f.K.att * (go ? 1 : .7), go ? .6 : .15); walls(f, 1.3);
  const px = f.x + f.hx * f.L * 1.1, pz = f.z + f.hz * f.L * 1.1, b = floorBlock(clamp(px, -X, X), clamp(pz, -Z, Z));
  if (b < .3) { const e = .12, gx = floorBlock(px + e, pz) - floorBlock(px - e, pz), gz = floorBlock(px, pz + e) - floorBlock(px, pz - e), l = Math.hypot(gx, gz) + 1e-4, k = 2.4 * (1 - b / .33); D.x += gx / l * k; D.z += gz / l * k; }
  const pd = S.pathD(px, pz); if (pd > -.4) toSand(f, clamp(pd + .4, 0, .9) * 3); if (f.z < .8) D.z += (.8 - f.z) * .8;
  const c = sim.food.length ? nearestFood(f, 5, true) : null; if (c) { const d = Math.hypot(c.x - f.x, c.z - f.z) + .01; D.x = D.x * .4 + (c.x - f.x) / d * 2; D.z = D.z * .4 + (c.z - f.z) / d * 2; if (f.state === 'rest') f.state = 'forage'; }
  const an = Math.atan2(-D.z, D.x) + wander(f, .3, .2) * (c ? .2 : 1); aim(f, Math.cos(an), 0, -Math.sin(an), go ? 1 : .9);
  return c;
};
/* off the sand: along the banks, round the stones, up into the current and back */
const coryRoam = f => {
  const back = f.home >= 1, gy = S.ground(f.x, f.z), pd = S.pathD(f.x, f.z); look(f, f.K.range); D.x = f.hx * 1.8; D.y = 0; D.z = f.hz * 1.8;
  social(f, f.K.att * (f.browse > 0 ? .7 : 1.1), f.browse > 0 ? .15 : .75); walls(f, 1.7); obstacles(f, 2.2);
  let m = 0, s = 0, eat = 0; for (const e of near) { const c = 1 - e.d / f.L / 1.7; if (c > 0) { D.x -= e.dx * c * 1.6; D.y -= e.dy * c; D.z -= e.dz * c * 1.6; } } for (const e of near) if (e.o.state === 'roam') { m += e.o.hi; s++; if (e.o.browse > 0) eat++; } if (s) f.hi += (m / s - f.hi) * .05;
  if (back) { toSand(f, 1.5); if (f.z < .7) D.z += (.7 - f.z) * .8; f.browse = 0; }
  else {
    novelty(f, f.browse > 0 ? .1 : .3); if (f.z < .2) D.z += (.2 - f.z) * .55; /* the brighter, open front suits them better than the thicket behind */
    const high = clamp((f.y - gy - .7) / .8, 0, 1); D.x -= high * .8 * smooth(-4.6, -2.5, f.x);
    /* something new under its nose: stop and look into it; others notice */
    if (f.browse <= 0 && f.nosed <= 0 && pd > .1 && Math.random() < .012 + .05 * (1 - f.mem[place(f.x, f.z)]) + .03 * eat) { f.browse = rr(2.5, 7); f.nosed = f.browse + rr(4, 10); f.hi = rr(.3, .42); }
    else if (f.browse <= 0 && Math.random() < .02) f.hi = Math.random() < .35 ? rr(1.2, 2.3) : rr(.35, .9);
  }
  const ax = f.x + f.hx * f.L, az = f.z + f.hz * f.L, over = Math.max(gy, S.ground(clamp(ax, -X, X), clamp(az, -Z, Z)));
  const land = back && pd < -.12 && F.dist(f.x, gy + .36, f.z) > .24, ty = land ? gy : Math.min(over + (back ? .4 : f.hi), SURF - .7);
  const an = Math.atan2(-D.z, D.x) + wander(f, .06, .07); f.yawT = f.yaw + clamp(wrap(an - f.yaw), -1.1, 1.1);
  f.pitW = clamp((ty - f.y) * 1.2 + (land ? 0 : D.y * .4), land ? -.5 : -.6, .7) - (f.browse > 0 ? .18 : 0);
  const lag = near.length ? clamp((near[0].d / f.L - 2) * .15, 0, .4) : .1;
  f.vT = f.L * (f.browse > 0 ? .4 : (1.45 + lag + .3 * Math.sin(sim.t * .9 + f.seed * 40)) * (land ? .8 : 1) * (1 - .3 * sim.night));
};
const cory = (f, dt) => {
  f.st -= dt; f.air -= dt * (1 + sim.night * .3); const gy = S.ground(f.x, f.z), rest = gy + f.L * .108; drives(f, dt);
  f.blink = Math.max(0, f.blink - dt * 5); if (Math.random() < dt * .22) f.blink = 1;
  if (f.flick > 0 && (f.flick -= dt) <= 0) sim.onRipple(f.x - f.hx * .2, f.z - f.hz * .2, .05);
  if (f.state === 'up') {
    f.pitT = 1.25; f.yawT = f.yaw + Math.sin(sim.t * 3 + f.seed * 9) * .02; f.v += (f.L * 6.5 - f.v) * Math.min(1, dt * 4); f.amp += (.13 - f.amp) * Math.min(1, dt * 8); f.freq = 9;
    if (f.y > SURF - f.L * .46) { f.state = 'roam'; f.home = Math.random() < .5 ? 1 : f.home; f.hi = rr(.4, 1.4); f.browse = 0; f.v *= .35; sim.onRipple(f.x + f.hx * .15, f.z + f.hz * .15, .085); f.flick = .2; sim.onGulp(f); f.wan = rr(-1, 1); f.air = rr(...AIR); }
    return;
  }
  if (f.air < 0 && f.fear < .4) {
    let clear = true; for (let y = Math.max(gy + .5, f.y); y < SURF; y += .25) if (F.dist(f.x + f.hx * .2, y, f.z + f.hz * .2) < .28 || F.veg(f.x, y, f.z) > .2) { clear = false; break; }
    if (clear && Math.abs(f.x) < 5.3 && Math.abs(f.z) < 2) { f.state = 'up'; f.browse = 0; for (const o of sim.kinds.cory.fish) if (o !== f && o.air < 90 && o.air > .8 && Math.hypot(o.x - f.x, o.z - f.z) < 2 && Math.random() < .45) o.air = rr(.15, .9); return; }
    f.air = rr(2, 5);
  }
  f.next -= dt;
  if (f.state === 'roam') {
    f.browse -= dt; f.nosed -= dt; if (sim.food.length && nearestFood(f, 6, true)) f.home = Math.max(f.home, 1);
    if (f.next < 0) { coryRoam(f); f.next = rr(.14, .22); }
    f.pitT += (f.pitW - f.pitT) * Math.min(1, dt * 4); f.erectT = f.browse > 0 ? .8 : .6;
    if (f.home >= 1 && f.y < rest + .05 && S.pathD(f.x, f.z) < 0) { f.state = Math.random() < .4 ? 'rest' : 'forage'; f.st = rr(3, 9); f.next = rr(.1, .4); f.home = 0; f.vy = f.hy * f.v; f.cur = -.35 * Math.random(); sim.onPuff(f.x, gy, f.z, 2); }
    return;
  }
  /* on the ground, which should be sand */
  if (S.pathD(f.x, f.z) > .5) { f.state = 'roam'; f.home = 1; f.next = 0; f.hi = .4; f.pitW = .2; return; }
  const stand = Math.max(rest, clamber(f) + f.L * .10), lift = clamp((stand - rest) * 14, 0, 1); f.vy += (clamp((stand - f.y) * (stand > f.y ? 9 : 5), -.8, 1.4) - f.vy) * Math.min(1, dt * 14); f.y += f.vy * dt;
  if (f.cur > 1 && f.fear < .2 && !sim.food.length) { f.state = 'roam'; f.since = 0; f.home = 0; f.cur = 0; f.next = 0; f.browse = 0; f.nosed = rr(3, 8); f.hi = rr(.4, 1.3); f.pitW = .3; return; }
  if (f.state === 'rest') {
    f.vT = 0; f.pitT = .07; f.erectT = .95; if (f.st < 0) { f.state = 'forage'; f.st = rr(6, 16); f.next = rr(.1, .4); }
    return;
  }
  const go = f.state !== 'forage';
  if (f.next < 0) {
    const c = coryFloor(f); f.next = rr(.35, .7);
    if (go) f.vT = f.L * rr(1.2, 1.6); else if (c) f.vT = f.L * 1.2; else if (Math.random() < .35) f.vT = f.L * (Math.random() < .3 ? .1 : rr(.35, .8));
    if (!go && f.v < f.L * .7 && Math.random() < .4) sim.onPuff(f.x + f.hx * f.L * .5, gy, f.z + f.hz * f.L * .5, 1);
  }
  f.pitT = go ? 0 : (-.25 + .04 * Math.sin(sim.t * 5 + f.seed * 20)) * (1 - lift); f.erectT = go ? .5 : .85;
  if (f.st < 0) {
    if (go) { f.state = 'forage'; f.st = rr(6, 16); }
    else if (Math.random() < .25) { f.state = 'travel'; f.st = rr(1.5, 3.5); for (const o of sim.kinds.cory.fish) if (o !== f && (o.state === 'rest' || o.state === 'forage') && Math.hypot(o.x - f.x, o.z - f.z) < 1.6 && Math.random() < .5) { o.state = 'travel'; o.st = f.st * rr(.7, 1.2); o.next = rr(.1, .6); } }
    else { f.state = 'rest'; f.st = rr(4, 13); }
  }
};

/* The lateral line: a fish feels the water a neighbour displaces. Each body is an axis from tail root to nose, reaching a
   fifth of a second ahead at its present speed, with the species' own thickness and depth. Where two come too close, each
   gives way at right angles to its own course, so they slide past instead of through one another. Corys on the sand
   also stop and back off. */
const THICK = { cardinal: [.062, .118], lemon: [.056, .15], cory: [.09, .115], hatchet: [.045, .15], harlequin: [.062, .15] }, P = { x: 0, y: 0, z: 0 };
const beside = (f, o) => {
  const pal = f.pal === o, la = .8 * f.L + (pal ? 0 : f.v * .2), lb = .8 * o.L + (pal ? 0 : o.v * .2), ta = THICK[f.K.name], tb = THICK[o.K.name], w = ta[0] * f.L + tb[0] * o.L, r = w / (ta[1] * f.L + tb[1] * o.L);
  /* closest points of the two axes, in a space where the pair's combined section is round */
  const ay = f.hy * r, by = o.hy * r, wx = f.x - o.x - .32 * (f.hx * f.L - o.hx * o.L), wy = (f.y - o.y) * r - .32 * (ay * f.L - by * o.L), wz = f.z - o.z - .32 * (f.hz * f.L - o.hz * o.L);
  const A1 = (f.hx * f.hx + ay * ay + f.hz * f.hz) * la * la, C1 = (o.hx * o.hx + by * by + o.hz * o.hz) * lb * lb, B1 = (f.hx * o.hx + ay * by + f.hz * o.hz) * la * lb, D1 = (f.hx * wx + ay * wy + f.hz * wz) * la, E1 = (o.hx * wx + by * wy + o.hz * wz) * lb, q = A1 * C1 - B1 * B1;
  let a = q > 1e-9 ? clamp((B1 * E1 - C1 * D1) / q, 0, 1) : .5; const b = clamp((B1 * a + E1) / C1, 0, 1); a = clamp((B1 * b - D1) / A1, 0, 1);
  let dx = wx + f.hx * la * a - o.hx * lb * b, dy = wy + ay * la * a - by * lb * b, dz = wz + f.hz * la * a - o.hz * lb * b; const d = Math.hypot(dx, dy, dz), floor = f.K.name === 'cory', reach = w * (pal ? 1.25 : floor ? 1.6 : 1.9); if (d > reach) return;
  const along = dx * f.hx + dz * f.hz; const keep = floor ? 0 : .85; dx -= f.hx * along * keep; dz -= f.hz * along * keep; dy *= floor ? .2 : r;
  let l = Math.hypot(dx, dy, dz); if (l < w * .05) { const s = f.seed > o.seed ? 1 : -1; dx = -f.hz * s; dz = f.hx * s; dy = 0; l = 1; }
  const k = (floor ? 4.5 : 3.2) * f.L * (1 - d / reach) / l; P.x += dx * k; P.y += dy * k; P.z += dz * k;
};

/* ---------- integration ---------- */
const step = dt => {
  sim.t += dt;
  for (const f of sim.all) {
    const K = f.K, name = K.name; f.fearT += dt; f.cool -= dt; spread(f); f.freq = 0; f.quiver = 0;
    if (f.leap) {
      f.vy -= 34 * dt; f.y += f.vy * dt; f.x += f.hx * f.v * dt; f.z += f.hz * f.v * dt; f.pitT = clamp(f.vy * .16, -.8, .8); f.pitch += (f.pitT - f.pitch) * Math.min(1, dt * 14); f.pecA = .9; f.pec += dt * 60; f.phase += dt * 50; f.amp = .08;
      if (f.y < SURF - .1 && f.vy < 0) { f.leap = false; f.vy = 0; f.v *= .4; sim.onRipple(f.x, f.z, .12); } heading(f); continue;
    }
    mood(f, dt);
    if (name === 'cory') cory(f, dt);
    else if (f.state === 'show') display(f, dt);
    else {
      f.next -= dt; if (f.next < 0) decide(f); if (name === 'lemon') courtCheck(f);
      if (name === 'hatchet' && f.fear < .2 && Math.random() < dt * (sim.night > .5 ? .0002 : .0010) && Math.abs(f.x + f.hx * 1.1) < 5.2 && Math.abs(f.z + f.hz * 1.1) < 1.9 && F.dist(f.x + f.hx * .9, SURF - .2, f.z + f.hz * .9) > .3) { f.leap = true; f.vy = rr(4.2, 5.4); f.v = rr(2, 3); sim.onRipple(f.x, f.z, .08); }
    }
    /* speed: brief thrust, long glide */
    if (f.burst > 0) { f.burst -= dt; f.v += (f.peak - f.v) * Math.min(1, dt * 3.2 / f.dur); f.amp += (clamp(.055 + f.peak / f.L * .013, 0, .16) - f.amp) * Math.min(1, dt * 22); }
    else if (name === 'cory') {
      if (f.state !== 'up') { const s = f.v / f.L; f.v += (f.vT - f.v) * (1 - Math.exp(-dt / (f.fear > .5 ? .5 : f.vT < f.v ? .7 : .55))); f.amp += (.006 + .034 * Math.min(s, 2.2) - f.amp) * Math.min(1, dt * 4); f.freq = 1.1 + 2.3 * Math.min(s, 3); }
    }
    else { f.v *= Math.exp(-dt / (f.fear > .6 ? .55 : .8)); f.amp += (.012 + f.quiver - f.amp) * Math.min(1, dt * 5); }
    const hz = f.freq || (2.2 + (f.burst > 0 ? 5.5 : 0) + f.v / f.L * .9 + (f.quiver ? 9 : 0)); f.phase += TAU * hz * dt;
    /* turning: quick during a kick, gentle while gliding */
    if (f.whip > 0) f.whip -= dt; const calm = name === 'cory' && !(f.whip > 0) && f.burst <= 0, kT = f.whip > 0 ? 24 : f.burst > 0 ? 9 : f.state === 'show' ? 3.2 : 3.4, r = calm ? clamp((f.yawT - f.yaw) * 2.2, -1.9, 1.9) : clamp((f.yawT - f.yaw) * kT, -24, 24);
    f.rate += (r - f.rate) * Math.min(1, dt * (f.whip > 0 ? 60 : calm ? 5.5 : 16)); f.yaw += f.rate * dt;
    f.pitch += (f.pitT - f.pitch) * Math.min(1, dt * (f.state === 'up' ? 6 : name === 'cory' ? 3 : 4.5)); f.roll += (clamp(-f.rate * .045, -.4, .4) + .05 * Math.sin(sim.t * .9 + f.seed * 40) - f.roll) * Math.min(1, dt * 6);
    f.bend += (clamp(-f.rate * .26, -2.1, 2.1) - f.bend) * Math.min(1, dt * 18); f.erect += (f.erectT - f.erect) * Math.min(1, dt * 3.5);
    /* paddling fins: busy when hovering, folded at speed */
    const slow = 1 - smooth(.8, 3, f.v / f.L); f.pecA += ((name === 'hatchet' ? .16 + .34 * slow : name === 'cory' ? .06 + .1 * slow : .05 + .33 * slow) - f.pecA) * Math.min(1, dt * 5); f.pec += dt * (name === 'hatchet' ? 34 : name === 'cory' ? 9 : 19) * (.6 + .4 * slow);
    heading(f);
    let mx = f.hx * f.v, my = f.hy * f.v, mz = f.hz * f.v;
    if (name !== 'cory') { my += Math.sin(sim.t * 1.1 + f.seed * 50) * .012; mx += .018 * slow; }
    /* slip sideways round anyone in the way */
    P.x = P.y = P.z = 0; for (const o of sim.all) if (o !== f && Math.abs(f.x - o.x) < 1 && Math.abs(f.z - o.z) < 1 && Math.abs(f.y - o.y) < .6) beside(f, o);
    const pm = Math.hypot(P.x, P.y, P.z), cap = Math.min(1, 1.9 * f.L / (pm + 1e-6)), ks = Math.min(1, dt * (name === 'cory' ? 7 : 14)); f.sx += (P.x * cap - f.sx) * ks; f.sy += (P.y * cap - f.sy) * ks; f.sz += (P.z * cap - f.sz) * ks;
    if (name === 'cory' && f.state !== 'up' && f.state !== 'roam' && S.pathD(f.x + f.gx * .3, f.z + f.gz * .3) < Math.max(-.12, S.pathD(f.x, f.z))) { f.x += f.gx * dt; f.z += f.gz * dt; }
    if (name === 'cory') { const back = -(P.x * f.hx + P.z * f.hz) / f.L; if (back > 0) { f.v *= Math.exp(-dt * 6 * Math.min(1, back)); if (back > .5) f.burst = 0; } }
    f.x += (mx + f.sx) * dt; f.z += (mz + f.sz) * dt; const ground = name === 'cory' && f.state !== 'up' && f.state !== 'roam'; if (!ground) f.y += (my + f.sy) * dt;
    /* solid things stay solid */
    const m = f.L * .34; f.x = clamp(f.x, -X + m, X - m); f.z = clamp(f.z, -Z + .1, Z - .1); if (f.y > SURF - .1) f.y = SURF - .1;
    if (ground) { const b = floorBlock(f.x, f.z); if (b < .2) { const e = .1, gx = floorBlock(f.x + e, f.z) - floorBlock(f.x - e, f.z), gz = floorBlock(f.x, f.z + e) - floorBlock(f.x, f.z - e), l = Math.hypot(gx, gz) + 1e-4; f.x += gx / l * (.2 - b) * dt * 6; f.z += gz / l * (.2 - b) * dt * 6; }
      const pd = S.pathD(f.x, f.z); if (pd > -.05) { const e = .1, gx = S.pathD(f.x + e, f.z) - S.pathD(f.x - e, f.z), gz = S.pathD(f.x, f.z + e) - S.pathD(f.x, f.z - e), l = Math.hypot(gx, gz) + 1e-4, k = Math.min(.5, pd + .05) * dt * 1.6; f.x -= gx / l * k; f.z -= gz / l * k; } }
    else { const d = F.dist(f.x, f.y, f.z), q = name === 'cory' ? .1 : .15; if (d < q) { F.grad(F.d, f.x, f.y, f.z, G); const k = (q - d) * Math.min(1, dt * 12); f.x += G.x * k; f.y += G.y * k; f.z += G.z * k; } }
    /* corys nose around stones and roots finer than the distance grid, so test the exact shapes */
    if (name === 'cory') {
      const q = .08, e = .03; let solid = null, d = q; for (const c of solidsNear(f)) { const h = c(f); if (h < d) { d = h; solid = c; } }
      if (solid) {
        const x = f.x, y = f.y, z = f.z; let gx, gy = 0, gz;
        f.x = x + e; gx = solid(f); f.x = x - e; gx -= solid(f); f.x = x; f.z = z + e; gz = solid(f); f.z = z - e; gz -= solid(f); f.z = z;
        if (!ground) { f.y = y + e; gy = solid(f); f.y = y - e; gy -= solid(f); f.y = y; }
        const l = Math.hypot(gx, gy, gz), k = Math.min(3 * dt, (q - d) * Math.min(1, dt * (d < .02 ? 40 : 10))) / l;
        if (l > .008) { f.x += gx * k; f.y += gy * k; f.z += gz * k; }
      }
    }
  }
  /* food drifts down, is taken in mid-water or cleaned up by the corys */
  for (let i = sim.food.length - 1; i >= 0; i--) {
    const c = sim.food[i]; c.age += dt; const g = S.ground(c.x, c.z) + .012;
    if (!c.rest) { c.y -= (c.age < 1.8 ? .03 : c.w) * dt; c.x += Math.sin(sim.t * 1.3 + c.s) * .05 * dt + .02 * dt; c.z += Math.cos(sim.t * 1.1 + c.s) * .05 * dt; if (c.y < g || F.dist(c.x, c.y, c.z) < .02) { c.y = Math.max(c.y, g); c.rest = true; } }
    let gone = c.age > 90;
    for (const f of sim.all) { if (gone) break; if (f.K.name === 'cory' ? !c.rest || f.state === 'rest' : c.rest && c.y < .9) continue; const mx = f.x + f.hx * f.L * .48 - c.x, my = f.y + f.hy * f.L * .48 - c.y, mz = f.z + f.hz * f.L * .48 - c.z; if (mx * mx + my * my + mz * mz < (f.K.name === 'cory' ? .02 : .007)) gone = true; }
    if (gone) sim.food.splice(i, 1);
  }
};
sim.feed = (x, z, n = 26) => { for (let i = 0; i < n && sim.food.length < 90; i++) sim.food.push({ x: clamp(x + gauss() * .35, -5.6, 5.6), y: SURF - .03, z: clamp(z + gauss() * .28, -2.1, 2.2), w: rr(.16, .62), s: Math.random() * 9, age: -Math.random() * 1.5, rest: false }); sim.onRipple(x, z, .07); };
sim.update = dt => {
  dt = Math.min(dt, .1); const n = Math.ceil(dt / .02);
  for (let i = sim.all.length - 1; i >= 0; i--) { const f = sim.all[i]; if (f.leaving) { f.size -= dt * 2.2; if (f.size <= 0) drop(f); } else if (f.size < 1) f.size = Math.min(1, f.size + dt * 1.8); } for (let i = 0; i < n; i++) step(dt / n);
  for (const k in sim.kinds) {
    const { g, fish } = sim.kinds[k]; g.body.geometry.instanceCount = g.fins.geometry.instanceCount = fish.length; const P = g.at.iP.array, Q = g.at.iQ.array, U = g.at.iA.array, B = g.at.iB.array;
    fish.forEach((f, i) => {
      i *= 4; P[i] = f.x; P[i + 1] = f.y; P[i + 2] = f.z; P[i + 3] = f.L * f.size * (2 - f.size);
      const y = f.yaw / 2, z = f.pitch / 2, x = f.roll / 2, sy = Math.sin(y), cy = Math.cos(y), sz = Math.sin(z), cz = Math.cos(z), sx = Math.sin(x), cx = Math.cos(x), a = sy * sz, b = sy * cz, c = cy * sz, w = cy * cz;
      Q[i] = w * sx + a * cx; Q[i + 1] = b * cx + c * sx; Q[i + 2] = c * cx - b * sx; Q[i + 3] = w * cx - a * sx;
      U[i] = f.phase % (TAU * 64); U[i + 1] = f.amp; U[i + 2] = f.bend; U[i + 3] = f.erect; B[i] = f.pec % (TAU * 64); B[i + 1] = f.pecA; B[i + 2] = k === 'lemon' || k === 'harlequin' ? f.seed * .49 + (f.male ? .5 : 0) : f.seed; B[i + 3] = f.blink > 0 ? Math.sin(f.blink * Math.PI) : 0;
    });
    for (const n of ['iP', 'iQ', 'iA', 'iB']) g.at[n].needsUpdate = true;
  }
};
/* group measurements, for checking that behaviour is really emergent */
sim.stats = k => { const L = sim.kinds[k].fish; if (!L.length) return null; let x = 0, y = 0, z = 0, nn = 0, a = 0, v = 0; for (const f of L) { const h = Math.hypot(f.hx, f.hz); x += f.hx / h; z += f.hz / h; a += f.a; v += f.v / f.L; let b = 9; for (const o of L) if (o !== f) b = Math.min(b, Math.hypot(o.x - f.x, o.y - f.y, o.z - f.z)); nn += b / f.L; } const n = L.length; return { polarisation: +(Math.hypot(x, z) / n).toFixed(2), nnBL: +(nn / n).toFixed(2), arousal: +(a / n).toFixed(2), speedBL: +(v / n).toFixed(2) }; };
}
