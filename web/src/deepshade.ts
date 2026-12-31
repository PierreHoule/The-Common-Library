// Light and surfaces of the Closed Stacks. Nothing here is baked: the place repeats, so the lamps near any point can be counted off by arithmetic.
//
// Positions are given relative to an origin near the visitor (`uOrigin`, `uFloor`), since an aisle is ten kilometres long and a
// graphics card counts too coarsely for that.

import { CLOTH, LEATHER } from "./books.ts";
import { BASE, BAY, FRONT, LAMP, LEDGE, LEVEL, PITCH, RIM, SPIRAL, START, WALLS, WIDE } from "./deep.ts";
import { BODY, NOISE, SURFACE, v3 } from "./shaders.ts";
import { DOME } from "./sky.ts";

const f = (v: number) => v.toFixed(4);
/** What the numbers of the floors are written with. The shader counts on this order. */
export const GLYPHS = "0123456789BPLOY ";
/** On the lift's sign: how far above the first floor of the stacks LOBBY gives way to P1, and how high each of the five levels of parking is. Nobody has seen them; they lie behind the stone. */
const PARKING = { top: 17, each: 3.12 };
/** Where the lamps are: over the walks, on the piers of the shaft, at the bridges, round the lift, and in the stairs. */
export const LIGHTS = { walk: [3.34, 2.3], pier: [6.2, 14.58, 2.06], globe: [0.86, 12.92, 1.42], tower: 2.5, stair: [0.98, 2.15] } as const;

const COMMON = /* glsl */ `
uniform vec3 uEye; uniform float uLens, uTime, uFloor, uFloors, uBright, uClear; uniform vec2 uOrigin; uniform vec4 uWing[6]; uniform float uPhase[6]; uniform highp sampler2D uPlan; uniform vec4 uCar; uniform vec4 uNearV[6]; uniform vec4 uRail[6]; uniform vec2 uNearY;
const float LEVEL = ${f(LEVEL)}, BAY = ${f(BAY)}, START = ${f(START)}, GAP = ${f(BAY * LAMP)}, FRONT = ${f(FRONT)}, LEDGE = ${f(LEDGE)}, WALLS = ${f(WALLS)}, RIM = ${f(RIM)}, BASE = ${f(BASE)}, PITCH = ${f(PITCH)}, WIDE = ${f(WIDE)};
const vec3 WARM = vec3(1.,.735,.46); uniform vec3 uDay;
#define COOL uDay
float lot(int a, int b, int c){ uint h = ((uint(a)^0x9e3779b9u)*0x85ebca6bu) ^ ((uint(b)+0x7f4a7c15u)*0xc2b2ae35u) ^ ((uint(c)+1u)*0x27d4eb2fu); h = (h^(h>>15))*0x2c1b3c6du; h = (h^(h>>12))*0x297a2d39u; return float(h^(h>>15))/4294967296.; }
int wingAt(vec2 p){ p += uOrigin; return int(mod(floor((atan(p.y,p.x)+1.5707963)/1.0471976+.5), 6.)); }
// Across the canyon, up from its floor, and outwards.
vec3 inWing(vec3 p, int w){ vec4 k = uWing[w]; return vec3(dot(p.xz,vec2(-k.y,k.x))+k.w, p.y, dot(p.xz,k.xy)+k.z); }
vec3 turned(vec3 d, int w){ vec4 k = uWing[w]; return vec3(dot(d.xz,vec2(-k.y,k.x)), d.y, dot(d.xz,k.xy)); }
vec4 planAt(int w, float fl){ return fl < 0. || fl >= uFloors ? vec4(0.) : texelFetch(uPlan, ivec2(w, int(fl)), 0); }
/** The air is never quite clear: far things sink into a warm dusk, and near the top there is a little of the blue of the dome in it. */
vec3 air(vec3 p){ float down = uFloor*LEVEL-.5*(p.y+uEye.y); return WARM*vec3(.054,.052,.056)*(.55+.45*smoothstep(-10.,40.,down)) + COOL*.012*exp(-max(down,0.)/38.); }
float clear(vec3 p){ return exp(-pow(distance(p,uEye)/uClear, 1.15)); }
vec3 mist(vec3 c, vec3 p){ return mix(air(p), c, clear(p)); }
`;

const LIGHTING = /* glsl */ `${COMMON}
vec3 V, gV; float gA; vec3 gF0, gDiffuse, gSpec; vec2 gUnder = vec2(-1.,9.);   // how far behind the front of a shelf, and how far below the board above it
void lit(vec3 n, vec3 l, vec3 e){
  float nl = dot(n,l); if(nl <= 0.) return; vec3 h = normalize(l+gV); float nh = max(dot(n,h),0.), nv = max(dot(n,gV),.02), vh = max(dot(gV,h),0.);
  float a2 = gA*gA, d = nh*nh*(a2-1.)+1., k = gA*.5; float D = a2/(d*d), G = 1./((nl*(1.-k)+k)*(nv*(1.-k)+k));
  gDiffuse += e*nl; gSpec += e*nl*min(D*G*.25, 40.)*(gF0+(1.-gF0)*pow(1.-vh,5.)); }
void lamp(vec3 q, vec3 n, vec3 at, float power, float range, float down){
  vec3 L = at-q; float d2 = dot(L,L); if(d2 > range*range) return; float d = sqrt(d2); L /= d; float w = 1.-pow(d/range,4.);
  float cone = down > .5 ? smoothstep(-.08,.42,L.y)*.96+.04*smoothstep(-.9,.0,L.y) : 1.;
  if(gUnder.x > 0.){ float out_ = max(-sign(q.x)*L.x,.02); cone *= smoothstep(-.012,.02,gUnder.y-gUnder.x*L.y/out_); }
  lit(n, L, WARM*(4.6*power*w*w*cone/(d2+.22))); }
/** Lamps wake a little as somebody comes near, and doze again behind them. */
float awake(float d){ return uBright*mix(.62,1.25,exp(-d*d/90.)); }
vec3 gSoft;
/** The lamps on the cornice, six long rows of them, for what is above it. */
void cornice(vec3 p, vec3 wn, int own){
  vec2 a = p.xz+uOrigin; float h = p.y-uFloor*LEVEL; vec3 n = turned(wn,own); float keen = gA; gA = max(gA,.3);      // a long row of lamps has no sharp highlight
  for(int j=0;j<6;j++){ vec2 d = uWing[j].xy; float s = dot(a,vec2(-d.y,d.x)); vec2 to = vec2(${f(WALLS - 0.17)}-dot(a,d), ${f(DOME.spring + 0.08)}-h); float D = sqrt(dot(to,to)+.22), seen = smoothstep(.0,.42,-to.y/max(to.x,.12)), a1 = atan((-8.6-s)/D), a2 = atan((8.6-s)/D);
    lit(n, turned(vec3(d.x*to.x,to.y,d.y*to.x)/D, own), seen*vec3(1.,.83,.62)*uBright*5.9*.5*(a2-a1+.5*(sin(2.*a2)-sin(2.*a1)))/D); } gA = keen; }
vec3 lamps(vec3 p, vec3 wn){
  vec3 o = p+wn*.012; int w = wingAt(o.xz); vec3 q = inWing(o,w), n = turned(wn,w); gV = turned(V,w);
  float level = floor(q.y/LEVEL); bool canyon = q.z > WALLS && abs(q.x) < FRONT+.5; if(canyon) level = min(level,uFloor); float fl = uFloor-level; if(canyon && fl > uFloors-.5){ fl -= 1.; level += 1.; }      // the ground is lit by the lamps of the last floor
  q.y -= level*LEVEL; float su = q.x < 0. ? -1. : 1., eyeAway = distance(p,uEye);      // the vault belongs to the first floor
  vec4 plan = planAt(w,fl); float end = START+plan.x*BAY, down = (fl-1.)*LEVEL+(LEVEL-q.y);
  vec3 sky = COOL*exp(-max(down,0.)/34.)*(.5+.5*wn.y);
  float lift = distance(p,uCar.xyz); if(uCar.w > 0. && lift < 9.){ vec3 L = turned(uCar.xyz-p,w); lit(n, L/lift, vec3(1.,.8,.56)*uCar.w*pow(1.-pow(lift/9.,4.),2.)/(lift*lift+.2)); }
  if(canyon){
    float on = plan.x > 0. && q.z < end+1.4 ? 1. : 0., phase = q.z-uWing[w].z+uPhase[w], k = floor(phase/GAP+.5), near = smoothstep(9.,26.,eyeAway);
    if(on > 0.){ float blur = clamp(fwidth(phase)/GAP*1.6-.4,0.,1.);
      if(blur < 1.) for(int j=0;j<2;j++){ float dv = (k-1.+float(j)+.5)*GAP-phase, at = q.z+dv; if(at < START || at > end) continue;
        float power = awake(distance(vec3(q.x,p.y,at), inWing(uEye,w)))*(1.-blur);
        lamp(q, n, vec3(su*${f(LIGHTS.walk[0])}, ${f(LIGHTS.walk[1])}, at), 1.25*power, 5.2, 1.); lamp(q, n, vec3(-su*${f(LIGHTS.walk[0])}, ${f(LIGHTS.walk[1])}, at), 1.25*power, 9.5, 1.);
        // Over the lamps there is what escapes at the top of their shades.
        if(q.y > LEVEL-.1){ lamp(q, n, vec3(su*${f(LIGHTS.walk[0])}, ${f(LIGHTS.walk[1])}, at), .62*power, 9., 0.); lamp(q, n, vec3(-su*${f(LIGHTS.walk[0])}, ${f(LIGHTS.walk[1])}, at), .62*power, 11., 0.); } }
      if(blur > 0.){ vec2 D = vec2(su*${f(LIGHTS.walk[0])},${f(LIGHTS.walk[1])})-q.xy; float d2 = dot(D,D)+.03, c = max(dot(n.xy,D),0.); gDiffuse += WARM*uBright*3.4*blur*2.*c/(d2*GAP)*(q.y > LEVEL-.1 ? .5 : smoothstep(-.05,.3,D.y)); } }
    float open_ = smoothstep(FRONT+.1,LEDGE-.6,abs(q.x));
    gSoft = WARM*vec3(1.,1.08,1.3)*uBright*(on*(.062+.05*max(-n.y,0.)+.03*open_)+.014) + sky*.06*exp(-(q.z-WALLS)/22.); }
  else {
    vec2 c = vec2(su*.5,.8660254); float out_ = dot(q.xz,c); vec2 pole = q.xz-c*${f(SPIRAL.at)};
    if(dot(pole,pole) < ${f((SPIRAL.wall + 0.09) ** 2)} && out_ > 16.9 && p.y < uFloor*LEVEL+${f(LEVEL - 0.15)}){           // in a stair, but not on the wall above the topmost doorway
      vec2 at = c*(${f(SPIRAL.at + LIGHTS.stair[0])}); lamp(q, n, vec3(at.x,${f(LIGHTS.stair[1])},at.y), .75*uBright, 4.5, 0.); lamp(q, n, vec3(at.x,${f(LIGHTS.stair[1] - LEVEL)},at.y), .5*uBright, 4.5, 0.); lamp(q, n, vec3(at.x,${f(LIGHTS.stair[1] + LEVEL)},at.y), .3*uBright, 4.5, 0.);
      gSoft = WARM*uBright*.03; }
    else {                                                                          // in the shaft
      float some = fl > -.5 && fl < uFloors-.5 ? awake(eyeAway*.6) : 0.;
      if(some > 0.){
        lamp(q, n, vec3(su*${f(LIGHTS.pier[0])},${f(LIGHTS.pier[2])},${f(LIGHTS.pier[1])}), .85*some, 6.5, 0.);
        vec2 other = 2.*dot(vec2(${f(LIGHTS.pier[0])},${f(LIGHTS.pier[1])}),vec2(.5,.8660254))*vec2(.5,.8660254)-vec2(${f(LIGHTS.pier[0])},${f(LIGHTS.pier[1])}); lamp(q, n, vec3(su*other.x,${f(LIGHTS.pier[2])},other.y), .85*some, 6.5, 0.);
        if(mod(float(w)-mod(fl,3.)+6.,3.) < .5){ lamp(q, n, vec3(su*${f(LIGHTS.globe[0])},${f(LIGHTS.globe[2])},${f(LIGHTS.globe[1])}), .42*some, 5., 0.); lamp(q, n, vec3(-su*${f(LIGHTS.globe[0])},${f(LIGHTS.globe[2])},${f(LIGHTS.globe[1])}), .42*some, 5., 0.); }
        lamp(q, n, vec3(0.,${f(LIGHTS.tower)},0.), 1.5*some, 9., 1.);
        if(plan.x > 0. && q.z > 10.){ lamp(q, n, vec3(${f(-LIGHTS.walk[0])},${f(LIGHTS.walk[1])},START+GAP*.5), 1.1*some, 8., 1.); lamp(q, n, vec3(${f(LIGHTS.walk[0])},${f(LIGHTS.walk[1])},START+GAP*.5), 1.1*some, 8., 1.); } }
      gSoft = WARM*vec3(1.,1.08,1.3)*uBright*(.058+.11*max(-n.y,0.)+.03*max(n.z,0.)) + sky*.3;
      gSoft += vec3(.62,.66,.78)*uBright*.13*smoothstep(LEVEL-.6,LEVEL+1.4,p.y-uFloor*LEVEL)*(.75+.25*wn.y);      // what the dome sends back to the wall under it
      if(p.y > uFloor*LEVEL+${f(DOME.spring + 0.06)} && p.y < uFloor*LEVEL+${f(DOME.crown + 0.1)}){ cornice(o,wn,w); gSoft += COOL*uBright*.05; } } }
  return vec3(0.); }
/** What polished things in the shaft give back: the galleries opposite, with their lamps. */
vec3 glimpse(vec3 p, vec3 r){
  float wide = min(length(fwidth(r)),1.);                 // how much of the room one point of the picture gives back
  vec2 a = p.xz+uOrigin; float A = dot(r.xz,r.xz), B = dot(a,r.xz), C = dot(a,a)-211.; if(C > 0. || A < 1e-4) return gSoft*.7;
  vec3 h = p+r*((-B+sqrt(B*B-A*C))/A); int w = wingAt(h.xz); vec3 q = inWing(h,w); float y = mod(q.y,LEVEL), fl = uFloor-floor(q.y/LEVEL), au = abs(q.x);
  if(fl < 0. || fl >= uFloors) return fl < 0. ? COOL*.12 : vec3(.004);
  vec2 d = vec2(au-${f(LIGHTS.pier[0])},y-${f(LIGHTS.pier[2])}); float wash = 1./(1.+26.*wide*wide*dot(h-p,h-p)*.3), blob = exp(-dot(d,d)*26.*wash)*3.2*wash+exp(-dot(d,d)*1.1)*.10, mouth = au < 4.4 ? .035+.09*exp(-pow((au-${f(LIGHTS.walk[0])})*2.4,2.)-pow((y-2.2)*2.,2.)) : .016;
  return mix(air(h), WARM*(blob+mouth)*smoothstep(.0,.05,y)*uBright, clear(h)); }
vec3 shade(vec3 p, vec3 n, vec3 geo, vec3 albedo, float rough, float metal, float ao){
  vec3 nx = dFdx(n), ny = dFdy(n); gA = sqrt(clamp(rough*rough*rough*rough + min(.35*(dot(nx,nx)+dot(ny,ny)),.2), 9e-6, 1.)); rough = sqrt(gA); gF0 = mix(vec3(.04), albedo, metal); gDiffuse = vec3(0.); gSpec = vec3(0.);
  lamps(p,n); vec3 R = reflect(-V,n); float nv = max(dot(n,V),0.); vec3 F = gF0+(max(vec3(1.-rough),gF0)-gF0)*pow(1.-nv,5.);
  float sharp = 1.-smoothstep(.3,.6,rough); vec3 around = mix(gSoft*1.2, glimpse(p,R), sharp);
  return (gDiffuse*mix(1.,ao,.45)+gSoft*ao)*albedo*(1.-metal)+gSpec*mix(1.,ao,.5)+around*F*ao*(1.-.4*rough); }
`;

const palette = (name: string, list: number[][]) => `const vec3 ${name}[${list.length}] = vec3[](${list.map(v3).join(",")});`;
const DEEP: Record<string, string> = {
  // Cast iron under many coats of dark green paint, rubbed through where hands and trolleys pass.
  iron: /* glsl */ ` float w = texture(uTex, vU*2.3+vD.y*3.).z, w2 = texture(uTex, vU*.5+vD.y).z; albedo = mix(vec3(.013,.021,.018), vec3(.030,.040,.034), w2)*(.7+.6*w); rough = .36+.26*w; metal = .15; n = bumped(n, vU*2., (texture(uTex, vU*2.).xy*2.-1.)*.12); ao = vD.x; if(vP.y > uFloor*LEVEL+27.) discard;`,
  steel: /* glsl */ ` float w = texture(uTex, vU*vec2(.6,14.)).z, w2 = texture(uTex, vU*1.3).z; albedo = vec3(.53,.55,.57)*(.82+.3*w2); metal = 1.; rough = .2+.16*w; ao = vD.x;`,
  brass: /* glsl */ ` float w = texture(uTex, vU*1.7+vD.y*3.).z, fine = texture(uTex, vU*9.).z, old = smoothstep(.4,.75,w+(fine-.5)*.35); albedo = mix(vec3(.80,.56,.25), vec3(.32,.2,.085), old); metal = 1.; rough = mix(.2,.46,old)+(fine-.5)*.12; ao = vD.x;`,
  oak: /* glsl */ ` vec4 t = texture(uTex, vU*vec2(.8,1.7)+vD.y*vec2(3.1,7.7)); float tone = t.z+(vD.y-.5)*.2; albedo = ramp(vec3(.026,.013,.007), vec3(.105,.052,.026), vec3(.21,.115,.058), tone); float away = clamp(length(fwidth(vU))*70.,0.,1.); rough = clamp(mix(t.w,.6,away*.7)+.06,.34,.9); n = bumped(n, vU, (t.xy*2.-1.)*.5*(1.-away*.8)); ao = vD.x;`,
  stone: /* glsl */ `
    vec4 t = texture(uTex, vU*.55); float cut = vX.x; vec2 s = vec2(1.02,.58), q = vU/s; q.x += .5*mod(floor(q.y),2.); vec2 id = floor(q), f = (fract(q)-.5)*s, e = s*.5-abs(f); float joint = cut > .5 ? 0. : seam(min(e.x,e.y));
    float tone = t.z+(cut > .5 ? 0. : (hash(id+vD.y*90.+uFloor-floor(vP.y/LEVEL))-.5)*.26); albedo = ramp(vec3(.15,.13,.108), vec3(.30,.268,.225), vec3(.44,.40,.345), tone)*(1.-.6*joint); rough = t.w; n = bumped(n, vU, (t.xy*2.-1.)*.75); ao = vD.x;`,
  // Iron slats to walk on. From nearby one sees between them to the floors below.
  grating: /* glsl */ `
    vec2 q = vec2(vU.x/.034, vU.y/.21); float fx = fwidth(q.x)+1e-5, bar = 1.-smoothstep(.30-min(fx,.3)*.5,.30+fx*.5,abs(fract(q.x)-.5)), rod = line(abs(fract(q.y)-.5)*.21,.007), solid = max(bar,rod); float open_ = 1.-smoothstep(.25,.55,fx);
    if(vD.z > .5) { solid = 1.; } else if(solid < .5 && open_ > hash(gl_FragCoord.xy)) discard; float w = texture(uTex, vU*3.).z; albedo = vec3(.055,.056,.052)*(.6+.8*w)*mix(.62,1.,solid); rough = .34+.24*w; metal = .55; if(vN.y*V.y < 0.) ao = .8;`,
  // Iron set with round lenses, which pass on a little of the light of the floor below.
  lenses: /* glsl */ `
    vec2 q = vP.xz/.115; vec2 id = floor(q), c = fract(q)-.5; float r = length(c), e = fwidth(q.x)+fwidth(q.y)+1e-5, lens = 1.-smoothstep(.36-e*.5,.36+e*.5,r); lens = mix(lens, .4, smoothstep(.5,1.2,e)); float w = texture(uTex, vP.xz*1.7).z, own = hash(id); vec2 panel = abs(fract(vP.xz/.92)-.5)*.92; lens *= smoothstep(.02,.03,.46-max(panel.x,panel.y));
    albedo = mix(vec3(.05,.052,.048)*(.6+.8*w), vec3(.05,.075,.06), lens); rough = mix(.42+.2*w, .12, lens); n = normalize(n+vec3(c.x,0.,c.y)*lens*.5*(1.-smoothstep(.2,.8,e))); glow = WARM*lens*uBright*(.02+.035*own)*(1.2-1.6*min(r,.5)); metal = .3*(1.-lens);`,
  number: /* glsl */ `
    // In the lift it goes by where the car hangs: LOBBY, five levels of parking, P1 to P5, and then the floors of the stacks, B1 to B300.
    bool lift = vD.x > 1.5; float H = uCar.y-2.1-uFloor*LEVEL, N = lift ? 1.-floor((H+1.5)/LEVEL) : uFloor-floor(vP.y/LEVEL)+1., first = lift ? 1. : 0.; if(lift && H >= 1.4) N = clamp(6.-ceil((H-1.399)/${f(PARKING.each)}),1.,5.);
    bool lobby = lift && H > ${f(PARKING.top)}; float digits = N > 99.5 ? 3. : N > 9.5 ? 2. : 1., many = lobby ? 5. : digits+first, wide = max(3.,many); vec2 c = vec2(vX.x, (vX.y-.5)*wide/3.+.5); if(c.y < 0. || c.y > 1.) discard; float x = (c.x-.5)*wide+many*.5, at = floor(x); if(at < 0. || at >= many) discard;
    float glyph = lobby ? (at < .5 ? 12. : at < 1.5 ? 13. : at < 3.5 ? 10. : 14.) : lift && at < .5 ? (H >= 1.4 ? 11. : 10.) : mod(floor(N/pow(10.,many-1.-at)+.001),10.); vec2 k = vec2((glyph+clamp(fract(x),.02,.98))/${GLYPHS.length}.,c.y), s = vec2(wide/${GLYPHS.length}.,wide/3.);
    float ink = textureGrad(uDigits, k, dFdx(vX)*s, dFdy(vX)*s).r; if(ink < .4) discard; float w = texture(uTex, vU*2.).z; // Gilt on the oak of the lift, bronze on the pale stone of the piers.
    albedo = vD.x > 1.5 ? mix(vec3(.83,.6,.27), vec3(.4,.26,.1), smoothstep(.45,.75,w)) : mix(vec3(.17,.095,.035), vec3(.09,.05,.022), w); metal = vD.x > 1.5 ? .6 : .35; rough = .4+.2*w;`,
  // Words on brass or enamel. Which words is the last number of the instance.
  sign: /* glsl */ ` float ink = texture(uWords, vec3(vX, vOwn)).r; float w = texture(uTex, vU*3.+vD.y).z; if(vOwn < -.5) ink = 0.; if(vD.x > 1.5){ if(ink < .35) discard; ink = 0.; } albedo = mix(vec3(.66,.47,.21),vec3(.36,.23,.095),smoothstep(.35,.7,w)); metal = 1.-ink; rough = mix(.3+w*.18,.7,ink); albedo = mix(albedo, vec3(.012), ink); ao = min(vD.x,1.); if(vD.x < .75){ albedo = mix(vD.x < .3 ? vec3(.83,.82,.78) : vec3(.56,.52,.42), vec3(.02,.018,.016), ink); metal = 0.; rough = vD.x < .3 ? .55 : .3; ao = 1.; } if(vD.x > 1.5){ albedo = vec3(.86,.62,.27)*(.75+.5*w); metal = .4; rough = .42; glow = WARM*vec3(.05,.036,.016)*uBright; }`,
  bulb: /* glsl */ ` glow = WARM*vec3(1.,1.04,1.12)*uBright*(vX.x > .5 ? 9. : 3.4)*mix(.75,1.15,abs(dot(n,V))); albedo = vec3(0.);`,
  enamel: /* glsl */ ` if(vX.x > .5){ albedo = vec3(.78,.75,.68); rough = .4; glow = WARM*1.1*uBright; } else { albedo = vec3(.007,.038,.024); rough = .12; }`,
  // Blue on plaster, deeper towards the top, with a gilt border at the cornice and rays round the ring. vU: across its side, and metres up from the cornice; vX.x: metres to the ring.
  heaven: /* glsl */ `
    float s = vU.y, e = vX.x, wide = length(dFdx(vP))+length(dFdy(vP)), up = smoothstep(0.,13.,s); vec2 a = vP.xz+uOrigin; vec4 t = texture(uTex, vP.xz*.21+vP.y*.13); float cloud = noise(vP.xz*.55+vP.y*.3+40., vec2(4096.))*.6+noise(vP.xz*1.9+vP.y+90., vec2(4096.))*.4;
    albedo = mix(vec3(.028,.125,.30), vec3(.012,.036,.15), up)*(.72+.5*cloud)*(.8+.4*t.z); rough = .62; n = normalize(n+(t.xyx*2.-1.)*.02);
    float r = length(a), x = (vU.x-.5)*r*1.15, line_ = max(line(s-.32,.045), max(line(s-1.12,.03), line(s-1.24,.012))), q = abs(fract(vU.x*24.)-.5), dia = 1.-smoothstep(-.02,.03+wide*.6, max(q*.7, 0.)+abs(s-.72)*.9-.2), hole = 1.-smoothstep(-.02,.03+wide*.6, q*.7+abs(s-.72)*.9-.11);
    float ray = abs(fract(vU.x*6.)-.5)*2., len = clamp((e-.42)/1.5,0.,1.), rays = step(.42,e)*(1.-smoothstep(-.04,.04+wide*.5,ray-(1.-len)*.8))*step(len,.999), ring = max(line(e-.3,.05), line(e-.14,.02)), gold = clamp(max(max(line_, dia*(1.-hole)), max(rays,ring)),0.,1.);
    vec3 leaf = mix(vec3(.74,.50,.19), vec3(.42,.26,.09), smoothstep(.4,.75,t.z+(cloud-.5)*.4)); albedo = mix(albedo*(1.-.55*hole), leaf, gold); metal = gold*.35; rough = mix(rough,.36,gold);`,
  // Gold leaf on it: stars, the lines of a figure, and letters. A far one never gets smaller than the screen can show; it only gets fainter.
  gilt: /* glsl */ `
    float e = length(fwidth(vX))*.6+1e-5, w = texture(uTex, vP.xz*.9+vP.y*.5).z; vec3 leaf = mix(vec3(.93,.69,.30), vec3(.60,.38,.13), smoothstep(.42,.75,w)); float shine = 1.;
    if(vD.x < .5){ float R = vU.x, r = length(vX), th = atan(vX.y,vX.x), big = smoothstep(.06,.12,R), many = 8., k = abs(fract(th/6.2831853*many+.5)-.5)*2., odd = mod(floor(th/6.2831853*many+.5+8.),2.), tip = R*mix(1.,mix(1.,.62,odd),big), waist = R*mix(.52,.30,big), edge = mix(tip, waist, pow(k,mix(.8,.55,big)));
      float full = max(edge, e*.55); alpha = (1.-smoothstep(full-e,full+e,r))*min(1., R/(e*.8)); float core = 1.-smoothstep(R*.16,R*.16+e*2.+.01,r); shine = 1.+core*big*.8+.5*(.5+.5*cos(th*many))*big; }
    else if(vD.x < 1.5){ float across = abs(vX.y), on_ = step(vU.x,vX.x)*step(vX.x,vU.y); alpha = (1.-smoothstep(.007-e*.4,.007+e,across))*min(1.,.014/e+.25)*on_*.62; }
    else alpha = smoothstep(.3,.7,texture(uTex2, vX).r);
    if(alpha < .004) discard; albedo = leaf; metal = .4; rough = .34; glow = leaf*uBright*.05*shine;`,
  // Bricks along the vault. From far off only their colour is left.
  brick: /* glsl */ `
    vec2 b = vec2(.226,.071), q = vU/b; q.x += .5*mod(floor(q.y),2.); vec2 id = floor(q), c = (fract(q)-.5)*b, e = b*.5-abs(c); float fine = 1.-smoothstep(.45,1.5,length(fwidth(vU))/.071), joint = 1.-smoothstep(.003,.0075,min(e.x,e.y)); vec4 t = texture(uTex, vU*1.3+id*.37); float own = hash(id+floor(vX.x+.5)*51.);
    vec3 clay = mix(vec3(.205,.098,.062), vec3(.315,.182,.115), own)*(.72+.55*t.z); clay = mix(clay, vec3(.118,.066,.049), step(.94,own)); vec3 lime = vec3(.33,.29,.235)*(.7+.5*t.z), mean = vec3(.255,.145,.092)*(.62+.72*texture(uTex, vU*.17).z);
    albedo = mix(mean, mix(clay,lime,joint), fine); rough = .82; n = bumped(n, vU, ((t.xy*2.-1.)*.55-sign(c)*smoothstep(.012,.0,min(e.x,e.y))*vec2(step(e.x,e.y),step(e.y,e.x))*.5)*fine); ao = 1.-.25*joint*fine;`,
  // Far cases, all in one plane: what the near ones show in full, seen from too far off to tell the difference.
  wall: /* glsl */ `
    int w = wingAt(vP.xz); vec3 q = inWing(vP,w); float level = floor(q.y/LEVEL), fl = uFloor-level, y = q.y-level*LEVEL, side = q.x < 0. ? -1. : 1.; if(fl < 0. || fl >= uFloors) discard;
    vec4 plan = planAt(w,fl); float b = (vP.x*uWing[w].x+vP.z*uWing[w].y+uPhase[w])/BAY, x = (b-floor(b)-.5)*BAY, bay = floor((q.z-START-x)/BAY+.02);
    if(!(plan.x > 0. && bay >= plan.x) && q.z > uNearV[w].x && q.z < uNearV[w].y && level >= uNearY.x && level <= uNearY.y && (level == 0. || (q.z > uNearV[w].z && q.z < uNearV[w].w))) discard;
    vec3 D = turned(-V,w); float into = max(side*D.x,.04), fy = fwidth(vP.y), fb = fwidth(b); bool bare = plan.x > 0. && bay >= plan.x;
    float past = clamp(fb*1.2-.25,0.,1.);
    if(bare){ albedo = vec3(.10,.088,.072)*(.7+.6*texture(uTex3, vU*.3).z); rough = .8; }
    else { float shelf = (y-BASE)/PITCH, k = floor(shelf), yy = (shelf-k)*PITCH; float post = smoothstep(.9-.045-fwidth(x),.9-.045,abs(x)); bool front = y < BASE || y > BASE+6.*PITCH || abs(x) > .855 || yy > PITCH-.022;
      vec3 wood = vec3(.075,.038,.02)*(.6+.8*texture(uTex3, vU*vec2(.4,1.7)).z), paint = vec3(.02,.029,.025);
      if(front){ albedo = y > BASE+6.*PITCH || abs(x) > .855 || y < BASE ? paint : wood; rough = .5; ao = y < BASE ? .5 : 1.; if(y > 2.5 && abs(x) < .27 && y < 2.62) { albedo = vec3(.45,.3,.13); metal = .8; rough = .4; } }
      else { const float R = .034; float t = R/into; float x2 = x+D.z*t, y2 = y+D.y*t, k2 = floor((y2-BASE)/PITCH); yy = y2-BASE-k*PITCH;
        if(abs(x2) > .855){ albedo = paint; ao = .5; n = vec3(-uWing[w].x,0.,-uWing[w].y)*sign(x2); }
        else if(yy < 0. || yy > PITCH-.022){ albedo = wood; ao = yy < 0. ? .6 : .3; n = vec3(0.,yy < 0. ? 1. : -1.,0.); gUnder = vec2(R*.5,yy < 0. ? PITCH : .0); }
        else { float along = side < 0. ? x2 : -x2, at = (along/WIDE+.5)*40., c = clamp(floor(at),0.,39.); int A = int(fl)*12+w*2+(side < 0. ? 0 : 1), B = int(bay), S = int(k); 
          if(c > 0. && at < c+.42*(lot(A,B,8192+S*64+int(c))-.5)) c -= 1.; else if(c < 39. && at >= c+1.+.42*(lot(A,B,8193+S*64+int(c))-.5)) c += 1.;
          float lo = c < .5 ? 0. : c+.42*(lot(A,B,8192+S*64+int(c))-.5), hi = c > 38.5 ? 40. : c+1.+.42*(lot(A,B,8193+S*64+int(c))-.5), across = clamp((at-lo)/(hi-lo),0.,1.); int slot = int(c), me = S*64+slot;
          float row = (side < 0. ? bay : 2.*plan.z-1.-bay)*240.+(5.-k)*40.+c, own = lot(A,B,me), run = lot(A,B,20000+S*8+(slot+int(lot(A,B,900+S)*7.))/8), hard = fract(run*17.) < .34 ? 1. : 0., pick = own < .62 ? run : own;
          vec3 base = hard > .5 ? LEATHER[int(pick*${LEATHER.length}.)] : CLOTH[int(pick*${CLOTH.length}.)]; float tall = (hard > .5 ? .238 : .222)+(fract(run*31.)-.5)*.05+(fract(own*57.)-.5)*(fract(own*13.) < .7 ? .012 : .07);
          vec3 tint = base*(.72+.6*fract(own*311.)); float fine = clamp(fb*40./.95*1.3-.5,0.,1.); vec3 mean = mix(vec3(.082,.056,.042), base, .35)*mix(1.,.82,fine); float have = bay < plan.z && row < plan.y ? 1. : 0.;
          float top = smoothstep(-fy,fy,tall-yy), gap = 1.-smoothstep(.43,.5,abs(across-.5)); vec3 book = tint*(.55+.45*gap); float bands = hard*line(abs(yy/tall-.5)-.37,.012); book = mix(book, vec3(.4,.28,.11), bands*.35);
          albedo = mix(vec3(.02,.011,.006), mix(book,mean,fine), top*have); ao = mix(.35,1.,top*have); rough = .62; gUnder = vec2(R, PITCH-.022-yy); n = normalize(n+vec3(uWing[w].x,0.,uWing[w].y)*(side < 0. ? 1. : -1.)*(across-.5)*1.3*(1.-fine)*have*(1.-past)); } } }
    vec3 far = bay < plan.z ? vec3(.052,.036,.027) : vec3(.026,.017,.011); albedo = mix(albedo, far, past);`,
  // A pane of the lift: nearly nothing, but it gives back the lamps.
  pane: /* glsl */ ` float nv = abs(dot(n,V)), F = .05+.95*pow(1.-nv,5.); vec3 r = glimpse(vP, reflect(-V,n)); float smear = texture(uTex, vU*.7).z; gV = V; gA = .02; gDiffuse = gSpec = vec3(0.); gF0 = vec3(.05); lamps(vP,n); glow = r*F*1.4 + gSoft*.03*smear; alpha = clamp(F*.8+.035+.03*smear,0.,.9);`,
  // Railings too far away for their bars to be told apart.
  fence: /* glsl */ ` float y = vU.y, x = vU.x; if(vD.z < .5){ int w = wingAt(vP.xz); float v = inWing(vP,w).z, level = floor(vP.y/LEVEL); if(v > uRail[w].x && v < uRail[w].y && level >= uNearY.x && level <= uNearY.y) discard; } else if(abs(vP.y-uEye.y) < vD.z) discard; /* Seen from the side the bars close up, until they hide what is behind them. */ vec3 to_ = vP-uEye; float slant = abs(dot(geo.xz,to_.xz))/max(length(to_.xz),.01), rows_ = clamp((.0165/.128+.034/.9)/max(slant,.02),0.,.96); float bars = max(max(thin(y-1.02,.024),thin(y-.9,.011)),max(thin(y-.12,.012),thin(abs(fract(x/.9)-.5)*.9-.45,.026))), e = clamp(fwidth(x)/.13,0.,1.), rods = mix(1.-smoothstep(.007,.007+fwidth(x),abs(fract(x/.128+.5)-.5)*.128), rows_, e)*step(y,.9)*step(.12,y); alpha = clamp(max(bars,rods),0.,1.); if(alpha < .01) discard; if(y > .99) { n = normalize(geo*.5+vec3(0.,1.,0.)); albedo = vec3(.66,.44,.2); rough = .45; metal = .75; glow = WARM*vec3(.022,.014,.006)*uBright; } else { albedo = vec3(.018,.025,.021); rough = .45; metal = .1; }`,
  book: BODY.book,
};
/** What lies behind everything: the same dusk that hides the ends of the aisles. */
export const DUSK_VERTEX = `in vec3 position; uniform mat4 uUn; out vec3 vRay; void main(){ gl_Position = vec4(position.xy, 1., 1.); vec4 a = uUn*vec4(position.xy, 1., 1.); vRay = a.xyz/a.w; }`;
export const DUSK_FRAGMENT = `precision highp float; precision highp int; ${COMMON} in vec3 vRay; out vec4 o; void main(){ o = vec4(air(uEye+normalize(vRay-uEye)*400.), 1.); }`;
export const CLEAR = ["pane", "fence", "gilt"];

/** An instance is a place and an angle, and one number of its own. */
export const MODULE_VERTEX = /* glsl */ `
in vec4 data; in vec4 iAt; in float iOwn; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX; flat out float vOwn;
void main(){ float c = cos(iAt.w), s = sin(iAt.w); mat3 turn = mat3(vec3(-s,0.,c), vec3(0.,1.,0.), vec3(-c,0.,-s)); vP = turn*position+iAt.xyz; vN = turn*normal; vU = uv; vD = data; vD.y = fract(data.y+iAt.x*.37+iAt.z*.71); vX = data.zw; vOwn = iOwn; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;

/** The same for a gate that folds: it is squeezed towards its posts. */
export const GATE_VERTEX = MODULE_VERTEX.replace("void main(){", "uniform float uGate;\nvoid main(){ vec3 P = vec3(position.xy, sign(position.z)*(.75-(.75-abs(position.z))*uGate));").replace("turn*position", "turn*P");

/** Something that runs along a whole aisle. `position` holds: how far from the middle of the canyon, height, and which of four places along it. */
export const STRIP_VERTEX = /* glsl */ `
${COMMON}
in vec4 data; in vec4 iRun; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX; flat out float vOwn;      // iRun: wing, side, floor, where it ends
void main(){ int w = int(iRun.x+.5); vec4 k = uWing[w]; float e = inWing(uEye,w).z, lo = data.z > .5 ? WALLS : WALLS-.06, v = position.z < .5 ? lo : position.z < 1.5 ? clamp(e-70.,lo,iRun.w) : position.z < 2.5 ? clamp(e+70.,lo,iRun.w) : iRun.w;
  float u = position.x*iRun.y; vec2 p = k.xy*(v-k.z)+vec2(-k.y,k.x)*(u-k.w); vP = vec3(p.x, position.y-(iRun.z-uFloor)*LEVEL, p.y); vN = vec3(-k.y*normal.x*iRun.y, normal.y, k.x*normal.x*iRun.y);
  float along = v-k.z+uPhase[w]; vU = data.w > .5 ? vec2(along, uv.y) : vec2(position.x, along); vD = data; vX = vec2(1.,0.); vOwn = 0.; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
/** The two walls of every canyon, from top to bottom. */
export const WALL_VERTEX = /* glsl */ `
${COMMON}
in vec4 data; in vec4 iRun; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX; flat out float vOwn;
void main(){ int w = int(iRun.x+.5); vec4 k = uWing[w]; float e = inWing(uEye,w).z, lo = START, v = position.x < .5 ? lo : position.x < 1.5 ? clamp(e-70.,lo,iRun.w) : position.x < 2.5 ? clamp(e+70.,lo,iRun.w) : iRun.w, top = (uFloor+1.)*LEVEL, low = (uFloor+1.-uFloors)*LEVEL;
  float y = position.y < .5 ? low : position.y < 1.5 ? clamp(uEye.y-60.,low,top) : position.y < 2.5 ? clamp(uEye.y+60.,low,top) : top; float u = FRONT*iRun.y; vec2 p = k.xy*(v-k.z)+vec2(-k.y,k.x)*(u-k.w);
  vP = vec3(p.x,y,p.y); vN = vec3(k.y*iRun.y,0.,-k.x*iRun.y); vU = vec2(v-k.z+uPhase[w], y); vD = vec4(1.); vX = vec2(0.); vOwn = 0.; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;

/** Lamps as points, so that those far off are still there when they are smaller than a pixel. */
export const SPARK_VERTEX = /* glsl */ `precision highp float; precision highp int;
${COMMON}
in vec4 iLamp; uniform float uHigh, uKind, uStep; out vec3 vC;      // kind of lamp, which one, floor (below the visitor for those over the walks), how many along
void main(){ float fl = iLamp.x < .5 ? uFloor+iLamp.z : iLamp.z, below = fl-uFloor; int kind = int(iLamp.x+.5); vec3 p; float size = .05, power = 1., dark = 1.; bool on = fl > -.5 && fl < uFloors-.5;
  if(kind == 0){ int w = int(iLamp.y*.5); float side = mod(iLamp.y,2.) < .5 ? -1. : 1.; vec4 k = uWing[w]; vec3 e = inWing(uEye,w); float base = max(0., floor((e.z-START)/GAP)-uStep), n = base+iLamp.w; vec4 plan = planAt(w,fl); float v = START+(n+.5)*GAP; on = on && v < START+plan.x*BAY;
    float dv = (floor((v-k.z+uPhase[w])/GAP+.01)+.5)*GAP; vec2 q = k.xy*(dv-uPhase[w])+vec2(-k.y,k.x)*(side*${f(LIGHTS.walk[0])}-k.w); p = vec3(q.x, -below*LEVEL+${f(LIGHTS.walk[1])}, q.y); dark = 0.; power = awakeV(distance(p,uEye)); }
  else { float a = -1.5707963+iLamp.y*1.0471976; vec2 d = vec2(cos(a),sin(a)), s = vec2(-d.y,d.x), at; float y;
    if(kind == 1){ at = d*${f(LIGHTS.pier[1])}+s*${f(LIGHTS.pier[0])}*iLamp.w; y = ${f(LIGHTS.pier[2])}; size = .085; power = .55; }
    else if(kind == 2){ on = on && mod(iLamp.y-mod(fl,3.)+6.,3.) < .5; at = d*${f(LIGHTS.globe[1])}+s*${f(LIGHTS.globe[0])}*iLamp.w; y = ${f(LIGHTS.globe[2])}; size = .085; power = .4; }
    else { vec2 c = vec2(cos(a+.5235988),sin(a+.5235988)); at = c*${f(SPIRAL.at + LIGHTS.stair[0])}; y = ${f(LIGHTS.stair[1])}; size = .05; power = .7; }
    p = vec3(at.x-uOrigin.x, -below*LEVEL+y, at.y-uOrigin.y); }
  float d = distance(p,uEye); vec3 to = (uEye-p)/d; if(dark < .5) power *= .06+.94*smoothstep(.32,.02,to.y);      // the shade hides the bulb from above
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); float px = size*2.*projectionMatrix[1][1]*uHigh*.5/d, big = max(px*3.4, 2.2); gl_PointSize = big; float cover = min(1., px*px/(big*big)*10.);
  vC = WARM*vec3(1.,1.05,1.15)*uBright*6.*power*cover*clear(p)*smoothstep(5.,9.,d)/(1.+d*d*.0004); if(!on || d < 5.) gl_Position = vec4(2.,2.,2.,1.); }`.replace("void main(){", "float awakeV(float d){ return mix(.75,1.2,exp(-d*d/90.)); }\nvoid main(){");
export const SPARK_FRAGMENT = /* glsl */ `precision highp float; in vec3 vC; out vec4 o; void main(){ float r = length(gl_PointCoord-.5)*2.; o = vec4(vC*(exp(-r*r*5.)-.0067)*step(r,1.), 1.); }`;

/** How the letters of a volume are found: a small sheet for each bay, and a sharp one for the nearest. */
const LABEL = /* glsl */ `flat in vec3 vTint; flat in vec4 vLook; flat in vec4 vSize; flat in vec3 vSlot; flat in vec3 vOut; in vec3 vB; uniform highp sampler2DArray uFar, uNear; vec3 gLabel;
  float label(){ vec2 c = gLabel.xy; if(any(lessThan(c,vec2(0.))) || any(greaterThan(c,vec2(1.)))) return 0.; if(vSlot.y >= 0.) return min(1., texture(uNear, vec3(c, vSlot.y)).r*1.5); if(vSlot.x < 0.) return 0.;
    float k = mod(vSlot.x, 240.), page = floor(vSlot.x/240.+.001); vec2 s = vec2(1./10.,1./24.), cell = vec2(mod(k,10.), floor(k/10.)); c = clamp(c,vec2(.006,.03),vec2(.994,.97)); return min(1., textureGrad(uFar, vec3((cell+c)*s, page), dFdx(gLabel.xy)*s, dFdy(gLabel.xy)*s).r*1.6); }`;

export function deepFragment(kind: string, sheet = false) {
  const book = kind === "book"; let body = DEEP[kind];
  if (book) body = body.replaceAll("part_", "vD.z").replaceAll("vLabel_", "gLabel").replaceAll("n0z_", "front0");
  const setup = book ? /* glsl */ `float front0 = dot(n, vOut); gLabel = vec3(.5+vSlot.z*vB.y/(vSize.y*mix(.84,.66,vLook.x)), .5+vSlot.z*vB.x/(vSize.x*.86), max(vSlot.x, vSlot.y)); { float level = floor(vP.y/LEVEL), yy = vP.y-level*LEVEL-BASE; gUnder = vec2(max(-(vB.z-vSize.z*.5)+.03,.004), PITCH-.022-(yy-floor(yy/PITCH+.002)*PITCH)); }` : "";
  return /* glsl */ `precision highp float; precision highp int; precision highp sampler2DArray;
in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vD; in vec2 vX; out vec4 o; ${book ? LABEL : "flat in float vOwn;"} uniform sampler2D uDigits; uniform highp sampler2DArray uWords;
${NOISE} ${LIGHTING} ${SURFACE} ${palette("LEATHER", LEATHER)} ${palette("CLOTH", CLOTH)}
void main(){ V = normalize(uEye-vP); vec3 geo = normalize(vN); if(${sheet ? "dot(geo,V) < 0." : "!gl_FrontFacing"}) geo = -geo; vec3 n = geo, albedo = vec3(.5), glow = vec3(0.); float rough = .6, metal = 0., ao = 1., alpha = 1.; ${setup}
  { ${body}
  }
  vec3 c = glow; ${kind === "bulb" || kind === "pane" ? "" : "c += shade(vP, n, geo, albedo, clamp(rough,.08,1.), metal, ao);"}
  ${CLEAR.includes(kind) ? "float T = clear(vP); o = vec4(min(c,vec3(14.))*(KIND)*T, alpha*T);".replace("KIND", kind === "pane" ? "1." : "alpha") : "o = vec4(min(mist(c,vP),vec3(14.)), 1.);"} }`;
}
