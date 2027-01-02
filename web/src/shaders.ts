// One surface shader for the whole room, switched by material, plus the texture recipes.

import { AROUND, burning, colourOf, GRID, LAYERS, rings, SHINES, shines } from "./light.ts";
import { LECTERN, WING } from "./plan.ts";

const RINGS = rings(1).length;
/** Lamps along a route that can shine at once. */
export const WAY = 16;
/** Androids: the librarian first, then those of the wing. */
export const STAFF = 3;
export const v3 = (a: number[]) => `vec3(${a.map((v) => v.toFixed(4)).join(",")})`, v4 = (a: number[]) => `vec4(${a.map((v) => v.toFixed(4)).join(",")})`;
const SHAFT = (() => { const c = Math.cos(LECTERN.angle), s = Math.sin(LECTERN.angle), { x, w, deep } = LECTERN.lift;
  return `if(abs(dot(vP.xz,vec2(${c.toFixed(5)},${s.toFixed(5)}))-${LECTERN.d.toFixed(3)}) < ${(deep / 2 - 0.012).toFixed(4)} && abs(dot(vP.xz,vec2(${(-s).toFixed(5)},${c.toFixed(5)}))-(${x.toFixed(3)})) < ${(w / 2 - 0.012).toFixed(4)}) discard;`; })();

export const NOISE = /* glsl */ `
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// Value noise that repeats every 'per' cells.
float noise(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  vec2 a = mod(i, per), b = mod(i + 1., per);
  return mix(mix(hash(a), hash(vec2(b.x,a.y)), f.x), mix(hash(vec2(a.x,b.y)), hash(b), f.x), f.y); }
float fbm(vec2 p, vec2 per){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*noise(p, per); p *= 2.; per *= 2.; a *= .5; } return s; }
`;

/** Each recipe returns (height, tone, roughness) for a repeating tile. */
export const RECIPES: Record<string, string> = {
  oak: /* glsl */ `vec3 recipe(vec2 p){
    float warp = fbm(p*vec2(3.,5.), vec2(3.,5.));
    float rings = sin((p.y*18. + warp*7.)*6.2832)*.5+.5;
    float fibre = noise(p*vec2(10.,420.), vec2(10.,420.))*.6 + noise(p*vec2(24.,900.), vec2(24.,900.))*.4;
    float pore = smoothstep(.62,.86, noise(p*vec2(64.,820.), vec2(64.,820.))) * (.3+.7*rings);
    float fleck = smoothstep(.72,.8, noise(p*vec2(26.,60.)+warp, vec2(26.,60.))) * .5;
    float tone = .42 + .3*(rings-.5) + .34*(fibre-.5) + .42*(warp-.5) - .3*pore + .12*fleck;
    return vec3(.6 + .12*rings + .1*fibre - .3*pore, tone, .43 + .2*pore + .16*(fibre-.5) - .1*fleck); }`,
  stone: /* glsl */ `vec3 recipe(vec2 p){
    float big = fbm(p*4., vec2(4.)), mid = fbm(p*22., vec2(22.)), fine = noise(p*300., vec2(300.));
    float pit = smoothstep(.78,.9, noise(p*110., vec2(110.)))*smoothstep(.45,.7,mid);
    float vein = 1.-smoothstep(0.,.05, abs(fbm(p*5.+3., vec2(5.))-.48));
    return vec3(.6 + .3*mid + .08*fine - .3*pit, .5 + .5*(big-.48) + .28*(mid-.48) + .07*(fine-.5) - .1*pit - .06*vein, .72 + .16*(mid-.5)+.1*pit); }`,
  leather: /* glsl */ `vec3 recipe(vec2 p){
    float h = 0., w = .62;
    for(int o=0;o<2;o++){ float n = o==0 ? 90. : 190.; vec2 q = p*n, i = floor(q), f = fract(q); float a = 9., b = 9.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), c = g + hash2(mod(i+g, n)) - f; float d = dot(c,c); if(d<a){b=a;a=d;} else if(d<b) b=d; }
      h += w*smoothstep(0.,.35, sqrt(b)-sqrt(a)); w = .3; }
    float big = fbm(p*6., vec2(6.));
    return vec3(h, .5 + .5*(big-.48) + .12*(h-.5), .5 - .14*h + .2*(big-.5)); }`,
  cloth: /* glsl */ `vec3 recipe(vec2 p){
    vec2 q = p*180.; float jitter = noise(p*vec2(60.,60.), vec2(60.))*.5;
    float a = abs(sin(q.x*3.14159)), b = abs(sin(q.y*3.14159)), over = step(.5, fract((floor(q.x)+floor(q.y))*.5));
    float h = mix(a*.9, b*.9, over) + jitter*.3, big = fbm(p*7., vec2(7.));
    return vec3(h, .5 + .5*(big-.48) + .18*(h-.6), .86 + .1*(big-.5)); }`,
};

export const MAKE_TEXTURE = (recipe: string, bump: number, book = RECIPES) => /* glsl */ `
precision highp float; in vec2 uvs; out vec4 o; ${NOISE} ${book[recipe]}
void main(){ vec2 e = vec2(1./1024., 0.); vec3 c = recipe(uvs);
  float dx = recipe(fract(uvs+e.xy)).x - recipe(fract(uvs-e.xy+1.)).x, dy = recipe(fract(uvs+e.yx)).x - recipe(fract(uvs-e.yx+1.)).x;
  vec2 n = clamp(vec2(-dx,-dy)*${bump.toFixed(2)}, -1., 1.); o = vec4(n*.5+.5, c.y, c.z); }`;
export const QUAD = /* glsl */ `out vec2 uvs; void main(){ uvs = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }`;

/**
 * Where two pieces lie in one plane, neither is in front, and the picture flickers between them as one moves. So each is drawn a little
 * nearer than it is, by its own number: at most by this much of its distance, twice that for what is written or laid on something. `node bake/flicker.ts` lists what is still tied. Shadows,
 * which are seen by the sun without perspective, are left alone. `RANK`: the same for a whole material (stage.ts).
 */
const TIE = "1.2e-4";
export const ROOM_VERTEX = /* glsl */ `
#ifndef RANK
#define RANK 0.
#endif
in vec4 data; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX;
void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vN = mat3(modelMatrix)*normal; vU = uv; vD = data; vX = data.zw; gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.);
  gl_Position.z -= ${TIE}*(RANK+.8*fract(data.y*61.7))*projectionMatrix[3][2]*projectionMatrix[2][3]; }`;

/** For what the visitor holds: always before everything else, and measured from the eye. */
export const HAND_VERTEX = /* glsl */ `
in vec4 data; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX;
void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; vN = mat3(modelMatrix)*normal; vU = uv; vD = data; vX = data.zw; gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.); gl_Position.z = mix(-gl_Position.w, gl_Position.z, .02); }`;
/** Lamplight from above on the left, and what comes back from the room. */
const IN_HAND = /* glsl */ `
uniform float uLevel;
vec3 held(vec3 n, vec3 albedo, float rough, float metal, float ao){
  vec3 L = normalize(vec3(-.35,.75,.55)), H = normalize(L+V); float d = max(dot(n,L),0.), s = pow(max(dot(n,H),0.), mix(90.,8.,rough))*(1.-rough*.75);
  vec3 lamp = vec3(1.25,1.05,.78)*1.5, room = mix(vec3(.16,.13,.1), vec3(.42,.38,.32), n.y*.5+.5);
  return (albedo*(1.-metal*.6)*(lamp*d + room) + mix(vec3(.05), albedo, metal)*lamp*s*1.4 + albedo*metal*room)*ao*uLevel; }`;

export const BOOK_VERTEX = /* glsl */ `
in vec3 base; in vec4 iPlace; in vec4 iSize; in vec4 iTint; in vec4 iLook; in vec3 iSlot;
out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX;
flat out vec3 vTint; flat out vec4 vLook; flat out vec4 vSize; flat out vec3 vSlot; flat out vec3 vOut; out vec3 vB;
void main(){
  vec3 q = base*iSize.xyz + position, n = normal;       // position holds fixed offsets, base the part that stretches
  vB = q;
  float s = sin(iSize.w), c = cos(iSize.w);
  mat2 lean = mat2(c, s, -s, c);
  q.xy = lean*q.xy; n.xy = lean*n.xy;
  float cs = cos(iPlace.w), sn = sin(iPlace.w);
  mat3 turn = mat3(vec3(-sn,0.,cs), vec3(0.,1.,0.), vec3(-cs,0.,-sn));
  vOut = vec3(-cs,0.,-sn); vP = turn*q + iPlace.xyz; vN = turn*n; vU = uv; vD = data_; vX = vec2(0.);
  vTint = iTint.rgb; vLook = iLook; vSize = iSize; vSlot = iSlot; vD.y = iTint.a;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.);
}`.replace("in vec3 base;", "in vec3 base; in float part;").replace("data_", "vec4(1., 0., part, 0.)");

/** The lamps of the hall, and after them those of the androids' room and of the machine room. */
const HALL = [...SHINES.slice(...shines("sorting")), ...SHINES.slice(...shines("den")), ...SHINES.slice(...shines("works"))], DEN = [HALL.findIndex((l) => l.part === "den"), HALL.findIndex((l) => l.part === "works"), HALL.length];

const LIGHTING = /* glsl */ `
uniform highp sampler3D uR, uG, uB; uniform highp sampler2DShadow uShadow; uniform mat4 uSunMatrix; uniform vec3 uSun, uSunColour, uZenith, uHorizon;
uniform vec4 uRing[${RINGS}]; uniform vec4 uRingColour[${RINGS}]; uniform int uRingMask[${RINGS}];
uniform samplerCube uEnv, uEnv2; uniform float uLens, uEnvOn, uTime, uPower, uShuffle; uniform vec3 uEye; uniform int uWayCount; uniform vec4 uWay[${WAY}];
uniform vec4 uBeam[${STAFF}], uBeamWay[${STAFF}], uFigure[${STAFF}]; uniform vec4 uTray; uniform float uFigureUp;
// The Sorting Hall and the androids' room lie in the ring, which has probes, lamps and a picture of the sun's shadows of its own: see outshade.ts. What moves about in them is lit here.
uniform highp sampler3D uR2, uG2, uB2; uniform float uDark; uniform highp sampler2DShadow uCloseSun; uniform mat4 uCloseMatrix;
const float SEAM = ${WING.seam.toFixed(3)}; bool denned(vec3 p){ return p.x > 1.5 && p.z > 1.5 && p.y < 3.3 && dot(p.xz,p.xz) > 72. && dot(p.xz,p.xz) < 174.2; } bool engined(vec3 p){ return p.x < -4.6 && p.z > 1.5 && p.y < 5.4 && p.y > -1. && dot(p.xz,p.xz) > 72. && dot(p.xz,p.xz) < 171.9; } /* What belongs to the hall takes its light even where the hoist for goods reaches in between the rooms. */ uniform float uHall; bool south(vec3 p){ return uHall > .5 || (p.z > abs(p.x) && dot(p.xz,p.xz) > SEAM*SEAM) || denned(p) || engined(p); }
const vec4 HLAMP[${HALL.length}] = vec4[](${HALL.map((l) => v4([l.x, l.y, l.z, l.range])).join(",")}); const float HPOWER[${HALL.length}] = float[](${HALL.map((l) => (l.down ? l.power : -l.power).toFixed(3)).join(",")});
const vec3 GMIN = ${v3(GRID.min)}, GSIZE = ${v3(GRID.size)};
const vec2 DISC[12] = vec2[](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.092,.05));
float southSun(vec3 p, vec3 n){ vec4 h = uCloseMatrix*vec4(p+n*.04, 1.); if(any(greaterThan(abs(h.xyz-.5), vec3(.5)))) return 0.; float v = 0.; for(int i=0;i<SUN_TAPS;i++) v += textureGrad(uCloseSun, vec3(h.xy+DISC[i]*.0006, h.z-.0003), vec2(0.), vec2(0.)); return v/float(SUN_TAPS); }
float rotundaSun(vec3 p, vec3 n){
  vec4 s = uSunMatrix*vec4(p + n*.02, 1.); if(any(greaterThan(abs(s.xyz-.5), vec3(.5)))) return 0.;
  vec3 m = mat3(uSunMatrix)*n; vec2 slope = clamp(-m.xy/min(m.z,-1e-5)*.3280, -9., 9.);      // compare each tap with the surface itself, not with a flat plane, but only within 5 cm: more lets light through walls
  float v = 0.; float a = 6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))+uShuffle), c = cos(a), q = sin(a);      // turned at each pixel, so edges blur instead of stepping
  for(int i=0;i<SUN_TAPS;i++) { vec2 d = mat2(c,q,-q,c)*DISC[i]*.00177; v += textureGrad(uShadow, vec3(s.xy + d, s.z + clamp(dot(slope,d), -.0012, .0012) - .0005), vec2(0.), vec2(0.)); } return v/float(SUN_TAPS); }
float sunlight(vec3 p, vec3 n){ float v = 0.; if(south(p)) v = southSun(p,n); else v = rotundaSun(p,n); return v; }
// The librarian moves, and the sun's shadows are drawn only once, so their shadow is worked out from their outline: how
// near a line towards the sun passes to the upright axis of the body, and to the tray.
float outline(float h){ float k = h-uFigureUp;
  if(h < .62) return mix(.2,.06,smoothstep(.06,.52,h)); if(k < 0.) return .034; if(k < .34) return mix(.055,.125,smoothstep(0.,.27,k));
  if(k < .5) return mix(.125,.035,(k-.34)/.16); if(k < .58) return .03; return k < .76 ? .092 : .03; }
float unshaded(vec3 p){
  if(uFigure[0].w < .5) return 1.; vec2 d = uFigure[0].xz-p.xz, s = uSun.xz; float t = dot(d,s)/dot(s,s), lit_ = 1.;
  if(t > .03){ float h = p.y+t*uSun.y-uFigure[0].y, top = uFigureUp+.82; if(h > 0. && h < top){ float r = outline(h), blur = .006+.011*t; lit_ = max(smoothstep(r-blur, r+blur, length(d-s*t)), smoothstep(top-.02, top, h)); } }
  float k = (uTray.y-p.y)/max(uSun.y,.05); if(k > .03){ float blur = .01+.011*k; lit_ *= smoothstep(uTray.w-blur, uTray.w+blur, length(uTray.xz-p.xz-s*k)); }
  return lit_; }
// Less light from all round, close beneath the body.
float beneath(vec3 p){ float o = 1.; for(int k = south(p) ? 1 : 0; k < (south(p) ? ${STAFF} : 1); k++) if(uFigure[k].w > .5){ float h = p.y-uFigure[k].y, q = distance(p.xz,uFigure[k].xz); if(h > -.1 && h < .5) o *= 1.-.78*exp(-q*q*15.)*exp(-max(h,0.)*7.); }
  return o; }
void probes(vec3 p, out vec4 r, out vec4 g, out vec4 b){ vec3 u;
  if(south(p)){ u = vec3((p.xz-(${AROUND.min.toFixed(1)}))/${AROUND.size.toFixed(1)}, clamp((p.y-(${AROUND.within.y.toFixed(2)}))/${AROUND.within.high.toFixed(2)}*${AROUND.within.n}., .5, ${AROUND.within.n - 0.5})/${LAYERS}.); r = texture(uR2,u); g = texture(uG2,u); b = texture(uB2,u); return; }
  u = (p-GMIN)/GSIZE;
  r = texture(uR,u); g = texture(uG,u); b = texture(uB,u); }
vec3 V; float gA; vec3 gF0, gDiffuse, gSpec;
void lit(vec3 n, vec3 l, vec3 e){
  float nl = dot(n,l); if(nl <= 0.) return; vec3 h = normalize(l+V); float nh = max(dot(n,h),0.), nv = max(dot(n,V),.02), vh = max(dot(V,h),0.);
  float a2 = gA*gA, d = nh*nh*(a2-1.)+1., k = gA*.5; float D = a2/(d*d), G = 1./((nl*(1.-k)+k)*(nv*(1.-k)+k));
  gDiffuse += e*nl; gSpec += e*nl*min(D*G*.25, 40.)*(gF0+(1.-gF0)*pow(1.-vh,5.)); }
void inTheHall(vec3 p, vec3 n){ bool d_ = denned(p), e_ = engined(p); int a = e_ ? ${DEN[1]} : d_ ? ${DEN[0]} : 0, b = e_ ? ${DEN[2]} : d_ ? ${DEN[1]} : ${DEN[0]};
  for(int q=a;q<b;q++){ vec3 L = HLAMP[q].xyz-p; float range = HLAMP[q].w, d = length(L); if(d > range) continue; L /= d; float power = HPOWER[q], w = 1.-pow(d/range,4.), cone = power > 0. ? smoothstep(-.05,.5,L.y) : 1.; lit(n, L, (e_ ? ${v3(colourOf("works"))} : ${v3(colourOf("sorting"))}*max(uDark,${burning("sorting", 0).toFixed(3)}))*(abs(power)*w*w*cone/(d*d+.03))); } }
vec3 lamps(vec3 p, vec3 n){
  if(south(p)) inTheHall(p,n); else {
  float around = atan(p.z,p.x), rad = length(p.xz);
  for(int q=0;q<${RINGS};q++){ vec4 g = uRing[q]; float range = abs(g.w); if(abs(p.y-g.y) > range || abs(rad-g.x) > range) continue;
    int count = int(g.z); float st = 6.2831853/g.z, b0 = floor(around/st);
    for(int j=(q==2 ? -1 : 0);j<(q==2 ? 3 : 2);j++){ if(j==1 && count==1) break; int k = int(mod(b0+float(j)+g.z, g.z));      // the desk's lamps are close together, so more than two reach a point
 if(((uRingMask[q]>>k)&1)==0) continue;
      float a = float(k)*st; vec3 L = vec3(cos(a)*g.x, g.y, sin(a)*g.x) - p; float d = length(L); if(d > range) continue; L /= d;
      float w = 1.-pow(d/range,4.), cone = g.w > 0. ? smoothstep(-.05,.5,L.y) : 1.;
      if(q==2 && p.y < 1.05 && L.y > 0.){ float r = length(p.xz+L.xz*(1.05-p.y)/L.y); cone *= 1.-smoothstep(1.56,1.7,r)*smoothstep(2.4,2.24,r); }      // the desk top shades what is beneath it, on either side
      if(q==5 && p.y < .88) cone *= smoothstep(.75,1.3,d*length(L.xz));   // and so does the lectern
      lit(n, L, uRingColour[q].rgb*(w*w*cone/(d*d+.02))); } } }
  for(int k=0;k<uWayCount;k++){ vec3 L = uWay[k].xyz-p; float d = length(L); if(d > 1.15) continue; L /= d; float w = 1.-pow(d/1.15,4.); lit(n, L, vec3(1.,.6,.28)*uWay[k].w*w*w/(d*d+.012)); }
  for(int k = south(p) ? 1 : 0; k < (south(p) ? ${STAFF} : 1); k++) if(uBeam[k].w > 0.){ vec3 L = uBeam[k].xyz-p; float d = length(L); if(d < 3.4){ L /= d; float w = 1.-pow(d/3.4,4.), cone = smoothstep(uBeamWay[k].w, mix(uBeamWay[k].w,1.,.6), dot(-L,uBeamWay[k].xyz)); lit(n, L, vec3(1.,.68,.38)*uBeam[k].w*cone*w*w/(d*d+.06)); } }
  return vec3(0.); }
vec3 skyAt(vec3 d){ return mix(uHorizon, uZenith, pow(clamp(d.y,0.,1.),.55)); }
vec3 mirror(vec3 p, vec3 r, float rough){            // the room as seen from its middle, corrected for where we stand
  vec3 seen;
  if(south(p)) seen = textureLod(uEnv2, r, rough*8.5).rgb;
  else { float a = dot(r.xz,r.xz), b = dot(p.xz,r.xz), c = dot(p.xz,p.xz)-57., t = (-b+sqrt(max(b*b-a*c,0.)))/max(a,1e-4);
  t = min(t, r.y>0. ? (15.-p.y)/r.y : -p.y/min(r.y,-1e-4)); seen = textureLod(uEnv, p+r*t-vec3(0.,2.6,0.), rough*8.5).rgb; }
  return seen; }
vec3 shade(vec3 p, vec3 n, vec3 geo, vec3 albedo, float rough, float metal, float ao){
  // Tiny curved things would glitter, so what a pixel cannot show is blurred instead.
  vec3 nx = dFdx(n), ny = dFdy(n); gA = sqrt(clamp(rough*rough*rough*rough + min(.35*(dot(nx,nx)+dot(ny,ny)),.2), 9e-6, 1.)); rough = sqrt(gA); gF0 = mix(vec3(.04), albedo, metal); gDiffuse = vec3(0.); gSpec = vec3(0.);
  float facing = dot(geo,uSun); if(facing > 0. && uSunColour.r > 0.) { float s = sunlight(p,geo); if(s > 0.) lit(n, uSun, uSunColour*s*unshaded(p)); }
  lamps(p,n); ao *= beneath(p);
  vec4 r,g,b; vec3 q = p + geo*.24 + V*.06; probes(q,r,g,b); vec4 w = vec4(1., 2.*n);
  vec3 soft = max(vec3(dot(r,w),dot(g,w),dot(b,w)), .12*vec3(r.x,g.x,b.x));
  vec3 R = reflect(-V,n); vec4 wr = vec4(1.,2.4*R); vec3 dull = max(vec3(dot(r,wr),dot(g,wr),dot(b,wr)), .1*vec3(r.x,g.x,b.x));
  float nv = max(dot(n,V),0.); vec3 F = gF0 + (max(vec3(1.-rough),gF0)-gF0)*pow(1.-nv,5.);
  float sharp = uEnvOn*(1.-smoothstep(.34,.62,rough)); vec3 around = sharp > 0. ? mix(dull, mirror(p,R,rough), sharp) : dull;
  float hide = clamp(pow(nv+ao, 1.+rough*2.)-1.+ao, 0., 1.);
  return (gDiffuse*mix(1.,ao,.35) + soft*ao)*albedo*(1.-metal) + gSpec*mix(1.,ao,.5) + around*F*hide*(1.-.4*rough); }
`;

export const SURFACE = /* glsl */ `
uniform sampler2D uTex, uTex2, uTex3; uniform vec3 uTint; uniform vec4 uLook; uniform float uInk;
vec3 bumped(vec3 n, vec2 uv, vec2 slope){        // tangent frame from screen derivatives
  vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(uv), d2 = dFdy(uv); vec3 a = cross(dp2,n), b = cross(n,dp1);
  vec3 T = a*d1.x+b*d2.x, B = a*d1.y+b*d2.y; float k = inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); return normalize(n + (T*slope.x+B*slope.y)*k); }
vec3 ramp(vec3 a, vec3 b, vec3 c, float t){ return t < .5 ? mix(a,b,clamp(t*2.,0.,1.)) : mix(b,c,clamp(t*2.-1.,0.,1.)); }
float seam(float d){ float f = max(length(fwidth(vP))*.6,.0012); return (1.-smoothstep(.003-min(f,.003), .003+f, d))*min(1.,.004/f+.12); }
// 1 inside, 0 outside, blended over a pixel by true size on the floor.
float soft(float d){ float f = max(length(fwidth(vP))*.55, .0008); return smoothstep(-f, f, d); }
/* A line too thin for its pixels grows paler instead of wider. */
float thin(float x, float w){ float f = fwidth(x)*.7+1e-6; return (1.-smoothstep(w-f, w+f, abs(x)))*min(1., w/f*1.4); }
float soft2(float x, float w){ float f = fwidth(x)*.7+1e-6; return smoothstep(w-f, w+f, x); }
float line(float x, float w){ float f = fwidth(x)*.7; return 1.-smoothstep(w-f, w+f, abs(x)); }
`;

export const BODY: Record<string, string> = {
  oak: /* glsl */ `
    vec4 t = texture(uTex, vU*vec2(.8,1.7)); float tone = t.z + (vD.y-.5)*.22, close = smoothstep(1.1,.35,distance(uEye,vP)*uLens); if(close > 0.) tone += (texture(uTex, vU*vec2(3.1,7.3)+.37).z-.5)*.32*close;
    albedo = ramp(vec3(.032,.015,.0078), vec3(.15,.074,.035), vec3(.31,.17,.083), tone);
    float away = clamp(length(fwidth(vU))*70.,0.,1.); rough = clamp(mix(t.w,.6,away*.7) + .03 + (vD.y-.5)*.1, .3, .9); n = bumped(n, vU, (t.xy*2.-1.)*.5*(1.-away*.8)); ao = vD.x;
    if(vP.y > .99 && vP.y < 1.075 && length(vP.xz) < 2.6) rough *= .75;
    if(vP.y > 3.295 && vP.y < 3.31) { float b = fract(length(vP.xz)*7.); albedo *= .9*(1.-.7*line(b-.5,.018)); rough += .08; }`,
  stone: /* glsl */ `
    vec4 t = texture(uTex, vU*.55); float tone = t.z; float cut = vX.x; vec2 s = vec2(.86,.36), q = vU/s; q.x += .5*mod(floor(q.y),2.); vec2 id = floor(q), f = (fract(q)-.5)*s;
    vec2 e = s*.5-abs(f); float joint = cut > .5 ? 0. : seam(min(e.x,e.y)); tone += cut > .5 ? (vD.y-.5)*.1 : (hash(id+vD.y*90.)-.5)*.22;
    albedo = ramp(vec3(.21,.18,.145), vec3(.43,.395,.335), vec3(.6,.57,.505), tone); albedo *= 1.-.55*joint;
    float damp = smoothstep(1.2,0.,vP.y)*.25; albedo *= 1.-damp; rough = t.w; n = bumped(n, vU, (t.xy*2.-1.)*.75); ao = vD.x;`,
  floor: /* glsl */ `
    ${SHAFT}
    float r = length(vP.xz), g = atan(vP.z,vP.x); vec2 q; float dark = 0., id = 0., joint = 0.; const float ST = .2617994;
    float outer = smoothstep(8.2,8.3,r);
    if(r < 1.5){ float k = fract(g/ST/2.+.5)-.5, star = 1.42*(.36/(.36+abs(k)*2.)) ; dark = soft(star-r)*(step(0.,k)*.75+.25); joint = max(line(r-star,.003), line(k*r,.002)); id = floor(g/ST/2.+.5)+step(0.,k)*20.; }
    else if(r < 7.9){ float ringN = floor((r-1.5)/.62), rr = 1.5+ringN*.62, count = max(12., floor(rr*6.2832/.78/6.)*6.); float a = g/6.2831853*count + mod(ringN,2.)*.5; id = floor(a)+ringN*61.; float fa = (fract(a)-.5), fr = (r-rr)/.62-.5;
      vec2 e = vec2((.5-abs(fa))*6.2831853*r/count, (.5-abs(fr))*.62); joint = seam(min(e.x,e.y)); float band = soft(2.12-r)+soft(r-5.22)*soft(5.84-r); dark = band;
      vec2 c = vec2(fa*6.2831853*r/count, fr*.62); if(band < .5) { float dia = soft(.1 - (.5-abs(fa))*6.2831853*r/count - (.5-abs(fr))*.62); dark = max(dark, dia); joint *= 1.-dia; } }
    else { q = vP.xz/.6; vec2 e = (.5-abs(fract(q)-.5))*.6; joint = seam(min(e.x,e.y)); id = dot(floor(q),vec2(7.,31.)); }
    float h = hash(vec2(id,3.)); mat2 spin = mat2(cos(h*6.),sin(h*6.),-sin(h*6.),cos(h*6.)); vec2 u = spin*vP.xz*.5+h*9.; vec4 t = texture(uTex,u), t2 = texture(uTex, vP.xz*.09);
    float tone = t.z*.75+t2.z*.35-.06+(h-.5)*.2; albedo = mix(ramp(vec3(.2,.172,.14),vec3(.39,.355,.3),vec3(.55,.515,.455),tone), ramp(vec3(.012,.014,.016),vec3(.035,.038,.042),vec3(.1,.1,.1),tone), dark); albedo *= 1.-.6*joint;
    float worn = smoothstep(1.3,.0,abs(r-3.5))*.6 + smoothstep(.9,.0,min(abs(vP.x),abs(vP.z)))*.35; albedo *= 1.-.08*worn;
    rough = clamp(mix(.46,.27,worn) + (t.w-.72)*.7 + (t2.z-.5)*.3 + joint*.3 - dark*.05, .24, .9); n = bumped(n, vU, (t.xy*2.-1.)*.07);`,
  // Its tarnish is laid out in the measure of the piece itself, and not along its turned surface, where it would look like the grain of wood. For what stands still that is the same as its place in the room; on what moves, it stays where it is.
  brass: /* glsl */ `
    vec3 own = transpose(mat3(modelMatrix))*(vP-modelMatrix[3].xyz); float w = texture(uTex, own.xy*1.15+own.zz*vec2(.83,-.69)).z, fine = texture(uTex, vU*9.).z; float old = smoothstep(.42,.85,w+(fine-.5)*.3);
    albedo = mix(vec3(.80,.56,.25), vec3(.43,.275,.115), old); metal = 1.; rough = mix(.2,.42,old)+(fine-.5)*.1;`,
  iron: /* glsl */ ` float w = texture(uTex, vU*4.).z; albedo = vec3(.035,.034,.033)*(.7+w*.6); metal = .4; rough = .42+w*.2;`,
  steel: /* glsl */ ` float w = texture(uTex, vU*vec2(.6,14.)).z, w2 = texture(uTex, vU*1.3).z; albedo = vec3(.53,.55,.57)*(.82+.3*w2); metal = 1.; rough = .24+.16*w;`,
  // A pane of the lift gives back light and has no colour of its own. It is added to what is behind it.
  pane: /* glsl */ ` albedo = vec3(0.); rough = .62;`,
  leather: /* glsl */ ` vec4 t = texture(uTex, vU*1.6); albedo = ramp(vec3(.008,.028,.018),vec3(.022,.07,.045),vec3(.06,.13,.085),t.z); rough = max(t.w+.05,.6); n = bumped(n,vU,(t.xy*2.-1.)*.5);
    float r = length(vP.xz); float edge = min(abs(r-1.78),abs(r-2.14)); if(line(edge,.0025) > 0.) { float k = line(edge,.0025); albedo = mix(albedo,vec3(.75,.52,.2),k); metal = k; rough = mix(rough,.35,k); }`,
  paint: /* glsl */ `
    vec2 u = vU; float asp = vX.x; vec2 p = (u-.5)*vec2(asp,1.); float edge = min((.5-abs(u.x-.5))*asp, .5-abs(u.y-.5)); vec4 t = texture(uTex, vP.xz*.5+vP.y*.3);
    float kind = floor(vD.y*3.); vec3 blue = vec3(.045,.10,.19), green = vec3(.055,.13,.095), red = vec3(.24,.05,.034); vec3 ground = kind < 1. ? blue : kind < 2. ? green : mix(blue,red,.72);
    float gold = 0., a = atan(p.y,p.x), l = length(p); gold = max(gold, line(edge-.085,.007)); gold = max(gold, line(edge-.115,.0025));
    float pick = floor(fract(vD.y*17.)*3.);
    if(pick < 1.){ float petal = .17+.075*cos(a*8.); gold = max(gold, line(l-petal,.007)); gold = max(gold, line(l-.07,.028)); gold = max(gold, line(l-.33,.006)); }
    else if(pick < 2.){ float q = min(min(length(p-vec2(.11,0.)),length(p+vec2(.11,0.))),min(length(p-vec2(0.,.11)),length(p+vec2(0.,.11)))); gold = max(gold, line(q-.12,.008)); vec2 d = abs(p); gold = max(gold, line(d.x+d.y-.36,.007)); gold = max(gold, 1.-smoothstep(.03,.04,l)); }
    else { vec2 d = vec2(abs(p.x),p.y); float page = max(d.x-.2, abs(p.y+.02-.045*sin(d.x*14.))-.115); gold = max(gold, line(page,.007)); gold = max(gold, line(p.x,.004)*step(abs(p.y+.02),.11)); for(int i=0;i<3;i++) gold = max(gold, line(p.y-.05+float(i)*.045-.045*sin(d.x*14.),.0035)*step(.03,d.x)*step(d.x,.165)); gold = max(gold, line(l-.33,.006)); }
    vec2 co = vec2(.5*asp-.14,.36)-abs(p); gold = max(gold, 1.-smoothstep(.022,.03,length(co)));
    float wear = smoothstep(.62,.35,t.z); gold *= 1.-.45*wear; albedo = mix(ground*(.65+t.z*.8), vec3(.09,.05,.025), smoothstep(.06,.045,edge)); albedo = mix(albedo, vec3(.72,.48,.17), gold); metal = gold*.85; rough = mix(.72,.36,gold); ao = vD.x;`,
  plate: /* glsl */ `
    float ink = texture(uTex2, vX).r; float w = texture(uTex, vU*3.).z; if(vD.x < .25) { albedo = mix(vec3(.62,.44,.2),vec3(.34,.21,.085),smoothstep(.35,.7,w)); metal = 1.; rough = .3+w*.18; albedo = mix(albedo, vec3(.012), ink); metal *= 1.-ink; rough = mix(rough,.7,ink); }
    else if(vD.x < .75) { albedo = mix(vec3(.62,.54,.4)*(.8+w*.4), vec3(.035,.025,.02), ink); rough = .85; }
    else { if(ink < .3) discard; albedo = vec3(.85,.62,.27); metal = .45; rough = .4; }`,
  // Leaded panes. From within the Rotunda one looks through them, a little dimmed, at whatever is outside; from the sun room into the room. The panes
  // of the Sorting Hall and of the lantern look on nothing, so those are painted.
  glass: /* glsl */ `
    vec2 q = vec2(vU.x+vU.y*.62, vU.x-vU.y*.62)/.155; vec2 id = floor(q), f = abs(fract(q)-.5); float lead = max(1.-smoothstep(.02,.05,.5-f.x),1.-smoothstep(.02,.05,.5-f.y)); float h = hash(id+vD.y*50.); bool open_ = vP.y < 12. && vP.z < SEAM, out_ = open_ && length(uEye.xz) > 8.1;
    vec3 look = -V; look += .06*vec3(h-.5, fract(h*7.)-.5, 0.); vec3 s = skyAt(vec3(look.x, look.y*.8+.12+.12*(h-.5), look.z)); float toSun = max(dot(-V,uSun),0.); s += uSunColour*(.05*pow(toSun,6.)+.25*pow(toSun,60.));
    vec3 tint = mix(vec3(.86,.95,.86), vec3(.97,.93,.8), fract(h*13.)); glow = s*tint*(.78+.3*fract(h*31.))*1.5;
    if(open_){ float dim = .5+.12*(fract(h*31.)-.5); veil = mix(dim, 1., lead); glow *= .2; }
    if(out_){ vec3 tilt = normalize(geo+.03*vec3(h-.5, fract(h*7.)-.5, fract(h*3.)-.5)), R = reflect(-V, tilt); float F = .05+.95*pow(1.-max(dot(V,tilt),0.),5.); glow = textureLod(uSky, vec3(R.x,max(R.y,.02),R.z), 1.).rgb*tint*F; veil = mix(.22+.6*F, 1., lead); }
    glow *= 1.-lead*.96; albedo = vec3(.02); rough = .5;`,
  glow: /* glsl */ ` glow = vec3(1.,.63,.3)*7.*uPower*vX.x; albedo = vec3(0.);`,
  // A drawing on paper, for the film: its other side is blank.
  drawn: /* glsl */ ` albedo = gl_FrontFacing ? texture(uTex, vU).rgb*.58 : vec3(.42,.37,.28); rough = .92;`,
  shade: /* glsl */ `
    if(vX.x > 1.5) { albedo = vec3(.62,.55,.42); rough = .9; }
    else if(vX.x > .5) { albedo = vec3(.8,.78,.7); rough = .5; glow = vec3(1.,.66,.34)*1.5*uPower; }
    else { albedo = vec3(.006,.045,.024); rough = .1; float low = smoothstep(1.5,1.36,vP.y); glow = mix(vec3(.004,.03,.014), vec3(.04,.115,.04), low*low)*uPower; }`,
  // The androids. One surface for all their materials, told apart by the first number of each corner, so that a limb is one mesh.
  // The pattern's own coordinates come along with it, since a body that moves cannot take them from the room.
  figure: /* glsl */ `
    float kind = vD.x; vec2 d = vX; float w = texture(uTex, vU*1.9+vD.y*5.).z, fine = texture(uTex, vU*8.+vD.y*3.).z;
    if(kind < .5){ // Enamel, almost black, lined in gilt that hands have partly rubbed away.
      albedo = uTint*(.75+.5*w); rough = .12+.08*fine;
      if(d.x >= 0.){ float g = thin(abs(fract(d.x*12.)-.5), .02)*smoothstep(.02,.03,d.y)*smoothstep(.98,.97,d.y); g *= smoothstep(.36,.5,w*.6+fine*.4); albedo = mix(albedo, vec3(.78,.54,.21), g); metal = g*.9; rough = mix(rough,.3,g); } }
    else if(kind < 1.5){ // Porcelain, a little cream, with the finest of cracks in the glaze.
      float big = texture(uTex, vU*.8+vD.y).z; vec2 c = vU*46.; float crack = thin(noise(c, vec2(4096.))-.5, .012)*.35+thin(noise(c*.47+9., vec2(4096.))-.5, .008)*.45;
      albedo = mix(vec3(.72,.685,.6), vec3(.6,.55,.45), smoothstep(.5,.8,big)*.5); albedo *= 1.-.32*crack; rough = .1+.05*fine;
      if(d.x >= 0.){ float g = thin(d.y-.1,.02)+thin(d.y-.17,.007); g = clamp(g,0.,1.); albedo = mix(albedo, vec3(.78,.54,.21), g); metal = g*.9; rough = mix(rough,.28,g); } }
    else if(kind < 2.5){ float old = smoothstep(.45,.8,w+(fine-.5)*.3); albedo = mix(vec3(.82,.59,.27), vec3(.38,.24,.1), old); metal = 1.; rough = mix(.16,.4,old)+(fine-.5)*.1;
      if(d.x > 0.){ float cm = abs(fract(d.y*100.)-.5), ten = abs(fract(d.y*10.)-.5); float g = thin(cm,.05)*step(d.x,.2)+thin(ten,.006)*step(d.x,.34); albedo *= 1.-.85*clamp(g,0.,1.); } }
    else if(kind < 3.5){ vec4 t = texture(uTex3, vU*5.); albedo = ramp(vec3(.028,.004,.005), vec3(.062,.009,.01), vec3(.1,.017,.016), t.z); rough = max(t.w,.5); n = bumped(n, vU*5., (t.xy*2.-1.)*.22); }
    else if(kind < 4.5){ albedo = vec3(.03)*(.7+w*.6); metal = .5; rough = .35+w*.2; }
    else if(kind < 5.5){ // The lens: prisms in rings round a bull's-eye, a lamp behind them, and an iris that narrows.
      float r = length(d), e = fwidth(r)*.8; vec3 P1 = dFdx(vP), P2 = dFdy(vP); vec2 e1 = dFdx(d), e2 = dFdy(d); float s = sign(e1.x*e2.y-e1.y*e2.x);
      vec3 T = normalize((P1*e2.y-P2*e1.y)*s), B = normalize((P2*e1.x-P1*e2.x)*s); vec2 v = vec2(dot(V,T),dot(V,B));
      float q = r < .36 ? 0. : (r-.36)/.128, in_ = fract(q), edge = r < .36 ? 0. : thin(min(in_,1.-in_), .07); vec2 at = r < .36 ? d*.55 : normalize(d)*(.1+.05*in_);
      float straight = exp(-dot(v,v)*4.5), spark = exp(-dot(at-v*.8,at-v*.8)*16.), a = mod(atan(d.y,d.x)+.2, .7853982)-.3926991, blades = r*cos(a)/.9239, seen = 1.-smoothstep(uLook.y-e, uLook.y+e, blades);
      vec3 warm = mix(vec3(1.,.5,.17), vec3(1.,.74,.44), clamp(spark*1.2,0.,1.)); glow = warm*uLook.x*(.1+.42*straight+2.6*spark*(.15+straight))*(1.-.8*edge)*(.55+.45*(r < .36 ? 1. : 1.-in_*.75))*mix(.012,1.,seen);
      albedo = mix(vec3(.012,.011,.01), vec3(.05,.045,.035), seen); rough = .07; n = normalize(n+(T*d.x+B*d.y)*(r < .36 ? .2 : .35*(in_-.5))/max(r,.2)); }
    else if(kind < 6.5){ float slot = abs(fract(d.x*18.)-.5); float open_ = (1.-soft2(slot,.23))*smoothstep(.12,.2,d.y)*smoothstep(.88,.8,d.y); albedo = mix(vec3(.6,.42,.18), vec3(.01), open_); metal = 1.-open_; rough = .3; glow = vec3(1.,.55,.22)*uLook.x*1.6*open_; }
    else if(kind < 7.5){ vec3 print = texture(uTex2, d).rgb; albedo = vec3(.76,.725,.64)*print; rough = .1; }
    else if(kind > 8.5){ float cut = 1.-texture(uTex2, d).r; albedo = mix(vec3(.82,.59,.27)*(.75+.4*w), vec3(.025,.018,.012), cut); metal = .7*(1.-cut); rough = mix(.34,.7,cut); }
    else { // Green celluloid, with the lamp behind it showing through.
      albedo = vec3(.004,.05,.02); rough = .12; glow = vec3(.012,.11,.035)*uLook.x*(.35+.65*d.y); }`,
  // What lies on the lectern. Colours of a page arrive as a picture, drawn elsewhere.
  page: /* glsl */ `
    vec4 t = texture(uTex, vU*vec2(.42,.6)+vD.y*7.); vec3 ink = mix(vec3(1.), pow(texture(uTex2, vU).rgb, vec3(2.2)), uInk);
    albedo = uTint*(.95+.1*t.z)*ink; rough = .8; ao = vX.x;`,
  edge: /* glsl */ ` float leaf = noise(vec2(vU.y*2600., vU.x*3.+vD.y*99.), vec2(5000.)); albedo = mix(vec3(.46,.37,.24), vec3(.66,.58,.43), leaf); rough = .9; ao = vD.x;`,
  binding: /* glsl */ `
    float hard = uLook.x; vec4 lt = texture(uTex, vU*3.1+uLook.w*7.), ct = texture(uTex3, vU*2.6+uLook.w*5.), t = mix(ct, lt, hard); albedo = uTint*(.55+.9*t.z); rough = t.w+.08*hard; n = bumped(n, vU, (t.xy*2.-1.)*.4); ao = vD.x;
    if(vX.x >= 0.){ float gold = texture(uTex2, vX).r; vec3 c = uLook.z > .5 ? vec3(.9,.66,.3) : vec3(.025,.018,.014); albedo = mix(albedo, c, gold); metal = gold*uLook.z*.75; rough = mix(rough,.44,gold); }`,
  book: /* glsl */ `
    float hard = vLook.x, wear = vLook.y, foil = vLook.z, own = vD.y; vec2 u = vec2(vB.y, vB.x); float along = vB.y/vSize.y+.5;
    if(part_ > .5){ float leaf = noise(vec2((vB.x/vSize.x)*vSize.x*2600., own*99.), vec2(5000.)); albedo = mix(vec3(.5,.41,.27), vec3(.68,.6,.45), leaf)*(.72+.3*own); rough = .9; ao = .8; }
    else { vec4 lt = texture(uTex, u*3.1+own*7.), ct = texture(uTex2, u*2.6+own*5.); vec4 t = mix(ct, lt, hard); float tone = t.z;
      albedo = vTint*(.55+.9*tone); rough = t.w; n = bumped(n, u, (t.xy*2.-1.)*.4); rough += .08*hard;
      float front = smoothstep(.3,.7,n0z_); float bands = 0.;
      if(hard > .5 && front > 0.){ float half_ = abs(along-.5), nearest = half_ < .405 ? .365 : .445; float up = (half_-nearest)*sign(along-.5); float b = abs(up)*vSize.y; float inside = 1.; bands = (1.-smoothstep(.002,.0065,b))*inside; n = normalize(n + vec3(0.,1.,0.)*sign(up)*.75*bands*smoothstep(.0008,.003,b)); 
        float tool = line(b-.0092,.0005)*inside; albedo = mix(albedo, vec3(.72,.5,.2), tool*foil*.8); metal = tool*foil*.8; }
      float ends = min(along,1.-along)*vSize.y, side = (.5-abs(vB.x)/vSize.x)*vSize.x; float rub = (1.-smoothstep(0.,.012,ends))*.8 + (1.-smoothstep(0.,.004,side))*.6 + bands*.35; rub *= smoothstep(.35,.75,tone+.25*wear)*wear;
      albedo = mix(albedo, mix(albedo*2.2+.03, vec3(.33,.21,.12), .45), clamp(rub,0.,.85)); rough = mix(rough,.85,clamp(rub,0.,1.)); albedo = mix(albedo, albedo*vec3(1.25,1.15,.95)+.012, wear*.25*front);
      if(front > 0. && vLabel_.z >= 0.){ float ink = label(); float paper = vLook.w; if(paper > .5) { vec2 b = abs(vec2((vLabel_.x-.5), (vLabel_.y-.5))); float patch_ = step(b.x,.46)*step(b.y,.48); albedo = mix(albedo, vec3(.52,.45,.32), patch_); albedo = mix(albedo, vec3(.03,.02,.018), ink*patch_); rough = .85; }
        else { float k = ink*(1.-.3*wear*step(.55,tone)); albedo = mix(albedo, foil > .5 ? vec3(.9,.66,.3) : vec3(.025,.018,.014), k); metal = max(metal, k*foil*.75); rough = mix(rough, .46, k*foil); n = normalize(mix(n, geo, k*.6)); } }
      ao = mix(.7,1.,front); }
`,
};

export function roomFragment(kind: string, taps: number, hand = false) {
  const book = kind === "book";
  let body = BODY[kind];
  const own = kind === "glass" ? "uniform samplerCube uSky;" : book ? /* glsl */ `flat in vec3 vTint; flat in vec4 vLook; flat in vec4 vSize; flat in vec3 vSlot; flat in vec3 vOut; in vec3 vB;
    uniform highp sampler2DArray uFar, uNear;
    vec3 gLabel; // across the label, up the label, slot
    float label(){ vec2 c = gLabel.xy; if(any(lessThan(c,vec2(0.))) || any(greaterThan(c,vec2(1.)))) return 0.;
      if(vSlot.y >= 0.) return texture(uNear, vec3(c, vSlot.y)).r;
      float k = mod(vSlot.x, 3400.), page = floor(vSlot.x/3400.); vec2 cell = vec2(mod(k,20.), floor(k/20.)); vec2 e = vec2(.5/204.,.5/24.); c = clamp(c,e,1.-e); vec2 s = vec2(204.,24.)/vec2(textureSize(uFar,0).xy); return textureGrad(uFar, vec3((cell+c)*s, page), dFdx(gLabel.xy)*s, dFdy(gLabel.xy)*s).r; }` : "";
  if (book) body = body.replaceAll("part_", "vD.z").replaceAll("vLabel_", "gLabel").replaceAll("n0z_", "front0");
  const setup = book ? /* glsl */ `
    float front0 = dot(n, vOut);
    // Along the reading direction, then down from the top of the letters. French spines read upwards, English ones downwards.
    gLabel = vec3(.5 + vSlot.z*vB.y/(vSize.y*mix(.84,.66,vLook.x)), .5 + vSlot.z*vB.x/(vSize.x*.86), vSlot.x);` : "";
  return /* glsl */ `
precision highp float; precision highp int; #define SUN_TAPS ${taps}
in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vD; in vec2 vX; out vec4 o; ${kind === "brass" ? "uniform mat4 modelMatrix;" : ""} ${own}
${NOISE} ${LIGHTING} ${SURFACE} ${hand ? IN_HAND : ""}
void main(){ V = normalize(uEye-vP); vec3 geo = normalize(vN); if(!gl_FrontFacing) geo = -geo; vec3 n = geo, albedo = vec3(.5), glow = vec3(0.); float rough = .6, metal = 0., ao = 1.${kind === "glass" ? ", veil = 1." : ""}; ${setup}
  ${body}
  vec3 c = glow; ${kind === "glow" ? "" : hand ? "c += held(n, albedo, clamp(rough,.08,1.), metal, ao);" : "c += shade(vP, n, geo, albedo, clamp(rough,.08,1.), metal, ao);"}
  o = vec4(min(c, vec3(14.)), ${kind === "glass" ? "veil" : "1."}); }`.replace("precision highp int; #define", "precision highp int;\n#define").replace(/(#define SUN_TAPS \d+)/, "$1\n");
}
