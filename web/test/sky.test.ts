import assert from "node:assert/strict";
import test from "node:test";
import { along, chart, curve, DOME, fields, on, radius, starAt, type Listed, type V3 } from "../src/sky.ts";
import { WALLS } from "../src/deep.ts";

/** As many endings, and as unequal, as in the real crawl. */
const LIST: Listed[] = [["com", 543], ["org", 119], ["edu", 106], ["de", 56], ["gov", 54], ["ru", 51], ["jp", 50], ["net", 37], ["br", 30], ["uk", 28], ["fr", 21], ["io", 13], ["ch", 4], ["to", 3], ["blog", 1]].flatMap(([e, n]) => Array.from({ length: n as number }, (_, k): Listed => [e as string, `s${k}.${e}`, Math.round(20_000_000 / (k + 1) ** 0.95 / (e === "com" ? 1 : 6)) + 39_000]));
const SKY = chart([...LIST, ["", null, 60_000]]), at = (s: { a: number; t: number }) => on(s.a, s.t).at, apart = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

test("the dome begins on the walls and ends at the ring, and its plaster faces the visitor", () => {
  assert.deepEqual(curve(0), [WALLS, DOME.spring]); assert.ok(Math.abs(curve(1)[0] - DOME.eye) < 1e-9 && Math.abs(curve(1)[1] - DOME.crown) < 1e-9);
  for (let a = 0.1; a < 6; a += 0.4) for (let t = 0.05; t < 1; t += 0.1) { const { at: p, inward: n, right, up } = on(a, t); assert.ok(n[0] * p[0] + n[2] * p[2] < 0 && n[1] <= 0); for (const [u, v] of [[n, right], [n, up], [right, up]]) assert.ok(Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) < 1e-9); }
});

test("every site has its star, and it is the same sky every time", () => {
  assert.equal(SKY.stars.length, LIST.length + 1); assert.deepEqual(chart([...LIST, ["", null, 60_000]]), SKY);
  assert.deepEqual(chart([]), { stars: [], lines: [], names: [] });
});

test("the borders stay free, and no star lies on another", () => {
  for (const s of SKY.stars) assert.ok(along(s.t) - s.r > 1.25 && s.t < 0.91, `${s.site} at ${along(s.t)}`);
  const places = SKY.stars.map(at); let close = 0;
  for (let i = 0; i < places.length; i++) for (let j = 0; j < i; j++) if (apart(places[i], places[j]) < SKY.stars[i].r + SKY.stars[j].r) close++;
  assert.equal(close, 0);
});

test("a star's surface grows with its site", () => { const paint = (n: number) => (radius(n) - 0.03) ** 2; assert.ok(Math.abs(paint(4_000_000) / paint(1_000_000) - 4) < 1e-9); });

test("the endings share the sky by their number of sites, and leave no gap", () => {
  const w = [5, 1, 1, 30, 2, 9], f = fields(w), area = f.map((r) => (r.x1 - r.x0) * (r.y1 - r.y0)), sum = area.reduce((s, v) => s + v, 0);
  area.forEach((v, k) => assert.ok(Math.abs(v / sum - w[k] / 48) < 1e-9)); assert.equal(f[0].x0, 0); assert.ok(Math.abs(f.at(-1)!.x1 - 1) < 1e-9);
});

test("a figure joins the brightest stars of one ending, all of them, and no others", () => {
  for (const e of new Set(LIST.map((s) => s[0]))) {
    const own = SKY.stars.filter((s) => s.ending === e), lines = SKY.lines.filter(([p]) => p.ending === e), stars = new Set(lines.flat());
    assert.ok(lines.every(([, q]) => q.ending === e)); assert.equal(SKY.names.filter((n) => n.text === `.${e}`).length, own.length >= 4 ? 1 : 0);
    if (own.length < 4) { assert.equal(lines.length, 0); continue; }
    assert.equal(lines.length, stars.size - 1); const least = Math.min(...[...stars].map((s) => s.captures)); assert.equal(own.filter((s) => s.captures > least && !stars.has(s)).length, 0);
    const met = new Set([lines[0][0]]); for (let k = 0; k < lines.length; k++) for (const [p, q] of lines) if (met.has(p) || met.has(q)) { met.add(p); met.add(q); } assert.equal(met.size, stars.size);
  }
});

test("whoever looks straight at a star is told that one, and between stars nothing", () => {
  const from: V3 = [0, 1.62, 0];
  for (const s of SKY.stars.filter((_, k) => k % 7 === 0)) { const p = at(s), d = apart(p, from), hit = starAt(SKY.stars, from, p.map((v, k) => (v - from[k]) / d) as V3); assert.equal(hit, s); }
  assert.equal(starAt(SKY.stars, from, [0, -1, 0]), null); assert.equal(starAt(SKY.stars, from, [0, 1, 0]), null);
});
