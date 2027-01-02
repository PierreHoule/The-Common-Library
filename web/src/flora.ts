// The trees and shrubs of the park. Branches grow towards points scattered through the masses of the crown (space colonisation),
// thicken by what they carry, and bear sprays of leaves. Each kind exists three times: whole, with fewer and larger sprays, and as
// pictures of itself from all sides. One gives way to the next with distance, pixel by pixel, so that nothing pops.

import {
  BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, DoubleSide, DynamicDrawUsage, FrontSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, NoBlending, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector3, WebGLRenderTarget, type Mesh, type Texture, type WebGLRenderer,
} from "three";
import { dice } from "./build.ts";
import { foliage, grow, HABITS, wood, type Habit } from "./grow.ts";
import { AIR, GARDEN_LIGHT, SUNLIGHT } from "./outshade.ts";
import { WATER, type Kind, type Tree } from "./ring.ts";
import { NOISE } from "./shaders.ts";
import { put, scene, tex, TOPS, U } from "./stage.ts";
import { kept } from "./shapes.ts";

const TAU = Math.PI * 2;

// ---- What is drawn many times over, near and far ----

/** One way of drawing something, between two distances. */
export interface Level { parts: { geometry: BufferGeometry; material: ShaderMaterial }[]; from: number; to: number }
/** Through a long lens one sees little to the sides, and what stands there is left out. `half`: half the view from corner to corner, or nothing to leave nothing out. `whole`: pictures from other places are being taken, which need all of them. */
export const gaze = { half: 0, whole: false, eye: new Vector3(), look: new Vector3() };
/** How far a plant may reach from its middle, and by how much the eye may turn before they are sorted again. */
const BROAD = 15, SLACK = 0.12;
/** Whether something as large as a tree can be seen from there, by itself or in the lake. */
function inGaze(x: number, y: number, z: number) {
  const { eye: e, look: l, half } = gaze, a = x - e.x, c = z - e.z, s = Math.sin(half + SLACK), k = Math.cos(half + SLACK);
  for (const h of [y + 7, 2 * WATER - y - 7]) { const b = h - e.y, on = a * l.x + b * l.y + c * l.z; if (Math.sqrt(Math.max(0, a * a + b * b + c * c - on * on)) * k - on * s < BROAD) return true; }
  return false;
}
/** Things of one sort, each with a place, a size, a turn and a tint. Those near by are drawn whole and the others simpler. */
export class Stand {
  private data: Float32Array; private n: number; private levels: { buffer: InstancedInterleavedBuffer; geometry: InstancedBufferGeometry[]; from: number; to: number; meshes: Mesh[] }[] = []; private x = NaN; private z = NaN; private near = 1; private half = 0; private y = 0; private look = new Vector3();
  readonly meshes: Mesh[] = [];
  /** `data`: eight numbers each: x, y, z, size, cosine and sine of the turn, tint, chance. */
  constructor(data: Float32Array, levels: Level[], layer: number, to = scene) {
    this.data = data; this.n = data.length / 8;
    for (const l of levels) {
      const buffer = new InstancedInterleavedBuffer(new Float32Array(data.length), 8); buffer.setUsage(DynamicDrawUsage); const mine: InstancedBufferGeometry[] = [], meshes: Mesh[] = [];
      for (const { geometry, material } of l.parts) {
        const g = new InstancedBufferGeometry(); g.index = geometry.index; for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);
        g.setAttribute("iPlace", new InterleavedBufferAttribute(buffer, 4, 0)); g.setAttribute("iLook", new InterleavedBufferAttribute(buffer, 4, 4)); g.instanceCount = 0; mine.push(g); const m = put(g, material, to, layer); meshes.push(m); this.meshes.push(m);
      }
      this.levels.push({ buffer, geometry: mine, from: l.from, to: l.to, meshes });
    }
  }
  /** From now on something else stands for the plants that are nearer than this. */
  yield(from: number) { this.levels[0].from = from; this.again(); }
  /** Sort them again at the next chance, wherever the eye is. */
  again() { this.x = NaN; }
  /** Sort them by distance again, once the eye has moved a little. */
  update(x: number, z: number, by = 1.2) {
    const lens = U.uLens.value as number; if (Math.abs(x - this.x) < by && Math.abs(z - this.z) < by && lens === this.near && gaze.half === this.half && (!gaze.half || (Math.abs(gaze.eye.y - this.y) < by && gaze.look.dot(this.look) > Math.cos(SLACK * 0.8)))) return; this.x = x; this.z = z; this.near = lens; this.half = gaze.half; this.y = gaze.eye.y; this.look.copy(gaze.look);
    for (const l of this.levels) {
      const a = l.buffer.array as Float32Array, near = l.from * (1 - BAND) - by * 1.5, far = l.to * (1 + BAND) + by * 1.5; let c = 0;
      for (let k = 0; k < this.n; k++) { const o = k * 8, d = Math.hypot(this.data[o] - x, this.data[o + 2] - z) * lens; if (d < far && d >= near && (!gaze.half || inGaze(this.data[o], this.data[o + 1], this.data[o + 2]))) { for (let e = 0; e < 8; e++) a[c * 8 + e] = this.data[o + e]; c++; } }
      l.buffer.clearUpdateRanges(); l.buffer.addUpdateRange(0, c * 8); if (c) l.buffer.needsUpdate = true; for (const g of l.geometry) g.instanceCount = c; for (const m of l.meshes) m.visible = c > 0;
    }
  }
}
/** How much of the way to the next form the two of them share. */
export const BAND = 0.09;
export const span = (from: number, to: number, band = BAND) => ({ value: [from ? from * (1 - band) : -2, from ? from * (1 + band) : -1, to * (1 - band), to * (1 + band)] });

/** What every plant's corners go through: its place and size, its form's share of the pixels, and the wind. `data`: how open it stands, chance, how much it sways, and what it is. */
/** `whole`: the plant bends as one in the wind, and its petals keep together. */
export const PLANT_VERTEX = (own = "", whole = false) => /* glsl */ `
in vec4 data; in vec4 iPlace, iLook; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; flat out vec4 vI; out vec2 vShare; out float vAo; uniform vec4 uSpan; uniform vec3 uEye; uniform float uTime, uWind, uLens;
void main(){ mat3 turn = mat3(iLook.x,0.,-iLook.y, 0.,1.,0., iLook.y,0.,iLook.x); vec3 q = turn*position*iPlace.w; float d = distance(uEye.xz, iPlace.xz)*uLens; vShare = vec2(smoothstep(uSpan.x,uSpan.y,d), smoothstep(uSpan.z,uSpan.w,d));
  vec3 w = q+iPlace.xyz; float gust = .55+.45*sin(uTime*.31+w.x*.021+w.z*.013), a = uTime*1.15+iPlace.x*.7+iPlace.z*.4; float up = max(q.y,0.);
  q.xz += vec2(sin(a)+.6*sin(a*1.9+w.y*.4), cos(a*.83)+.5*sin(a*2.3))*uWind*gust*${whole ? "min(up,1.3)*min(up,1.3)*.026" : "data.z*up*.0045"}; q += vec3(sin(uTime*3.1+data.y*60.+w.x),.6*sin(uTime*3.7+data.y*47.),cos(uTime*2.9+data.y*53.+w.z))*uWind*gust*data.z*${whole ? ".0012" : ".011"}; ${own}
  vP = q+iPlace.xyz; vN = turn*normal; vU = uv; vD = data; vAo = data.x; vI = iLook; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
/** The share of the pixels, and the edge of a leaf: kept as sharp far away as close by. */
export const PLANT_EDGE = /* glsl */ `
in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vD; flat in vec4 vI; in vec2 vShare; in float vAo; uniform sampler2D uLeaf; uniform vec2 uLeafSize;
void share(){ float k = fract(ign(gl_FragCoord.xy)+.0); if(k > vShare.x || k < vShare.y) discard; }
float leafEdge(float a){ vec2 x = dFdx(vU*uLeafSize), y = dFdy(vU*uLeafSize); float l = .5*log2(max(max(dot(x,x),dot(y,y)),1.)); a *= 1.+l*.2; return clamp((a-.45)/max(fwidth(a),.06)+.5,0.,1.); }`;
/** Sun on leaves and through them, and what comes from the sky. */
export const LEAF_LIGHT = /* glsl */ `
vec3 leafLit(vec3 p, vec3 n, vec3 colour, vec3 through, float ao, float gloss){
  gDiffuse = gSpec = vec3(0.); gA = .3; gF0 = vec3(.035); vec3 c = vec3(0.); float s = uSunColour.r > 0. ? sunlight(p+uSun*.12, uSun) : 0.;
  if(s > 0.){ float nl = dot(n,uSun), front = clamp(nl*.78+.22,0.,1.), back = clamp(-nl*.6+.4,0.,1.)*(.3+.55*pow(max(dot(-V,uSun),0.),4.)); vec3 h = normalize(uSun+V); c = uSunColour*s*(colour*front*mix(.55,1.,ao)+through*back*mix(.4,1.,ao)+vec3(.022)*gloss*pow(max(dot(n,h),0.),14.)); }
  lamps(p,n); vec4 r,g,b; probes(p+n*.4, r,g,b); vec4 w = vec4(1.,2.*mix(n,vec3(0.,1.,0.),.25)); vec3 soft = max(vec3(dot(r,w),dot(g,w),dot(b,w)), .12*vec3(r.x,g.x,b.x));
  return c + soft*mix(.3,1.,ao)*(colour+through*.35) + gDiffuse*colour; }`;
const PLANT_HEAD = (taps: number) => /* glsl */ `precision highp float; precision highp int;
#define SUN_TAPS ${taps}
out vec4 o; ${NOISE} ${AIR} ${SUNLIGHT} ${GARDEN_LIGHT}`;
export { PLANT_HEAD };

// ---- Sprays of leaves ----

type Draw = CanvasRenderingContext2D;
/** Draws each leaf three times: its outline, its brightness, and which way it is tilted. */
export class Spray {
  ink: Draw; mask: Draw; tilt: Draw; r: () => number; w: number; h: number;
  constructor(w: number, h: number, seed: number) { const c = () => { const e = document.createElement("canvas"); e.width = w; e.height = h; return e.getContext("2d", { willReadFrequently: true })!; }; this.w = w; this.h = h; this.ink = c(); this.mask = c(); this.tilt = c(); this.r = dice(seed); this.ink.fillStyle = "#8a8a8a"; this.ink.fillRect(0, 0, w, h); this.tilt.fillStyle = "#808080"; this.tilt.fillRect(0, 0, w, h); this.mask.fillStyle = "#000"; this.mask.fillRect(0, 0, w, h); }
  /** `shape` draws an outline along +x of length 1. `light`: 0 to 1. */
  leaf(x: number, y: number, a: number, l: number, shape: (c: Draw) => void, light: number, vein = true) {
    const t = this.r, g = Math.round(255 * light), tx = Math.round(128 + (t() - 0.5) * 190), ty = Math.round(128 + (t() - 0.5) * 190);
    for (const [c, fill] of [[this.mask, "#fff"], [this.ink, ""], [this.tilt, `rgb(${tx},${ty},128)`]] as const) {
      c.save(); c.translate(x, y); c.rotate(a); c.scale(l, l); c.beginPath(); shape(c); c.closePath();
      if (c === this.ink) { const q = c.createLinearGradient(0, -0.3, 0, 0.3); q.addColorStop(0, `rgb(${g},${g},${g})`); q.addColorStop(0.5, `rgb(${Math.round(g * 0.93)},${Math.round(g * 0.93)},0)`.replace(",0)", `,${Math.round(g * 0.93)})`)); q.addColorStop(1, `rgb(${Math.round(g * 0.8)},${Math.round(g * 0.8)},${Math.round(g * 0.8)})`); c.fillStyle = q; } else c.fillStyle = fill;
      c.fill(); if (c === this.ink && vein) { c.strokeStyle = `rgba(255,255,255,.22)`; c.lineWidth = 0.022; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.93, 0); c.stroke(); } c.restore();
    }
  }
  twig(points: [number, number][], w: number, light = 0.2) { for (const [c, s] of [[this.mask, "#fff"], [this.ink, `rgb(${light * 255},${light * 255},${light * 255})`]] as const) { c.strokeStyle = s; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } }
  texture() {
    const { w, h } = this, a = this.ink.getImageData(0, 0, w, h).data, m = this.mask.getImageData(0, 0, w, h).data, t = this.tilt.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, q = ((h - 1 - y) * w + x) * 4; d[q] = a[i]; d[q + 1] = t[i]; d[q + 2] = t[i + 1]; d[q + 3] = m[i]; }
    return Object.assign(new DataTexture(d, w, h, RGBAFormat, UnsignedByteType), { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  }
}
export const OVAL = (w: number) => (c: Draw) => { c.moveTo(0, 0); c.bezierCurveTo(0.25, -w, 0.7, -w, 1, 0); c.bezierCurveTo(0.7, w, 0.25, w, 0, 0); };
const LOBED = (c: Draw) => { c.moveTo(0, 0); const n = 4; for (const s of [-1, 1]) for (let j = 0; j < n; j++) { const k = s < 0 ? j : n - 1 - j, x = 0.16 + k * 0.23, w = [0.16, 0.25, 0.27, 0.17][k]; if (s < 0) c.quadraticCurveTo(x - 0.02, s * w * 1.35, x + 0.12, s * w * 0.45); else c.quadraticCurveTo(x + 0.02, s * w * 1.35, x - 0.11, s * w * 0.45); if (s < 0 && j === n - 1) c.quadraticCurveTo(1.05, -0.05, 1, 0.05); } };
const HEART = (c: Draw) => { c.moveTo(0.06, 0); c.bezierCurveTo(-0.08, -0.42, 0.5, -0.5, 1, 0); c.bezierCurveTo(0.5, 0.5, -0.08, 0.42, 0.06, 0); };
/** A spray that grows from the middle of its lower edge: a twig, side twigs, and leaves in two rows. */
export function broad(seed: number, shape: (c: Draw) => void, size: number, n: number, open = 0.95) {
  const s = new Spray(512, 512, seed), r = s.r, stems: [number, number, number, number][] = [];
  const stem = (x: number, y: number, a: number, l: number, w: number, deep: number) => { const p: [number, number][] = [[x, y]]; let g = a; const k = 9; for (let j = 0; j < k; j++) { g += (r() - 0.5) * 0.24; x += Math.cos(g) * (l / k); y += Math.sin(g) * (l / k); p.push([x, y]); stems.push([x, y, g, j / k]); if (deep && j > 0 && j < k - 1) stem(x, y, g + (j % 2 ? 1 : -1) * (0.55 + r() * 0.5) * open, l * (0.62 - 0.045 * j) * (0.8 + r() * 0.4), w * 0.55, deep - 1); } s.twig(p, w); };
  stem(256, 508, -Math.PI / 2, 400, 6, 1); const all = stems.flatMap(([x, y, g]) => Array.from({ length: n }, (_, k) => ({ x, y, a: g + (k % 2 ? 1 : -1) * (0.45 + r() * 0.8), l: size * (0.7 + r() * 0.5), v: r() }))).sort((a, b) => a.v - b.v);
  for (const q of all) s.leaf(q.x + (r() - 0.5) * 14, q.y + (r() - 0.5) * 14, q.a, q.l, shape, 0.32 + 0.62 * q.v); return s.texture();
}
/** The whips of a willow, from the top of the picture to their ends: four pieces side by side, each with two or three of them and their small narrow leaves. */
function trailing() {
  const s = new Spray(512, 1024, 31), r = s.r, all: [number, number, number, number, number][] = [];
  for (let piece = 0; piece < 4; piece++) for (let k = 0, n = piece % 2 ? 2 : 3; k < n; k++) {
    let x = piece * 128 + 64 + (k - (n - 1) / 2) * 34 + (r() - 0.5) * 10; const mid = x, end = 1010 * (k === piece % n ? 1 : 0.6 + 0.35 * r()), p: [number, number][] = []; for (let y = 0; y <= end; y += 9) { x += (r() - 0.5) * 2 + (mid - x) * 0.03; p.push([x, y]); }
    s.twig(p, 1.7, 0.62); p.forEach(([q, y], j) => { const t = y / end, d = j % 2 ? 1 : -1; all.push([q, y, Math.PI / 2 - d * (0.24 + r() * 0.42), (25 + r() * 15) * (t > 0.93 ? 0.65 : 1), 0.3 + 0.35 * r() + 0.28 * t]); if (r() < 0.45) all.push([q, y, Math.PI / 2 + d * (0.2 + r() * 0.5), 22 + r() * 14, 0.25 + 0.4 * r()]); });
  }
  for (const [x, y, a, l, v] of all.sort((a, b) => a[4] - b[4])) s.leaf(x, y, a, l, OVAL(0.115), v, false); return s.texture();
}
/** Cedar: a flat spray, seen from above, with tufts of needles close together along its twigs. */
function needles() {
  const s = new Spray(512, 512, 57), r = s.r, tuft = (x: number, y: number, v: number) => { const n = 26, l = 12 + r() * 8; for (const [c, col] of [[s.mask, "#fff"], [s.ink, ""], [s.tilt, `rgb(${128 + (r() - 0.5) * 150},${128 + (r() - 0.5) * 150},128)`]] as const) { for (let k = 0; k < n; k++) { const a = r() * TAU, q = l * (0.6 + 0.4 * r()); if (c === s.ink) { const g = Math.round(255 * (v + 0.25 * r())); c.strokeStyle = `rgb(${g},${g},${g})`; } else c.strokeStyle = col; c.lineWidth = 2.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); c.stroke(); } } };
  const spots: [number, number][] = [], stem = (x: number, y: number, a: number, l: number, w: number, deep: number) => { const p: [number, number][] = [[x, y]], k = Math.max(4, Math.round(l / 15)); for (let j = 0; j < k; j++) { a += (r() - 0.5) * 0.2; x += (Math.cos(a) * l) / k; y += (Math.sin(a) * l) / k; p.push([x, y]); spots.push([x, y]); if (deep && j % 2 === 0) stem(x, y, a + (j % 4 ? 1 : -1) * (0.7 + 0.4 * r()), l * 0.42 * (1 - (0.6 * j) / k), w * 0.6, deep - 1); } s.twig(p, w, 0.25); };
  stem(256, 508, -Math.PI / 2, 450, 7, 2); spots.map((p) => ({ p, v: r() })).sort((a, b) => a.v - b.v).forEach(({ p, v }) => tuft(p[0], p[1], 0.25 + 0.5 * v)); return s.texture();
}
/** Rhododendron: rosettes of long leaves on the left, and a head of flowers on the right. */
function rosebay() {
  const s = new Spray(1024, 512, 71), r = s.r; const list = Array.from({ length: 34 }, () => ({ x: 60 + r() * 392, y: 60 + r() * 392, v: r() })).sort((a, b) => a.v - b.v);
  for (const q of list) { if (Math.hypot(q.x - 256, q.y - 256) > 215) continue; const n = 8, t = r() * TAU; for (let k = 0; k < n; k++) s.leaf(q.x, q.y, t + (k / n) * TAU + (r() - 0.5) * 0.3, 60 + r() * 22, OVAL(0.17), 0.3 + 0.5 * q.v + 0.15 * r()); }
  for (let ring = 3; ring >= 0; ring--) for (let k = 0; k < (ring ? ring * 6 : 1); k++) { const a = (k / (ring * 6 || 1)) * TAU + ring, d = ring * 54, x = 768 + Math.cos(a) * d, y = 256 + Math.sin(a) * d * 0.94, v = 0.62 + 0.3 * r() - ring * 0.04; for (let p = 0; p < 5; p++) s.leaf(x, y, a + (p / 5) * TAU, 40, OVAL(0.36), v + 0.08 * r(), false); s.leaf(x - 5, y, 0, 11, OVAL(0.5), 0.35, false); }
  return s.texture();
}

// ---- Their surfaces ----

const LEAVES = /* glsl */ `
uniform vec3 uColour, uThrough; uniform float uGloss, uFlower;
void main(){ share(); V = normalize(uEye-vP); vec4 t = texture(uLeaf, vU); float a = leafEdge(t.a); vec3 flat_ = normalize(cross(dFdx(vP),dFdy(vP))); a *= smoothstep(.04,.26,abs(dot(flat_,V))); if(a < .04) discard; vec3 n = normalize(vN); vec2 k = t.yz*2.-1.; vec3 X = normalize(cross(n,vec3(.3,1.,.2))), Y = cross(X,n); n = normalize(n+(X*k.x+Y*k.y)*.42);
  float tint = vI.z, light = t.x; vec3 c = uColour*(.35+1.3*light)*mix(.8,1.22,tint), q = uThrough*(.45+.9*light)*mix(.85,1.15,tint); c = mix(c, c*vec3(1.25,1.07,.8), smoothstep(.72,1.,tint)*.55); c *= .86+.28*fract(vD.y*17.);
  if(uFlower > .5 && vD.w > .5){ float w = fract(tint*7.3); vec3 f = w < .34 ? vec3(.5,.13,.27) : w < .62 ? vec3(.38,.2,.4) : w < .84 ? vec3(.66,.6,.56) : vec3(.52,.1,.12); c = f*(.4+.8*light); q = f*.35; }
  vec3 l = leafLit(vP, n, c, q, vAo, uGloss); o = vec4(min(far_(l,vP),vec3(14.)), a); }`;
const TRUNK = /* glsl */ `
uniform sampler2D uTex; uniform vec3 uColour; uniform float uBirch;
void main(){ share(); V = normalize(uEye-vP); vec3 n = normalize(vN); vec4 t = texture(uTex, vU*vec2(.28,.7)), f = texture(uTex, vU*vec2(1.1,2.6)+.3); float ridge = t.z*.6+f.z*.5; vec3 c = uColour*(.3+1.35*ridge);
  if(uBirch > .5){ float mark = smoothstep(.52,.62,texture(uTex, vec2(vU.x*.9,vU.y*.22)+.1).z)*.9+smoothstep(.5,.58,noise(vec2(vU.x*7.,vU.y*3.),vec2(4096.)))*.35; c = mix(uColour*(.8+.35*f.z), vec3(.03), mark*.85); c = mix(c, vec3(.05,.045,.04), smoothstep(1.3,.2,vP.y-vI.w*0.)*0.); }
  float moss = smoothstep(.1,.7,-n.z*.6+n.y*.4)*smoothstep(.45,.65,f.z)*.6; c = mix(c, vec3(.05,.075,.02), moss*(1.-uBirch)); vec3 T = normalize(cross(n,vec3(0.,1.,.01))), B = cross(T,n); n = normalize(n+(T*(t.y*2.-1.)+B*(t.x*2.-1.))*.7*(1.-uBirch));
  vec3 l = shade(vP, n, normalize(vN), c, .9, 0., vAo*.8); o = vec4(min(far_(l,vP),vec3(14.)), 1.); }`;
/** For the sun's shadows only the outline counts. */
const SHADOW = /* glsl */ `precision highp float; in vec2 vU; flat in vec4 vD; uniform sampler2D uLeaf; uniform float uWood; out vec4 o; void main(){ if(uWood < .5 && texture(uLeaf, vU).a < .4) discard; o = vec4(1.); }`;

// ---- Pictures of trees, for far away ----

const CELL = 256, ROUND = 8, TILT = [0.09, 0.72];
const BAKE_VERTEX = /* glsl */ `in vec4 data; out vec3 vN; out vec2 vU; flat out vec4 vD; out float vZ; out float vAo; uniform float uSize; void main(){ vN = normal; vU = uv; vD = data; vAo = data.x; vec4 q = viewMatrix*vec4(position,1.); gl_Position = projectionMatrix*q; vZ = q.z; }`;
/** First what it is made of: brightness, openness, wood or leaf or flower. Then which way it faces, and how near it is. */
const BAKE = (wooden: boolean) => /* glsl */ `precision highp float; in vec3 vN; in vec2 vU; flat in vec4 vD; in float vZ; in float vAo; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform sampler2D uLeaf, uTex; uniform float uFar, uSize;
void main(){ ${wooden ? "float light = texture(uTex, vU*vec2(.28,.7)).z, a = 1.; float kind = 1.; vec3 n = normalize(vN);" : "vec4 t = texture(uLeaf, vU); float light = t.x*(.86+.28*fract(vD.y*17.)), a = clamp((t.a-.45)/max(fwidth(t.a),.06)+.5,0.,1.); if(a < .3) discard; float kind = vD.w > .5 ? .5 : 0.; vec3 n = normalize(vN);"}
  oA = vec4(light, vAo, kind, 1.); oB = vec4(n*.5+.5, clamp((vZ+uFar)/uSize+.5,0.,1.)); }`;
const FAR_VERTEX = /* glsl */ `
in vec4 iPlace, iLook; out vec3 vP; out vec2 vU; out vec2 vShare; flat out vec4 vI; flat out vec4 vCell; flat out vec3 vSide, vUp, vBack; flat out float vMix; uniform vec4 uSpan; uniform vec3 uEye; uniform float uSize, uHigh, uLens;
void main(){ float s = iPlace.w; vec3 mid = iPlace.xyz+vec3(0.,uHigh*.5*s,0.), d = uEye-mid; float far = distance(uEye.xz,iPlace.xz)*uLens; vShare = vec2(smoothstep(uSpan.x,uSpan.y,far), smoothstep(uSpan.z,uSpan.w,far)); d = normalize(d);
  // The picture that was taken from the side on which the eye is, and its neighbour.
  float yaw = atan(iLook.y,iLook.x), a = (atan(d.z,d.x)+yaw)/6.2831853*${ROUND}., b = floor(a); vMix = a-b; float e = asin(clamp(d.y,-1.,1.)), row = step(${((TILT[0] + TILT[1]) / 2).toFixed(3)}, e+(fract(iLook.w*31.)-.5)*.12); vCell = vec4(mod(b,${ROUND}.), mod(b+1.,${ROUND}.), row, yaw);
  vBack = d; vSide = normalize(cross(vec3(0.,1.,0.),d)); vUp = cross(d,vSide); vec2 q = position.xy; vU = q*.5+.5; vI = iLook; vP = mid+(vSide*q.x+vUp*q.y)*uSize*.5*s; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FAR = /* glsl */ `
in vec3 vP; in vec2 vU; in vec2 vShare; flat in vec4 vI; flat in vec4 vCell; flat in vec3 vSide, vUp, vBack; flat in float vMix; uniform sampler2D uA, uB; uniform float uSize; uniform vec3 uColour, uThrough, uWood; uniform float uGloss;
vec2 cell(float k, vec2 u){ return (vec2(k,vCell.z)+clamp(u,.004,.996))/vec2(${ROUND}.,${TILT.length}.); }
void main(){ float k = ign(gl_FragCoord.xy); if(k > vShare.x || k < vShare.y) discard; V = normalize(uEye-vP);
  // Each of the two pictures slides by its own depth, so that they lie on one another.
  float step_ = 6.2831853/${ROUND}., near = textureLod(uB, cell(vCell.x,vU), 2.).a-.5, near2 = textureLod(uB, cell(vCell.y,vU), 2.).a-.5; vec2 u = vU+vec2(near*vMix*step_,0.), v = vU-vec2(near2*(1.-vMix)*step_,0.);
  vec4 a = texture(uA, cell(vCell.x,u)), a2 = texture(uA, cell(vCell.y,v)), b = texture(uB, cell(vCell.x,u)), b2 = texture(uB, cell(vCell.y,v)); float w = smoothstep(.25,.75,vMix), alpha = mix(a.a,a2.a,w); vec2 px = fwidth(vU)*${CELL}.; float l = log2(max(max(px.x,px.y),1.)); alpha = clamp((alpha*(1.+.16*l)-.42)/max(fwidth(alpha),.1)+.5,0.,1.); if(alpha < .05) discard;
  float wa = a.a*(1.-w)+1e-4, wb = a2.a*w; vec4 m = (a*wa+a2*wb)/(wa+wb), q = (b*wa+b2*wb)/(wa+wb); vec3 n = normalize(q.xyz*2.-1.); float c = cos(vCell.w), s = sin(vCell.w); n = vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z);
  vec3 p = vP+vBack*(q.a-.5)*uSize*.8; float tint = vI.z; vec3 col = uColour*(.35+1.3*m.x)*mix(.8,1.22,tint), thr = uThrough*(.45+.9*m.x)*mix(.85,1.15,tint); col = mix(col, col*vec3(1.25,1.07,.8), smoothstep(.72,1.,tint)*.55); col = mix(col, uWood*(.3+1.35*m.x), smoothstep(.75,.95,m.z)); thr *= 1.-smoothstep(.75,.95,m.z);
  if(m.z > .25 && m.z < .75){ float f = fract(tint*7.3); col = mix(col, (f < .34 ? vec3(.5,.13,.27) : f < .62 ? vec3(.38,.2,.4) : f < .84 ? vec3(.66,.6,.56) : vec3(.52,.1,.12))*(.4+.8*m.x), 1.-abs(m.z-.5)*4.); }
  vec3 li = leafLit(p, n, col, thr, m.y, uGloss); o = vec4(min(far_(li,p),vec3(14.)), alpha); }`;

/** How far each form reaches, in metres. */
const REACH: Record<string, [number, number]> = { oak: [28, 80], beech: [28, 80], lime: [28, 80], copper: [28, 80], birch: [24, 66], cedar: [36, 100], willow: [30, 90], shrub: [15, 46] };
const SPRAYS: Record<string, () => DataTexture> = { oak: () => broad(11, LOBED, 42, 7), beech: () => broad(12, OVAL(0.33), 34, 8), lime: () => broad(13, HEART, 36, 7), birch: () => broad(14, HEART, 26, 6), cedar: needles, willow: trailing, shrub: rosebay };
/** The same with more and smaller leaves, for the larger sprays of the plainer trees. */
const FINER: Record<string, () => DataTexture> = { oak: () => broad(21, LOBED, 27, 16), beech: () => broad(22, OVAL(0.36), 22, 18), lime: () => broad(23, HEART, 23, 16) };
const FORMS: Record<string, number> = { oak: 2, beech: 2, lime: 2, birch: 1, cedar: 2, willow: 2, shrub: 2 };

/** Every form of every tree: whole, with fewer leaves, its wood, and less of that. */
const grown = kept("trees", () => Object.fromEntries(Object.entries(HABITS).map(([name, q]) => [name, Array.from({ length: FORMS[name] }, (_, f) => {
  const g = grow(q, name.length * 100 + f * 7 + 3); return { whole: foliage(q, g, 1, 1, 1), fewer: foliage(q, g, q.hang ? 0.5 : 0.56, q.hang ? 1.4 : 1.3, 2), logs: wood(g, q.twig * q.h * (q.hang ? 0.9 : 1.5), 10), few: wood(g, q.twig * q.h * (q.hang ? 1.6 : 3.6), 5) };
})])));

/** All the trees, sown where ring.ts says. `casters`: the two scenes that the sun's shadows are drawn from. */
export class Flora {
  private stands: Stand[] = [];
  /** What throws a plant's shadow. */ readonly dark: () => ShaderMaterial;
  constructor(gl: WebGLRenderer, trees: Tree[], taps: number, layer: number, casters: { near: Scene; wide: Scene }, grade = 1) {
    const head = PLANT_HEAD(Math.min(taps, 6)), wind = { value: 1 };
    const leafy = (q: Habit, leaf: DataTexture, colour: number[], through: number[], s: { value: number[] }, flower: boolean) => new ShaderMaterial({ name: "leaves", glslVersion: GLSL3, side: DoubleSide, alphaToCoverage: true, vertexShader: PLANT_VERTEX(), fragmentShader: `${head} ${PLANT_EDGE} ${LEAF_LIGHT} ${LEAVES}`, uniforms: { ...U, uSpan: s, uWind: wind, uLeaf: { value: leaf }, uLeafSize: { value: [leaf.image.width, leaf.image.height] }, uColour: { value: colour }, uThrough: { value: through }, uGloss: { value: q.gloss }, uFlower: { value: flower ? 1 : 0 } } });
    const barked = (wood: number[], birch: boolean, s: { value: number[] }) => new ShaderMaterial({ name: "bark", glslVersion: GLSL3, side: FrontSide, vertexShader: PLANT_VERTEX(), fragmentShader: `${head} ${PLANT_EDGE} ${TRUNK}`, uniforms: { ...U, uSpan: s, uWind: wind, uTex: { value: tex.oak }, uColour: { value: wood }, uBirch: { value: birch ? 1 : 0 } } });
    const dark = (leaf: Texture | null) => new ShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, vertexShader: PLANT_VERTEX(), fragmentShader: SHADOW, uniforms: { ...U, uSpan: { value: [-2, -1, 1e4, 1e5] }, uWind: { value: 0 }, uLeaf: { value: leaf }, uWood: { value: leaf ? 0 : 1 } } });
    const solid = dark(null); this.dark = () => solid; const quad = new BufferGeometry(); quad.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const sow = (list: Tree[], h: number) => { const a = new Float32Array(list.length * 8); list.forEach((t, k) => a.set([t.x, t.y, t.z, t.h / h, Math.cos(t.yaw), Math.sin(t.yaw), t.tint, (k * 0.618034) % 1], k * 8)); return a; };
    const forms = grown(); for (const [name, q] of Object.entries(HABITS)) {
      const leaf = SPRAYS[name](), finer = FINER[name]?.() ?? leaf, here: [string, number[], number[], number[]][] = [[name, q.leaf, q.through, q.bark]]; if (name === "beech") here.push(["copper", [0.036, 0.013, 0.016], [0.12, 0.022, 0.018], [0.075, 0.065, 0.06]]);
      for (let f = 0; f < FORMS[name]; f++) {
        const { whole, fewer, logs, few } = forms[name][f], far = picture(gl, q, whole, logs, finer);
        for (const [kind, colour, through, trunk] of here) {
          const list = trees.filter((t) => t.kind === kind).filter((_, k) => k % FORMS[name] === f); if (!list.length) continue; const [a, b] = REACH[kind].map((v) => v * grade), data = sow(list, q.h), s1 = span(0, a), s2 = span(a, b), s3 = span(b, 2000);
          this.stands.push(new Stand(data, [{ from: 0, to: a, parts: [{ geometry: whole, material: leafy(q, leaf, colour, through, s1, name === "shrub") }, { geometry: logs, material: barked(trunk, name === "birch", s1) }] }, { from: a, to: b, parts: [{ geometry: fewer, material: leafy(q, finer, colour, through, s2, name === "shrub") }, { geometry: few, material: barked(trunk, name === "birch", s2) }] },
            { from: b, to: 2000, parts: [{ geometry: quad, material: new ShaderMaterial({ name: "far trees", glslVersion: GLSL3, alphaToCoverage: true, vertexShader: FAR_VERTEX, fragmentShader: `${head} ${LEAF_LIGHT} ${FAR}`, uniforms: { ...U, uSpan: s3, uA: { value: far.textures[0] }, uB: { value: far.textures[1] }, uSize: { value: far.size }, uHigh: { value: far.high }, uColour: { value: colour }, uThrough: { value: through }, uWood: { value: trunk }, uGloss: { value: q.gloss } } }) }] }], layer));
          for (const to of [casters.near, casters.wide]) { const some = list.filter((t) => Math.hypot(t.x, t.z) < 205); if (some.length) new Stand(sow(some, q.h), [{ from: 0, to: 1e4, parts: [{ geometry: fewer, material: dark(finer) }, { geometry: few, material: solid }] }], 0, to).update(0, 0); }
        }
      }
    }
    for (const s of this.stands) for (const m of s.meshes) m.layers.enable(TOPS);
  }
  update(x: number, z: number) { for (const s of this.stands) s.update(x, z); }
}
/** Take the pictures of one tree. */
function picture(gl: WebGLRenderer, q: Habit, leaves: BufferGeometry, logs: BufferGeometry, leaf: Texture) {
  leaves.computeBoundingBox(); const box = leaves.boundingBox!, wide = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), high = Math.max(box.max.y, q.h), size = Math.max(high, 2 * wide) * 1.05, t = new WebGLRenderTarget(CELL * ROUND, CELL * TILT.length, { count: 2, samples: 4, type: UnsignedByteType, format: RGBAFormat, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 2 }), s = new Scene(), far = size * 2;
  const m = (w: boolean) => new ShaderMaterial({ glslVersion: GLSL3, side: w ? FrontSide : DoubleSide, vertexShader: BAKE_VERTEX, fragmentShader: BAKE(w), blending: NoBlending, uniforms: { uLeaf: { value: leaf }, uTex: { value: tex.oak }, uFar: { value: far }, uSize: { value: size } } }); put(leaves, m(false), s, 0); put(logs, m(true), s, 0);
  const c = new OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.1, far * 2), was = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(t); gl.setClearColor(0x8a8a00, 0); gl.clear();
  for (let e = 0; e < TILT.length; e++) for (let k = 0; k < ROUND; k++) { const a = (k / ROUND) * TAU, y = Math.sin(TILT[e]), d = Math.cos(TILT[e]); c.position.set(Math.cos(a) * d * far, high / 2 + y * far, Math.sin(a) * d * far); c.lookAt(0, high / 2, 0); c.updateMatrixWorld(); t.viewport.set(k * CELL, e * CELL, CELL, CELL); t.scissor.set(k * CELL, e * CELL, CELL, CELL); t.scissorTest = true; gl.setRenderTarget(t); gl.render(s, c); }
  gl.setRenderTarget(null); gl.setClearColor(0, 1); gl.autoClear = was; void Matrix4; void InstancedBufferAttribute; return { textures: t.textures, size, high };
}
