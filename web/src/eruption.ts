// The eruption, for the film: see `eruption` in filmplan.ts. The library itself has none. In the year 79 a cloud of hot ash from Vesuvius
// broke into the villa at Herculaneum that the north wing is made after. The heat charred its scrolls, and so kept them. Here the
// cloud breaks into the building site, and when it has cleared, the villa stands there.
//
// The smoke is worked out as it moves, on a grid that fills the wing: how fast the air goes, and how much ash is in it. It follows from the
// clock alone, so that a take of the building site and one of the villa have the same smoke at the same moment and can be joined in it.

import {
  BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Data3DTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera,
  PlaneGeometry, RedFormat, RepeatWrapping, RGBAFormat, ShaderMaterial, UnsignedByteType, Vector2, Vector3, Vector4, WebGL3DRenderTarget, WebGLRenderTarget, type Camera, type IUniform, type Texture, type WebGLRenderer,
} from "three";
import { QUAD } from "./shaders.ts";
import { put, scene, U, WITHIN } from "./stage.ts";

const D = Math.PI / 180;
/** The wing as the smoke sees it: how far it reaches to either side of north, from which wall to which, and up to the boards. */
const HALF = 40.75 * D, IN = 13.4, OUT = 25.35, HIGH = 5.62, BAY = { r: 25.4, R: 3.2 };
/** Cells along the wing, across it and up, and how the layers lie side by side in one flat picture. */
const N = [288, 124, 56] as const, COLS = 8, WIDE = N[0] * COLS, TALL = N[1] * (N[2] / COLS), CELL = 0.097, STEP = 1 / 60, COARSE = [72, 31, 14] as const;
/** The windows, from the far one to the near: degrees from north, half the width, sill, and where the arch begins. The bay counts as one. And when each bursts. */
const HOLES = [[34, 1.15, 1.1, 3.55], [24, 1.15, 1.1, 3.55], [14, 1.15, 1.1, 3.55], [0, 2.75, 0.75, 3.2], [-14, 1.15, 1.1, 3.55], [-24, 1.15, 1.1, 3.55], [-34, 1.15, 1.1, 3.55]] as const;
export const bursts = (deg: number) => 3.7 + (34 - deg) * 0.0165;

const smooth = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Lightning in the cloud, as the Younger Pliny saw it: when, how bright, and behind which window. */
const BOLTS = [[3.62, 1, 1], [4.62, 0.8, 5], [5.7, 1.1, 3], [6.75, 0.9, 5], [7.7, 0.8, 4], [8.75, 0.7, 2]] as const;
const bolt = (t: number) => (t < 0 ? 0 : Math.exp(-t * 30) + 0.8 * (t > 0.1 ? Math.exp(-(t - 0.1) * 20) : 0) + 0.3 * (t > 0.24 ? Math.exp(-(t - 0.24) * 14) : 0));
/** What the hour does: how much of the day is left, how dark the cloud stands behind the windows, how it glows, how much of what moves in the air there is. */
export function mood(c: number, villa: boolean) {
  return {
    day: villa ? 0.06 * smooth(9, 11, c) + 0.3 * smooth(10.5, 14.5, c) + 0.64 * smooth(13.5, 19.5, c) : 1 - 0.52 * smooth(1.5, 3.7, c) - 0.4 * smooth(4.7, 6.8, c) - 0.08 * smooth(6.6, 7.8, c),
    /** Whether the lamps burn: the smoke puts them out, and in the villa they are the first thing one sees. */ lamps: villa ? smooth(8.9, 11.2, c) : 1 - smooth(7, 8, c),
    cloud: villa ? 1 - smooth(13, 19, c) : smooth(1.7, 3.5, c),
    glow: smooth(3, 4.4, c) * (1 - 0.35 * smooth(5, 6.5, c)) * (1 - smooth(7, 9.6, c)),
    /** What light the smoke itself has from everywhere. */ about: 0.26 * (1 - smooth(4.8, 7.4, c)) + 0.02 + 0.31 * smooth(9.6, 13.5, c),
    ash: smooth(4.8, 7, c), gone: smooth(12.8, 22.4, c), flakes: smooth(9, 11.5, c) * (1 - smooth(17.5, 22.5, c)), embers: smooth(4.6, 7, c) * (1 - smooth(9.5, 12, c)),
    pale: smooth(9, 12.5, c),
  };
}
/** How the ground shakes the eye: to the side, up, forward, in metres, and two small turns, in radians. */
export function tremor(c: number) {
  const a = 0.0035 * smooth(0.9, 3.4, c) * (1 - smooth(6, 10.5, c)) + HOLES.reduce((s, [d]) => { const t = c - bursts(d); return s + (t > 0 ? 0.012 * (0.35 + 0.65 * smooth(40, -30, d)) * Math.exp(-t * 3.2) : 0); }, 0);
  const w = (f: number, k: number) => Math.sin(c * f * 6.283 + k) * 0.6 + Math.sin(c * f * 9.71 + k * 2.3) * 0.4; return [a * w(6.1, 0), a * w(7.7, 1), a * 0.5 * w(5.3, 2), a * 0.55 * w(6.7, 3), a * 0.55 * w(7.1, 4)];
}

// ---- The smoke ----

const FLAT = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
const ivec3 N = ivec3(${N.join(",")}); const int COLS = ${COLS}; const vec2 SHEET = vec2(${WIDE}., ${TALL}.); const float DT = ${STEP.toFixed(6)}, H = ${CELL};
ivec2 at(ivec3 c){ c = clamp(c, ivec3(0), N-1); return ivec2((c.z%COLS)*N.x+c.x, (c.z/COLS)*N.y+c.y); }
ivec3 cell(){ ivec2 p = ivec2(gl_FragCoord.xy); return ivec3(p.x%N.x, p.y%N.y, (p.y/N.y)*COLS+p.x/N.x); }
vec4 tri(sampler2D t, vec3 c){ c = clamp(c, vec3(.5), vec3(N)-.5); float z = c.z-.5; int k = int(floor(z)); float f = z-float(k); int l = min(k+1,N.z-1);
  return mix(textureLod(t, (vec2((k%COLS)*N.x,(k/COLS)*N.y)+c.xy)/SHEET, 0.), textureLod(t, (vec2((l%COLS)*N.x,(l/COLS)*N.y)+c.xy)/SHEET, 0.), f); }`;
/** The openings: how much a cell at the outer wall belongs to one that has burst, and how fast the cloud comes in there. */
const OPEN = /* glsl */ `uniform vec4 uHole[7]; uniform float uRush[7]; uniform sampler3D uN; uniform float uC;
vec2 open_(ivec3 c){ if(c.y < N.y-3) return vec2(0.); float g = ((float(c.x)+.5)/float(N.x)-.5)*${(2 * HALF).toFixed(5)}, y = (float(c.z)+.5)*H*${(HIGH / (N[2] * CELL)).toFixed(4)}; vec2 o = vec2(0.);
  for(int k=0;k<7;k++){ vec4 q = uHole[k]; float x = (g-q.x)*${OUT.toFixed(2)}, top = q.w+sqrt(max(q.y*q.y-x*x,0.)); if(abs(x) < q.y && y > q.z && y < min(top,5.2) && uRush[k] > 0.) o = vec2(1., uRush[k]); } return o; }`;
const HEAD = "in vec2 uvs; out vec4 o;";
const PASSES: Record<string, string> = {
  curl: `uniform sampler2D uV; ${HEAD} vec3 v(ivec3 c){ return texelFetch(uV, at(c), 0).xyz; }
void main(){ ivec3 c = cell(); ivec3 X = ivec3(1,0,0), Y = ivec3(0,1,0), Z = ivec3(0,0,1); vec3 dx = v(c+X)-v(c-X), dy = v(c+Y)-v(c-Y), dz = v(c+Z)-v(c-Z); vec3 w = vec3(dy.z-dz.y, dz.x-dx.z, dx.y-dy.x)/(2.*H); o = vec4(w, length(w)); }`,
  // Carry the speed along with itself, keep its whirls alive, let hot ash rise a little and cold ash sink, and let the cloud in.
  go: `uniform sampler2D uV, uW, uD; uniform float uCalm, uSink; ${OPEN} ${HEAD} float w(ivec3 c){ return texelFetch(uW, at(c), 0).w; }
void main(){ ivec3 c = cell(); vec3 p = vec3(c)+.5, v = texelFetch(uV, ivec2(gl_FragCoord.xy), 0).xyz; v = tri(uV, p-v*DT/H).xyz; ivec3 X = ivec3(1,0,0), Y = ivec3(0,1,0), Z = ivec3(0,0,1);
  vec3 g = vec3(w(c+X)-w(c-X), w(c+Y)-w(c-Y), w(c+Z)-w(c-Z)); g /= max(length(g), 1e-4); v += DT*H*3.4*cross(g, texelFetch(uW, ivec2(gl_FragCoord.xy), 0).xyz);
  vec4 d = texelFetch(uD, ivec2(gl_FragCoord.xy), 0); v.z += DT*(3.2*d.g-uSink*d.r-7.*d.b);
  // Eddies too small and too many to follow from their beginnings.
  vec3 q = p*H; vec3 e = textureLod(uN, q*.21+vec3(uC*.13,0.,uC*.05), 1.).rba-.5; v += DT*d.r*e*vec3(9.,9.,7.)*(1.-uCalm*.85); v *= exp(-DT*(.05+uCalm*.8));
  vec2 k = open_(c); if(k.x > 0.){ vec3 n = textureLod(uN, vec3(q.x*.33, uC*.55, q.z*.33), 0.).rba-.5, m = textureLod(uN, vec3(q.x*.9+.3, uC*1.7, q.z*.9), 0.).rba-.5; v = vec3((n.x+m.x*.7)*.9, -(.86+n.y*.8+m.y*.5), (n.z+m.z*.7)*.8-.1)*k.y; }
  o = vec4(clamp(v, vec3(-26.), vec3(26.)), 0.); }`,
  div: `uniform sampler2D uV, uD; uniform float uFill; ${HEAD}
void main(){ ivec3 c = cell(); vec3 v = texelFetch(uV, ivec2(gl_FragCoord.xy), 0).xyz; float l = c.x > 0 ? texelFetch(uV, at(c-ivec3(1,0,0)), 0).x : -v.x, r = c.x < N.x-1 ? texelFetch(uV, at(c+ivec3(1,0,0)), 0).x : -v.x, b = c.y > 0 ? texelFetch(uV, at(c-ivec3(0,1,0)), 0).y : -v.y, t = c.y < N.y-1 ? texelFetch(uV, at(c+ivec3(0,1,0)), 0).y : -v.y,
  d = c.z > 0 ? texelFetch(uV, at(c-ivec3(0,0,1)), 0).z : -v.z, u = c.z < N.z-1 ? texelFetch(uV, at(c+ivec3(0,0,1)), 0).z : -v.z; vec2 h = texelFetch(uD, ivec2(gl_FragCoord.xy), 0).rg;
  // What is hot swells, and what is about it must make room.
  o = vec4((r-l+t-b+u-d)*.5+(uFill-2.6*min(h.r,1.)*h.g*h.g)*H, 0., 0., 1.); }`,
  // What air that is pushed together does, first in the large and then in the small.
  large: `uniform sampler2D uA; ${HEAD} const ivec3 M = ivec3(${COARSE.join(",")}); void main(){ ivec2 p = ivec2(gl_FragCoord.xy); ivec3 c = ivec3(p.x%M.x, p.y%M.y, (p.y/M.y)*7+p.x/M.x)*4; float s = 0.; for(int k=0;k<4;k++) for(int j=0;j<4;j++) for(int i=0;i<4;i++) s += texelFetch(uA, at(c+ivec3(i,j,k)), 0).r; o = vec4(s*.25, 0., 0., 1.); }`,
  press: `uniform sampler2D uA, uB; ${HEAD} const ivec3 M = ivec3(${COARSE.join(",")}); float P(ivec3 c){ c = clamp(c, ivec3(0), M-1); return texelFetch(uA, ivec2((c.z%7)*M.x+c.x, (c.z/7)*M.y+c.y), 0).r; }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); ivec3 c = ivec3(p.x%M.x, p.y%M.y, (p.y/M.y)*7+p.x/M.x), X = ivec3(1,0,0), Y = ivec3(0,1,0), Z = ivec3(0,0,1); o = vec4((P(c+X)+P(c-X)+P(c+Y)+P(c-Y)+P(c+Z)+P(c-Z)-texelFetch(uB, p, 0).r)/6., 0., 0., 1.); }`,
  small: `uniform sampler2D uA, uB; ${HEAD} const ivec3 M = ivec3(${COARSE.join(",")}); float P(ivec3 c){ c = clamp(c, ivec3(0), M-1); return texelFetch(uA, ivec2((c.z%7)*M.x+c.x, (c.z/7)*M.y+c.y), 0).r; }
void main(){ vec3 q = (vec3(cell())+.5)/4.-.5; ivec3 i = ivec3(floor(q)); vec3 f = q-vec3(i); float s = 0.; for(int k=0;k<8;k++){ ivec3 d = ivec3(k&1,(k>>1)&1,k>>2); vec3 w = mix(1.-f, f, vec3(d)); s += P(i+d)*w.x*w.y*w.z; } o = vec4(s, 0., 0., 1.); }`,
  jacobi: `uniform sampler2D uA, uB; ${HEAD} float P(ivec3 c){ return texelFetch(uA, at(c), 0).r; }
void main(){ ivec3 c = cell(), X = ivec3(1,0,0), Y = ivec3(0,1,0), Z = ivec3(0,0,1); o = vec4((P(c+X)+P(c-X)+P(c+Y)+P(c-Y)+P(c+Z)+P(c-Z)-texelFetch(uB, ivec2(gl_FragCoord.xy), 0).r)/6., 0., 0., 1.); }`,
  free: `uniform sampler2D uV, uA; ${OPEN} ${HEAD} float P(ivec3 c){ return texelFetch(uA, at(c), 0).r; }
void main(){ ivec3 c = cell(), X = ivec3(1,0,0), Y = ivec3(0,1,0), Z = ivec3(0,0,1); vec3 v = texelFetch(uV, ivec2(gl_FragCoord.xy), 0).xyz; if(open_(c).x < .5){ v -= .5*vec3(P(c+X)-P(c-X), P(c+Y)-P(c-Y), P(c+Z)-P(c-Z));
  if(c.x == 0) v.x = max(v.x,0.); if(c.x == N.x-1) v.x = min(v.x,0.); if(c.y == 0) v.y = max(v.y,0.); if(c.y == N.y-1) v.y = min(v.y,0.); if(c.z == 0) v.z = max(v.z,0.); if(c.z == N.z-1) v.z = min(v.z,0.); } o = vec4(v, 0.); }`,
  // Carry the ash along, there and back again, so that what is lost on the way can be made good.
  carry: `uniform sampler2D uV, uD; uniform float uAway, uSettle; ${HEAD} void main(){ vec3 v = texelFetch(uV, ivec2(gl_FragCoord.xy), 0).xyz; v.z -= uSettle; o = tri(uD, vec3(cell())+.5-uAway*v*DT/H); }`,
  ash: `uniform sampler2D uV, uD, uA, uB; uniform float uThin, uLow, uSettle, uDust, uEvery; ${OPEN} ${HEAD}
void main(){ ivec3 c = cell(); ivec2 i = ivec2(gl_FragCoord.xy); vec3 v = texelFetch(uV, i, 0).xyz; v.z -= uSettle; vec3 q = vec3(c)+.5-v*DT/H; vec4 d = texelFetch(uA, i, 0)+.5*(texelFetch(uD, i, 0)-texelFetch(uB, i, 0)), lo = vec4(1e3), hi = vec4(-1e3); ivec3 b = ivec3(floor(q-.5)); for(int k=0;k<8;k++){ vec4 s = texelFetch(uD, at(b+ivec3(k&1,(k>>1)&1,k>>2)), 0); lo = min(lo,s); hi = max(hi,s); } d = clamp(d, lo, hi);
  float y = (float(c.z)+.5)/float(N.z); d.r *= exp(-DT*uThin*(.25+uLow*y)); d.r = max(d.r, min(d.r+DT*uEvery, 1.)); d.g *= exp(-DT*1.5); d.b *= exp(-DT*.45);
  // At the first tremors dust trickles out between the boards.
  if(uDust > 0. && c.z >= N.z-2){ vec3 p = vec3(c)*H; d.b = max(d.b, uDust*smoothstep(.62,.7,textureLod(uN, vec3(p.x*.07, p.y*.62, uC*.1), 0.).r)*smoothstep(.4,.62,textureLod(uN, vec3(p.x*.8, p.y*.9, uC*.6), 0.).a)); } vec2 k = open_(c); if(k.x > 0.){ vec3 p = vec3(c)*H; float n = textureLod(uN, vec3(p.x*.5, uC*.9, p.z*.5), 0.).g; d.r = max(d.r, .72+.4*n); d.g = max(d.g, smoothstep(.35,.9,n)); } o = clamp(d, 0., 1.3); }`,
};

// ---- What the eye sees ----

/** From a place in the house to one in the grid, from 0 to 1. */
const PLACE = /* glsl */ `const float HALF = ${HALF.toFixed(5)}, RI = ${IN.toFixed(2)}, RO = ${OUT.toFixed(2)}, TOP = ${HIGH.toFixed(2)}; const vec3 SPAN = vec3(${(N[0] * CELL).toFixed(3)}, ${(N[1] * CELL).toFixed(3)}, ${(N[2] * CELL).toFixed(3)});
vec3 inside(vec3 p){ return vec3(atan(p.x,-p.z)/(2.*HALF)+.5, (length(p.xz)-RI)/(RO-RI), p.y/TOP); }
vec3 outside(vec3 s){ float g = (s.x-.5)*2.*HALF, r = RI+s.y*(RO-RI); return vec3(sin(g)*r, s.z*TOP, -cos(g)*r); }`;
/** How light gets through the smoke to a place in it: from above and all round, from the glow behind the windows, from lightning, and from the lamps. */
const LIT = /* glsl */ `precision highp float; precision highp sampler3D; ${HEAD} ${PLACE} uniform sampler3D uD; uniform float uK, uDense, uKindle; uniform vec4 uHole[7]; uniform float uAge[7], uFlash[7]; uniform vec3 uLamp[14]; uniform int uLamps;
float clear_(vec3 p, vec3 q, float n){ float s = 0.; for(float k=0.;k<n;k++) s += textureLod(uD, inside(mix(p,q,(k+.6)/n)), 0.).r; return exp(-s/n*distance(p,q)*uDense); }
void main(){ vec3 p = outside(vec3(uvs, uK)), R = vec3(p.x,0.,p.z)/length(p.xz), T = vec3(-R.z,0.,R.x); float a = 0.;
  a += clear_(p, p+vec3(0.,1.6,0.), 5.)*1.4; a += clear_(p, p+vec3(0.,.7,0.)+T*1.1, 4.); a += clear_(p, p+vec3(0.,.7,0.)-T*1.1, 4.); a += clear_(p, p+vec3(0.,.8,0.)+R*1.1, 4.); a += clear_(p, p+vec3(0.,.8,0.)-R*1.1, 4.); a += clear_(p, p-vec3(0.,.8,0.), 3.)*.5;
  float g = 0., f = 0., l = 0.;
  for(int k=0;k<7;k++){ vec4 q = uHole[k]; vec3 n = vec3(sin(q.x),0.,-cos(q.x)), w = n*(RO+.3)+vec3(0.,min(p.y*.5+1.4,3.6),0.), d = w-p; float l2 = dot(d,d), face = max(dot(normalize(d),n),0.)*q.y*2.6/(l2+2.2); if(uAge[k] > 0. || uFlash[k] > 0.){ float t = clear_(p, w-n*.3, 8.)*face; g += t*min(uAge[k]*5.,1.); f += t*uFlash[k]*(uAge[k] > 0. ? 1. : .3); } }
  for(int k=0;k<uLamps;k++){ vec3 d = uLamp[k]-p; float l2 = dot(d,d); if(l2 < 60.) l += clear_(p, uLamp[k], 4.)*uKindle/(l2+.12); }
  o = vec4(a/5.9, g, f, l); }`;
/** A small blurred copy of the picture, to tell how much light falls about a place. */
const SOFT = `precision highp float; ${HEAD} uniform sampler2D uA; void main(){ vec3 s = vec3(0.); for(int y=0;y<6;y++) for(int x=0;x<6;x++) s += min(textureLod(uA, uvs+(vec2(x,y)-2.5)*vec2(.012,.02), 0.).rgb, vec3(3.)); o = vec4(s/36., 1.); }`;
const VEIL = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; ${HEAD} ${PLACE}
uniform sampler2D uColour, uDepth, uSoft; uniform sampler3D uD, uV, uL, uN; uniform mat4 uInverse; uniform vec2 uSize; uniform vec3 uEye, uWhite_; uniform vec4 uMood, uFall; uniform vec3 uLamp[14]; uniform int uLamps; uniform float uKindle, uMurk, uExposure, uShuffle, uC, uAhead, uDense, uPale, uAbout, uFlashAll, uVilla;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))+uShuffle); }
vec3 world(vec2 uv){ vec4 p = uInverse*vec4(uv*2.-1., textureLod(uDepth,uv,0.).r*2.-1., 1.); return p.xyz/p.w; }
const vec3 FIRE = vec3(1.,.33,.075), BOLT = vec3(.72,.84,1.), LAMP = vec3(1.,.6,.27);
/** How far a ray goes until it leaves a round wall that it is within. */
float leave(vec2 a, vec2 d, float r){ float A = dot(d,d), B = dot(a,d), C = dot(a,a)-r*r, q = B*B-A*C; return q < 0. ? 0. : (-B+sqrt(q))/max(A,1e-6); }
void main(){
  vec4 c0 = textureLod(uColour,uvs,0.); vec3 c = c0.rgb, p = world(uvs), ray = p-uEye; float len = min(length(ray), 900.); ray = normalize(ray); vec3 K = 1./(uWhite_*uExposure*.62); float day = uMood.x, cloud = uMood.y, glow = uMood.z;
  // How far the room reaches along this ray: to the outer wall, or through the arch of the bay to its windows, or up to a rooflight, or to the next wing.
  float far = leave(uEye.xz, ray.xz, RO); vec3 q = uEye+ray*far; if(abs(atan(q.x,-q.z)) < .125 && q.y < 5.4) far = max(far, leave(uEye.xz-vec2(0.,-${BAY.r}), ray.xz, ${BAY.R})); if(ray.y > 0.) far = min(far, (TOP+.05-uEye.y)/ray.y);
  bool next_ = false; for(float s=-1.;s<2.;s+=2.){ vec2 n = vec2(cos(HALF)*s, sin(HALF)); float a = dot(uEye.xz,n), b = dot(ray.xz,n); if(b > 0. && a < 0. && -a/b < far){ far = -a/b; next_ = true; } }
  if(next_){ cloud = smoothstep(4.6,7.,uC)*step(cloud,1.)*uMood.y; glow = 0.; } bool out_ = len > far+.55; float end = min(len, far);
  // The room itself: the day goes, and what light there is comes from the fire, the lightning and the lamps. Then ash lies on everything.
  vec3 s0 = inside(p); vec4 L = textureLod(uL, clamp(vec3(s0.x,s0.y,s0.z), .02, .98), 0.); float bright = max(c.r,max(c.g,c.b)), lamp = 0.; if(bright > 2.) for(int k=0;k<uLamps;k++) lamp = max(lamp, smoothstep(.5,.3,distance(p,uLamp[k])));  lamp *= smoothstep(2.,4.5,bright); vec3 base = c;
  vec3 gain = mix(vec3(1.12,.86,.62), vec3(1.), day)*day; if(!out_) gain += FIRE*L.g*glow*2.3+BOLT*L.b*2.6+LAMP*min(L.a,1.6)*.32*(1.-day); c *= mix(gain, vec3(max(day,uKindle)), lamp);
  if(p.y > 5.5 && !out_) c *= mix(.1,1.,day*day);
  if(uFall.x > 0. && !out_ && lamp < .9){
    vec2 px = 1./uSize; vec3 a = world(uvs+vec2(px.x,0.))-p, b = p-world(uvs-vec2(px.x,0.)), e = world(uvs+vec2(0.,px.y))-p, d = p-world(uvs-vec2(0.,px.y)), n = normalize(cross(dot(a,a)<dot(b,b)?a:b, dot(e,e)<dot(d,d)?e:d));
    vec3 g = p*.42; float t1 = textureLod(uN, g, 0.).r, t2 = textureLod(uN, g*3.7, 0.).g, t3 = textureLod(uN, p*6.1, 0.).r, up = n.y*.5+.5;
    // It goes from the walls first, and from the floor last.
    float hold = smoothstep(-.16,.16, .5+(t1-.5)*.9+(t2-.5)*.35+(up-.5)*.55-(uFall.y*1.9-.42)), lies = uFall.x*hold*mix(.7,1.,smoothstep(.35,.85,up))*mix(.85,1.,t2);
    float lum = dot(base,vec3(.2126,.7152,.0722)), about = dot(textureLod(uSoft,uvs,0.).rgb,vec3(.2126,.7152,.0722)); vec3 dust = vec3(1.,.955,.89)/uWhite_*(.16*lum+.85*min(about,lum*3.+.05)+.012)*(.7+.34*t3+.34*t2)*mix(.75,1.2,up); c = mix(c, dust*gain, lies*(1.-lamp)*.97);
  }
  // Out there, the cloud.
  if(out_ && cloud > 0.){ vec3 g = ray*vec3(1.,1.4,1.)+uEye*.03; g += (textureLod(uN, g*.6+uC*.03, 0.).rba-.5)*.3; float n = textureLod(uN, g*.75+vec3(uC*.13,uC*.07,0.), 0.).g, m = textureLod(uN, g*2.1+vec3(uC*.3,0.,uC*.1), 0.).g; float b = n*.62+m*.38;
    vec3 u = K*(vec3(.085,.068,.054)*(.15+b)*(1.-glow*.4)*mix(1.,.3,smoothstep(3.6,7.,uC))+FIRE*glow*smoothstep(.42,.9,1.-b)*.75+BOLT*(next_ ? 0. : uFlashAll)*(.03+b*b*b)*.5); u = mix(u, K*vec3(.3,.285,.26)*uAbout*(.35+2.1*b*b), uPale); float tau = cloud*cloud*min(len-far,30.)*.75*(.4+b); c = mix(u, c, exp(-tau)); }
  // Through the smoke, from the eye on. Each part of a picture looks at other places along the way.
  float T = 1., j = ign(gl_FragCoord.xy); vec3 S = vec3(0.); const int STEPS = 34; float was = 0.; end = max(end, .02);
  for(int i=0;i<STEPS;i++){
    float k = (float(i)+1.)/float(STEPS), to = end*pow(k,1.75), dt = to-was, t = was+dt*j; was = to; vec3 x = uEye+ray*t, s = inside(x), v = textureLod(uV, s, 0.).xyz; vec3 back = v*uAhead/SPAN; vec4 d = textureLod(uD, s-back, 0.); if(d.b > .004){ float o_ = exp(-d.b*dt*2.2); S += T*(1.-o_)*vec3(.6,.5,.39)*(uMood.x*.36+uAbout*.5+textureLod(uL,s,0.).a*.25); T *= o_; } if(d.a < .02) continue;
    // Small billows, carried along by the smoke for a while and then begun anew, two sets in turn.
    vec3 m = s*SPAN; m += (textureLod(uN, m*.31+vec3(0.,0.,uC*.05), 0.).rba-.5)*.6; float P = .7, f0 = fract(uC/P), f1 = fract(uC/P+.5), w = abs(2.*f0-1.); vec3 a = m-v*(f0-.5)*P*.8, b = m-v*(f1-.5)*P*.8+vec3(3.7,1.9,2.3); float n = mix(textureLod(uN,a*.55,0.).g, textureLod(uN,b*.55,0.).g, w), fine = t < 15. ? mix(textureLod(uN,a*1.7,0.).g, textureLod(uN,b*1.7,0.).g, w) : .5; n = n*.6+fine*.4; if(t < 3.5) n = mix(n, textureLod(uN,a*4.9,0.).g, .2*(1.-t/3.5));
    float e = .04+(1.-n)*.8, x_ = smoothstep(e, e+mix(.16,.5,uPale), d.a); if(x_ <= 0.) continue; float sigma = x_*uDense*mix(1., smoothstep(.4,mix(2.6,3.4,uMurk),t), mix(.88,.97,uMurk));
    // The light comes from the windows and from above: a billow is bright on that side, and dark in its folds.
    float n2 = t < 9. ? mix(textureLod(uN,(a+vec3(0.,.09,.11))*.55,0.).g, textureLod(uN,(b+vec3(0.,.09,.11))*.55,0.).g, w)*.6+textureLod(uN,(a+vec3(0.,.035,.045))*1.7,0.).g*.4 : n;
    float beyond = textureLod(uD, s-back+vec3(0.,.034,.05), 0.).a, side = clamp(.42+(d.a-beyond)*1.1+(n-n2)*2.6+(n-.55)*1.1, .05, 1.6); vec4 l = textureLod(uL, s, 0.);
    vec3 body = mix(vec3(.27,.235,.205), vec3(.62,.59,.55), uPale); vec3 r = body*(uAbout*(.12+l.r)*side*mix(vec3(1.,.86,.72),vec3(1.,.97,.93),uPale)*1.9 + FIRE*l.g*glow*side*2.2 + BOLT*l.b*side*3.4 + LAMP*l.a/(1.+.45*l.a)*mix(.6,.34,uPale)); r += FIRE*vec3(1.,.8,.6)*d.g*d.g*glow*(.03+1.5*(1.-n)*(1.-n))*.85;
    // In the thick of it: embers that glow in the folds, and lightning somewhere behind.
    float far_ = textureLod(uN, x*.11+vec3(uC*.16,uC*.05,0.), 0.).r; r += (FIRE*(.002+1.7*pow(1.-n,3.)*smoothstep(.36,.66,far_)) + vec3(.02,.017,.015)*side + BOLT*uFlashAll*(.02+.5*n*n*smoothstep(.3,.6,far_)))*uMurk;
    float o_ = exp(-sigma*dt); S += T*(1.-o_)*r; T *= o_; if(T < .006){ T = 0.; break; }
  }
  o = vec4(c*T+S*K, T*day); }`;

/** Clouds within clouds, to be repeated in all directions: soft unevenness in red, blue and the fourth, round billows in green. */
function clouds(n = 64) {
  const h = (x: number, y: number, z: number, k: number) => { let a = (x * 374761393 + y * 668265263 + z * 2147483647 + k * 1274126177) | 0; a = Math.imul(a ^ (a >>> 13), 1274126177); a ^= a >>> 16; return (a >>> 0) / 4294967296; }, m = (a: number, p: number) => ((a % p) + p) % p, data = new Uint8Array(n * n * n * 4);
  const value = (x: number, y: number, z: number, p: number, k: number) => { const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), f = [x - i, y - j, z - l].map((t) => t * t * (3 - 2 * t)); let s = 0; for (let c = 0; c < 8; c++) s += h(m(i + (c & 1), p), m(j + ((c >> 1) & 1), p), m(l + (c >> 2), p), k) * (c & 1 ? f[0] : 1 - f[0]) * ((c >> 1) & 1 ? f[1] : 1 - f[1]) * (c >> 2 ? f[2] : 1 - f[2]); return s; };
  const round = (x: number, y: number, z: number, p: number, k: number) => { const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z); let s = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const u = m(i + a, p), v = m(j + b, p), w = m(l + c, p), dx = i + a + h(u, v, w, k) - x, dy = j + b + h(u, v, w, k + 7) - y, dz = l + c + h(u, v, w, k + 13) - z; s = Math.min(s, dx * dx + dy * dy + dz * dz); } return 1 - Math.min(1, Math.sqrt(s)); };
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    const [a, b, c] = [x / n, y / n, z / n], soft = (k: number) => value(a * 4, b * 4, c * 4, 4, k) * 0.55 + value(a * 8, b * 8, c * 8, 8, k + 1) * 0.3 + value(a * 16, b * 16, c * 16, 16, k + 2) * 0.15;
    data[o] = soft(1) * 255; data[o + 1] = Math.min(1, (round(a * 4, b * 4, c * 4, 4, 20) * 0.6 + round(a * 8, b * 8, c * 8, 8, 30) * 0.28 + round(a * 16, b * 16, c * 16, 16, 40) * 0.12) * 1.35) * 255; data[o + 2] = soft(5) * 255; data[o + 3] = soft(9) * 255;
  }
  const t = new Data3DTexture(data, n, n, n); Object.assign(t, { format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, wrapR: RepeatWrapping, needsUpdate: true }); return t;
}

/** Where the wing has lamps, and whether it is the villa already. `panes`: the windows, which are to burst; then the glass must be taken out of the walls. */
export interface Place { villa: boolean; lamps: [number, number, number][]; panes?: Pane[]; glass?(uniforms: Record<string, IUniform>, vertex: string, patch: (fragment: string) => string): ShaderMaterial }
export interface Pane { m: Matrix4; w: number; sill: number; spring: number; x: number; design: number; deg: number }

export class Eruption {
  private gl: WebGLRenderer; private place: Place; private flat = new OrthographicCamera(); private quad = new Mesh(new PlaneGeometry(2, 2)); private now = 0;
  private m: Record<string, ShaderMaterial> = {}; private all: { dispose(): void }[] = []; private meshes: Mesh[] = [];
  private V: WebGLRenderTarget[]; private D: WebGLRenderTarget[]; private P: WebGLRenderTarget[]; private Q: WebGLRenderTarget[]; private W: WebGLRenderTarget; private A: WebGLRenderTarget; private B: WebGLRenderTarget; private R: WebGLRenderTarget; private S: WebGLRenderTarget;
  private D3: WebGL3DRenderTarget; private V3: WebGL3DRenderTarget; private L3: WebGL3DRenderTarget; private seen: WebGLRenderTarget | null = null; private soft: WebGLRenderTarget; private inverse = new Matrix4(); private fresh = false; /** The sun, which the cloud hides. */ private sun = (U.uSunColour.value as Vector3).clone();
  /** What all of it reads. */ private u: Record<string, IUniform>;

  constructor(gl: WebGLRenderer, place: Place) {
    this.gl = gl; this.place = place; this.quad.frustumCulled = false; const keep = <T extends { dispose(): void }>(t: T) => { this.all.push(t); return t; };
    const flat = (w: number, h: number, more = {}) => keep(new WebGLRenderTarget(w, h, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, depthBuffer: false, ...more })), one = { type: FloatType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter }, two = <T>(f: () => T) => [f(), f()];
    this.V = two(() => flat(WIDE, TALL)); this.D = two(() => flat(WIDE, TALL)); this.W = flat(WIDE, TALL); this.A = flat(WIDE, TALL); this.B = flat(WIDE, TALL); this.P = two(() => flat(WIDE, TALL, one)); this.R = flat(WIDE, TALL, one); this.Q = two(() => flat(COARSE[0] * 7, COARSE[1] * 2, one)); this.S = flat(COARSE[0] * 7, COARSE[1] * 2, one);
    const deep = (n: readonly number[]) => keep(new WebGL3DRenderTarget(n[0], n[1], n[2], { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, depthBuffer: false })); this.D3 = deep(N); this.V3 = deep(N); this.L3 = deep([96, 42, 20]); this.soft = flat(96, 54);
    const lamps = Array.from({ length: 14 }, (_, k) => new Vector3(...(place.lamps[k] ?? [0, -99, 0]))), v = (value: unknown): IUniform => ({ value });
    this.u = { uHole: v(HOLES.map(([a, w, s, y]) => new Vector4(a * D, w, s, y))), uRush: v(HOLES.map(() => 0)), uAge: v(HOLES.map(() => 0)), uFlash: v(HOLES.map(() => 0)), uN: v(keep(clouds())), uC: v(0), uAhead: v(0), uDense: v(7), uCalm: v(0), uSink: v(0), uSettle: v(0), uFill: v(0), uThin: v(0), uDust: v(0), uEvery: v(0), uKindle: v(1), uMurk: v(0), uLow: v(0), uAway: v(1), uK: v(0), uLamp: v(lamps), uLamps: v(Math.min(14, place.lamps.length)),
      uMood: v(new Vector4()), uFall: v(new Vector4()), uPale: v(0), uAbout: v(0), uFlashAll: v(0), uVilla: v(place.villa ? 1 : 0), uInverse: v(this.inverse), uSize: v(new Vector2()), uWhite_: v(new Vector3(1, 1, 1)), uFlakes: v(new Vector4()), uGain: v(1), uScene: v(null) };
    const make = (name: string, fragmentShader: string) => { this.m[name] = keep(new ShaderMaterial({ name: `eruption ${name}`, glslVersion: GLSL3, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending, uniforms: { ...U, ...this.u, ...Object.fromEntries(["uV", "uW", "uD", "uA", "uB", "uL", "uColour", "uDepth", "uSoft"].map((k) => [k, { value: null }])) } })); };
    for (const k in PASSES) make(k, FLAT + PASSES[k]); make("layer", `${FLAT} uniform sampler2D uA; uniform float uK; ${HEAD} void main(){ o = texelFetch(uA, at(ivec3(ivec2(gl_FragCoord.xy), int(uK))), 0); }`); make("soften", `${FLAT} uniform sampler2D uA; uniform float uK; ${HEAD} void main(){ ivec3 c = ivec3(ivec2(gl_FragCoord.xy), int(uK)); vec4 d = texelFetch(uA, at(c), 0); float s = 0., w = 0.; for(int k=-1;k<2;k++) for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ float g = exp(-float(i*i+j*j+k*k)*.45); s += min(texelFetch(uA, at(c+ivec3(i,j,k)*3), 0).r,1.)*g; w += g; } o = vec4(d.rgb, s/w); }`); make("nothing", `precision highp float; ${HEAD} void main(){ o = vec4(0.); }`); make("lit", LIT); make("soft", SOFT); make("veil", VEIL);
    for (const t of [...this.V, ...this.D, ...this.P, ...this.Q]) this.run("nothing", t);
    this.meshes.push(this.fall()); if (place.panes) this.meshes.push(this.shards(place.panes));
  }
  dispose() { U.uSunColour.value.copy(this.sun); for (const t of this.all) t.dispose(); this.seen?.dispose(); for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } }

  private run(name: string, to: WebGLRenderTarget | WebGL3DRenderTarget, set: Record<string, unknown> = {}, layer = 0) { const m = this.m[name]; for (const k in set) m.uniforms[k].value = set[k]; this.quad.material = m; this.gl.setRenderTarget(to, layer); this.gl.render(this.quad, this.flat); }
  /** One sixtieth of a second. */
  private step() {
    const c = this.now + STEP, { u, V, D: A, P, Q } = this, late = smooth(8, 10, c); let flow = 0;
    HOLES.forEach(([deg, w, s, y], k) => { const t = c - bursts(deg), on = t > 0 ? (16 * Math.exp(-t / 0.7) + 11 * Math.exp(-t / 3)) * (1 - smooth(7.6, 9.2, c)) : 0; u.uRush.value[k] = on > 0.05 ? on : 0; flow += on * w * 2 * (y - s + w * 0.78) * (k === 3 ? 0.62 : 1); });
    u.uC.value = c; u.uCalm.value = late; u.uSink.value = 0.9 * late; u.uSettle.value = 0.3 * smooth(9, 12, c); u.uFill.value = flow / (N[0] * N[1] * N[2] * CELL ** 3); u.uThin.value = 0.72 * smooth(9, 13.8, c); u.uEvery.value = 1.3 * smooth(6.1, 7.2, c) * (1 - smooth(8.6, 9.4, c)); u.uDust.value = 0.42 * smooth(1.1, 1.5, c) * (1 - smooth(3.4, 4.4, c)); u.uLow.value = 1.5 - 0.9 * smooth(14, 17.5, c);
    this.run("curl", this.W, { uV: V[0].texture }); this.run("go", V[1], { uV: V[0].texture, uW: this.W.texture, uD: A[0].texture }); this.run("div", this.R, { uV: V[1].texture, uD: A[0].texture });
    this.run("large", this.S, { uA: this.R.texture }); for (let k = 0; k < 40; k++) { this.run("press", Q[1], { uA: Q[0].texture, uB: this.S.texture }); Q.reverse(); }
    this.run("small", P[0], { uA: Q[0].texture }); for (let k = 0; k < 18; k++) { this.run("jacobi", P[1], { uA: P[0].texture, uB: this.R.texture }); P.reverse(); }
    this.run("free", V[0], { uV: V[1].texture, uA: P[0].texture });
    this.run("carry", this.A, { uV: V[0].texture, uD: A[0].texture, uAway: 1 }); this.run("carry", this.B, { uV: V[0].texture, uD: this.A.texture, uAway: -1 }); this.run("ash", A[1], { uV: V[0].texture, uD: A[0].texture, uA: this.A.texture, uB: this.B.texture }); A.reverse();
    this.now = c; this.fresh = true;
  }
  /** Go on to a moment, which may be far ahead: then the smoke is worked out unseen. */
  async reach(c: number) { for (let k = 0; this.now + STEP <= c; k++) { this.step(); if (k % 12 === 11) { this.gl.getContext().finish(); await new Promise((f) => setTimeout(f, 0)); } } this.at(c); }
  at(c: number) {
    while (this.now + STEP <= c) this.step(); const { u, place } = this, k = mood(c, place.villa), white = U.uWhite?.value as Vector3 | undefined;
    u.uC.value = c; u.uAhead.value = c - this.now; u.uMood.value.set(k.day, k.cloud, k.glow, 0); u.uFall.value.set(k.ash, k.gone, 0, 0); u.uPale.value = k.pale; u.uAbout.value = k.about; u.uDense.value = 7 - 3.4 * smooth(9.5, 13.5, c); u.uKindle.value = k.lamps; u.uMurk.value = smooth(6, 7.2, c) * (1 - smooth(9.4, 11.2, c)); if (white) u.uWhite_.value.copy(white); u.uFlakes.value.set(k.flakes, k.embers, 0, 0);
    let all = 0; u.uFlash.value.fill(0); for (const [t, much, hole] of BOLTS) { const b = bolt(c - t) * much; all += b; for (const [j, s] of [[hole, 1], [hole - 1, 0.45], [hole + 1, 0.45]]) if (j >= 0 && j < 7) u.uFlash.value[j] += b * s; } u.uFlashAll.value = all; HOLES.forEach(([deg], j) => { u.uAge.value[j] = Math.max(0, c - bursts(deg)); });
    U.uSunColour.value.copy(this.sun).multiplyScalar(place.villa ? smooth(14, 19.5, c) : 1 - smooth(1.3, 3.2, c)); this.meshes[0].visible = k.flakes + k.embers > 0; if (this.meshes[1]) this.meshes[1].visible = c < 9;
  }
  /** Draw the smoke over a picture of the room, and hand on the result. */
  over(colour: Texture, depth: Texture, camera: Camera, w: number, h: number): WebGLRenderTarget | null {
    if (this.now > 24) return null; const { gl, u } = this;
    if (this.seen?.width !== w || this.seen.height !== h) { this.seen?.dispose(); this.seen = new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }); }
    if (this.fresh) { for (let k = 0; k < N[2]; k++) { u.uK.value = k; this.run("soften", this.D3, { uA: this.D[0].texture }, k); this.run("layer", this.V3, { uA: this.V[0].texture }, k); } this.fresh = false; }
    const thick = u.uDense.value; u.uDense.value = thick * 0.34; for (let k = 0; k < 20; k++) { u.uK.value = (k + 0.5) / 20; this.run("lit", this.L3, { uD: this.D3.texture }, k); } u.uDense.value = thick;
    this.run("soft", this.soft, { uA: colour }); this.inverse.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uSize.value.set(w, h);
    this.run("veil", this.seen, { uColour: colour, uDepth: depth, uSoft: this.soft.texture, uD: this.D3.texture, uV: this.V3.texture, uL: this.L3.texture }); gl.setRenderTarget(null); return this.seen;
  }

  /** Flakes of ash that sink through the room, and sparks that fly in with the smoke. They keep within a few metres of the eye. */
  private fall() {
    const many = 5200, g = new InstancedBufferGeometry(), r = random(79), a = new Float32Array(many * 4), b = new Float32Array(many * 4); for (let k = 0; k < many * 4; k++) { a[k] = r(); b[k] = r(); }
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("aA", new InstancedBufferAttribute(a, 4)); g.setAttribute("aB", new InstancedBufferAttribute(b, 4)); g.instanceCount = many;
    const m = new ShaderMaterial({ name: "ashes", glslVersion: GLSL3, side: DoubleSide, uniforms: { ...U, ...this.u }, vertexShader: `in vec4 aA, aB; uniform vec3 uEye; uniform float uC; uniform vec4 uFlakes; out vec3 vC; out vec2 vQ; void main(){
  bool fire = aB.w > .72; float much = fire ? uFlakes.y : uFlakes.x; vec3 box = fire ? vec3(5.4,4.4,5.4) : vec3(11.,5.4,11.); float c = uC-6.; float gust = 7.5*(1.-exp(-max(uC-4.,0.)*.5)); vec3 wind = vec3(.45,0.,.85)*gust*(fire ? 1.5 : 1.);
  vec3 p = aA.xyz*box+wind+vec3(sin(uC*(.5+aB.x)+aB.y*6.3)*.28, -uC*(fire ? -.25-.5*aB.x : .22+.4*aB.x), cos(uC*(.45+aB.z)+aB.x*6.3)*.28); if(fire) p += vec3(sin(uC*(3.+4.*aB.x)+aB.y*9.), cos(uC*(2.6+3.*aB.z)+aA.w*9.), sin(uC*(3.3+3.*aB.y)+aB.x*9.))*.12;
  p = uEye+vec3(mod(p.x-uEye.x,box.x)-box.x*.5, 0., mod(p.z-uEye.z,box.z)-box.z*.5); p.y = mod(aA.y*box.y-uC*(fire ? -.25-.5*aB.x : .22+.4*aB.x), box.y)+.02; if(fire) p.y = uEye.y+mod(p.y-uEye.y,box.y)-box.y*.5; float r = length(p.xz), size = (fire ? .0011+.0024*aA.w*aA.w : .002+.0045*aA.w*aA.w)*smoothstep(0.,.15,much-aB.y*.85); if(r < ${IN + 0.2} || r > ${OUT - 0.1} || p.z > 0. || distance(p,uEye) < .55) size = 0.;
  float s = uC*(1.5+3.*aB.z)+aA.w*6.28; vec3 X = vec3(cos(s),sin(s*.7)*.5,sin(s)), Y = normalize(cross(X, vec3(sin(s*1.3+aB.x*6.),1.,cos(s*.9)))); X = normalize(X); if(fire){ X = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); Y = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); }
  vQ = position.xy; vC = fire ? vec3(1.,.25,.045)*(3.+26.*aB.z*aB.z*aB.z)*(.6+.4*sin(uC*(9.+9.*aB.y)+aB.x*6.3)) : vec3(.62,.6,.57)*(.5+.6*aB.z)*(.015+.5*smoothstep(8.8,12.5,uC)); gl_Position = projectionMatrix*viewMatrix*vec4(p+(X*position.x+Y*position.y*(fire ? 1. : .72))*size, 1.); }`,
      fragmentShader: "precision highp float; in vec3 vC; in vec2 vQ; out vec4 o; uniform float uExposure; void main(){ if(dot(vQ,vQ) > 1.) discard; o = vec4(vC/(uExposure*.62), 1.); }" });
    const mesh = put(g, m, scene, WITHIN); mesh.renderOrder = 5; return mesh;
  }

  /** The windows of the building site, in pieces that lie together as whole panes until each window's moment comes. */
  private shards(panes: Pane[]) {
    const r = random(24), p: number[] = [], c: number[] = [], n: number[] = [], uv: number[] = [], data: number[] = [], s: number[] = [], v = new Vector3(), q = new Vector3(), o = new Vector3();
    for (const w of panes) {
      const h = w.spring + w.w / 2 - w.sill, nx = Math.round(w.w / 0.085), ny = Math.round(h / 0.085), at: [number, number][] = [], group = new Map<number, { seed: number[]; x: number; y: number; k: number }>(); o.set(0, 0, 1).transformDirection(w.m);
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        let x = ((i + (i && i < nx ? (r() - 0.5) * 0.7 : 0)) / nx - 0.5) * w.w, y = w.sill + ((j + (j && j < ny ? (r() - 0.5) * 0.7 : 0)) / ny) * h; const d = Math.hypot(x, y - w.spring); if (y > w.spring && d > w.w / 2) { x *= w.w / 2 / d; y = w.spring + ((y - w.spring) * w.w) / 2 / d; } at.push([x, y]);
      }
      // Some pieces hold together, by twos and by dozens. The seeds of the large ones are strewn over the pane.
      const seeds = Array.from({ length: Math.round(w.w * h * 9) }, () => [(r() - 0.5) * w.w, w.sill + r() * h, 0.07 + 0.16 * r() * r()]), corners: { t: [number, number][]; id: number }[] = []; let own = 1000;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i, k = r() < 0.5 ? [[a, a + 1, a + nx + 2], [a, a + nx + 2, a + nx + 1]] : [[a, a + 1, a + nx + 1], [a + 1, a + nx + 2, a + nx + 1]], pair = own++;
        for (const t of k) { const f = t.map((z) => at[z]); if (Math.abs((f[1][0] - f[0][0]) * (f[2][1] - f[0][1]) - (f[2][0] - f[0][0]) * (f[1][1] - f[0][1])) < 1e-5) continue; const x = (f[0][0] + f[1][0] + f[2][0]) / 3, y = (f[0][1] + f[1][1] + f[2][1]) / 3; let id = r() < 0.5 ? pair : own++, best = 9; seeds.forEach(([a_, b_, R], z) => { const d = Math.hypot(a_ - x, b_ - y) / R; if (d < 1 && d < best) { best = d; id = z; } }); corners.push({ t: f, id }); const e = group.get(id) ?? { seed: [r(), r(), r()], x: 0, y: 0, k: 0 }; e.x += x; e.y += y; e.k++; group.set(id, e); }
      }
      for (const { t, id } of corners) { const e = group.get(id)!; q.set(e.x / e.k + w.x, e.y / e.k, -0.34).applyMatrix4(w.m); for (const [x, y] of t) { v.set(x + w.x, y, -0.34).applyMatrix4(w.m); p.push(v.x, v.y, v.z); c.push(q.x, q.y, q.z, bursts(w.deg) + 0.11 * Math.hypot(e.x / e.k, e.y / e.k - w.sill - h * 0.45) / 1.6); n.push(o.x, o.y, o.z); uv.push(x / w.w + 0.5, (y - w.sill) / h); data.push(w.design, 0.5, w.w, h); s.push(...e.seed, e.x / e.k / w.w); } }
    }
    const g = new BufferGeometry(); for (const [k, a, z] of [["position", p, 3], ["normal", n, 3], ["uv", uv, 2], ["data", data, 4], ["aC", c, 4], ["aS", s, 4]] as [string, number[], number][]) g.setAttribute(k, new BufferAttribute(new Float32Array(a), z));
    const vertex = `in vec4 data, aC, aS; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX; out vec3 vOff; out vec4 vFly; uniform float uC; void main(){ vP = position; vN = normal; vU = uv; vD = data; vX = data.zw; float t = max(uC-aC.w,0.), drag = 1.25;
  vec3 in_ = -normal, side = normalize(cross(vec3(0.,1.,0.), in_)); float fast = mix(4.5,17.,aS.x*aS.x), run = (1.-exp(-drag*t))/drag; vec3 v = in_*fast+side*((aS.w*-2.6+(aS.y-.5)*1.3)*.42*fast)+vec3(0.,(aS.z-.35)*3.6,0.); vec3 c = aC.xyz+v*run-vec3(0.,4.4*t*t,0.);
  float spin = t*(5.+17.*aS.y)*(aS.z > .5 ? 1. : -1.); vec3 ax = normalize(vec3(aS.x-.5,aS.y-.5,aS.z-.5)+1e-3), d = position-aC.xyz; float s = sin(spin), k = cos(spin); d = d*k+cross(ax,d)*s+ax*dot(ax,d)*(1.-k); vN = normal*k+cross(ax,normal)*s+ax*dot(ax,normal)*(1.-k); vec3 p = c+d; if(p.y < .015) p.y = .015+.01*aS.x;
  vOff = p; vFly = vec4(smoothstep(0.,.04,t), aS.xyz); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`;
    const m = this.place.glass!(this.u, vertex, (f) => f.replace("in vec3 vP;", "in vec3 vP; in vec3 vOff; in vec4 vFly; uniform vec4 uMood; uniform float uFlashAll, uExposure;").replace(/o = vec4\(min\(c, vec3\(14\.\)\), 1\.\); \}\s*$/, `
  { vec4 g_ = texture(uStained, vec3(vU, vD.x)); vec3 tint = pow(g_.rgb,vec3(2.2)), e_ = 1./vec3(uExposure*.62); c = c*mix(vec3(1.1,.84,.6),vec3(1.),uMood.x)*uMood.x + e_*tint*g_.a*(vec3(1.,.32,.08)*uMood.z*.34+vec3(.72,.84,1.)*uFlashAll*1.5);
    // In flight a piece catches what light there is, now with its face and now with its edge.
    vec3 n_ = normalize(vN), v_ = normalize(uEye-vOff); float edge = pow(1.-abs(dot(n_,v_)),4.), spark = pow(abs(dot(n_, normalize(v_+vec3(.3,.8,-.5)))), 60.); tint = mix(tint, vec3(dot(tint,vec3(.3,.5,.2))), .3); vec3 f_ = e_*(tint*g_.a*(.045+.17*uMood.z+1.4*uFlashAll)+vec3(.30,.33,.33)*(edge*.7+spark*4.5)*(.3+.7*uMood.x+3.*uFlashAll)+vec3(1.,.42,.13)*(spark*2.6+edge*.12)*uMood.z); c = mix(c, f_, vFly.x); }
  o = vec4(min(c, vec3(14.)), 1.); }`));
    this.all.push(m); return put(g, m, scene, WITHIN);
  }
}
/** Chance that comes out the same each time. */
function random(seed: number) { let s = seed * 7919 + 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
