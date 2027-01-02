// The ivy on the rims of the beds in the winter garden. Every strand is grown on its own: it roots in the soil, climbs over the curb,
// and then creeps along it or tumbles down to the tiles. It is measured out on the surface of soil, curb and floor, so that neither its
// stem nor its leaves reach into them. No two strands are alike, and nothing is repeated. Each stretch of the rims exists three times,
// as the other plants do: whole, plainer and plainest.

import { type BufferAttribute, type BufferGeometry, Vector3 } from "three";
import { dice } from "./build.ts";
import { bedded, CABINET, EDGES, type P2 } from "./cabinetplan.ts";
import { Grower, WOOD } from "./greenery.ts";
import { kept } from "./shapes.ts";

type V3 = [number, number, number];
export const IVY = 6, PIED = 7;
const D = Math.PI / 180, R = CABINET.bed.curb, MID = CABINET.bed.high - 0.09, SOIL = CABINET.bed.high - 0.016, IN = Math.acos((SOIL - MID) / R), OVER = R * (IN + Math.PI / 2), FOOT = 0.05, DOWN = MID - FOOT, BEND = (FOOT * Math.PI) / 2;
/** How far one can go from the soil, over the curb, down to the floor. */
export const REACHED = OVER + DOWN + BEND;
/** The surface across a rim, `w` metres from where the soil meets the curb: how far outwards from the middle of the curb and how high, the way on, and the way off it. */
export function across(w: number): { out: number; y: number; on: P2; off: P2 } {
  if (w < 0) return { out: w - R * Math.sin(IN), y: SOIL - w * 0.05, on: [1, 0], off: [0, 1] };
  if (w < OVER) { const a = w / R - IN, s = Math.sin(a), c = Math.cos(a); return { out: R * s, y: MID + R * c, on: [c, -s], off: [s, c] }; }
  if (w < OVER + DOWN) return { out: R, y: MID - (w - OVER), on: [0, -1], off: [1, 0] };
  if (w < REACHED) { const a = (w - OVER - DOWN) / FOOT, s = Math.sin(a), c = Math.cos(a); return { out: R + FOOT * (1 - c), y: FOOT * (1 - s), on: [s, -c], off: [c, s] }; }
  return { out: R + FOOT + w - REACHED, y: 0, on: [1, 0], off: [0, 1] };
}
/** A rim measured out in metres: a place on it, and the way outwards there. */
function measure(edge: P2[]) {
  const far = [0]; edge.forEach((p, k) => { if (k) far.push(far[k - 1] + Math.hypot(p[0] - edge[k - 1][0], p[1] - edge[k - 1][1])); }); const long = far[far.length - 1];
  const at = (s: number): P2 => { let k = 1; while (k < edge.length - 1 && far[k] < s) k++; const t = (s - far[k - 1]) / (far[k] - far[k - 1]), [a, b] = [edge[k - 1], edge[k]]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const way = (s: number): P2 => { const [a, b] = [at(Math.max(0, s - 0.08)), at(Math.min(long, s + 0.08))], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, [x, z] = at(long / 2), [u, v] = way(long / 2), side = bedded(x + v * 0.1, z - u * 0.1) > 0 ? -1 : 1;
  return { long, at, way, side };
}
interface Point { s: number; w: number; turn: number; high: number }
interface Blade { k: number; side: number; size: number; stalk: number; way: number; tilt: number; roll: number; lobes: number; curl: number; tone: number; seed: number }
export interface Strand { p: Point[]; leaves: Blade[]; pied: boolean; tone: number; thick: number; /** The strand it branches off, and at which of its points. */ from?: { stem: Strand; k: number } }
const STEP = 0.018;
/** All the strands on a rim. */
export function strands(edge: P2[], seed: number): Strand[] {
  const { long } = measure(edge), r = dice(seed), rr = (a: number, b: number) => a + (b - a) * r(), all: Strand[] = [];
  const grow = (s: number, w: number, turn: number, length: number, habit: number, side: number, look: { pied: boolean; tone: number; size: number }, depth: number, from?: Strand["from"]) => {
    const p: Point[] = [], leaves: Blade[] = [], me: Strand = { p, leaves, pied: look.pied, tone: look.tone, thick: 0, from }, n = Math.round(length / STEP), keep = rr(0.2, 0.36), lean = rr(-0.5, 0.5), beat = rr(0.25, 0.5), phase = rr(0, 6), stop = REACHED + rr(0, 0.13); let next = Math.round(rr(1, 3)), hand = r() < 0.5 ? 1 : -1;
    for (let k = 0; k <= n; k++) {
      const u = k / n; p.push({ s, w, turn, high: 0.0045 + 0.005 * (0.5 + 0.5 * Math.sin(k * beat + phase)) + 0.004 * depth });
      if (k >= next && k > 1) { const young = Math.min(1, (1 - u) * 2.6 + 0.35); leaves.push({ k, side: hand, size: look.size * young * rr(0.72, 1.18), stalk: rr(0.01, 0.026), way: rr(0.55, 1.25), tilt: rr(0.02, 0.4), roll: rr(-0.4, 0.4), lobes: rr(0.25, 1), curl: rr(0.05, 0.4), tone: Math.min(1, look.tone * rr(0.6, 1.3) + 0.55 * u * u), seed: r() }); hand = r() < 0.86 ? -hand : hand; next = k + Math.max(1, Math.round(rr(0.016, 0.04) / STEP * (0.6 + 0.5 * young))); }
      if (depth < 2 && k > 5 && k < n - 6 && r() < 0.045) grow(s, w, turn + (r() < 0.5 ? 1 : -1) * rr(0.5, 1.1), length * (1 - u) * rr(0.5, 1), r() < 0.3 ? 1 - habit : habit, r() < 0.7 ? side : -side, { ...look, size: look.size * 0.88 }, depth + 1, { stem: me, k });
      // One that creeps keeps to a height on the curb. One that tumbles goes down, a little askew.
      const to = habit ? side * (Math.PI / 2 - Math.max(-0.75, Math.min(1.1, (keep - w) * 7))) : lean; turn += (to - turn) * (habit ? 0.13 : 0.1) + rr(-0.24, 0.24); s += Math.sin(turn) * STEP; w += Math.cos(turn) * STEP;
      if (s < 0.12 || s > long - 0.12) { s = Math.max(0.12, Math.min(long - 0.12, s)); turn = -turn; side = -side; } if (w > stop) break;
    }
    if (p.length > 4) { me.thick = rr(0.0021, 0.0032) * (1 - depth * 0.2); all.push(me); }
  };
  // Dense in some places and bare in others.
  const waves = [0, 1, 2].map(() => [rr(0.7, 2.6), rr(0, 6)]), dense = (s: number) => 0.5 + waves.reduce((v, [f, o]) => v + Math.sin(s * f + o), 0) / 4.2; let kind = false, until = 0;
  for (let s = 0.2; s < long - 0.2; s += 0.13) {
    if (s > until) { kind = r() < 0.2; until = s + rr(0.8, 2.2); } if (r() > 0.05 + 0.8 * Math.max(0, dense(s))) continue;
    const habit = r() < 0.42 ? 1 : 0; grow(s + rr(-0.06, 0.06), -rr(0.02, 0.16), rr(-0.7, 0.7), habit ? rr(0.5, 1.5) : r() < 0.3 ? rr(0.22, 0.4) : rr(0.45, 1.05), habit, r() < 0.5 ? 1 : -1, { pied: kind, tone: rr(0.1, 0.65), size: rr(0.036, 0.062) }, 0);
  }
  return all;
}
/** Half the outline of a leaf: degrees from its tip and how far out, with deep bays and without. */
const LEAF: [number, number, number][] = [[0, 1, 1], [13, 0.76, 0.84], [28, 0.5, 0.74], [40, 0.6, 0.72], [52, 0.76, 0.72], [66, 0.56, 0.66], [82, 0.42, 0.6], [104, 0.52, 0.55], [130, 0.4, 0.46], [162, 0.17, 0.2]], PLAIN = [LEAF, [0, 2, 4, 6, 7, 9].map((k) => LEAF[k]), [0, 4, 7].map((k) => LEAF[k])];
const DEEP: V3 = [0.02, 0.062, 0.02], GREEN: V3 = [0.045, 0.125, 0.03], YOUNG: V3 = [0.13, 0.25, 0.05], STEM: V3 = [0.085, 0.07, 0.035], SHOOT: V3 = [0.13, 0.17, 0.06], mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export interface Stretch { x: number; z: number; forms: BufferGeometry[]; /** The same again, each strand grown only so many steps, or whole. For the film. */ regrow(upto: (t: Strand) => number): void; /** Every strand, and where it roots. */ roots: { t: Strand; x: number; z: number }[] }
/** The rims in stretches of a few metres, and what grows on each, measured from its middle. */
function stretches() {
  const out: { x: number; z: number; form: (fine: number, upto?: (t: Strand) => number) => BufferGeometry; roots: Stretch["roots"] }[] = [];
  EDGES.forEach((edge, which) => {
    const m = measure(edge), all = strands(edge, 91 + which * 7), n = Math.round(m.long / 2.5), part = m.long / n;
    for (let j = 0; j < n; j++) { const [x, z] = m.at((j + 0.5) * part), mine = all.filter((t) => Math.min(n - 1, Math.floor(t.p[0].s / part)) === j); if (!mine.length) continue;
      const form = (fine: number, upto?: (t: Strand) => number) => { const g = new Grower(j + 1, fine); for (const t of mine) draw(g, t, m, x, z, fine, upto?.(t)); return g.done(); };
      out.push({ x, z, form, roots: mine.map((t) => { const [a, b] = m.at(t.p[0].s); return { t, x: a, z: b }; }) }); }
  });
  return out;
}
const whole = kept("ivy", () => stretches().map(({ form }) => [0, 1, 2].map((fine) => form(fine))));
export function ivy(): Stretch[] {
  // Nothing is added or taken away: what has not grown yet is folded up at the tip of its strand.
  const all = whole(); return stretches().map(({ x, z, form, roots }, k) => ({ x, z, roots, forms: all[k], regrow(upto) { all[k].forEach((f, fine) => { const g = form(fine, upto); for (const name of ["position", "normal"]) { const a = f.attributes[name] as BufferAttribute; a.set(g.attributes[name].array); a.needsUpdate = true; } }); } }));
}
/** When a strand begins to grow, in seconds, and how far it has got: the one that roots nearest to `first` sets out alone, and the others follow, the nearest first. */
export interface Growth { /** Where the first one roots: east and south of the middle. */ first: [number, number]; /** When it begins, and when the others do. */ from: number; rest: number; /** How fast they grow and how fast the wave of beginnings spreads, in metres a second. */ rate: number; spread: number }
export function schedule(all: Stretch[], how: Growth): (t: number) => (s: Strand) => number {
  const roots = all.flatMap((a) => a.roots), away = (q: { x: number; z: number }) => Math.hypot(q.x - how.first[0], q.z - how.first[1]), mains = roots.filter((q) => !q.t.from), hero = mains.reduce((a, b) => (away(b) < away(a) ? b : a)), begun = new Map<Strand, number>(), r = dice(29);
  for (const q of mains) begun.set(q.t, q === hero ? how.from : how.rest + away(q) / how.spread + r() * 2.2);
  const begins = (s: Strand): number => { let b = begun.get(s); if (b === undefined) begun.set(s, (b = s.from ? begins(s.from.stem) + (s.from.k * STEP) / how.rate : how.rest)); return b; };
  return (t) => (s) => ((t - begins(s)) * how.rate) / STEP;
}
function draw(g: Grower, t: Strand, m: ReturnType<typeof measure>, x0: number, z0: number, fine: number, upto = Infinity) {
  /** The place of a point, and there: along the rim, on across it, and off the surface. */
  const frame = (q: Point) => { const [x, z] = m.at(q.s), [u, v] = m.way(q.s), o: P2 = [-v * m.side * -1, u * m.side * -1], a = across(q.w); return { e: [x - x0, z - z0] as P2, o, at: new Vector3(x - x0 + o[0] * (a.out + a.off[0] * q.high), a.y + a.off[1] * q.high, z - z0 + o[1] * (a.out + a.off[0] * q.high)), along: new Vector3(u, 0, v), on: new Vector3(o[0] * a.on[0], a.on[1], o[1] * a.on[0]), off: new Vector3(o[0] * a.off[0], a.off[1], o[1] * a.off[0]) }; };
  type Frame = ReturnType<typeof frame>;
  const whole = t.p.map(frame), last = Math.max(0, Math.min(whole.length - 1, upto)), low = Math.floor(last), tip = { ...whole[low], at: whole[low].at.clone().lerp(whole[Math.min(whole.length - 1, low + 1)].at, last - low) }, frames = whole.map((f, k) => (k > upto ? tip : f)), way = (f: Frame, turn: number) => f.along.clone().multiplyScalar(Math.sin(turn)).addScaledVector(f.on, Math.cos(turn));
  /** Whatever would lie within the curb, the soil or the floor is brought out of it. */
  const clear = (p: Vector3, f: Frame, by: number) => { if (f === tip) return p; const a = (p.x - f.e[0]) * f.o[0] + (p.z - f.e[1]) * f.o[1], h = p.y - MID, l = Math.hypot(a, h), need = R + by; if (a > -R && l < need && l > 1e-4) { const k = need / l - 1; p.x += f.o[0] * a * k; p.z += f.o[1] * a * k; p.y += h * k; } const low = a < 0 ? SOIL + 0.012 : a > R * 0.6 ? 0.004 : -1; if (p.y < low) p.y = low; return p; };
  // The stem.
  const sides = fine ? 3 : 5, every = [1, 2, 4][fine], rings: number[] = [], thick = t.thick * [1, 1.15, 1.5][fine];
  for (let k = 0; k < frames.length; k = k + every < frames.length || k === frames.length - 1 ? k + every : frames.length - 1) { const f = frames[k], d = way(f, t.p[k].turn), side = d.clone().cross(f.off).normalize(), u = k / frames.length, w = k > upto ? 0 : thick * (1 - 0.6 * u) * Math.min(1, 0.3 + (upto - k) / 30); rings.push(g.p.length / 3); for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, N = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.off, Math.sin(a)); g.at(f.at.clone().addScaledVector(N, w), N, mix(STEM, SHOOT, u), a, k * STEP * 4, 0.8, 0.3, 0, WOOD); } }
  for (let k = 1; k < rings.length; k++) for (let j = 0; j < sides; j++) { const a = rings[k - 1] + j, b = rings[k] + j; g.i.push(a, b, a + 1, a + 1, b, b + 1); }
  // The leaves, each on a stalk of its own.
  t.leaves.forEach((l, n) => {
    if (fine === 2 && n % 2) return; const q = t.p[l.k], f = frames[l.k]; if (!f) return; const grown = Math.max(0, Math.min(1, (upto - l.k) / 18)), open = grown * grown * (3 - 2 * grown);
    const hang = Math.max(0, f.off.x * f.o[0] + f.off.z * f.o[1]), axis = way(f, q.turn + l.side * l.way).multiplyScalar(1 - 0.55 * hang).addScaledVector(new Vector3(0, -1, 0), 0.55 * hang); axis.addScaledVector(f.off, -axis.dot(f.off)).normalize();
    const foot = f.at.clone().addScaledVector(axis, l.stalk * 0.8 * open).addScaledVector(f.off, (l.stalk * 0.75 + 0.004) * open), size = Math.max(1e-6, l.size * [1, 1.04, 1.4][fine] * open); axis.addScaledVector(f.off, 0.12 - l.tilt * 0.4).normalize(); const side = axis.clone().cross(f.off).normalize(), up = side.clone().cross(axis).normalize(); side.multiplyScalar(Math.cos(l.roll)).addScaledVector(up, Math.sin(l.roll)); up.copy(side).cross(axis).normalize();
    if (fine === 0) { const a = f.at, w = side.clone().multiplyScalar(0.0012 * open), c = mix(SHOOT, [0.16, 0.06, 0.05], l.seed * 0.7), o = g.p.length / 3; for (const [e, s] of [[a, -1], [a, 1], [foot, -1], [foot, 1]] as const) g.at(e.clone().addScaledVector(w, s), f.off, c, 0, 0, 0.8, 0.3, 0, WOOD); g.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const colour = l.tone < 0.5 ? mix(DEEP, GREEN, l.tone * 2) : mix(GREEN, YOUNG, l.tone * 2 - 1), kind = t.pied ? PIED : IVY, ao = 0.72 + 0.28 * Math.min(1, l.stalk * 40), half = PLAIN[fine], ring = [...half.map(([a, s, b]) => [a, b + (s - b) * l.lobes]), ...half.slice(1).reverse().map(([a, s, b]) => [-a, b + (s - b) * l.lobes])];
    const first = g.at(clear(foot.clone(), f, 0.006), up, colour, 0, 0, ao, l.seed, 0.1, kind);
    for (const [a, d] of ring) { const s = Math.sin(a * D), c = Math.cos(a * D), x = s * d * size * 0.98, y = c * d * size, p = foot.clone().addScaledVector(side, x).addScaledVector(axis, y).addScaledVector(up, 0.2 * Math.abs(x) - (l.curl * y * y) / size), N = up.clone().addScaledVector(side, -Math.sign(x) * 0.22).addScaledVector(axis, (l.curl * 1.4 * y) / size).normalize(); g.at(clear(p, f, 0.005), N, colour, s, c, ao, l.seed, 0.1, kind); }
    for (let k = 0; k < ring.length; k++) g.i.push(first, first + 1 + k, first + 1 + ((k + 1) % ring.length));
  });
}
