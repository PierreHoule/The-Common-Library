// The maze of forking paths as one sees it: its clipped hedges, the words in the gravel, the sign at the gate, and the round table in
// the middle, on which the tale is written that one has just walked. Where all of it stands is in forkplan.ts.

import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, FrontSide, GLSL3, LinearMipmapLinearFilter, Matrix4, ShaderMaterial, SRGBColorSpace, Vector3, type Scene } from "three";
import { dice, Part } from "./build.ts";
import type { Told } from "./climb.ts";
import { broad, LEAF_LIGHT, OVAL, PLANT_EDGE, PLANT_HEAD, PLANT_VERTEX, span, Stand } from "./flora.ts";
import { ARCS, MAZE, middle, SIGN, STOPS, tale, TALES, Walk, words } from "./forkplan.ts";
import { joiner, Labels, V } from "./joiner.ts";
import { land } from "./ring.ts";
import type { Kit } from "./shell.ts";
import { OUTSIDE, put, scene, U } from "./stage.ts";

const PI = Math.PI, LONG = 0.6, FACE = "Georgia, 'Times New Roman', serif", STONE = "#a79d88", INK = "#17130d", KEPT = "tales";

// ---- The hedges ----

type Grown = { p: number[]; n: number[]; u: number[]; d: number[]; i: number[] };
const geometry = ({ p, n, u, d, i }: Grown) => { const g = new BufferGeometry(); for (const [name, a, k] of [["position", p, 3], ["normal", n, 3], ["uv", u, 2], ["data", d, 4]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(a), k)); g.setIndex(i); return g; };
const blank = (): Grown => ({ p: [], n: [], u: [], d: [], i: [] });
const T = MAZE.thick / 2 - 0.05, TOP = MAZE.high - 0.05, SOFT = 0.13;
/** The outline of a hedge across: where it is, and which way it faces. */
const OUTLINE: [number, number, number, number][] = [[T + 0.05, -0.25, 1, 0], [T + 0.035, 0.16, 1, 0], [T, TOP - SOFT, 1, 0], ...[0.25, 0.5, 0.75].map((t): [number, number, number, number] => { const a = (t * PI) / 2; return [T - SOFT + Math.cos(a) * SOFT, TOP - SOFT + Math.sin(a) * SOFT, Math.cos(a), Math.sin(a)]; }), [T - SOFT, TOP, 0, 1]];
const ROUND = [...OUTLINE, ...[...OUTLINE].reverse().map(([x, y, a, b]): [number, number, number, number] => [-x, y, -a, b])];
/** What is inside, dark and dense. `end`: whether it is closed towards +x. */
function body(end: boolean) {
  const g = blank(), h = LONG / 2 + 0.02, dark = (y: number) => 0.35 + 0.65 * Math.max(0, Math.min(1, y / 1.7));
  for (const x of [-h, h]) ROUND.forEach(([z, y, a, b], k) => { g.p.push(x, y, z); g.n.push(0, b, a); g.u.push(x + 0.5, k < 7 ? y : 4 - y); g.d.push(dark(y), 0.5, 0, 1); });
  const n = ROUND.length; for (let k = 0; k < n - 1; k++) g.i.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  if (end) { const o = g.p.length / 3; for (const [z, y] of ROUND) { g.p.push(h, y, z); g.n.push(1, 0, 0); g.u.push(z + 2.5, y); g.d.push(dark(y), 0.5, 0, 1); } for (let k = 1; k < n - 1; k++) g.i.push(o, o + k + 1, o + k); }
  return g;
}
/** The leaves on it: small sprays that stand out from what was clipped. */
function leaves(many: number, size: number, end: boolean, seed: number) {
  const g = blank(), r = dice(seed), up = new Vector3(0, 1, 0), n = new Vector3(), c = new Vector3(), q = new Vector3(), a = new Vector3(), b = new Vector3();
  const side = TOP - 0.06, over = 2 * T, ends = end ? (over * side) / LONG : 0, all = 2 * side + over + ends;
  for (let k = 0; k < many; k++) {
    let t = ((k + r()) / many) * all; const x = (r() - 0.5) * LONG;
    if (t < 2 * side) { const s = t < side ? 1 : -1; t %= side; c.set(x, 0.02 + t, s * T); n.set(0, 0.12, s); } else if (t < 2 * side + over) { c.set(x, TOP, t - 2 * side - T); n.set(0, 1, 0); } else { c.set(LONG / 2 + 0.02, 0.05 + r() * side, (r() - 0.5) * over); n.set(1, 0.1, 0); }
    const edge = Math.abs(c.z) > T - 0.1 && c.y > TOP - 0.12; if (edge) { c.y -= 0.03; c.z *= 0.96; n.set(n.x, 0.8, Math.sign(c.z) * 0.8); } n.normalize();
    // A card leans out of the surface by a third of a right angle or so, and points any way, most often upwards.
    const low = Math.min(1, c.y / 0.4), s = size * (0.75 + 0.5 * r()) * (0.75 + 0.25 * low), g0 = (r() - 0.5) * (1.4 + 2 * low); a.crossVectors(Math.abs(n.y) > 0.9 ? q.set(1, 0, 0) : up, n).normalize(); b.crossVectors(n, a); const y = b.clone().multiplyScalar(Math.cos(g0)).addScaledVector(a, Math.sin(g0)), w = a.clone().multiplyScalar(Math.cos(g0)).addScaledVector(b, -Math.sin(g0)); y.addScaledVector(n, (0.3 + 0.5 * r()) * (0.25 + 0.75 * low)).normalize();
    const o = g.p.length / 3, light = (0.42 + 0.58 * Math.max(0, Math.min(1, c.y / 1.7))) * (0.8 + 0.2 * r()), chance = r(); c.addScaledVector(n, 0.012); q.copy(n).addScaledVector(y, 0.35).normalize();
    for (const [i, j] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { g.p.push(c.x + (w.x * i + y.x * j) * s, c.y + (w.y * i + y.y * j) * s, c.z + (w.z * i + y.z * j) * s); g.n.push(q.x, q.y, q.z); g.u.push(i + 0.5, j); g.d.push(light, chance, 0.35, 0); } g.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return g;
}
/** A clipped ball on top of a hedge: what is inside, and its leaves. */
const BALL = { r: 0.43, up: TOP + 0.34 };
function ball(many: number, size: number, seed: number) {
  const g = blank(), r = dice(seed), n = new Vector3(), a = new Vector3(), b = new Vector3(), q = new Vector3(), R = BALL.r - 0.03;
  for (let j = 0; j <= 8; j++) for (let k = 0; k <= 14; k++) { const e = (j / 8) * PI, h = (k / 14) * 2 * PI; n.set(Math.sin(e) * Math.cos(h), Math.cos(e), Math.sin(e) * Math.sin(h)); g.p.push(n.x * R, BALL.up + n.y * R, n.z * R); g.n.push(n.x, n.y, n.z); g.u.push(h * 0.4, e * 0.4); g.d.push(0.7 + 0.3 * n.y, 0.5, 0, 1); if (j < 8 && k < 14) { const o = j * 15 + k; g.i.push(o, o + 1, o + 15, o + 1, o + 16, o + 15); } } const solid = geometry(g), l = blank();
  for (let k = 0; k < many; k++) { const e = 1 - (2 * (k + 0.5)) / many, h = k * 2.39996, w = Math.sqrt(1 - e * e); n.set(w * Math.cos(h), e, w * Math.sin(h)); a.set(-Math.sin(h), 0, Math.cos(h)); b.crossVectors(a, n).multiplyScalar(-1); const g0 = r() * 6.3, y = b.clone().multiplyScalar(Math.cos(g0)).addScaledVector(a, Math.sin(g0)).addScaledVector(n, 0.3 + 0.4 * r()).normalize(), x = a.clone().multiplyScalar(Math.cos(g0)).addScaledVector(b, -Math.sin(g0)), s = size * (0.75 + 0.5 * r()), o = l.p.length / 3, light = 0.72 + 0.28 * e, chance = r(); q.copy(n).addScaledVector(y, 0.35).normalize(); for (const [i, j] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { l.p.push(n.x * R + (x.x * i + y.x * j) * s, BALL.up + n.y * R + (x.y * i + y.y * j) * s, n.z * R + (x.z * i + y.z * j) * s); l.n.push(q.x, q.y, q.z); l.u.push(i + 0.5, j); l.d.push(light, chance, 0.35, 0); } l.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  return [solid, geometry(l)];
}
const HEDGE = /* glsl */ `uniform vec3 uColour, uThrough;
void main(){ share(); V = normalize(uEye-vP); vec3 n = normalize(vN); float a = 1.; vec3 c, q; float patch_ = noise(vP.xz*.9+vP.y*.7,vec2(4096.)), tint = .84+.34*patch_;
  // What is inside shows three layers of the same sprays, each darker the deeper it lies, so that no gap between the leaves is empty.
  if(vD.w > .5){ float far = distance(uEye,vP)*uLens; vec2 tilt = vec2(0.); float m = .16; for(int i=0;i<3;i++){ float e = float(i), w = .9+e*1.1; vec2 u = mat2(cos(w),sin(w),-sin(w),cos(w))*vU*(6.6-e*.7)+e*3.7, id = floor(u), f = fract(u)-.5; float h = hash(id+e*17.)*6.2832; f = mat2(cos(h),sin(h),-sin(h),cos(h))*f*1.06+.5; vec4 t = textureGrad(uLeaf, f, dFdx(u), dFdy(u)); float on = smoothstep(.3,.6,t.a)*step(abs(f.x-.5),.5)*step(abs(f.y-.5),.5); m = mix(m, (.28+1.05*t.x)*(.5+.19*e), on); tilt = mix(tilt, t.yz*2.-1., on); }
    m = mix(m, .52, smoothstep(9.,30.,far)); c = uColour*tint*m; q = uThrough*m*.35; vec3 X = normalize(cross(n,vec3(.3,1.,.2))), Y = cross(X,n); n = normalize(n+(X*tilt.x+Y*tilt.y)*.45); }
  else { vec4 t = texture(uLeaf, vU); a = leafEdge(t.a); if(a < .04) discard; vec2 k = t.yz*2.-1.; vec3 X = normalize(cross(n,vec3(.3,1.,.2))), Y = cross(X,n); n = normalize(n+(X*k.x+Y*k.y)*.45); tint *= .84+.32*fract(vD.y*17.); c = uColour*(.3+1.35*t.x)*tint; q = uThrough*(.4+.9*t.x)*tint; c = mix(c, c*vec3(1.5,1.2,.7), smoothstep(.86,1.,vD.y)*.7); }
  vec3 l = leafLit(vP, n, c, q, vAo*(vD.w > .5 ? .8 : 1.), .5); o = vec4(min(far_(l,vP),vec3(14.)), a); }`;

/** One piece of hedge after the other. `end`: 1 if it closes one at its front, -1 at its back. */
function pieces() {
  const all: { x: number; z: number; /** The way its length runs. */ g: number; end: boolean }[] = [];
  for (const { r, from, to } of ARCS) { const pad = LONG / 2 / r, n = Math.max(2, Math.ceil(((to - from) * r) / (LONG * 0.96))); for (let k = 0; k < n; k++) { const a = from + pad + ((to - from - 2 * pad) * k) / (n - 1), [x, z] = middle(a, r), first = k === 0; all.push({ x, z, g: a + PI / 2 + (first ? PI : 0), end: first || k === n - 1 }); } }
  for (const s of STOPS) for (const r of [9.0, 9.55, 10.1]) { const [x, z] = middle(s, r); all.push({ x, z, g: s, end: false }); } return all;
}

// ---- What is written ----

const SHEET = { w: 2560, h: 2560, across: 8, W: 320, H: 128 }, SLAB = { w: 1.12, d: 0.448 }, PLATE = { w: 0.62, h: 0.31 };
type Pen = CanvasRenderingContext2D;
const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d")!;
const printed = (c: Pen) => Object.assign(new CanvasTexture(c.canvas), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 12 });
function sheet() {
  const c = canvas(SHEET.w, SHEET.h), r = dice(77); c.fillStyle = STONE; c.fillRect(0, 0, SHEET.w, SHEET.h); for (let k = 0; k < 26000; k++) { c.fillStyle = r() < 0.5 ? "rgba(70,62,48,.10)" : "rgba(235,226,205,.10)"; const q = 1 + r() * 5; c.fillRect(r() * SHEET.w, r() * 2048, q, q); }
  c.textAlign = "center"; c.textBaseline = "middle"; const { W, H, across } = SHEET;
  words().forEach(({ text }, k) => { c.save(); c.translate(((k % across) + 0.5) * W, (Math.floor(k / across) + 0.5) * H); c.font = `700 88px ${FACE}`; const s = Math.min(1, (W - 26) / c.measureText(text).width); c.scale(s, 1); c.fillStyle = "rgba(240,232,214,.55)"; c.fillText(text, 1.5, 4.5); c.fillStyle = INK; c.fillText(text, 0, 2); c.restore(); });
  c.fillStyle = "#d0a24e"; c.fillRect(0, 2048, 1024, 512); c.fillStyle = c.strokeStyle = "#1c1206"; c.lineWidth = 5; c.strokeRect(22, 2070, 980, 468); c.font = `700 92px ${FACE}`; c.letterSpacing = "7px"; c.fillText("FORKING PATHS", 515, 2172); c.letterSpacing = "0px"; c.font = `600 58px ${FACE}`; ["Every way leads to the middle.", "Each one tells another tale."].forEach((t, k) => c.fillText(t, 512, 2318 + k * 92)); return printed(c);
}
/** The face of the table. `ways`: the tale that is told there now, or nothing. `read`: which of them have been walked so far, one bit each. */
function face(c: Pen, ways: number[] | null, read: number) {
  const n = 1024, m = n / 2; c.fillStyle = STONE; c.fillRect(0, 0, n, n); const r = dice(5); for (let k = 0; k < 9000; k++) { c.fillStyle = r() < 0.5 ? "rgba(70,62,48,.09)" : "rgba(235,226,205,.09)"; const q = 1 + r() * 5; c.fillRect(r() * n, r() * n, q, q); } c.fillStyle = c.strokeStyle = INK; c.lineWidth = 4; for (const q of [404, 500]) { c.beginPath(); c.arc(m, m, q, 0, 7); c.stroke(); }
  const now = ways ? tale(ways) : null, many = [...Array(TALES).keys()].filter((k) => (read >> k) & 1).length;
  for (let k = 0; k < TALES; k++) { const a = ((k + 0.5) / TALES) * 2 * PI - PI / 2, x = m + Math.cos(a) * 452, y = m + Math.sin(a) * 452; c.beginPath(); c.arc(x, y, 21, 0, 7); c.lineWidth = 4; c.stroke(); if ((read >> k) & 1) { c.fillStyle = "#8a5a12"; c.fill(); c.fillStyle = INK; } if (now?.n === k) { c.beginPath(); c.arc(x, y, 31, 0, 7); c.stroke(); } }
  c.textAlign = "center"; c.textBaseline = "middle"; const say = (t: string, y: number, font: string) => { c.font = `${font} ${FACE}`; c.fillText(t, m, y); };
  if (!now) { say("Sixteen tales", 420, "700 76px"); say("Go in by the gate", 540, "600 54px"); say("and read the ground.", 610, "600 54px"); return; }
  // As large as it can be and still have room in the circle, which is narrow at the top and at the bottom.
  const wrap = (line: string, y0: number, step: number, k: number) => { const out: [string, number][] = []; let t = "", y = y0; for (const w of line.split(" ")) { const wide = 2 * k * Math.sqrt(Math.max(0, 372 ** 2 - (y - m) ** 2)), more = t ? `${t} ${w}` : w; if (t && c.measureText(more).width > wide) { out.push([t, y]); y += step; t = w; } else t = more; } out.push([t, y]); return out; };
  // The lines of a sentence are made about equally long, so that no word stands alone.
  const set = (size: number) => { c.font = `600 ${size}px ${FACE}`; const step = size * 1.17, out: [string, number][] = []; let y = 298; for (const line of now.lines) { const few = wrap(line, y, step, 1).length; let k = 0.5; while (k < 1 && wrap(line, y, step, k).length > few) k += 0.03; const mine = wrap(line, y, step, Math.min(1, k)); out.push(...mine); y = mine.at(-1)![1] + step * 1.42; } return { out, end: y - step * 1.42 }; };
  let size = 47, laid = set(size); while (laid.end > 772 && size > 30) laid = set(--size); for (const [t, y] of laid.out) c.fillText(t, m, y + (772 - laid.end) / 2);
  say(`Tale ${now.n + 1} of ${TALES}`, 212, "700 54px"); say(many === TALES ? "You have walked them all." : many === 1 ? "The first you have walked." : `You have walked ${many} so far.`, 838, "italic 600 33px"); if (many === TALES) say("Now write the next.", 876, "italic 600 29px");
}
const HIGH = 0.86, TABLE = 0.56;
/** The foot of the table and the stand of the sign. */
export function placeMaze(K: Kit) {
  const J = joiner(1941, new Labels()), { group, lathe, rod, box } = J, y = land(MAZE.x, MAZE.z), g = group(V(MAZE.x, y, MAZE.z));
  lathe([[0, -0.1], [0.44, -0.1], [0.44, 0.07], [0.36, 0.12], [0.2, 0.2], [0.155, 0.34], [0.15, 0.56], [0.2, 0.68], [0.4, 0.76], [TABLE + 0.02, 0.79], [TABLE + 0.02, HIGH - 0.02], [TABLE, HIGH], [0, HIGH]], ["dressed", 1, 0], V(0, 0, 0), g, 48);
  const s = land(SIGN.x, SIGN.z), b = group(V(0, 0, 0)); rod(V(SIGN.x, s - 0.25, SIGN.z), V(SIGN.x, s + 0.97, SIGN.z), 0.021, ["iron"]); b.applyMatrix4(PLATE_AT()); box(b, 0, 0, -0.016, PLATE.w + 0.03, PLATE.h + 0.03, 0.026, ["gilt"]); J.finish(K, new Matrix4());
}
/** x to the right of whoever reads it, y up, z towards them. */
const facing = (x: number, y: number, z: number, look: number) => { const c = Math.cos(look), s = Math.sin(look); return new Matrix4().set(s, 0, c, x, 0, 1, 0, y, -c, 0, s, z, 0, 0, 0, 1); };
const PLATE_AT = () => facing(SIGN.x, land(SIGN.x, SIGN.z) + 1.02, SIGN.z, SIGN.look).multiply(new Matrix4().makeRotationX(-0.75));

export class Maze {
  private stands: Stand[] = []; private walk = new Walk(); private pen = canvas(1024, 1024); private dial: CanvasTexture; private read = 0; private ways: number[] | null = null; private table: ReturnType<typeof put>;
  constructor(taps: number, casters: { near: Scene; wide: Scene }, skin: (kind: string, own: Record<string, { value: unknown }>) => ShaderMaterial, dark: () => ShaderMaterial, grade = 1) {
    try { this.read = Number(localStorage.getItem(KEPT)) || 0; } catch { /* then they begin again */ }
    const leaf = broad(31, OVAL(0.4), 27, 15, 0.85), wind = { value: 0.5 }, head = PLANT_HEAD(Math.min(taps, 6)), near = 13 * grade;
    const m = (s: { value: number[] }, solid: boolean) => new ShaderMaterial({ name: "hedge", glslVersion: GLSL3, side: solid ? FrontSide : DoubleSide, alphaToCoverage: !solid, vertexShader: PLANT_VERTEX(), fragmentShader: `${head} ${PLANT_EDGE} ${LEAF_LIGHT} ${HEDGE}`, uniforms: { ...U, uSpan: s, uWind: wind, uLeaf: { value: leaf }, uLeafSize: { value: [leaf.image.width, leaf.image.height] }, uColour: { value: [0.05, 0.092, 0.022] }, uThrough: { value: [0.075, 0.125, 0.022] } } });
    const all = pieces(); for (const end of [false, true]) for (const half of [0, 1]) {
      const mine = all.filter((p) => p.end === end).filter((_, k) => k % 2 === half), data = new Float32Array(mine.length * 8); mine.forEach((p, k) => { const g = p.g + (!end && k % 4 > 1 ? PI : 0); data.set([p.x, land(p.x, p.z), p.z, 1, Math.cos(g), -Math.sin(g), 0.5, (k * 0.618034) % 1], k * 8); });
      const core = geometry(body(end)), few = geometry(leaves(end ? 130 : 84, 0.28, end, 40 + half)), full = geometry(leaves(end ? 420 : 270, 0.165, end, 50 + half)), s1 = span(0, near), s2 = span(near, 2000), always = span(0, 2000);
      this.stands.push(new Stand(data, [{ from: 0, to: 2000, parts: [{ geometry: core, material: m(always, true) }] }, { from: 0, to: near, parts: [{ geometry: full, material: m(s1, false) }] }, { from: near, to: 2000, parts: [{ geometry: few, material: m(s2, false) }] }], OUTSIDE));
      new Stand(data, [{ from: 0, to: 1e4, parts: [{ geometry: core, material: dark() }] }], 0, casters.wide).update(MAZE.x, MAZE.z);
    }
    // Balls beside the gate, and where the outer lane ends.
    { const R = MAZE.walls[4], spots = [...ARCS.filter((a) => a.r === R).flatMap((a) => [a.from, a.to])], data = new Float32Array(spots.length * 8); spots.forEach((a, k) => { const inset = ((k % 2 ? -1 : 1) * (k === 1 || k === 2 ? 0.34 : 0)) / R, [x, z] = middle(a + inset, R); data.set([x, land(x, z), z, 1, Math.cos(k), Math.sin(k), 0.5, 0.3], k * 8); });
      const [core, full] = ball(210, 0.165, 61), [, few] = ball(74, 0.27, 62); this.stands.push(new Stand(data, [{ from: 0, to: 2000, parts: [{ geometry: core, material: m(span(0, 2000), true) }] }, { from: 0, to: near, parts: [{ geometry: full, material: m(span(0, near), false) }] }, { from: near, to: 2000, parts: [{ geometry: few, material: m(span(near, 2000), false) }] }], OUTSIDE)); new Stand(data, [{ from: 0, to: 1e4, parts: [{ geometry: core, material: dark() }] }], 0, casters.wide).update(MAZE.x, MAZE.z); }
    // The words lie in the gravel on slabs of their own, a finger's breadth above it.
    const part = new Part(), { W, H, across, w: SW, h: SH } = SHEET, flat = { seed: 0.5, extra: [0, 0] as [number, number] }, quad = (p: Vector3[], n: Vector3, u: [number, number][]) => { const o = part.p.length / 3; p.forEach((v, k) => part.vertex([v.x, v.y, v.z], [n.x, n.y, n.z], u[k], flat, [0, 0])); part.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    words().forEach(({ x, z, fx, fz }, k) => {
      const on = (a: number, b: number, lift: number) => { const px = x - fz * a + fx * b, pz = z + fx * a + fz * b; return V(px, land(px, pz) + lift, pz); }, a = SLAB.w / 2, b = SLAB.d / 2, top = [on(-a, -b, 0.02), on(a, -b, 0.02), on(a, b, 0.02), on(-a, b, 0.02)], low = [on(-a - 0.008, -b - 0.008, -0.05), on(a + 0.008, -b - 0.008, -0.05), on(a + 0.008, b + 0.008, -0.05), on(-a - 0.008, b + 0.008, -0.05)], i = k % across, j = Math.floor(k / across), u0 = (i * W + 2) / SW, u1 = ((i + 1) * W - 2) / SW, v0 = 1 - ((j + 1) * H - 2) / SH, v1 = 1 - (j * H + 2) / SH;
      quad(top, V(0, 1, 0), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); const c: [number, number] = [u0 + 0.0008, v0 + 0.0008]; for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, n = V(0, 0, 0).subVectors(low[e], V(x, low[e].y, z)).add(V(0, 0, 0).subVectors(low[f], V(x, low[f].y, z))).normalize(); quad([low[e], low[f], top[f], top[e]], n, [c, c, c, c]); }
    });
    { const q = PLATE_AT(), n = V(0, 0, 1).transformDirection(q), o = part.p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = V((i * PLATE.w) / 2, (j * PLATE.h) / 2, 0).applyMatrix4(q); part.vertex([v.x, v.y, v.z], [n.x, n.y, n.z], [((i + 1) / 2) * (1024 / SW), 1 - (2048 + ((1 - j) / 2) * 512) / SH], { seed: 0.5, extra: [1, 0] }, [1, 0]); } part.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    put(part.geometry(), skin("inked", { uArt: { value: sheet() } }), scene, OUTSIDE);
    // The face of the table turns to whoever comes in.
    const disc = new Part(), n = 64; disc.vertex([0, 0, 0], [0, 1, 0], [0.5, 0.5], flat, [0, 0]); for (let k = 0; k <= n; k++) { const a = (k / n) * 2 * PI, x = Math.cos(a) * TABLE * 0.985, z = Math.sin(a) * TABLE * 0.985; disc.vertex([x, 0, z], [0, 1, 0], [0.5 + Math.cos(a) * 0.5, 0.5 - Math.sin(a) * 0.5], flat, [0, 0]); if (k) disc.i.push(0, k + 1, k); }
    face(this.pen, null, this.read); this.dial = printed(this.pen); this.table = put(disc.geometry(), skin("inked", { uArt: { value: this.dial } }), scene, OUTSIDE); this.lay(MAZE.gate);
  }
  /** Lay the face so that it can be read from that side. */
  private lay(from: number) { const a = Math.atan2(Math.cos(from), Math.sin(from)); this.table.matrix.makeRotationY(a).setPosition(MAZE.x, land(MAZE.x, MAZE.z) + HIGH + 0.003, MAZE.z); this.table.matrixWorldNeedsUpdate = true; }
  update(x: number, z: number) { for (const s of this.stands) s.update(x, z); }
  /** Follow whoever walks there. */
  follow(x: number, z: number) {
    if (!this.walk.step(x, z)) return; this.ways = [...this.walk.ways]; this.read |= 1 << tale(this.ways).n; try { localStorage.setItem(KEPT, String(this.read)); } catch { /* they are forgotten with the page */ } face(this.pen, this.ways, this.read); this.dial.needsUpdate = true; this.lay(Math.atan2(z - MAZE.z, x - MAZE.x));
  }
  /** The sign and the table, for the pointer. */
  told(): Told[] {
    const now = this.ways ? tale(this.ways) : null;
    return [
      { m: facing(SIGN.x, land(SIGN.x, SIGN.z), SIGN.z, SIGN.look), lo: [-0.34, 0, -0.2], hi: [0.34, 1.25, 0.2], says: "The maze of forking paths", tells: "Here nobody can go wrong. Every way leads to the middle, past four forks, and the words on the ground make a tale. Whoever goes the other way at one fork walks through another tale. There are sixteen." },
      { m: new Matrix4().setPosition(MAZE.x, land(MAZE.x, MAZE.z), MAZE.z), lo: [-TABLE, 0, -TABLE], hi: [TABLE, HIGH + 0.04, TABLE], says: now ? `The tale you walked, ${now.n + 1} of ${TALES}` : "The table of tales", tells: "In a story by Jorge Luis Borges, from 1941, a man is said to have left a book and a maze, and nobody can find the maze. The two are one: in the book every choice is taken, and every ending comes true. Whoever writes, a person or a machine, stands at such a fork before every word." },
    ];
  }
}
