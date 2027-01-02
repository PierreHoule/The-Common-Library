// What is planted where: the borders against the house, the beds of the terrace, the wild flowers in the long grass, the reeds
// and the lilies, and the palms of the sun room. And the grass itself, which grows round whoever stands in it.

import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, DataUtils, DoubleSide, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, RedFormat, ShaderMaterial, Vector2, type Mesh, type Scene } from "three";
import { dice } from "./build.ts";
import { gaze, LEAF_LIGHT, PLANT_HEAD, PLANT_VERTEX, span, Stand } from "./flora.ts";
import { closely, herb, HERBS, type Herbs } from "./herbs.ts";
import { WHITE, ARMS, pale, stars } from "./hillgarden.ts";
import { MEADOW, READ_PLAN } from "./land.ts";
import { HILL } from "./observatoryplan.ts";
import { BEDS, BENCHES, border, DECK, land, LOW, offPath, OUT, PALM, PALMS, PLANTED, swing, TEMPLE, TREES, WATER } from "./ring.ts";
import { CROWN, OUTSIDE, put, scene, U } from "./stage.ts";
import { kept } from "./shapes.ts";

const PI = Math.PI, D = PI / 180, TAU = PI * 2;
export interface Plant { x: number; y: number; z: number; size: number; yaw: number; tint: number }
/** Four gardens, one to each side of the house, each with its own colours. At the back, in the middle and in front. */
const SCHEMES: { back: Herbs[]; mid: Herbs[]; front: Herbs[] }[] = [
  { back: ["delphinium", "hollyhock", "foxglove", "larkspur"], mid: ["roses", "peony", "lupin", "iris", "daisy"], front: ["geranium", "catmint", "pinks", "ladysmantle"] },            // east: pink and blue
  { back: ["hollyhock", "larkspur", "delphinium"], mid: ["redroses", "poppy", "yarrow", "daisy", "allium", "poppy"], front: ["lavender", "ladysmantle", "geranium", "buttercup"] }, // south: hot
  { back: ["larkspur", "snowglove", "delphinium"], mid: ["whiteroses", "daisy", "bluelupin", "iris", "parsley"], front: ["catmint", "ladysmantle", "lavender", "geranium"] },      // west: white and silver
  { back: ["foxglove", "delphinium", "snowglove"], mid: ["roses", "allium", "bluelupin", "peony", "fern"], front: ["geranium", "ladysmantle", "pinks", "catmint"] },               // north: violet
];
/** Everything that is planted. */
export function planting() {
  const all = {} as Record<Herbs, Plant[]>, r = dice(2024), add = (n: Herbs, x: number, y: number, z: number, size = 1, yaw = r() * TAU) => { (all[n] ??= []).push({ x, y, z, size: size * (0.86 + 0.28 * r()), yaw, tint: r() }); };
  // The borders. Drifts of one kind, longer than they are deep, that push into one another.
  for (let side = 0; side < 8; side++) {
    const q = Math.floor(((side + 1) % 8) / 2), scheme = SCHEMES[q], from = (Math.floor(side / 2) * 90 + (side % 2 ? 51 : 10.5)) * D, to = from + 28.5 * D;
    for (const [zone, near, far] of [["back", 0.66, 0.97], ["mid", 0.3, 0.7], ["front", 0.04, 0.32]] as const) {
      const list = scheme[zone]; let a = from, k = Math.floor(r() * list.length), rows = 0; while (a < to) {
        const n = list[k % list.length], gap = HERBS[n].gap, long = (zone === "back" ? 1.7 : zone === "mid" ? 1.9 : 2.3) * (0.7 + 0.7 * r()), end = a + long / 27.6; k += 1 + (r() < 0.25 ? 1 : 0); rows++;
        for (let u = a - (0.35 * gap) / 27.6; u < end; u += (gap * 0.86) / 27.6) for (let t = near; t <= far; t += gap / 3) { const w = u + ((r() - 0.5) * gap * 0.6) / 27.6, deep = t + ((r() - 0.5) * gap * 0.5) / 3, R = OUT + 0.62 + (1 - deep) * 2.5, x = Math.cos(w) * R, z = Math.sin(w) * R; if (border(x, z) < 0.03 || border(x, z) > 0.98) continue; add(n, x, land(x, z) - 0.02, z, zone === "front" ? 1 : 1.04); }
        a = end;
      }
    }
  }
  // Roses that climb between the windows.
  for (let q = 0; q < 4; q++) for (const g of [-19, 19, -29.2, 29.2]) { if (q === 2 && Math.abs(g) < 20) continue; if ((q + (g > 0 ? 1 : 0) + (Math.abs(g) > 20 ? 1 : 0)) % 2) continue; const a = q * 90 * D + g * D, R = OUT + 0.42, x = Math.cos(a) * R, z = Math.sin(a) * R; add("climber", x, land(x, z), z, 1.08, a); }
  // The terrace: low and grey along the glass, and a little taller along the balustrade.
  const low: Herbs[] = ["lavender", "geranium", "catmint", "pinks", "ladysmantle", "lavender"], tall: Herbs[] = ["roses", "lavender", "ladysmantle", "whiteroses", "catmint", "geranium", "allium", "daisy"];
  BEDS.forEach(({ r: R, from, to }, bed) => {
    const [list, gap] = R > 19 ? ([tall, 0.4] as const) : ([low, 0.34] as const), first = from + 0.24 / R, last = to - 0.24 / R, n = Math.round(((last - first) * R) / gap); let k = bed * 3, left = 0, name: Herbs = list[0];
    for (let j = 0; j <= n; j++) {
      const a = first + ((last - first) * j) / n; if (left <= 0) { name = list[k++ % list.length]; left = 1.3 + 1.6 * r(); } left -= gap; const wide = HERBS[name].gap > 0.6; if (wide && j % 2 && j < n) continue;
      for (const s of wide ? [0] : [-0.2, 0.2]) { const q = R + s + (r() - 0.5) * 0.1, w = a + ((r() - 0.5) * 0.16) / R; add(name, Math.cos(w) * q, DECK + 0.26, Math.sin(w) * q, wide ? 0.72 : 0.8); }
      if (name === "allium" && j % 2 === 0) add("geranium", Math.cos(a) * R, DECK + 0.26, Math.sin(a) * R, 0.66);          // something low about their feet, for they are all stalk
    }
  });
  // Wild flowers, in companies, where the grass is left long.
  for (let k = 0, made = 0; k < 9000 && made < 1700; k++) {
    const a = r() * TAU, R = 50 + 75 * r(), cx = Math.cos(a) * R, cz = Math.sin(a) * R, n = (["buttercup", "daisy", "fieldpoppy", "parsley", "buttercup", "daisy"] as Herbs[])[Math.floor(r() * 6)], many = 5 + Math.floor(r() * 14);
    for (let j = 0; j < many; j++) { const g = j * 2.39996, q = 0.75 * Math.sqrt(j) * (0.7 + 0.6 * r()), x = cx + Math.cos(g) * q, z = cz + Math.sin(g) * q, o = offPath(x, z), y = land(x, z); if (o < 1.3 || Math.hypot(x, z) < 52 || y < WATER + 0.35 || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 5.5 || shaded(x, z)) continue; add(n, x, y - 0.03, z, 0.95); made++; }
  }
  // Where the lawn is mown, a few of them at the edge of a company would look like weeds.
  for (const n of ["buttercup", "daisy", "fieldpoppy", "parsley"] as Herbs[]) all[n] = all[n].filter((p) => Math.hypot(p.x, p.z) < 51 || Math.hypot(p.x, p.z) > 57);
  // Ferns under the trees.
  for (const t of TREES.slice(0, PLANTED)) if (Math.hypot(t.x, t.z) < 105 && t.kind !== "shrub" && t.kind !== "willow" && r() < 0.5) { const n = 2 + Math.floor(r() * 4), a = r() * TAU; for (let k = 0; k < n; k++) { const g = a + k * 0.8 + r() * 0.4, q = 1.1 + r() * 1.6, x = t.x + Math.cos(g) * q, z = t.z + Math.sin(g) * q; if (offPath(x, z) > 0.8 && land(x, z) > WATER + 0.3) add("fern", x, land(x, z) - 0.03, z, 1.2); } }
  // Reeds along the water, and lilies in the quiet bays.
  const dry = (x: number, z: number) => offPath(x, z) > 1.6 && BENCHES.every((b) => Math.hypot(b.x + Math.cos(b.look) * 6 - x, b.z + Math.sin(b.look) * 6 - z) > 5 && Math.hypot(b.x - x, b.z - z) > 5);
  for (let k = 0; k < 60000 && (all.reeds?.length ?? 0) < 620; k++) { const x = -135 + 100 * r(), z = -95 + 165 * r(), deep = WATER - land(x, z); if (deep < -0.08 || deep > 0.5) continue; const n = Math.sin(x * 0.19 + 2) * Math.cos(z * 0.16) + 0.6 * Math.sin(x * 0.07 - z * 0.11); if (n < 0.28 || !dry(x, z)) continue; add("reeds", x, Math.max(land(x, z), WATER - 0.5), z, 0.95); }
  for (let k = 0; k < 30000 && (all.lily?.length ?? 0) < 170; k++) { const x = -135 + 100 * r(), z = -95 + 165 * r(), deep = WATER - land(x, z); if (deep < 0.45 || deep > 1.5) continue; const n = Math.cos(x * 0.21) * Math.sin(z * 0.18 + 1); if (n < 0.42) continue; add("lily", x, WATER + 0.004, z, 1.25); }
  // The observatory's hill has flowers of its own, with dice of their own: the meadow in the shape of a galaxy, and the white garden.
  const hill = (p: { x: number; z: number }) => Math.hypot(p.x - HILL.x, p.z - HILL.z) < 41, d = dice(1610); for (const n of ["buttercup", "daisy", "fieldpoppy", "parsley"] as Herbs[]) all[n] = all[n].filter((p) => !hill(p));
  const free = (x: number, z: number) => offPath(x, z) > 1.5 && TREES.every((t) => Math.hypot(t.x - x, t.z - z) > (t.kind === "shrub" ? t.h * 0.6 : t.h * 0.2));
  for (const s of [...stars(free), ...pale()]) (all[s.name] ??= []).push({ x: s.x, y: land(s.x, s.z) - 0.03, z: s.z, size: s.size * (0.9 + 0.2 * d()), yaw: d() * TAU, tint: d() });
  for (const a of PALMS) add("palm", Math.cos(a) * PALM, DECK + 0.51, Math.sin(a) * PALM, 0.9, a);
  return all;
}
const near = new Map<string, { x: number; z: number; r: number }[]>();
for (const t of TREES.slice(0, PLANTED)) { const r = t.h * 0.36, m = Math.ceil(r / 12); for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) { const k = `${Math.floor(t.x / 12) + i},${Math.floor(t.z / 12) + j}`; let c = near.get(k); if (!c) near.set(k, (c = [])); c.push({ x: t.x, z: t.z, r }); } }
const shaded = (x: number, z: number) => (near.get(`${Math.floor(x / 12)},${Math.floor(z / 12)}`) ?? []).some((t) => Math.hypot(t.x - x, t.z - z) < t.r);
void swing;

const PLANT = /* glsl */ `
in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vD; flat in vec4 vI; in vec2 vShare; in float vAo; in vec3 vC;
void main(){ float k = ign(gl_FragCoord.xy); if(k > vShare.x || k < vShare.y) discard; V = normalize(uEye-vP); vec3 n = normalize(vN); if(dot(n,V) < -.2) n = -n; vec3 c = clamp(vC,0.,1.)*(.84+.32*vI.z)*(.9+.2*fract(vD.y*13.)); vec3 l = leafLit(vP, n, c, c*.75, vAo, .35);
  // At the rim of a tiny triangle far off, the colour may lie outside of what its corners have.
  // The pale petals of the white garden give light of their own when it is dark.
  if(vD.w > .5 && uDark > 0.){ float here = smoothstep(${(WHITE.r + WHITE.wide + 1.2).toFixed(1)},${(WHITE.r + WHITE.wide + 0.4).toFixed(1)},distance(vP.xz,vec2(${HILL.x.toFixed(1)},${HILL.z.toFixed(1)}))), pale = smoothstep(.2,.5,min(vC.r,min(vC.g,vC.b))); l += mix(vC, vec3(.45,.8,1.), .5)*here*pale*uDark*(.8+.2*sin(uTime*.45+vP.x*.9+vP.z*.7))*.26; } o = vec4(min(far_(l,vP),vec3(14.)),1.); }`;
/** Each kind in its three forms, and where it stands: in the garden, and up on the terrace. */
const bedding = kept("beds", () => (Object.entries(planting()) as [Herbs, Plant[]][]).map(([name, list]) => ({ name, forms: herb(name), where: [list.filter((p) => p.y < DECK), list.filter((p) => p.y >= DECK)].map((part) => { const data = new Float32Array(part.length * 8); part.forEach((p, k) => data.set([p.x, p.y, p.z, p.size, Math.cos(p.yaw), Math.sin(p.yaw), p.tint, (k * 0.618034) % 1], k * 8)); return data; }) })));
/** The fourth form, for a visitor who bends over them. The garden and the terrace share it. */
const made = new Map<Herbs, BufferGeometry>(), closest = (n: Herbs) => { let g = made.get(n); if (!g) made.set(n, (g = closely(n))); return g; };
/** All the smaller plants. */
/** From how near a flower is drawn with all its curves. */
const CLOSE = 3.2;
export class Beds {
  private stands: Stand[] = []; /** What is left to make of the closest forms. One kind takes a few thousandths of a second, so they are made one by one while the visitor is already walking. */ private closer: (() => void)[] = []; private last = 0;
  constructor(taps: number, casters: { near: Scene; wide: Scene }, dark: () => ShaderMaterial, grade = 1) {
    // Tall ones lean against the house. None of them may reach through its wall into a room.
    const outdoors = `{ vec3 at_ = q+iPlace.xyz; float r_ = length(at_.xz); if(at_.y < ${(DECK - 0.5).toFixed(2)} && r_ > 10. && r_ < ${(OUT + 0.06).toFixed(2)}) q.xz += at_.xz*(${(OUT + 0.06).toFixed(2)}/r_-1.); }`;
    const head = PLANT_HEAD(Math.min(taps, 4)), wind = { value: 1 }, still = { value: 0 }, vertexShader = `in vec3 colour; out vec3 vC;${PLANT_VERTEX(`vC = colour; ${outdoors}`, true)}`;
    for (const { name: n, forms: g, where } of bedding()) {
      const a = (n === "climber" ? 9 : n === "palm" ? 7 : n === "reeds" ? 14 : 5) * grade, b = (n === "climber" || n === "palm" ? 34 : n === "reeds" ? 40 : 19) * grade, far = n === "reeds" || n === "lily" ? 190 : 120;
      for (const [data, layer] of [[where[0], OUTSIDE], [where[1], CROWN]] as const) {
        if (!data.length) continue;
        const m = (s: { value: number[] }) => new ShaderMaterial({ name: "plants", glslVersion: GLSL3, side: DoubleSide, vertexShader, fragmentShader: `${head} ${LEAF_LIGHT} ${PLANT}`, uniforms: { ...U, uSpan: s, uWind: n === "palm" || n === "lily" ? still : wind } });
        const whole = m(span(0, a)), stand = new Stand(data, [{ from: 0, to: a, parts: [{ geometry: g[0], material: whole }] }, { from: a, to: b, parts: [{ geometry: g[1], material: m(span(a, b)) }] }, { from: b, to: far, parts: [{ geometry: g[2], material: m(span(b, far)) }] }], layer), near = Math.min(CLOSE * Math.min(grade, 2), a * 0.75); this.stands.push(stand);
        this.closer.push(() => { this.stands.push(new Stand(data, [{ from: 0, to: near, parts: [{ geometry: closest(n), material: m(span(0, near)) }] }], layer)); whole.uniforms.uSpan.value = span(near, a).value; stand.yield(near); });
        if (n !== "lily") new Stand(data, [{ from: 0, to: 1e4, parts: [{ geometry: g[1], material: dark() }] }], 0, n === "reeds" ? casters.wide : casters.near).update(0, 0);
      }
    }
    if (grade > 1) while (this.tend());
  }
  /** Make one more of the closest forms. */
  private tend() { this.closer.shift()?.(); return this.closer.length > 0; }
  update(x: number, z: number) { const now = performance.now(); if (this.closer.length && now - this.last > 250) { this.last = now; this.tend(); } for (const s of this.stands) s.update(x, z, 0.6); }
}

// ---- Grass ----

const HIGH = { half: 128, n: 768 };
/** The height of the ground, for the roots of the grass. */
const measured = kept("heights", () => { const { half, n } = HIGH, d = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * 2 * half - half, z = ((j + 0.5) / n) * 2 * half - half; d[j * n + i] = DataUtils.toHalfFloat(land(x, z)); } return d; });
function heights() { const { n } = HIGH; return Object.assign(new DataTexture(measured(), n, n, RedFormat, HalfFloatType), { minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, needsUpdate: true }); }
/** One tuft: some blades, each of so many pieces. */
function tuft(blades: number, pieces: number, wide: number, spread: number) {
  const r = dice(blades * 7 + pieces), p: number[] = [], w: number[] = [], index: number[] = [];
  for (let b = 0; b < blades; b++) { const a = r() * TAU, q = Math.sqrt(r()) * spread, x = Math.cos(a) * q, z = Math.sin(a) * q, g = r() * TAU, lean = 0.15 + 0.6 * r(), h = 0.62 + 0.38 * r(), first = p.length / 3; for (let k = 0; k <= pieces; k++) { const t = k / pieces, s = wide * (1 - t * 0.9), over = lean * t * t * h; for (const e of k < pieces ? [-1, 1] : [0]) { p.push(x + Math.cos(g) * over - Math.sin(g) * e * s, t * h, z + Math.sin(g) * over + Math.cos(g) * e * s); w.push(t, r(), Math.cos(g), Math.sin(g)); } if (k) { const o = first + (k - 1) * 2; if (k < pieces) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); else index.push(o, o + 1, o + 2); } } }
  return { p, w, index };
}
const GRASS_VERTEX = (long: boolean, L: number, reach: number) => /* glsl */ `precision highp float;
in vec4 blade; in vec4 root; out vec3 vP; out vec3 vN; out float vT; out float vTone; flat out float vWild; uniform sampler2D uHigh; uniform vec3 uEye; uniform vec2 uTile; uniform float uTime, uLens; float hash_(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p, vec2 m){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash_(i),hash_(i+vec2(1.,0.)),f.x),mix(hash_(i+vec2(0.,1.)),hash_(i+1.),f.x),f.y); }
${READ_PLAN} ${ARMS}
void main(){ vec2 c = root.xy+${L.toFixed(1)}*(uTile+floor((uEye.xz-root.xy)/${L.toFixed(1)}+.5)); vec4 k = plan(c); float r = length(c), d = distance(c,uEye.xz)*uLens;
  float n = noise(c*.055+40.,vec2(0.))*.7+noise(c*.17+9.,vec2(0.))*.3, wild = smoothstep(46.,60.,r+(n-.5)*26.)*smoothstep(1.4,2.6,k.x)*(1.-arms(c).z), here = smoothstep(${(reach * 0.98).toFixed(2)},${(reach * 0.72).toFixed(2)},d)*step(${(OUT + 0.4).toFixed(2)},r)*(1.-smoothstep(.2,.45,k.y));
  float high = textureLod(uHigh, c/${(2 * HIGH.half).toFixed(1)}+.5, 0.).r; here *= step(${(TEMPLE.r + 0.6).toFixed(2)}, distance(c, vec2(${TEMPLE.x.toFixed(1)},${TEMPLE.z.toFixed(1)}))); here *= smoothstep(${(WATER + 0.12).toFixed(2)},${(WATER + 0.5).toFixed(2)},high);
  ${long ? "float h = (.2+.34*root.z)*(.55+.9*noise(c*.6,vec2(0.)))*smoothstep(.25,.8,wild)*(1.-.75*smoothstep(.25,.6,k.z));" : "float h = (.034+.03*root.z)*(1.-smoothstep(.4,.75,wild)*.2)*smoothstep(.0,.1,k.x+(root.w-.5)*.08)*(1.+1.1*(1.-smoothstep(.02,.2,k.x)))*(1.-.6*smoothstep(.3,.6,k.z));"}
  h *= here*smoothstep(13.5,10.,(uEye.y-high)*uLens); if(h < .006 || abs(uEye.y-high)*uLens > 40.){ gl_Position = vec4(2.,2.,2.,1.); return; }
  float a = root.w*6.2832, C = cos(a), S = sin(a); vec3 q = position; q.xz = mat2(C,S,-S,C)*q.xz*${long ? "vec2(1.)" : "vec2(1.)"}; vec2 side = mat2(C,S,-S,C)*vec2(-blade.w,blade.z);
  float gust = sin(uTime*1.3+c.x*.35+c.y*.21)+.6*sin(uTime*2.3+c.x*.8-c.y*.5); q.xz *= ${long ? "mix(.6,1.,h*2.)" : "1."}; q.y *= h; q.xz += vec2(.8,.45)*gust*blade.x*blade.x*h*${long ? ".16" : ".08"};
  vP = vec3(c.x+q.x, high-.008+q.y, c.y+q.z); vT = blade.x; vTone = fract(root.z*7.+blade.y*.3); vWild = wild; vN = normalize(vec3(side.y,2.2,-side.x)); vN = normalize(vN+vec3(blade.z,0.,blade.w)*.4*blade.x); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const GRASS = (taps: number, long: boolean) => /* glsl */ `${PLANT_HEAD(taps)} ${LEAF_LIGHT} ${READ_PLAN}
vec3 ramp(vec3 a, vec3 b, vec3 c, float t){ return t < .5 ? mix(a,b,clamp(t*2.,0.,1.)) : mix(b,c,clamp(t*2.-1.,0.,1.)); }
${MEADOW}
in vec3 vP; in vec3 vN; in float vT; in float vTone; flat in float vWild;
void main(){ V = normalize(uEye-vP); float ao = ${long ? "mix(.28,1.,vT)" : "mix(.5,1.,vT)"}; vec4 k = plan(vP.xz); vec3 c = GREEN(${long ? ".22+.5*vTone+.3*vT" : ".34+.34*vTone+.22*vT"}, ${long ? "1." : "vWild"}, vP.xz); ${long ? "c = mix(c, vec3(.3,.26,.13), smoothstep(.75,1.,vT)*step(.55,vTone));" : ""} vec3 l = leafLit(vP, normalize(vN), c, c*.7, ao*mix(.55,1.,k.w), .5); o = vec4(min(far_(l,vP),vec3(14.)),1.); }`;
/** Blades of grass, a square of them that moves along with the eye. Through a long lens the squares round it are drawn too, where they are in view: the same blades that would stand there if one walked up. */
export class Grass {
  readonly meshes: Mesh[] = []; private tiles: { mesh: Mesh; x: number; z: number; L: number }[] = [];
  constructor(taps: number, grade = 1) {
    const high = { value: heights() };
    for (const [L, gap, blades, pieces, wide, spread, long] of [[20, 0.088 / Math.sqrt(grade), 8, 1, 0.0032, 0.062, false], [60, 0.36 / Math.sqrt(grade), 10, 3, 0.0052, 0.26, true]] as const) {
      const n = Math.floor(L / gap), t = tuft(blades, pieces, wide, spread), g = new InstancedBufferGeometry(), r = dice(n), root = new Float32Array(n * n * 4); for (let k = 0; k < n * n; k++) root.set([((k % n) + r()) * (L / n), (Math.floor(k / n) + r()) * (L / n), r(), r()], k * 4);
      g.setAttribute("position", new BufferAttribute(new Float32Array(t.p), 3)); g.setAttribute("blade", new BufferAttribute(new Float32Array(t.w), 4)); g.setAttribute("root", new InstancedBufferAttribute(root, 4)); g.setIndex(t.index); g.instanceCount = n * n;
      for (const [x, z] of [0, 1, -1].flatMap((i) => [0, 1, -1].map((j) => [i, j]))) { const mesh = put(g as BufferGeometry, new ShaderMaterial({ name: long ? "long grass" : "lawn", glslVersion: GLSL3, side: DoubleSide, vertexShader: GRASS_VERTEX(long, L, L / 2), fragmentShader: GRASS(Math.min(taps, 4), long), uniforms: { ...U, uHigh: high, uTile: { value: new Vector2(x, z) } } }), scene, OUTSIDE); this.meshes.push(mesh); this.tiles.push({ mesh, x, z, L }); }
    }
  }
  /** Only for those who stand in it. */
  update(y: number, far = false) {
    const lens = U.uLens.value as number, on = y * lens < 14 && !far, { eye, look, half } = gaze;
    for (const { mesh, x, z, L } of this.tiles) {
      if (!x && !z) { mesh.visible = on; continue; } if (!on || lens === 1) { mesh.visible = false; continue; }
      const a = x * L, b = LOW - eye.y, c = z * L, ahead = a * look.x + b * look.y + c * look.z, aside = Math.sqrt(Math.max(0, a * a + b * b + c * c - ahead * ahead)), h = (half || 0.9) + 0.03;
      mesh.visible = aside * Math.cos(h) - ahead * Math.sin(h) < L * 0.72 && Math.hypot(Math.max(0, Math.abs(a) - L / 2), Math.max(0, Math.abs(c) - L / 2)) * lens < L / 2;
    }
  }
}
