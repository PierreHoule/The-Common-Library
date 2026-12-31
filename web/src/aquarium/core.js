// A copy of a part of "Borrowed scenery", an earlier project: an aquarium after Takashi Amano. It has been adapted to stand in
// this library. One unit is 10 cm; the tank measures 12 by 5 by 5.
/* Shared foundations: seeded randomness, noise, uniforms, lighting GLSL and material helpers.
   World scale: 1 unit = 10 cm. The tank is 120 x 50 x 50 cm, so 12 x 5 x 5 units. */
import * as THREE from "three";
export const A = {};

A.TANK = { x: 6, z: 2.5, h: 5, surf: 4.64, pool: -0.36 };

/* ---------- randomness and noise ---------- */
A.rng = seed => () => {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const R = A.R = A.rng(20260722);
A.rr = (a, b) => a + (b - a) * R();
A.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
A.mix = (a, b, t) => a + (b - a) * t;
A.smooth = (a, b, x) => { const t = A.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const h3 = (x, y, z) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
};
A.noise = (x, y, z = 0) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), m = A.mix;
  return m(
    m(m(h3(X, Y, Z), h3(X + 1, Y, Z), u), m(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v),
    m(m(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), m(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
};
A.fbm = (x, y, z = 0, o = 4) => {
  let s = 0, a = .5;
  for (let i = 0; i < o; i++) { s += a * A.noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= .5; }
  return s;
};

/* The tank is set up while the visitor walks about: whoever works longer than a few thousandths of a second lets the room go on. */
let since = performance.now();
A.due = () => performance.now() - since > 5;
A.rest = () => new Promise(go => setTimeout(() => { since = performance.now(); go(); }, 9));

/* A tileable noise texture: four independent fractal fields in RGBA. */
A.noiseTexture = async () => {
  const n = 256, d = new Uint8Array(n * n * 4), rnd = A.rng(99);
  for (let c = 0; c < 4; c++) {
    const f = new Float32Array(n * n);
    let amp = 1;
    for (let cells = c === 3 ? 32 : 8; cells <= 128; cells *= 2, amp *= .55) {
      const g = Float32Array.from({ length: cells * cells }, rnd);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (A.due()) await A.rest();
        const fx = x / n * cells, fy = y / n * cells, ix = fx | 0, iy = fy | 0;
        const tx = fx - ix, ty = fy - iy, u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
        const jx = (ix + 1) % cells, jy = (iy + 1) % cells;
        f[y * n + x] += amp * A.mix(A.mix(g[iy * cells + ix], g[iy * cells + jx], u), A.mix(g[jy * cells + ix], g[jy * cells + jx], u), v);
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < f.length; i++) d[i * 4 + c] = 255 * (f[i] - lo) / (hi - lo);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
};

/* ---------- uniforms shared by every material ---------- */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), u = v => ({ value: v });
A.V3 = V3;
A.U = {
  uTime: u(0), uSurf: u(A.TANK.surf), uClip: u(new THREE.Vector2(0, 0)),
  uL: u(V3(.3, 1, .34).normalize()), uSun: u(V3(2, 2, 2)), uSky: u(V3(.4, .5, .5)), uGnd: u(V3(.1, .12, .1)),
  uBMin: u(V3(-A.TANK.x + .06, 0, -A.TANK.z + .06)), uBMax: u(V3(A.TANK.x - .06, A.TANK.surf, A.TANK.z - .06)),
  uAbs: u(V3(.075, .026, .034)), uScat: u(V3(.3, .5, .5)), uDens: u(.05),
  uMist: u(V3(.5, .6, .6)), uMistFar: u(V3(.8, .85, .8)), uNight: u(0), uGain: u(1),
  uNoi: u(null), uCau: u(null), uShS: u(null), uShF: u(null), uShM: u(new THREE.Matrix4()),
  uRip: u(Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)))
};

/* ---------- GLSL shared by vertex and fragment stages ---------- */
A.glslBase = `
uniform float uTime,uSurf,uDens,uNight,uGain; uniform vec2 uClip;
uniform vec3 uL,uSun,uSky,uGnd,uBMin,uBMax,uAbs,uScat,uMist,uMistFar;
uniform sampler2D uNoi,uCau; uniform mat4 uShM; uniform vec4 uRip[8];
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
vec3 current(vec3 p){
  float a=sin(uTime*.62+p.x*.55+p.z*.8)+.5*sin(uTime*1.17+p.x*1.3-p.y*.7);
  return vec3(.28+a*.42,0.,.28*sin(uTime*.47+p.z*1.1+p.x*.4));
}
/* slope of the water surface: crossing wavelets plus expanding rings */
vec2 surfSlope(vec2 p){
  vec2 g=vec2(0.); float t=uTime;
  g+=vec2(.9,.3)*cos(dot(p,vec2(.9,.3))*3.1+t*1.9)*.010;
  g+=vec2(-.5,.8)*cos(dot(p,vec2(-.5,.8))*4.7+t*2.3)*.009;
  g+=vec2(.2,-1.)*cos(dot(p,vec2(.2,-1.))*7.3+t*3.1)*.007;
  g+=vec2(1.,.6)*cos(dot(p,vec2(1.,.6))*11.+t*3.9)*.005;
  for(int i=0;i<8;i++){
    vec4 r=uRip[i]; float age=t-r.z;
    if(age>0.&&age<5.&&r.w>0.){
      vec2 d=p-r.xy; float l=length(d)+1e-3, f=l-age*1.15;
      g+=d/l*r.w*cos(f*13.)*exp(-f*f*9.)*exp(-age*.9)/(1.+l*.7);
    }
  }
  return g;
}`;

A.glslLight = `
uniform highp sampler2DShadow uShS,uShF;
bool inTank(vec3 p){ return p.y<uSurf&&all(greaterThan(p.xz,uBMin.xz-.2))&&all(lessThan(p.xz,uBMax.xz+.2)); }
float shadowAt(vec3 p){
  vec3 c=(uShM*vec4(p,1.)).xyz*.5+.5;
  if(c.x<0.||c.x>1.||c.y<0.||c.y>1.) return 1.;
  c.z-=.0016; float a=0.,f=0.; float px=1./2048.;
  a+=texture(uShS,c+vec3(-1.1,-.4,0.)*px)+texture(uShS,c+vec3(.4,-1.1,0.)*px)+texture(uShS,c+vec3(1.1,.4,0.)*px)+texture(uShS,c+vec3(-.4,1.1,0.)*px);
  px=1./1024.;
  f+=texture(uShF,c+vec3(-1.4,-.5,0.)*px)+texture(uShF,c+vec3(.5,-1.4,0.)*px)+texture(uShF,c+vec3(1.4,.5,0.)*px)+texture(uShF,c+vec3(-.5,1.4,0.)*px);
  return a*.25*(.25+f*.1875);
}
float caustic(vec3 p,float lod){
  float d=uSurf-p.y; vec2 q=(p.xz+uL.xz/uL.y*d)*.21;
  return textureLod(uCau,q,lod+d*.25).r;
}
/* sunlight arriving at p, after shadow, caustics and the water column above it */
vec3 sunAt(vec3 p){
  vec3 s=uSun*shadowAt(p);
  if(inTank(p)){ float d=uSurf-p.y; s*=mix(1.,caustic(p,0.),.8)*exp(-uAbs*d*1.3); }
  return s;
}
vec3 lit(vec3 alb,vec3 N,vec3 p,float ao,float trans){
  float nl=dot(N,uL);
  float d=max(nl,0.)*.78+.22*max(nl*.5+.5,0.)+trans*max(.45-nl*.55,0.);
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5)*ao;
  return alb*(sunAt(p)*d*mix(1.,ao,.35)+amb);
}
/* what the water between the eye and p does to a colour */
vec3 water(vec3 col,vec3 p){
  vec3 ro=cameraPosition, rd=p-ro; float L=length(rd); rd/=L;
  vec3 iv=1./(rd+vec3(1e-5)), a=(uBMin-ro)*iv, b=(uBMax-ro)*iv, lo=min(a,b), hi=max(a,b);
  float t0=max(max(lo.x,lo.y),max(lo.z,0.)), t1=min(min(hi.x,hi.y),min(hi.z,L)), d=max(t1-t0,0.);
  if(d<=0.) return col;
  float my=(ro+rd*(t0+t1)*.5).y/uSurf;
  return col*exp(-uAbs*d)+uScat*(.55+.6*my)*(1.-exp(-uDens*d));
}
void clipCheck(vec3 p){ if(uClip.x!=0.&&uClip.x*(p.y-uClip.y)<0.) discard; }
vec4 tri(vec3 p,vec3 n,float s){
  vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z;
  return texture2D(uNoi,p.zy*s)*w.x+texture2D(uNoi,p.xz*s)*w.y+texture2D(uNoi,p.xy*s)*w.z;
}`;

/* Material factory. `v` edits P (world position) and N; `f` must set `vec3 col` (and may set `alpha`).
   Every material can also produce a matching depth-only twin for the shadow maps. */
A.mat = ({ decl = '', vdecl = '', v = '', f = '', fdecl = '', uniforms = {}, side = THREE.DoubleSide, cut = '', ...o }) => {
  const uni = Object.assign({}, A.U, uniforms);
  const vs = `${A.glslBase}\nvarying vec3 vP,vN;\n${decl}\n${vdecl}\nvoid main(){ vec3 P=position,N=normal;\n${v}\nvP=P;vN=N;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`;
  const m = new THREE.ShaderMaterial({
    uniforms: uni, side, vertexShader: vs,
    fragmentShader: `${A.glslBase}\n${A.glslLight}\nvarying vec3 vP,vN;\n${decl}\n${fdecl}\nvoid main(){ clipCheck(vP); vec3 N=normalize(vN); vec3 E=normalize(cameraPosition-vP); vec3 col=vec3(0.); float alpha=1.;\n${f}\ncol=mix(vec3(dot(col,vec3(.25,.6,.15))),col,.84); gl_FragColor=vec4(min(col*uGain,vec3(14.)),alpha); }`,
    ...o
  });
  m.depthTwin = new THREE.ShaderMaterial({
    uniforms: uni, side, vertexShader: vs,
    fragmentShader: `${A.glslBase}\nvarying vec3 vP,vN;\n${decl}\n${fdecl.includes('sampler2D') ? fdecl : ''}\nvoid main(){ ${cut} gl_FragColor=vec4(1.); }`
  });
  return m;
};

/* ---------- geometry helpers ---------- */
A.geo = (pos, nor, idx, extra = {}) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k][0], extra[k][1]));
  if (idx) g.setIndex(idx);
  if (!nor) g.computeVertexNormals();
  return g;
};
/* items: [{p:[x,y,z], s, q:Quaternion, c:[r,g,b], k}] become per-instance attributes iP, iQ, iC */
A.instances = (geo, items, mat) => {
  const g = new THREE.InstancedBufferGeometry(), n = items.length;
  g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  const P = new Float32Array(n * 4), Q = new Float32Array(n * 4), C = new Float32Array(n * 4);
  for (let i = n - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[items[i], items[j]] = [items[j], items[i]]; }
  items.forEach((it, i) => {
    P.set([it.p[0], it.p[1], it.p[2], it.s], i * 4);
    Q.set([it.q.x, it.q.y, it.q.z, it.q.w], i * 4);
    C.set([it.c[0], it.c[1], it.c[2], it.k === undefined ? R() : it.k], i * 4);
  });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4));
  g.setAttribute('iQ', new THREE.InstancedBufferAttribute(Q, 4));
  g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.userData.full = n;
  return m;
};
const UP = V3(0, 1, 0);
/* rotation taking +Y to `dir`, then a spin about it */
A.quat = (dir, spin = 0) => new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize())
  .multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
/* sRGB hex to linear triple */
A.lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
A.vary = (c, a) => { const k = 1 + A.rr(-a, a), t = A.rr(-a, a) * .35; return [c[0] * k * (1 + t), c[1] * k, c[2] * k * (1 - t)]; };
