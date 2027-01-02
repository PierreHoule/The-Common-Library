// The ground of the garden and the park, and the water of the lake. Where the paths, the beds and the shade of the trees lie is
// kept in one picture seen from above, which the ground, the grass and the plants all read.

import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Plane, RGBAFormat, UnsignedByteType, Vector3, Vector4, type Camera } from "three";
import { border, COURT, lakeAt, land, OUT, PATHS, TEMPLE, TREES, WATER } from "./ring.ts";
import { ARMS, whitebed } from "./hillgarden.ts";
import { AIR, SUNLIGHT } from "./outshade.ts";
import { NOISE, SURFACE } from "./shaders.ts";
import { kept } from "./shapes.ts";

/** The picture from above: so many metres to either side of the house. Red: how far to the edge of a path. Green: a bed. Blue: how much falls from trees. Alpha: how much of the sky is open. */
export const PLAN = { half: 180, n: 1024 };
const REACH = 5;                                    // metres from a path at which it no longer counts
const mapped = kept("ground plan", () => {
  const { half, n } = PLAN, d = new Uint8Array(n * n * 4), off = new Float32Array(n * n).fill(REACH), litter = new Float32Array(n * n), shade = new Float32Array(n * n), k = n / (2 * half), at = (v: number) => (v + half) * k - 0.5, metre = (i: number) => (i + 0.5) / k - half;
  const stamp = (x: number, z: number, r: number, each: (i: number, d: number) => void) => { for (let j = Math.max(0, Math.ceil(at(z - r))); j <= Math.min(n - 1, at(z + r)); j++) for (let i = Math.max(0, Math.ceil(at(x - r))); i <= Math.min(n - 1, at(x + r)); i++) { const q = Math.hypot(metre(i) - x, metre(j) - z); if (q < r) each(j * n + i, q); } };
  for (const { w, p } of PATHS) for (let s = 0; s < p.length; s++) { const [x, z] = p[s], [a, b] = p[Math.min(s + 1, p.length - 1)]; for (const t of [0, 0.5]) stamp(x + (a - x) * t, z + (b - z) * t, w / 2 + REACH, (i, q) => { off[i] = Math.min(off[i], q - w / 2); }); }
  stamp(COURT.x, COURT.z, 14, (i) => { const x = metre(i % n), z = metre(Math.floor(i / n)); off[i] = Math.min(off[i], (Math.hypot((x - COURT.x) / COURT.a, (z - COURT.z) / COURT.b) - 1) * COURT.a); });
  for (const t of TREES) { if (Math.max(Math.abs(t.x), Math.abs(t.z)) > half + 8) continue; const r = t.kind === "shrub" ? t.h * 0.75 : t.h * (t.kind === "cedar" ? 0.55 : t.kind === "birch" ? 0.22 : 0.4); stamp(t.x, t.z, r * 1.5, (i, q) => { const f = Math.max(0, 1 - (q / (r * 1.5)) ** 2); litter[i] = Math.min(1, litter[i] + f * f * 0.75); shade[i] = 1 - (1 - shade[i]) * (1 - f * 0.62); }); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, x = metre(i), z = metre(j), r = Math.hypot(x, z), bed = r < 32 ? border(x, z) : whitebed(x, z), wall = r < 60 ? Math.min(1, Math.max(0, (r - OUT) / 16)) : 1; d[o * 4] = Math.max(0, Math.min(255, ((off[o] + 2) / (REACH + 2)) * 255)); d[o * 4 + 1] = bed > -0.5 ? 255 : 0; d[o * 4 + 2] = litter[o] * 255; d[o * 4 + 3] = 255 * (1 - shade[o]) * (0.7 + 0.3 * wall); }
  return { d, off, litter };
});
export function groundPlan() {
  const { half, n } = PLAN, { d, off, litter } = mapped(), k = n / (2 * half), at = (v: number) => (v + half) * k - 0.5;
  const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType); Object.assign(t, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  // The round of gravel under each teleportal, as it is and as lawn: how far to the edge of a path there, with them and without.
  const spots: { o: number; with: number; without: number }[] = []; let lawn = false;
  const turf = () => { for (const q of PATHS.filter((w) => w.name === "portal" && w.p.length === 1)) { const [x, z] = q.p[0], r = 9, by = PATHS.filter((w) => w.name !== "portal").flatMap(({ w, p }) => p.flatMap(([a, b], s) => { const [c, e] = p[Math.min(s + 1, p.length - 1)]; return [[a, b, w / 2], [(a + c) / 2, (b + e) / 2, w / 2]]; })).filter(([a, b, w]) => Math.hypot(a - x, b - z) < r * 1.5 + REACH + w);
    for (let j = Math.ceil(at(z - r)); j <= at(z + r); j++) for (let i = Math.ceil(at(x - r)); i <= at(x + r); i++) { const X = (i + 0.5) / k - half, Z = (j + 0.5) / k - half, o = (j * n + i) * 4, far = by.reduce((m, [a, b, w]) => Math.min(m, Math.hypot(a - X, b - Z) - w), Math.min(REACH, (Math.hypot((X - COURT.x) / COURT.a, (Z - COURT.z) / COURT.b) - 1) * COURT.a)), now = Math.max(0, Math.min(255, Math.floor(((far + 2) / (REACH + 2)) * 255))); if (now > d[o] && !spots.some((s) => s.o === o)) spots.push({ o, with: d[o], without: now }); } } };
  /** Whether there is gravel where the teleportals stand, or lawn as if they had never been. */
  const gravel = (on: boolean) => { if (on !== lawn) return; if (!spots.length) turf(); lawn = !on; for (const s of spots) d[s.o] = on ? s.with : s.without; t.needsUpdate = true; };
  return { texture: t, gravel, off: (x: number, z: number) => { const i = Math.round(at(x)), j = Math.round(at(z)); return i < 0 || j < 0 || i >= n || j >= n ? REACH : off[j * n + i]; }, litter: (x: number, z: number) => { const i = Math.round(at(x)), j = Math.round(at(z)); return i < 0 || j < 0 || i >= n || j >= n ? 0.4 : litter[j * n + i]; } };
}
export const READ_PLAN = /* glsl */ `
uniform sampler2D uPlan; vec4 plan(vec2 p){ vec4 c = texture(uPlan, p/${(2 * PLAN.half).toFixed(1)}+.5); float far = smoothstep(${(PLAN.half - 25).toFixed(1)}, ${PLAN.half.toFixed(1)}, max(abs(p.x),abs(p.y))); c = mix(c, vec4(1.,0.,.45,.8), far); c.x = c.x*${(REACH + 2).toFixed(1)}-2.; return c; }`;

/** The ground, in rings that lie further apart the further they are from the house. */
export const groundMesh = kept("ground", () => {
  const rs: number[] = []; let r = OUT - 1; while (r < 470) { rs.push(r); r += Math.max(0.55, 0.45 + (r - OUT) * 0.021); } const n = 420, p: number[] = [], nn: number[] = [], index: number[] = [], e = 0.4;
  for (const q of rs) for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, x = Math.cos(a) * q, z = Math.sin(a) * q; p.push(x, land(x, z), z); const dx = (land(x + e, z) - land(x - e, z)) / (2 * e), dz = (land(x, z + e) - land(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz); nn.push(-dx / l, 1 / l, -dz / l); }
  for (let j = 0; j < rs.length - 1; j++) for (let k = 0; k < n; k++) { const o = j * (n + 1) + k, u = o + n + 1; index.push(o, o + 1, u, o + 1, u + 1, u); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nn), 3)); g.setIndex(index); return g;
});
/** The lake, with the depth of the water at every corner. */
export const waterMesh = kept("lake", () => {
  const x0 = -134, x1 = -38, z0 = -92, z1 = 66, s = 1.25, nx = Math.round((x1 - x0) / s), nz = Math.round((z1 - z0) / s), p: number[] = [], d: number[] = [], index: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * s, z = z0 + j * s; p.push(x, WATER, z); d.push(WATER - land(x, z)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i, u = o + nx + 1; if (Math.max(d[o], d[o + 1], d[u], d[u + 1]) > -0.05) index.push(o, u, o + 1, o + 1, u, u + 1); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("deep", new BufferAttribute(new Float32Array(d), 1)); g.setIndex(index); return g;
});
void lakeAt; void TEMPLE;

/** Turf and gravel, as repeating pictures of height, tone and roughness. See RECIPES in shaders.ts. */
export const EARTH: Record<string, string> = {
  turf: /* glsl */ `
    float strand(vec2 a, vec2 q, float w){ float t = clamp(dot(q,a)/dot(a,a),0.,1.); return length(q-a*t)/mix(w,w*.25,t); }
    vec3 recipe(vec2 p){ float h = 0., tone = .3, big = fbm(p*5., vec2(5.));
      for(int l=0;l<5;l++){ float n = 34.+float(l)*9.; vec2 q = p*n+float(l)*.37, i = floor(q), f = fract(q);
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), c = mod(i+g,n)+float(l)*131.; vec2 o = hash2(c); float a = hash(c+7.)*6.2832, m = hash(c+19.); vec2 dir = vec2(cos(a),sin(a))*(.65+.5*m); float d = strand(dir, f-g-o, .075+.05*m); if(d < 1.){ float up = (float(l)+1.)*.17*(.6+.4*m)+.12*(1.-d); if(up > h){ h = up; tone = .18+.5*m+.22*(1.-d)*m+.06*float(l); } } } }
      return vec3(h, tone*.85+.35*(big-.4), .82-.12*h); }`,
  gravel: /* glsl */ `vec3 recipe(vec2 p){ float h = 0., tone = .35, big = fbm(p*4., vec2(4.));
      for(int l=0;l<3;l++){ float n = l==0 ? 46. : l==1 ? 78. : 130.; vec2 q = p*n+float(l)*.41, i = floor(q), f = fract(q);
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), c = mod(i+g,n)+float(l)*57.; vec2 o = hash2(c); float m = hash(c+5.), a = m*6.2832, r = .3+.24*hash(c+9.); vec2 v = f-g-o; v = mat2(cos(a),sin(a),-sin(a),cos(a))*v*vec2(1.,1.35); float d = length(v)/r; if(d < 1.){ float up = sqrt(1.-d*d)*(.55+.3*m)*(l==0 ? 1. : l==1 ? .72 : .5); if(up > h){ h = up; tone = .22+.62*hash(c+23.); } } } }
      return vec3(h, tone+.25*(big-.45), .85); }`,
};

const SOILS = /* glsl */ `uniform sampler2D uTurf, uGravel;`;
/** Which grass grows where, and its colour. */
export const MEADOW = /* glsl */ `${ARMS}
/** What grows where: 0 mown lawn, 1 long grass. */
float wild(vec2 p, vec4 k){ float r = length(p), n = noise(p*.055+40.,vec2(4096.))*.7+noise(p*.17+9.,vec2(4096.))*.3; return smoothstep(46.,60.,r+(n-.5)*26.)*smoothstep(1.4,2.6,k.x)*(1.-arms(p).z); }
vec3 GREEN(float t, float wild_, vec2 p){ float dry = noise(p*.021+3.,vec2(4096.))*.6+noise(p*.09,vec2(4096.))*.4; vec3 lawn = ramp(vec3(.022,.046,.012), vec3(.062,.118,.028), vec3(.135,.205,.058), t); vec3 rough_ = ramp(vec3(.028,.037,.011), vec3(.088,.108,.03), vec3(.235,.225,.09), t+.15*(dry-.5)); lawn *= mix(vec3(1.,1.,1.), vec3(1.16,1.04,.8), smoothstep(.45,.75,dry)*.6); return mix(lawn, rough_, wild_); }
`;
export const GROUND_VERTEX = /* glsl */ `out vec3 vP; out vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const groundFragment = (taps: number, light: string) => /* glsl */ `precision highp float; precision highp int;
#define SUN_TAPS ${taps}
in vec3 vP; in vec3 vN; out vec4 o; const vec2 vU = vec2(0.); const vec4 vD = vec4(1.,.5,0.,0.); ${NOISE} ${AIR} ${SUNLIGHT} ${light} ${SURFACE} ${READ_PLAN} ${SOILS} ${MEADOW}
void main(){ V = normalize(uEye-vP); vec3 geo = normalize(vN), n = geo, albedo; vec2 p = vP.xz; vec4 k = plan(p); float far = distance(uEye,vP)*uLens, r = length(p), rough, wild_ = wild(p,k);
  // Turf at two sizes, so that its repeat does not show, and stripes from the mower on the lawns.
  vec4 a = texture(uTurf, p*.62), b = texture(uTurf, mat2(.8,.6,-.6,.8)*p*.23+.3), c = texture(uTurf, p*.037+.1); float near = smoothstep(26.,5.,far), tone = mix(b.z*.55+c.z*.5, a.z, .3+.5*near);
  float stripe = smoothstep(-.35,.35,sin(p.y*1.55+.6*sin(p.x*.05)))*2.-1.; albedo = GREEN(tone+stripe*.035*(1.-wild_)*smoothstep(1.,4.,r-28.), wild_, p); vec2 slope = (a.xy*2.-1.)*near*.8+(b.xy*2.-1.)*.4; rough = .9;
  // Buttercups, daisies and sorrel, too small to be anything but colour from here.
  float bloom = smoothstep(.62,.8,noise(p*.13+70.,vec2(4096.)))*wild_*(1.-k.z), dots = step(.86,noise(p*7.,vec2(4096.))); albedo = mix(albedo, mix(vec3(.5,.36,.03),vec3(.42,.1,.09),step(.5,noise(p*.05+20.,vec2(4096.)))), bloom*dots*.5*smoothstep(8.,24.,far));
  // The flowers of the galaxy on the hill: yellow near its middle, white, and blue further out.
  vec3 arm = arms(p); if(arm.x < 41. && arm.y > 0.){ float t = clamp((arm.x-17.)/22.,0.,1.), pick = noise(p*5.3+30.,vec2(4096.)); vec3 c = mix(vec3(.5,.36,.03), vec3(.46,.45,.4), smoothstep(.1,.35,t+(pick-.5)*.5)); c = mix(c, vec3(.09,.13,.42), smoothstep(.35,.65,t+(pick-.5)*.6)); albedo = mix(albedo, c, smoothstep(.1,.8,arm.y)*smoothstep(1.05,.85,t)*step(.66,noise(p*7.7,vec2(4096.)))*wild_*.62*smoothstep(7.,22.,far)); }
  // Under the trees: last year's leaves, and ivy.
  float leaf = texture(uTurf, p*.4+.7).z, under = smoothstep(.2,.62,k.z+(b.z-.45)*.5); vec3 mould = ramp(vec3(.022,.015,.009),vec3(.066,.043,.023),vec3(.15,.095,.045),leaf); mould = mix(mould, vec3(.02,.042,.012), smoothstep(.45,.62,noise(p*.35,vec2(4096.)))*.7); albedo = mix(albedo, mould, under*.92);
  // The shore.
  float wet = smoothstep(.42,.05,vP.y-(${WATER.toFixed(2)})); albedo = mix(albedo, vec3(.045,.04,.024)*(.6+b.z), wet*.8); rough = mix(rough,.45,wet*.7);
  // Gravel, pressed in the middle and loose at its edges, against a cut edge of turf.
  float edge = k.x+(noise(p*3.1,vec2(4096.))-.5)*.14+(noise(p*11.,vec2(4096.))-.5)*.05, w = max(fwidth(edge),.012), on = smoothstep(w,-w,edge); if(on > 0.){ vec4 g = texture(uGravel, p*.9), g2 = texture(uGravel, p*.27+.4); float t = mix(g2.z*.6+.2,g.z,smoothstep(22.,4.,far)), track = smoothstep(.55,0.,abs(edge+.75)); vec3 stone = ramp(vec3(.17,.14,.1),vec3(.4,.34,.25),vec3(.62,.56,.45),t); stone *= mix(.88,1.06,track)*(1.-.4*smoothstep(-.16,0.,edge)); albedo = mix(albedo, stone, on); slope = mix(slope, (g.xy*2.-1.)*smoothstep(18.,3.,far)*1.1, on); rough = mix(rough,.88,on); }
  float cut = smoothstep(w*2.+.05,0.,abs(edge-.03)); albedo *= 1.-.35*cut*smoothstep(26.,6.,far);
  // Beds.
  float bed = smoothstep(.35,.65,k.y+(b.z-.5)*.2); if(bed > 0.){ vec4 g = texture(uGravel, p*.55); albedo = mix(albedo, ramp(vec3(.014,.01,.007),vec3(.04,.027,.018),vec3(.085,.06,.04),g.z), bed); slope = mix(slope,(g.xy*2.-1.),bed); }
  vec3 T = normalize(vec3(1.,0.,0.)-geo*geo.x), B = cross(geo,T); n = normalize(geo+(T*slope.x+B*slope.y)*.8);
  o = vec4(min(far_(shade(vP, n, geo, albedo, rough, 0., k.w*.95), vP), vec3(14.)), 1.); }`;

export const WATER_VERTEX = /* glsl */ `in float deep; out vec3 vP; out float vDeep; void main(){ vP = position; vDeep = deep; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const waterFragment = (taps: number, light: string) => /* glsl */ `precision highp float; precision highp int;
#define SUN_TAPS ${taps}
in vec3 vP; in float vDeep; out vec4 o; uniform sampler2D uMirror; uniform mat4 uMirrorMatrix; uniform float uMirrorOn; ${NOISE} ${AIR} ${SUNLIGHT} ${light}
vec2 ripple(vec2 p, float t){ float e = .05; vec2 s = vec2(0.); float a = 1.; mat2 m = mat2(.8,.6,-.6,.8); for(int i=0;i<4;i++){ vec2 q = p+vec2(t*.23,t*.11)*(1.+float(i)*.4); float h = noise(q,vec2(4096.)); s += a*(vec2(noise(q+vec2(e,0.),vec2(4096.)),noise(q+vec2(0.,e),vec2(4096.)))-h)/e; p = m*p*2.1; a *= .55; } return s; }
void main(){ if(vDeep < -.02) discard; V = normalize(uEye-vP); float far = distance(uEye,vP)*uLens, calm = .35+.65*smoothstep(.35,.7,noise(vP.xz*.045+uTime*.012,vec2(4096.))); vec2 s = ripple(vP.xz*.75,uTime)*.022*calm*mix(1.,.45,smoothstep(20.,90.,far))*smoothstep(0.,.5,vDeep); vec3 n = normalize(vec3(-s.x,1.,-s.y)); float nv = max(dot(n,V),.02), F = .02+.98*pow(1.-nv,5.);
  vec3 R = reflect(-V,n), back = textureLod(uSky, vec3(R.x,abs(R.y)+.01,R.z), 1.5).rgb; if(uMirrorOn > .5){ vec4 q = uMirrorMatrix*vec4(vP,1.); vec2 u = q.xy/q.w+s*vec2(.9,2.2)*min(1.,6./far+.25); back = mix(back, textureLod(uMirror, clamp(u,.002,.998), 0.).rgb, .97); }
  gDiffuse = gSpec = vec3(0.); gA = .012; gF0 = vec3(.02); if(uSunColour.r > 0.) lit(n, uSun, uSunColour*sunlight(vP, vec3(0.,1.,0.))); lamps(vP,n);
  vec4 r,g,b; probes(vP+vec3(0.,.4,0.), r,g,b); vec3 sky_ = vec3(r.x+2.*r.z,g.x+2.*g.z,b.x+2.*b.z); float d = max(vDeep,0.); vec3 body = mix(vec3(.05,.047,.022), vec3(.008,.019,.013), 1.-exp(-d*1.6))*(sky_+uSunColour*max(uSun.y,0.)*.55);
  float shore = smoothstep(0.,.42,vDeep+(noise(vP.xz*2.+uTime*.1,vec2(4096.))-.5)*.06); vec3 c = body*(1.-F)*mix(.35,1.,shore)+back*F+min(gSpec,vec3(9.)); c = far_(c,vP); float a = clamp(F+shore*.96,0.,1.); o = vec4(min(c,vec3(14.))*a, a); }`;

/** The camera under the water that sees what the lake mirrors. */
export class Mirror {
  camera = new PerspectiveCamera(); matrix = new Matrix4(); private plane = new Vector4(); private q = new Vector4();
  aim(from: PerspectiveCamera) {
    const c = this.camera, p = from.position.clone(), at = new Vector3(0, 0, -1).applyQuaternion(from.quaternion).add(p), flip = (v: Vector3) => v.setY(2 * WATER - v.y), up = new Vector3(0, 1, 0).applyQuaternion(from.quaternion); up.y = -up.y;
    c.position.copy(flip(p)); c.up.copy(up.negate()); c.lookAt(flip(at)); c.updateMatrixWorld(); c.near = from.near; c.far = from.far; c.projectionMatrix.copy(from.projectionMatrix);
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Nothing under the surface is drawn: the near side of the view is bent to lie along the water.
    const w = new Plane(new Vector3(0, 1, 0), -WATER - 0.02).applyMatrix4(c.matrixWorldInverse), e = c.projectionMatrix.elements; this.plane.set(w.normal.x, w.normal.y, w.normal.z, w.constant);
    this.q.set((Math.sign(this.plane.x) + e[8]) / e[0], (Math.sign(this.plane.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); this.plane.multiplyScalar(2 / this.plane.dot(this.q)); e[2] = this.plane.x; e[6] = this.plane.y; e[10] = this.plane.z + 1; e[14] = this.plane.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
}
/** Whether water can be in the picture at all. */
export const lakeInView = (c: Camera) => { const d = new Vector3(0, 0, -1).applyQuaternion(c.quaternion); return c.position.x < 60 && (d.x < 0.75 || c.position.x < -40); };
