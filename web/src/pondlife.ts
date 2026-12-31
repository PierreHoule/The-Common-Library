// What lives in the winter garden besides its plants: the water of the lily pool with its great leaves, its flowers and nine koi, a
// spider's web between a column and its arch, wet with dew, and a few butterflies on the wing.

import { BufferAttribute, BufferGeometry, CubeCamera, CustomBlending, DoubleSide, DynamicDrawUsage, FrontSide, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, LineSegments, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, ShapeGeometry, Shape, SphereGeometry, Vector3, Vector4, WebGLCubeRenderTarget, type Mesh, type Scene, type WebGLRenderer } from "three";
import { dice } from "./build.ts";
import { ARCHES, archLine, pond, site } from "./cabinet.ts";
import { bean, CABINET as C, shore, SHORELINE, spot, WALL } from "./cabinetplan.ts";
import { PLANT_VERTEX, span, Stand } from "./flora.ts";
import { Grower, GROWN, GROWN_HEAD, LEAFLET, PAD, PETAL, WOOD } from "./greenery.ts";
import { WINTER_NEEDS } from "./wintershade.ts";
import { winterNeeds } from "./specimens.ts";
import { put, scene, tex, U, WITHIN } from "./stage.ts";

type V3 = [number, number, number];
const TAU = Math.PI * 2, v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** How a thing that stands in the plan of the room is turned. */
const PLACE = (() => { const e = pond().elements, x = e[12], z = e[14]; return { x, z, cos: e[0], sin: -e[2] }; })(), WATER = C.pool.water;
const across = (u: number, y: number, v: number) => v3(u, y, v).applyMatrix4(pond());

// ---- Leaves on the water ----

/** Great leaves with upturned rims, small flat ones with a notch, and flowers. In the pool's own measure. */
export const PADS: [number, number, number, number, boolean][] = [[-2.85, 0.48, 0.39, 4, true], [-1.72, 0.85, 0.27, 1.3, true], [-3.22, -0.6, 0.255, 5.1, true], [0.72, -0.4, 0.17, 1, false], [1.4, -0.65, 0.15, 5, false], [2.3, 0.55, 0.14, 2, false], [0.62, 0.85, 0.11, 0.5, false], [-1.22, -0.06, 0.13, 3, false], [-2.35, -0.88, 0.18, 0.2, false], [-1.95, -0.32, 0.12, 4.2, false], [-3.58, 0.08, 0.11, 2.6, false], [-1.12, 0.8, 0.1, 1.9, false]];
export const BLOOMS: [number, number, number, V3][] = [[1.5, 0.15, 1.15, [0.72, 0.16, 0.32]], [1.04, 0.2, 0.9, [0.8, 0.72, 0.62]], [1.86, 0.58, 0.85, [0.74, 0.3, 0.42]], [1.72, -0.78, 0.7, [0.66, 0.12, 0.3]], [2.42, -0.18, 1.1, [0.82, 0.78, 0.7]], [2.12, -0.5, 0.85, [0.74, 0.3, 0.42]], [1.28, 0.88, 0.95, [0.72, 0.16, 0.32]], [-2.1, 0.2, 1.15, [0.74, 0.3, 0.42]], [-2.52, -0.22, 0.95, [0.82, 0.78, 0.7]], [-2.2, 1.04, 0.85, [0.72, 0.16, 0.32]], [-3.5, 0.34, 0.75, [0.8, 0.72, 0.62]], [-1.4, 0.24, 0.8, [0.82, 0.78, 0.7]]];
function lilies(fine: number) {
  const g = new Grower(77, fine), n = [56, 32, 18][fine];
  for (const [x, z, R, turn, great] of PADS) {
    const o = v3(x, WATER + 0.006, z), gap = great ? 0 : 0.17, seed = g.r(), tone: V3 = great ? [0.085, 0.2, 0.045] : [0.06, 0.15, 0.05], rings: [number, number][] = great ? [[0, 0.004], [0.4, 0.003], [0.8, 0.002], [0.94, 0.005], [0.985, 0.03 / R * 0.5], [1.0, 0.1], [0.985, 0.13]] : [[0, 0.002], [0.5, 0.003], [0.9, 0.002], [1, 0.006 / R * 0.3]], w0 = g.p.length / 3;
    rings.forEach(([q, y], j) => { for (let k = 0; k <= n; k++) { const a = turn + gap + ((TAU - 2 * gap) * k) / n, wobble = 1 + 0.012 * Math.sin(a * 5 + x * 7), c = Math.cos(a), s = Math.sin(a), up = great && j > 3 ? (j === 4 ? 0.7 : 0.12) : 1, N = v3(-c * (1 - up), up, -s * (1 - up)).normalize(); g.at(v3(o.x + c * q * R * wobble, o.y + y * R, o.z + s * q * R * wobble), N, great && j > 3 ? [0.13, 0.2, 0.05] : tone, c * q, s * q, 0.9, seed, 0, PAD); } if (j) for (let k = 0; k < n; k++) { const b = w0 + (j - 1) * (n + 1) + k; g.i.push(b, b + 1, b + n + 1, b + 1, b + n + 2, b + n + 1); } });
    // The outside of a rim is red.
    if (great) { const w1 = g.p.length / 3; for (let j = 0; j < 2; j++) for (let k = 0; k <= n; k++) { const a = turn + gap + ((TAU - 2 * gap) * k) / n, c = Math.cos(a), s = Math.sin(a), q = (j ? 0.992 : 1.006) * (1 + 0.012 * Math.sin(a * 5 + x * 7)); g.at(v3(o.x + c * q * R, o.y - 0.004 + j * 0.132 * R, o.z + s * q * R), v3(c, 0.1, s).normalize(), j ? [0.12, 0.09, 0.035] : [0.15, 0.035, 0.035], k * 0.4, j, 0.75, seed, 0, PETAL); } for (let k = 0; k < n; k++) { const b = w1 + k; g.i.push(b, b + n + 1, b + 1, b + 1, b + n + 1, b + n + 2); } }
  }
  for (const [x, z, s, c] of BLOOMS) {
    const o = v3(x, WATER + 0.03 * s, z), t = g.r() * TAU, pale: V3 = [0.84, 0.8, 0.74], petal = (yaw: number, lean: number, long: number, wide: number, root: V3, tip: V3) => g.leaf(o, { yaw, lean, long: long * s, wide: wide * s, bend: -0.42, form: (u) => Math.sin(Math.PI * (0.1 + 0.88 * u) ** 0.9) * 0.98 + 0.03, root, tip, n: 7, across: 4, fold: 0.42, kind: PETAL, sway: 0.03, ao: [0.6, 1] });
    for (let k = 0; k < 4; k++) petal(t + (k * TAU) / 4, 1.52, 0.125, 0.05, [0.2, 0.2, 0.08], [0.2, 0.13, 0.09]);
    for (const [m, lean, long, wide, w] of [[9, 1.38, 0.132, 0.052, 0], [8, 1.06, 0.125, 0.048, 0.22], [7, 0.76, 0.112, 0.043, 0.42], [5, 0.46, 0.092, 0.036, 0.6]] as const) for (let k = 0; k < m; k++) petal(t + ((k + w * 2) * TAU) / m, lean + (g.r() - 0.5) * 0.09, long, wide, [c[0] * 0.5 + pale[0] * 0.5, c[1] * 0.4 + pale[1] * 0.6, c[2] * 0.4 + pale[2] * 0.6], [c[0] + (pale[0] - c[0]) * w * 0.7, c[1] + (pale[1] - c[1]) * w * 0.7, c[2] + (pale[2] - c[2]) * w * 0.7]);
    for (let k = 0; k < (fine ? 7 : 26); k++) { const a = k * 2.4; g.leaf(o, { yaw: a, lean: 0.12 + 0.5 * Math.sqrt(k / 26), long: 0.055 * s, wide: 0.0075 * s * (fine ? 2 : 1), bend: -0.5, form: () => 1, root: [0.8, 0.5, 0.05], tip: [0.85, 0.62, 0.1], n: 3, across: 2, fold: 0.2, kind: PETAL, sway: 0.03 }); }
  }
  return g.done();
}

// ---- Water ----

const SHOAL_SIZE = 9, B = C.bridge, F = (v: number) => v.toFixed(4);
const WATER_SURFACE = /* glsl */ `
in vec3 vP; uniform samplerCube uRoom; uniform vec3 uRoomAt; uniform vec4 uKoi[${SHOAL_SIZE}]; uniform float uClear;
float rip(vec2 p){ float t = uTime; return noise(p*3.1+vec2(t*.09,-t*.07),vec2(4096.))*.62+noise(p*7.3+vec2(-t*.16,t*.12),vec2(4096.))*.26+noise(p*17.+vec2(t*.21,t*.27),vec2(4096.))*.07; }
void main(){ V = normalize(uEye-vP); vec2 p = vP.xz; const float e = .012; float h = rip(p); vec2 g = vec2(rip(p+vec2(e,0.))-h, rip(p+vec2(0.,e))-h)/e*.0125;
  for(int k=0;k<${SHOAL_SIZE};k++){ vec2 d = p-uKoi[k].xy; float r = length(d), up = uKoi[k].z; if(r < .9) g += d/max(r,.03)*cos(r*42.-uTime*5.2)*exp(-r*4.2)*up*.035; }
  float far = length(uEye-vP)*uLens; g *= mix(1.,.35,smoothstep(2.,14.,far)); vec3 n = normalize(vec3(-g.x,1.,-g.y)); float nv = max(dot(n,V),.0); vec3 R = reflect(-V,n); R.y = max(R.y,.02);
  // What stands above it, seen from where it was pictured: the ceiling is flat, and the walls stand round.
  float t = min((5.3-vP.y)/R.y, 9.); vec3 w = vP+R*t-uRoomAt; vec3 c = textureLod(uRoom, w, 0.).rgb;
  // The bridge is close to the water, so it is found by reckoning: its railings on either side, and what is under its planks.
  { vec2 q = vP.xz-vec2(${F(PLACE.x)},${F(PLACE.z)}); vec3 a = vec3(dot(q,vec2(${F(PLACE.cos)},${F(-PLACE.sin)}))-(${F(B.u)}), vP.y, dot(q,vec2(${F(PLACE.sin)},${F(PLACE.cos)}))-(${F(B.v)})), D = vec3(dot(R.xz,vec2(${F(PLACE.cos)},${F(-PLACE.sin)})), R.y, dot(R.xz,vec2(${F(PLACE.sin)},${F(PLACE.cos)})));
    float hide = 0., soft_ = .012+.02*far; for(int k=0;k<3;k++){ float e = k == 2 ? (${F(B.low + B.rise * 0.6)}-a.y)/D.y : ((k == 0 ? ${F(B.wide / 2)} : ${F(-B.wide / 2)})-a.x)/(abs(D.x) < 1e-4 ? 1e-4 : D.x); if(e < 0.) continue; vec3 h = a+D*e; if(abs(h.z) > ${F(B.half + 0.05)}) continue; float up = h.y-${F(B.low + B.rise)}+${F(B.rise / B.half ** 2)}*h.z*h.z;
      if(k == 2) hide = max(hide, 1.-smoothstep(${F(B.wide / 2 - 0.03)},${F(B.wide / 2 + 0.03)},abs(h.x))); else { float rail = max(1.-smoothstep(.03,.03+soft_,abs(up-${F(B.rail)})), 1.-smoothstep(.05,.05+soft_,abs(up+.05))); float bay = abs(fract(h.z*1.99+.5)-.5)/1.99; rail = max(rail, (1.-smoothstep(.02,.02+soft_,bay))*step(0.,up)*step(up,${F(B.rail)})); hide = max(hide, rail); } }
    c = mix(c, vec3(.1,.13,.085)*(textureLod(uRoom, vec3(0.,1.,0.), 6.).rgb*.6+c*.25), hide*.92); }
  float F = .02+.98*pow(1.-nv,5.); vec4 r,gg,b; probes(vP+vec3(0.,.35,0.), r,gg,b); vec3 soft = max(vec3(r.x+r.z,gg.x+gg.z,b.x+b.z),0.);
  gDiffuse = gSpec = vec3(0.); gA = .012; gF0 = vec3(.02); float s = sunlight(vP, vec3(0.,1.,0.)); if(s > 0.) lit(n, uSun, uSunColour*s*tinted(vP)); vec3 sun = min(gSpec,vec3(30.)); lamps(vP,n); vec3 spec = min(gSpec,vec3(40.));
  // How far one looks through it: straight down least.
  float deep = .37/max(sqrt(1.-(1.-nv*nv)*.5653),.3), through = exp(-deep*.42); vec3 body = vec3(.03,.075,.058)*(soft+uSunColour*s*.12);
  o = vec4(min(c*F+spec+body*(1.-through), vec3(14.)), 1.-(1.-F)*through*uClear); }`;

// ---- Koi ----

/** Values between those of a table, without overshooting. */
function table(q: [number, number][]) {
  const d = q.slice(1).map((b, k) => (b[1] - q[k][1]) / (b[0] - q[k][0])), m = q.map((_, k) => (k === 0 ? d[0] : k === q.length - 1 ? d[k - 1] : d[k - 1] * d[k] <= 0 ? 0 : (2 * d[k - 1] * d[k]) / (d[k - 1] + d[k])));
  return (x: number) => { let k = 0; while (k < q.length - 2 && x > q[k + 1][0]) k++; const h = q[k + 1][0] - q[k][0], t = Math.max(0, Math.min(1, (x - q[k][0]) / h)); return q[k][1] * (1 + 2 * t) * (1 - t) ** 2 + m[k] * h * t * (1 - t) ** 2 + q[k + 1][1] * t * t * (3 - 2 * t) + m[k + 1] * h * t * t * (t - 1); };
}
/** The head, from the snout to behind the gills: half its breadth, how high its crown is, and how deep its chin. */
const BROAD = table([[0, 0], [0.004, 0.015], [0.012, 0.0255], [0.03, 0.038], [0.06, 0.053], [0.1, 0.069], [0.15, 0.085], [0.2, 0.0975], [0.25, 0.1055], [0.3, 0.1105]]), CROWN = table([[0, -0.012], [0.004, 0.001], [0.012, 0.009], [0.03, 0.021], [0.06, 0.038], [0.1, 0.058], [0.15, 0.08], [0.2, 0.098], [0.25, 0.1125], [0.3, 0.1238]]), CHIN = table([[0, 0.012], [0.004, 0.0225], [0.012, 0.029], [0.03, 0.037], [0.06, 0.05], [0.1, 0.066], [0.15, 0.085], [0.2, 0.102], [0.25, 0.117], [0.3, 0.1305]]);
/** One koi, a metre long, head towards +x: a body with a modelled head, eyes, four barbels, and fins that only fold. */
function koi() {
  const p: number[] = [], n: number[] = [], u: number[] = [], i: number[] = [], M = 46, N = 26, girth = (t: number) => 0.105 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07) ** 0.62) ** 0.8 * (1 - 0.12 * t) + 0.012 * t + 0.006;
  const at = (x: number, y: number, z: number, N_: V3, a: number, b: number, k: number) => { p.push(x, y, z); n.push(...N_); u.push(a, b, k); return p.length / 3 - 1; };
  /** A place on the skin: so far from the snout, and so far round, from the left side over the back. */
  const skin = (t: number, a: number) => {
    const c = Math.cos(a), s = Math.sin(a), x = 0.5 - t * 0.82, r = girth(t), tall = 1.02 + 0.34 * t, h = Math.min(1, Math.max(0, (t - 0.2) / 0.1)), w = h * h * (3 - 2 * h), body = v3(x, s * r * tall + (s < 0 ? 0.008 * Math.sin(t * Math.PI) * s : 0), c * r); if (w >= 1) return body;
    const boxy = (v: number) => Math.sign(v) * Math.abs(v) ** 0.88, mid = (CROWN(t) - CHIN(t)) / 2, half = (CROWN(t) + CHIN(t)) / 2; return v3(x, mid + boxy(s) * half, boxy(c) * BROAD(t)).lerp(body, w);
  };
  const facing = (t: number, a: number): V3 => { const e = 0.0015, q = Math.max(t, 0.003), d = skin(q, a + 0.02).sub(skin(q, a - 0.02)), l = skin(q + e, a).sub(skin(q - e, a)), o = l.cross(d).normalize(); if (o.y * Math.sin(a) + o.z * Math.cos(a) < 0) o.negate(); return t < 0.0005 ? [1, 0, 0] : [o.x, o.y, o.z]; };
  for (let j = 0; j <= M; j++) { const t = (j / M) ** 1.7; for (let k = 0; k <= N; k++) { const a = (k / N) * TAU, q = skin(t, a); at(q.x, q.y, q.z, facing(t, a), t, k / N, 0); if (j && k) { const b = p.length / 3 - 1; i.push(b, b - 1, b - N - 2, b, b - N - 2, b - N - 1); } } }
  // Eyes: small domes that look sideways and a little up.
  for (const side of [0, 1]) { const a = side ? Math.PI - 0.36 : 0.36, o = new Vector3(...facing(0.108, a)), c = skin(0.108, a).addScaledVector(o, -0.0052), e = v3(1, 0, 0).cross(o).normalize(), f = o.clone().cross(e), m = 14; for (let j = 0; j <= 6; j++) for (let k = 0; k <= m; k++) { const g = (j / 6) * 1.35, b = (k / m) * TAU, d = o.clone().multiplyScalar(Math.cos(g)).addScaledVector(e, Math.sin(g) * Math.cos(b)).addScaledVector(f, Math.sin(g) * Math.sin(b)), q = c.clone().addScaledVector(d, 0.0135); at(q.x, q.y, q.z, [d.x, d.y, d.z], Math.sin(g), k / m, 3); if (j && k) { const z = p.length / 3 - 1; i.push(z, z - 1, z - m - 2, z, z - m - 2, z - m - 1); } } }
  // Barbels: a long pair at the corners of the mouth, and a short one on the upper lip.
  for (const s of [-1, 1]) for (const [x, y, z, l] of [[0.472, -0.024, 0.03, 0.05], [0.486, -0.008, 0.0215, 0.026]]) { const m = 5, first = p.length / 3; for (let j = 0; j <= 6; j++) { const t = j / 6, c = v3(x - l * 0.75 * t * t + l * 0.12 * t, y - l * 0.5 * t, s * (z + l * 0.62 * Math.sin(t * 1.7))), r = 0.0027 * (1 - 0.75 * t); for (let k = 0; k < m; k++) { const a = (k / m) * TAU; at(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.z, [Math.cos(a), Math.sin(a), 0], t, 0, 2); if (j) { const b = first + (j - 1) * m, e = (k + 1) % m; i.push(b + k, b + e, b + m + k, b + e, b + m + e, b + m + k); } } } }
  const fan = (root: V3, tips: V3[], nn: V3) => { const o = at(...root, nn, 0, 0.5, 1), ids = tips.map((q, k) => at(...q, nn, 1, k / (tips.length - 1), 1)); for (let k = 1; k < ids.length; k++) i.push(o, ids[k - 1], ids[k]); };
  fan([-0.29, 0, 0], [[-0.36, 0.05, 0], [-0.46, 0.125, 0], [-0.52, 0.13, 0], [-0.47, 0.06, 0], [-0.44, 0, 0], [-0.47, -0.06, 0], [-0.51, -0.12, 0], [-0.45, -0.115, 0], [-0.36, -0.045, 0]], [0, 0, 1]);
  fan([0.02, 0.09, 0], [[0.12, 0.1, 0], [0.06, 0.17, 0], [-0.02, 0.175, 0], [-0.1, 0.15, 0], [-0.17, 0.12, 0], [-0.17, 0.085, 0]], [0, 0, 1]);
  for (const s of [-1, 1]) { fan([0.24, -0.04, s * 0.07], [[0.25, -0.05, s * 0.09], [0.22, -0.055, s * 0.19], [0.17, -0.06, s * 0.215], [0.12, -0.06, s * 0.18], [0.16, -0.045, s * 0.09]], [0, 1, 0]); fan([-0.03, -0.09, s * 0.035], [[-0.01, -0.095, s * 0.05], [-0.06, -0.1, s * 0.11], [-0.11, -0.1, s * 0.105], [-0.1, -0.09, s * 0.04]], [0, 1, 0]); }
  const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3)); g.setAttribute("form", new BufferAttribute(new Float32Array(u), 3)); g.setIndex(i); return g;
}
const KOI_VERTEX = /* glsl */ `
in vec3 form; in vec4 iAt, iSwim; out vec3 vP; out vec3 vN; out vec3 vF; out vec3 vQ; flat out float vK;
void main(){ float s = iSwim.x, back = .5-position.x, w = (.012+.085*back*back)*iSwim.w, a = back*5.2-iSwim.y; vec3 q = position; float slope = w*cos(a)*5.2+.17*back*iSwim.w*sin(a)+2.*iSwim.z*back; q.z += w*sin(a)+iSwim.z*back*back; if(form.z > .5 && form.z < 1.5 && abs(normal.y) > .5) q.y += .03*form.x*sin(iSwim.y*.6+position.z*9.);
  vec3 n = normalize(vec3(normal.x+slope*normal.z, normal.y, normal.z-slope*normal.x)); float c = cos(iAt.w), d = sin(iAt.w); mat3 turn = mat3(c,0.,d, 0.,1.,0., -d,0.,c); vP = turn*(q*s)+iAt.xyz; vN = turn*n; vF = form; vQ = position; vK = iSwim.y*0.+float(gl_InstanceID); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const KOI = /* glsl */ `
in vec3 vP; in vec3 vN; in vec3 vF; in vec3 vQ; flat in float vK;
void main(){ V = normalize(uEye-vP); vec3 n = normalize(vN); if(dot(n,V) < 0.) n = -n; int k = int(vK+.5); if(k == 5) k = 0; else if(k > 5) k -= 1; float t = vF.x, a = vF.y*6.2832, up = sin(a), side = abs(cos(a)), ao = 1.;
  vec3 white = vec3(.78,.75,.69), red = vec3(.68,.1,.018), black = vec3(.02,.02,.026), gold = vec3(.75,.42,.07), c = white; vec2 q = vec2(t*4.6+vK*7.3, cos(a)*.75+vK*3.1); float f = noise(q,vec2(4096.))*.75+noise(q*2.7,vec2(4096.))*.25, d = fwidth(f)+.012, high = smoothstep(-.55,-.1,up);
  // Where the gill cover ends: farthest back at the sides, farther forward at the nape and under the throat. The snout has no markings.
  float gill = .242-.036*up*up-.05*up*up*step(up,0.), head = 1.-smoothstep(gill-.004,gill+.004,t), nose = smoothstep(.035,.085,t);
  if(k == 0) c = mix(white, red, smoothstep(.5-d,.5+d,f)*high*nose); else if(k == 1){ c = mix(white, red, smoothstep(.42-d,.42+d,f)*high*nose); float b = noise(q*3.1+9.,vec2(4096.)); c = mix(c, black, smoothstep(.66,.7,b)*high); } else if(k == 2) c = gold*(.8+.35*f); else if(k == 3){ c = mix(black*1.6, white, smoothstep(.55-d,.55+d,f)); c = mix(c, red, smoothstep(.55,.58,noise(q*1.7+4.,vec2(4096.)))*high*.95); } else if(k == 4) c = mix(red*vec3(1.12,1.7,1.4), white, smoothstep(.62,.7,f)*.8*nose);
  else if(k == 5) c = mix(white, red, (1.-smoothstep(.031,.035,length((vQ.xz-vec2(.375,0.))*vec2(.9,1.))))*step(0.,up));          // one red spot, on the crown
  else if(k == 6){ vec3 back = vec3(.2,.27,.36)*(.85+.3*f); back = mix(back, vec3(.5,.53,.55), head*.85); c = mix(red*vec3(1.05,1.3,1.2), back, smoothstep(-.25,.2,up)); c = mix(c, vec3(.62,.6,.57), (1.-smoothstep(.03,.075,t))*.8); } else c = white*vec3(1.08,1.06,1.);          // blue above and red below, with a pale head; all white
  float rough = .3; if(vF.z > 2.5){ float r = vF.x, w = fwidth(r)+.02; c = mix(k == 2 ? gold*.9 : vec3(.62,.5,.3), black*.35, 1.-smoothstep(.56-w,.56+w,r)); c = mix(c, black*1.5, smoothstep(.84-w,.84+w,r)); rough = .08; }
  else if(vF.z > 1.5){ c = mix(white, k == 2 ? gold : vec3(.72,.55,.42), .6)*(1.-.15*t); rough = .5; }
  else if(vF.z > .5){ c = mix(c, white, .45)*.8; c *= .82+.18*sin(vF.y*70.); rough = .6; }
  else { vec2 s = vec2(t*46., vF.y*30.); s.x += .5*mod(floor(s.y),2.); vec2 e = fract(s)-.5; float fine_ = 1.-smoothstep(.2,.8,max(fwidth(s.x),fwidth(s.y))); c *= 1.-.22*fine_*smoothstep(.2,.5,length(e*vec2(.9,1.)))*(1.-head); c = mix(c, vec3(.82,.76,.68), smoothstep(-.2,-.9,up)*.7);
    // The edge of the gill cover, with its shadow behind it, and the fainter line of the cheek before it.
    float w = fwidth(t), far = t-gill, on = smoothstep(.2,.6,side)*smoothstep(.85,.6,up); ao *= 1.-on*(.55*smoothstep(-.002-w,.001,far)*(1.-smoothstep(.002,.016+w,far))+.1*(1.-smoothstep(.0,.006+w,abs(t-gill+.075-.02*up)))); c *= 1.+.1*on*smoothstep(-.02,-.004,far)*step(far,0.);
    // The mouth, a line round the snout that turns down at its corners; the lips; and two nostrils.
    float line = vQ.y+.0165+.2*max(0.,.488-vQ.x), lw = max(fwidth(vQ.y),.0009), front = smoothstep(.464,.47,vQ.x); c = mix(c, c*vec3(1.05,.84,.76), front*(1.-smoothstep(.006,.012,abs(line)))*.8); c = mix(c, vec3(.09,.035,.03), front*(1.-smoothstep(lw,lw*2.2,abs(line)))*.85); float hole = length(vec2((vQ.x-.452)*.75, abs(vQ.z)-.0185)); c = mix(c, c*.18, (1.-smoothstep(.0026,.0045,hole))*step(0.,up));
    // The sockets of the eyes.
    ao *= 1.-.35*(1.-smoothstep(.011,.02,length(vec2(vQ.x-.4115, (vQ.y-.026)*.9))))*smoothstep(.4,.7,side)*step(0.,vQ.y); rough = mix(.3,.22,head); }
  float down = clamp((${WATER.toFixed(2)}-vP.y)/.5,0.,1.); vec3 l = shade(vP, n, n, c*ao, rough, 0., .85); o = vec4(min(l*mix(vec3(1.),vec3(.62,.86,.78),down),vec3(14.)),1.); }`;
/** The nine: how far out each swims, from the middle of the pool to its edge, how high (low enough for its back fin to pass under a leaf), how long it is, how fast it goes round and which way, and where it begins. */
const SHOAL = [{ out: 0.95, y: 0.333, long: 0.6, pace: 0.21, from: 1, wander: 0.05 }, { out: 0.72, y: 0.342, long: 0.55, pace: -0.18, from: 6.5, wander: 0.16 }, { out: 0.86, y: 0.351, long: 0.5, pace: 0.24, from: 4.2, wander: 0.12 }, { out: 0.6, y: 0.323, long: 0.66, pace: 0.17, from: 10.5, wander: 0.2 }, { out: 0.8, y: 0.365, long: 0.42, pace: -0.26, from: 14, wander: 0.14 }, { out: 0.9, y: 0.337, long: 0.58, pace: 0.2, from: 9, wander: 0.08 }, { out: 0.55, y: 0.33, long: 0.62, pace: -0.16, from: 12.5, wander: 0.2 }, { out: 0.76, y: 0.358, long: 0.46, pace: 0.25, from: 13.4, wander: 0.16 }, { out: 0.68, y: 0.34, long: 0.56, pace: -0.2, from: 2.2, wander: 0.18 }];
/** The middle of the pool from one end to the other: a koi goes round it. */
const SPINE = (() => { const l = bean(0, 400), o: [number, number][] = []; for (let u = -2.95; u <= 2.16; u += 0.05) { let lo = 9, hi = -9; l.forEach(([a, b], k) => { const [c, d] = l[(k + 1) % l.length]; if (a > u !== c > u) { const v = b + ((d - b) * (u - a)) / (c - a); lo = Math.min(lo, v); hi = Math.max(hi, v); } }); o.push([u, (lo + hi) / 2]); } return o; })();
/** Round the pool in equal steps: a place on that line, and the way from it to where the water ends for a koi. */
const ROUNDS = (() => {
  const n = 360, at = Array.from({ length: n }, (_, k) => { const [u, v] = shore((k / n) * SHORELINE), i = Math.max(0, Math.min(SPINE.length - 1, Math.round((u + 2.95) / 0.05))), [a, b] = SPINE[i], l = Math.hypot(u - a, v - b), q = (l - WALL - 0.17) / l; return [a, b, (u - a) * q, (v - b) * q]; }), w = 9;
  return at.map((_, k) => [0, 1, 2, 3].map((j) => { let s = 0; for (let i = -w; i <= w; i++) s += at[(k + i + n) % n][j]; return s / (2 * w + 1); }));
})();
/** Where a koi is at a moment, in the pool's own measure. */
export function swim(k: number, t: number): [number, number] {
  const f = SHOAL[k], s = f.from + t * f.pace + 0.7 * Math.sin(t * 0.11 + k * 2), out = f.out + f.wander * (Math.sin(s * 0.9 + k * 1.7 + t * 0.03) - 1), n = ROUNDS.length, g = (((s / SHORELINE) % 1) + 1) % 1 * n, i = Math.floor(g), e = g - i, q = [-1, 0, 1, 2].map((j) => ROUNDS[(i + j + n) % n]);
  const at = (j: number) => 0.5 * (2 * q[1][j] + (q[2][j] - q[0][j]) * e + (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * e * e + (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * e ** 3); return [at(0) + at(2) * out, at(1) + at(3) * out];
}
export const KOI_COUNT = SHOAL.length; if (KOI_COUNT !== SHOAL_SIZE) throw new Error("The water does not know every koi.");

// ---- The web ----

function web() {
  const m = site(19, 21.9, 0, Math.PI / 2), pair = ARCHES[16], line = archLine(pair), o = pair[1], arch = (d: number) => { let best = 9, y = 0; for (const p of line) { const e = Math.abs(Math.hypot(p.x - o.x, p.z - o.z) - d); if (e < best) { best = e; y = p.y; } } return y - 0.028; }, way = pair[0].clone().sub(o).setY(0).normalize(); void m;
  const at = (d: number, y: number) => v3(o.x + way.x * d, y, o.z + way.z * d), c = [0.56, 2.86], n = 19, rim = Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU + 0.1, l = 0.36 + 0.08 * Math.sin(k * 2.3) + (Math.sin(a) > 0.3 ? 0.06 : 0); return [c[0] + Math.cos(a) * l, c[1] + Math.sin(a) * l]; }), seg: number[] = [], dew: number[] = [], r = dice(12), thread = (a: number[], b: number[]) => { const p = at(a[0], a[1]), q = at(b[0], b[1]); seg.push(p.x, p.y, p.z, q.x, q.y, q.z); };
  for (const p of rim) thread(c, p); for (const [k, x, y] of [[2, 0.42, 0], [6, 0.07, 3.5], [9, 0.07, 2.9], [12, 0.072, 2.2], [17, 2.05, 0], [0, 1.5, 0], [4, 0.95, 0]]) thread(rim[k], [x, y || arch(x)]);
  for (let j = 0; j < 17; j++) { const f = 0.12 + 0.86 * (j / 17), on = (k: number, e: number) => { const q = rim[k % n]; return [c[0] + (q[0] - c[0]) * e, c[1] + (q[1] - c[1]) * e]; }; for (let k = 0; k < n; k++) { const a = on(k, f), b = on(k + 1, f + 0.86 / 17 / n), h = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = [h[0] + (c[0] - h[0]) * 0.035, h[1] + (c[1] - h[1]) * 0.035 - 0.0015]; thread(a, q); thread(q, b); if ((j * 7 + k * 3) % 2 === 0) dew.push(...at(q[0], q[1]).toArray(), 0.0026 + 0.0026 * r()); if ((j + k) % 3 === 0) dew.push(...at(a[0], a[1]).toArray(), 0.002 + 0.002 * r()); } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(seg), 3)); const s = new SphereGeometry(1, 8, 6), d = new InstancedBufferGeometry(); d.index = s.index; d.setAttribute("position", s.attributes.position); d.setAttribute("iAt", new InstancedBufferAttribute(new Float32Array(dew), 4)); d.instanceCount = dew.length / 4; return { threads: g, dew: d, middle: at(c[0], c[1]), way };
}
function spider(fine: number) { const g = new Grower(5, fine), c: V3 = [0.11, 0.06, 0.025], leg: V3 = [0.05, 0.03, 0.015]; g.ball(v3(0, -0.012, 0.012), 0.0125, c, WOOD, 1.25); g.ball(v3(0, 0.007, 0.01), 0.0075, leg, WOOD); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = 0.45 + k * 0.66; g.stem([v3(0, 0.006, 0.01), v3(s * Math.sin(a) * 0.026, 0.006 + Math.cos(a) * 0.026, 0.024), v3(s * Math.sin(a) * 0.05, 0.004 + Math.cos(a) * 0.054, 0.001)], 0.0014, 0.0008, leg, leg, 5, 0, WOOD); } return g.done(); }
const SILK = /* glsl */ `in vec3 vP; void main(){ V = normalize(uEye-vP); vec4 r,g,b; probes(vP, r,g,b); vec3 c = vec3(r.x,g.x,b.x)*.9; float s = sunlight(vP, vec3(0.,1.,0.)); c += uSunColour*s*tinted(vP)*.35; float d = distance(uEye,vP)*uLens; float a = .42*smoothstep(8.,2.5,d); o = vec4(c*a, a); }`;
const DEW = /* glsl */ `in vec3 vP; in vec3 vN; void main(){ V = normalize(uEye-vP); vec3 n = normalize(vN); vec4 r,g,b; probes(vP, r,g,b); vec3 up = vec3(r.x,g.x,b.x), R = refract(-V,n,.75); float nv = max(dot(n,V),0.); vec3 c = up*(.35+1.5*smoothstep(-.1,-.9,R.y)); gDiffuse = gSpec = vec3(0.); gA = .09; gF0 = vec3(.03); float s = sunlight(vP, uSun); if(s > 0.) lit(n, uSun, uSunColour*s*tinted(vP)); lamps(vP,n); c += up*2.2*pow(1.-nv,4.)+min(gSpec,vec3(12.))+gDiffuse*.05; float d = distance(uEye,vP)*uLens; float a = .16+.5*pow(1.-nv,3.); o = vec4(min(up*(.25+1.1*smoothstep(-.2,-.95,R.y))*.5+up*1.6*pow(1.-nv,4.)+min(gSpec,vec3(14.)),vec3(14.)), a)*smoothstep(8.,4.,d); }`;

// ---- Butterflies on the wing ----

export const FLOCK = 8;
/** Where each has its home: over the beds, by the pool, by the climbers. */
const HOMES: [number, number, number][] = [[22.95, 1.5, 6.2], [20.4, 1.35, 3.1], [17.6, 1.15, 5.6], [22.9, 1.7, -6.6], [19.7, 1.5, -1.4], [23.75, 1.35, 3.3], [21.2, 2.1, 8.4], [21.6, 1.9, -9.0]];
export function flight(k: number, t: number): V3 { const [x, y, z] = HOMES[k], s = k * 1.7, e = t * 0.36; return [x + 0.62 * Math.sin(e * 1.1 + s) + 0.3 * Math.sin(e * 2.7 + s * 3), y + 0.26 * Math.sin(e * 1.7 + s * 2) + 0.12 * Math.sin(e * 4.3 + s) + 0.02 * Math.sin(t * 9 + s), z + 0.7 * Math.cos(e * 0.9 + s * 1.3) + 0.26 * Math.sin(e * 3.1 + s)]; }
const FLY_VERTEX = /* glsl */ `
in vec4 iAt, iFly; out vec3 vP; out vec3 vN; out vec2 vU; flat out int vPage;
void main(){ float s = sign(position.x), glide = smoothstep(.55,.8,sin(uTime*.7+iFly.y)), a = mix(.35+.95*sin(iFly.x), .28+.05*sin(uTime*2.), glide); vec3 q = vec3(abs(position.x)*cos(a)*s, abs(position.x)*sin(a), position.y), n = vec3(-sin(a)*s, cos(a), 0.); float c = cos(iAt.w), d = sin(iAt.w), p = iFly.z;
  mat3 pitch = mat3(1.,0.,0., 0.,cos(p),-sin(p), 0.,sin(p),cos(p)), turn = mat3(c,0.,-d, 0.,1.,0., d,0.,c); mat3 m = turn*pitch; vP = m*q*.036+iAt.xyz; vN = m*n; vU = position.xy; vPage = int(iFly.w+.5); gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FLY = /* glsl */ `
in vec3 vP; in vec3 vN; in vec2 vU; flat in int vPage;
void main(){ V = normalize(uEye-vP); float w = clamp(length(fwidth(vU))*.6,.002,.2), cover = 0., lift = 0.; vec3 c = vec3(.4); butterfly(vU, vPage, w, c, cover, lift); if(cover < .5) discard; vec3 n = normalize(vN); float back = dot(n,V) < 0. ? 1. : 0.; if(back > .5){ n = -n; c = mix(c, vec3(dot(c,vec3(.33)))*vec3(1.05,.95,.8), .35); }
  vec3 l = leafLit(vP, n, c, c*.45, 1., .3); o = vec4(min(l,vec3(14.)),1.); }`;

// ---- All of it ----

export class Pond {
  private room = new WebGLCubeRenderTarget(512, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }); private at: Vector3; private hidden: Mesh[] = []; private stands: Stand[] = []; private fish: InstancedBufferGeometry; private flock: InstancedBufferGeometry; private small: { visible: boolean }[] = []; private middle: Vector3; private marks = { value: Array.from({ length: SHOAL.length }, () => new Vector4()) };
  /** How many pages there are to choose a butterfly from. */ pages = 0;
  constructor(taps: number, casters: { near: Scene }, dark: () => ShaderMaterial) {
    const head = GROWN_HEAD(Math.min(taps, 8)), needs = "uniform sampler2D uTex;"; this.at = across(-2.2, 0.75, 0);
    const material = (name: string, vertexShader: string, body: string, more: Record<string, { value: unknown }> = {}, o: object = {}) => new ShaderMaterial({ name, glslVersion: GLSL3, vertexShader: `precision highp float; precision highp int; uniform float uTime; uniform vec3 uEye; ${vertexShader}`, fragmentShader: `${head} ${body}`, uniforms: { ...U, uTex: { value: tex.stone }, ...more }, ...o }), clear = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
    // Leaves and flowers: one stand of a single thing.
    const one = (g: BufferGeometry[], at: number[], reach: [number, number], end: number, shadow = false) => { const wind = { value: 0.16 }, vertexShader = `in vec3 colour; out vec3 vC;${PLANT_VERTEX("vC = colour;")}`, m = (s: { value: number[] }) => new ShaderMaterial({ name: "lilies", glslVersion: GLSL3, side: DoubleSide, vertexShader, fragmentShader: `${head} ${GROWN}`, uniforms: { ...U, uSpan: s, uWind: wind, uTex: { value: tex.oak } } }), [a, b] = reach, data = new Float32Array(at), s = new Stand(data, [{ from: 0, to: a, parts: [{ geometry: g[0], material: m(span(0, a, 0.03)) }] }, { from: a, to: b, parts: [{ geometry: g[1], material: m(span(a, b, 0.03)) }] }, { from: b, to: end, parts: [{ geometry: g[2], material: m(span(b, end, 0.03)) }] }], WITHIN); this.stands.push(s); if (shadow) new Stand(data, [{ from: 0, to: 1e4, parts: [{ geometry: g[1], material: dark() }] }], 0, casters.near).update(0, 0); return s; };
    this.hidden.push(...one([0, 1, 2].map(lilies), [PLACE.x, 0, PLACE.z, 1, PLACE.cos, PLACE.sin, 0.5, 0.5], [5.5, 11], 90, true).meshes);
    // Water.
    const shape = new Shape(); bean(0.008 - WALL).forEach(([u, v], k) => (k ? shape.lineTo(u, -v) : shape.moveTo(u, -v))); const flat = new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, WATER, 0).applyMatrix4(pond()), water = put(flat, material("pool", "out vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }", WATER_SURFACE, { uRoom: { value: this.room.texture }, uRoomAt: { value: this.at }, uKoi: this.marks, uClear: { value: 1 } }, clear), scene, WITHIN); water.renderOrder = 1; this.hidden.push(water); this.all.push(water);
    // Koi.
    this.fish = koi(); for (const [k, n] of [["iAt", 4], ["iSwim", 4]] as const) this.fish.setAttribute(k, new InstancedBufferAttribute(new Float32Array(SHOAL.length * n), n).setUsage(DynamicDrawUsage)); this.fish.instanceCount = SHOAL.length; { const m = put(this.fish, material("koi", KOI_VERTEX, KOI, {}, { side: DoubleSide }), scene, WITHIN); this.hidden.push(m); this.all.push(m); }
    // The web, its dew and its maker.
    { const { threads, dew, middle, way } = web(), l = new LineSegments(threads, material("silk", "out vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }", SILK, {}, clear)); l.frustumCulled = false; l.layers.set(WITHIN); l.renderOrder = 4; l.matrixAutoUpdate = false; scene.add(l); const d = put(dew, material("dew", "in vec4 iAt; out vec3 vP; out vec3 vN; void main(){ vN = position; vP = position*iAt.w*vec3(1.,1.12,1.)+iAt.xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }", DEW, {}, { ...clear, side: FrontSide }), scene, WITHIN); d.renderOrder = 5; this.small.push(l, d); this.middle = middle; one([0, 1, 2].map(spider), [middle.x, middle.y, middle.z, 1, way.x, -way.z, 0.5, 0.5], [2, 4], 8); }
    // Butterflies.
    this.flock = new InstancedBufferGeometry(); this.flock.setAttribute("position", new BufferAttribute(new Float32Array([-1.12, -0.85, 0, 0, -0.85, 0, 0, 0.95, 0, -1.12, 0.95, 0, 1e-5, -0.85, 0, 1.12, -0.85, 0, 1.12, 0.95, 0, 1e-5, 0.95, 0]), 3)); this.flock.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); for (const k of ["iAt", "iFly"]) this.flock.setAttribute(k, new InstancedBufferAttribute(new Float32Array(FLOCK * 4), 4).setUsage(DynamicDrawUsage)); this.flock.instanceCount = FLOCK; this.all.push(put(this.flock, material("butterflies", FLY_VERTEX, `${WINTER_NEEDS.butterflies} ${FLY}`, winterNeeds("butterflies"), { side: DoubleSide }), scene, WITHIN)); void needs;
  }
  /** How far each koi's tail is in its beat. Every beat is counted on from the last: reckoned from the time alone, each small change of pace would make it shiver, and more so the longer the library is open. */ private beats = SHOAL.map((_, k) => k * 2); private last = 0;
  private shown = true; private all: Mesh[] = [];
  /** Whether anyone could see it from where the visitor is. */
  show(on: boolean) { if (on === this.shown) return; this.shown = on; for (const m of this.all) m.visible = on; for (const s of this.stands) { if (!on) for (const m of s.meshes) m.visible = false; else s.again(); } if (!on) for (const s of this.small) s.visible = false; }
  /** Where everything is now. Time stands still for whoever asked for that. */
  update(x: number, y: number, z: number) {
    for (const s of this.stands) s.update(x, z, 0.4); const near = this.middle.distanceToSquared(new Vector3(x, y, z)) * (U.uLens.value as number) ** 2 < 66; for (const s of this.small) s.visible = near;
    const t = U.uTime.value as number, passed = Math.max(0, Math.min(0.1, t - this.last)), a = this.fish.attributes.iAt as InstancedBufferAttribute, b = this.fish.attributes.iSwim as InstancedBufferAttribute, e = 0.2;
    this.last = t; SHOAL.forEach((f, k) => { const p = swim(k, t), q = swim(k, t + e), o = swim(k, t - e), way = Math.atan2(q[1] - p[1], q[0] - p[0]), was = Math.atan2(p[1] - o[1], p[0] - o[0]), fast = Math.hypot(q[0] - p[0], q[1] - p[1]) / e; let bend = way - was; bend -= TAU * Math.round(bend / TAU); const w = across(p[0], f.y + 0.02 * Math.sin(t * 0.23 + k), p[1]), h = across(p[0] + Math.cos(way), f.y, p[1] + Math.sin(way)); a.setXYZW(k, w.x, w.y, w.z, Math.atan2(h.z - w.z, h.x - w.x)); b.setXYZW(k, f.long, this.beats[k] += passed * (2.2 + fast * 9), Math.max(-0.5, Math.min(0.5, -bend * 0.8)), 0.45 + Math.min(1, fast * 3)); this.marks.value[k].set(w.x, w.z, Math.max(0, (f.y - 0.18) / 0.15), 0); }); a.needsUpdate = b.needsUpdate = true;
    const c = this.flock.attributes.iAt as InstancedBufferAttribute, d = this.flock.attributes.iFly as InstancedBufferAttribute, n = Math.max(1, this.pages); for (let k = 0; k < FLOCK; k++) { const p = flight(k, t), q = flight(k, t + 0.12); c.setXYZW(k, ...p, Math.atan2(-(q[0] - p[0]), -(q[2] - p[2]))); d.setXYZW(k, t * 21 + k * 1.9, k * 2.3, 0.25, (k * 577 + 31) % n); } c.needsUpdate = d.needsUpdate = true; this.flock.instanceCount = this.pages ? FLOCK : 0;
  }
  /** That picture, and where it was taken. */ get around() { return { texture: this.room.texture, at: this.at }; }
  /** Take the picture of the room that lies on the water. Whoever calls has put everything else in its place. */
  mirror(gl: WebGLRenderer, layers: number[]) { const was = (U.uEye.value as Vector3).clone(), eye = new CubeCamera(0.12, 400, this.room); eye.position.copy(this.at); eye.traverse((o) => { o.layers.disableAll(); for (const l of layers) o.layers.enable(l); }); for (const m of this.hidden) m.visible = false; (U.uEye.value as Vector3).copy(this.at); eye.update(gl, scene); for (const m of this.hidden) m.visible = true; (U.uEye.value as Vector3).copy(was); }
}
void spot;
