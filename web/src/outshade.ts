// Light and surfaces of everything round the Rotunda: the ring, the sun room, the garden and the sky over them.
// The old rooms keep their own in shaders.ts. What both have in common is taken from there.

import { AROUND, colourOf, LAYERS, SHINES, shines, TINTS, type Shine } from "./light.ts";
import { DRONE } from "./droneplan.ts";
import { OBSERVATORY } from "./observatoryplan.ts";
import { modelSurface } from "./model.ts";
import { DECK, DRUM, FLOODS, IN, SPOT, STORIED, TEMPLE, templeFloor, TURRET, TURRETS } from "./ring.ts";
import { BODY, NOISE, SURFACE, v3 } from "./shaders.ts";
import { WINTER, WINTER_NEEDS } from "./wintershade.ts";
import { SPOUT } from "./villa.ts";
import { spot } from "./villaplan.ts";
import { SORTING } from "./sortingplan.ts";
import { DRAWERS, FILED_, FILING_NEEDS, STRAND } from "./filing.ts";
import { BARK, GROVE, GROVE_NEEDS } from "./grove.ts";
import { CHART, METRO, METRO_NEEDS, ROUTE } from "./metro.ts";
import { LEADS, PIPE, SMALL, SORT, SORT_NEEDS } from "./sortshade.ts";
import { ENGINE, ENGINE_NEEDS, HIDDEN } from "./engineshade.ts";
import { STAR, STAR_LIGHT, STAR_NEEDS, STAR_WHOLE } from "./starshade.ts";
import { FLICKER, JET, LATTICE, MIRRORED, STILL, VILLA, VILLA_NEEDS } from "./villashade.ts";

/** Half the breadth of the ground that the two pictures of the sun's shadows cover, how deep they are, and how far they reach beyond the middle, away from the sun. As far towards the sun they serve what is lit; whatever stands farther that way only throws its shadow. */
export const NEAR_SUN = { half: 47, deep: 285, back: 95, size: 4096 }, WIDE_SUN = { half: 178, deep: 620, back: 310, size: 4096 };
const f = (v: number) => v.toFixed(4), G = AROUND;

export const AIR = /* glsl */ `
uniform samplerCube uSky; uniform vec4 uAir[3]; uniform vec3 uSun, uSunColour, uOverhead, uSkirt, uEye; uniform float uLens, uTime, uDark, uThick, uClouded;
// What lies between the eye and a place far off takes on the colour of the sky behind it.
vec3 far_(vec3 c, vec3 p){ vec3 d = p-uEye; float l = length(d); if(l < 12.) return c; d /= l; vec3 h = textureLod(uSky, vec3(d.x, max(d.y,.02)+.05, d.z), 4.5).rgb; float low = exp(-max(p.y+2.,0.)*.022); return mix(c, h*.92, 1.-exp(-(l-12.)*uThick*mix(.55,1.,low))); }
`;
/** The shadow of the drone, which moves, so that it is in none of the pictures the sun takes: its hull and its four rings, sharper the lower it flies. */
const DRONE_SHADE = /* glsl */ `uniform vec4 uDrone, uDroneRun;
float droned(vec3 p){ if(uDrone.w < 1. || uDroneRun.z > .5 || uSun.y < .04) return 1.; float h = uDrone.y+${f(DRONE.fans.y)}-p.y; if(h < .02) return 1.; vec2 d = p.xz+uSun.xz*h/uSun.y-uDrone.xz; if(dot(d,d) > 9.) return 1.;
  float a = uDrone.w-10., c = cos(a), s = sin(a), w = .012+.006*h/uSun.y; d = vec2(c*d.x+s*d.y, -s*d.x+c*d.y); float hull = length(d*vec2(${f(1 / DRONE.hull.wide)}, ${f(1 / 1.46)}))-1., v = smoothstep(w,-w,hull*.42);
  vec2 q = vec2(abs(d.x)-${f(DRONE.fans.x)}, d.y < 0. ? d.y-(${f(DRONE.fans.front)}) : d.y-${f(DRONE.fans.back)}); float r = length(q); v = max(v, smoothstep(w,-w,abs(r-${f(DRONE.fans.r + 0.033)})-.036)); v = max(v, smoothstep(w,-w,r-.07)); v = max(v, .34*smoothstep(w,-w,r-${f(DRONE.fans.r)})); return 1.-v; }
/** Under it the sky is hidden too. */
float overshadowed(vec3 p){ float h = uDrone.y+.3-p.y; if(uDrone.w < 1. || uDroneRun.z > .5 || h < .22 || h > 5.) return 1.; vec2 d = p.xz-uDrone.xz; return 1.-.5*exp(-h*.9)*smoothstep(1.9,.25,length(d)); }`;
export const SUNLIGHT = /* glsl */ `${DRONE_SHADE}
uniform highp sampler2DShadow uCloseSun, uWideSun; uniform mat4 uCloseMatrix, uWideMatrix;
const vec2 DISC[12] = vec2[](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.092,.05));
uniform float uShuffle; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))+uShuffle); }
float taken(highp sampler2DShadow map, vec3 s, vec3 m, float ratio, float blur, float bias){
  vec2 slope = clamp(-m.xy/min(m.z,-1e-5)*ratio, -6., 6.); float v = 0., a = 6.2832*ign(gl_FragCoord.xy), c = cos(a), q = sin(a);
  for(int i=0;i<SUN_TAPS;i++){ vec2 d = mat2(c,q,-q,c)*DISC[i]*blur; v += textureGrad(map, vec3(s.xy+d, s.z+clamp(dot(slope,d),-bias*3.,bias*3.)-bias), vec2(0.), vec2(0.)); } return v/float(SUN_TAPS); }
float sunlight(vec3 p, vec3 n){
  vec3 s = (uCloseMatrix*vec4(p+n*.035,1.)).xyz, e = abs(s-.5); float lit_ = 1.;
  if(max(e.x,e.y) < .495 && s.z > ${f(1 - (2 * NEAR_SUN.back) / NEAR_SUN.deep)} && s.z < .995) lit_ = taken(uCloseSun, s, mat3(uCloseMatrix)*n, ${f((2 * NEAR_SUN.half / NEAR_SUN.deep) ** 2)}, .00062, .00023);
  else { s = (uWideMatrix*vec4(p+n*.12,1.)).xyz; e = abs(s-.5); if(max(e.x,max(e.y,e.z)) < .495) lit_ = taken(uWideSun, s, mat3(uWideMatrix)*n, ${f((2 * WIDE_SUN.half / WIDE_SUN.deep) ** 2)}, .0009, .0005); }
  return lit_*droned(p); }
`;
/** How brightly the lamps of each part burn: within doors never quite nothing, as in `burning`. */
const LIT: Record<Shine["part"], string> = { garden: "uDark", sun: "uDark", wing: "max(uDark,.42)", hall: "max(uDark,.3)", winter: "max(uDark,.22)", villa: "max(uDark,.3)", sorting: "max(uDark,.3)", den: "max(uDark,.7)", works: "1." };
/** Where the two pictures of the villa are taken that lie on its water, its bronzes and its floors. */
export const ROOMS: [number, number, number][] = [-14, 14].map((t) => { const [x, z] = spot(t, 19.6); return [x, 1.0, z]; });
/** What keeps the light of the lamps over the counter and the tables of the Sorting Hall from what is under them. */
const UNDER = (() => { const S = SORTING, rad = (v: number) => f((v * Math.PI) / 180); return `float under(vec3 p, vec3 L){ if(p.y > .87 || L.y < .02) return 1.; vec2 c = p.xz+L.xz*(.95-p.y)/L.y; float r = length(c), t = atan(-c.x,c.y), hid = 0.; ${[S.counter, S.table].map((q) => `hid = max(hid, smoothstep(-.02,.02,min(min(r-${f(q.r0 - 0.08)},${f(q.r1 + 0.07)}-r),min(t-(${rad(q.from - 0.3)}),${rad(q.to + 0.3)}-t)*21.)));`).join(" ")} hid = max(hid, smoothstep(.02,-.02,distance(c,vec2(0.,${f(S.wheel.r)}))-${f(S.wheel.R)})); return 1.-hid; }`; })();
/** `lamps`: the part of the place whose lamps shine here. `within`: whether it is under the roof of the ring. */
const DRONE_LAMPS = /* glsl */ `
/** The drone's two lamps: one shines down from its keel, the other ahead. */
void droneLamps(vec3 p, vec3 n){ float a = uDrone.w-10.; vec3 way = vec3(sin(a),0.,-cos(a)), L = uDrone.xyz+vec3(0.,.33,0.)-p; float d2 = dot(L,L); if(d2 < 900. && L.y > .05){ float d = sqrt(d2); lit(n, L/d, vec3(1.,.8,.55)*uDroneRun.y*smoothstep(.45,.85,L.y/d)*26./(d2+14.)); }
  L = uDrone.xyz+vec3(0.,.86,0.)+way*1.46-p; d2 = dot(L,L); if(d2 < 3600.){ float d = sqrt(d2), c = -dot(L,normalize(way-vec3(0.,.16,0.)))/d; if(c > .8) lit(n, L/d, vec3(1.,.8,.55)*uDroneRun.y*smoothstep(.8,.97,c)*90./(d2+60.)*smoothstep(60.,35.,d)); } }`;
/** The lamps on the terrace that light the dome. The five nearest are all that can reach a place. */
const FLOOD = /* glsl */ `
void floods(vec3 p, vec3 n, float up){ float step_ = ${f((Math.PI * 2) / FLOODS.n)}, at = floor(atan(p.z,p.x)/step_);
  for(float k=-2.;k<2.5;k++){ float a = (at+k+.5)*step_; vec3 L = vec3(cos(a)*${f(FLOODS.r)}, ${f(DECK + FLOODS.high)}, sin(a)*${f(FLOODS.r)})-p; float d2 = dot(L,L); L /= sqrt(d2);
    float c = dot(-L, normalize(vec3(-cos(a)*${f(FLOODS.r - 4)}, 17., -sin(a)*${f(FLOODS.r - 4)}))); lit(n, L, vec3(1.,.79,.54)*up*44.*(.07+.93*smoothstep(.90,.995,c))/(d2+20.)); } }`;
/** The eight small lamps under the beam of the temple, each of which shines on one side of the column with the lost books and on nothing behind it. */
const SPOTS = /* glsl */ `
void spots(vec3 p, vec3 n, float up){ vec2 c = p.xz-vec2(${f(TEMPLE.x)},${f(TEMPLE.z)}); if(dot(c,c) > 12. || p.y > ${f(templeFloor + 3.1)}) return; const float S = ${f(Math.PI / 4)}; float at = floor(atan(c.y,c.x)/S);
  for(float k=-1.;k<1.5;k++){ float a = (at+k+.5)*S; vec2 d = vec2(cos(a),sin(a)); if(dot(c,d) < ${f(TEMPLE.pillar - 0.06)}) continue; vec3 L = vec3(${f(TEMPLE.x)}+d.x*${f(SPOT.r)}, ${f(templeFloor + SPOT.high)}, ${f(TEMPLE.z)}+d.y*${f(SPOT.r)})-p; float d2 = dot(L,L); L /= sqrt(d2);
    float e = dot(-L, normalize(vec3(-d.x*${f(SPOT.r - TEMPLE.pillar)}, ${f(SPOT.aim - SPOT.high)}, -d.y*${f(SPOT.r - TEMPLE.pillar)}))); lit(n, L, vec3(1.,.84,.64)*up*1.5*smoothstep(.87,.97,e)/(d2+.2)); } }`;
const LIGHT = (lamps: Shine["part"][], within: boolean) => {
  const spans = lamps.map(shines);
  return /* glsl */ `
uniform highp sampler3D uR2, uG2, uB2; uniform float uBaked, uPower;
const vec4 SHINE[${SHINES.length}] = vec4[](${SHINES.map((l) => `vec4(${[l.x, l.y, l.z, l.range].map(f).join(",")})`).join(",")}); const float BURN[${SHINES.length}] = float[](${SHINES.map((l) => f(l.down ? l.power : -l.power)).join(",")});
/** The light from all round: from the probes near the house, and from the open sky beyond them. */
void probes(vec3 p, out vec4 r, out vec4 g, out vec4 b){
  r = uAir[0]; g = uAir[1]; b = uAir[2]; vec2 h = (p.xz-(${f(G.min)}))/${f(G.size)};
  float up = ${within ? `clamp((p.y-(${f(G.within.y)}))/${f(G.within.high)}*${f(G.within.n)}, .5, ${f(G.within.n - 0.5)})` : `${f(G.within.n)}+clamp((p.y-(${f(G.open.y)}))/${f(G.open.high)}*${f(G.open.n)}, .5, ${f(G.open.n - 0.5)})`};
  float k = uBaked*${within ? "1." : `smoothstep(.49,.45,max(abs(h.x-.5),abs(h.y-.5)))*smoothstep(${f(G.open.y + G.open.high - 0.4)},${f(G.open.y + G.open.high - 1.6)},p.y)`};
  if(k > 0.){ vec3 u = vec3(h, up/${f(LAYERS)}); r = mix(r, texture(uR2,u), k); g = mix(g, texture(uG2,u), k); b = mix(b, texture(uB2,u), k); } }
${lamps[0] === "sorting" ? `uniform samplerCube uEnv2; uniform float uEnvOn; ${UNDER}` : lamps[0] === "works" ? `uniform samplerCube uEnv3; uniform float uEnvOn; ${HIDDEN}` : ""}
vec3 V; float gA; vec3 gF0, gDiffuse, gSpec;
void lit(vec3 n, vec3 l, vec3 e){
  float nl = dot(n,l); if(nl <= 0.) return; vec3 h = normalize(l+V); float nh = max(dot(n,h),0.), nv = max(dot(n,V),.02), vh = max(dot(V,h),0.);
  float a2 = gA*gA, d = nh*nh*(a2-1.)+1., k = gA*.5; float D = a2/(d*d), G = 1./((nl*(1.-k)+k)*(nv*(1.-k)+k));
  gDiffuse += e*nl; gSpec += e*nl*min(D*G*.25, 40.)*(gF0+(1.-gF0)*pow(1.-vh,5.)); }
${lamps[0] === "villa" ? FLICKER : ""}
${within ? "" : DRONE_LAMPS + FLOOD}
${lamps.includes("garden") ? `const vec3 HUES[4] = vec3[](${TINTS.map(v3).join(",")}); const int HUE_[${shines("garden")[1]}] = int[](${SHINES.slice(0, shines("garden")[1]).map((l) => l.hue ?? 0).join(",")}); ${SPOTS}` : ""}
void lamps(vec3 p, vec3 n){ float up = ${LIT[lamps[0]]}; if(up <= 0.) return;${within ? "" : " if(uDroneRun.y > .004) droneLamps(p,n); if(p.y > 10.6 && dot(p.xz,p.xz) < 130.) floods(p,n,up);"}${lamps.includes("garden") ? " spots(p,n,up);" : ""}
  ${spans.map(([a, b]) => `${lamps.includes("garden") && a === 0 ? "" : `if(p.y > ${within ? "-1." : f(DECK - 0.5)} && ${within ? "true" : `p.y < 10.5 && dot(p.xz,p.xz) < ${f((IN + 0.4) ** 2)}`})`} for(int k=${a};k<${b};k++){ vec3 L = SHINE[k].xyz-p; float range = SHINE[k].w, d2 = dot(L,L); if(d2 > range*range) continue; float d = sqrt(d2); L /= d; float w = 1.-pow(d/range,4.), cone = BURN[k] > 0. ? smoothstep(-.05,.5,L.y) : 1.;${lamps[0] === "sorting" ? " cone *= under(p,L);" : lamps[0] === "works" ? " cone *= hidden(p,L,d);" : ""} lit(n, L, ${lamps[0] === "winter" ? `mix(${v3(colourOf("winter"))},${v3(colourOf("winter", true))},uClouded)` : lamps[0] === "garden" && a === 0 ? "HUES[HUE_[k]]" : v3(colourOf(lamps[0]))}*(abs(BURN[k])*up*w*w*cone${lamps[0] === "villa" ? `*mix(1.,flicker(uTime,fract(float(k-${a})*.37)),.7)` : ""}/(d2+${lamps[0] === "villa" ? ".35" : ".03"}))); }`).join("\n  ")} }
/** Colour that the sun brings through a window of the ring: see glazing in the fragment itself. */
SUN_TINT
${lamps[0] === "villa" ? MIRRORED(ROOMS) : ""}
vec3 shade(vec3 p, vec3 n, vec3 geo, vec3 albedo, float rough, float metal, float ao){
  vec3 nx = dFdx(n), ny = dFdy(n); gA = sqrt(clamp(rough*rough*rough*rough + min(.35*(dot(nx,nx)+dot(ny,ny)),.2), 9e-6, 1.)); rough = sqrt(gA); gF0 = mix(vec3(.04), albedo, metal); gDiffuse = vec3(0.); gSpec = vec3(0.);
  ${lamps[0] === "works" ? "" : "float facing = dot(geo,uSun); if(facing > 0. && uSunColour.r > 0.){ float s = sunlight(p,geo); if(s > 0.) lit(n, uSun, uSunColour*s*tinted(p)); }"}
  lamps(p,n);${within ? "" : " ao *= overshadowed(p);"}
  vec4 r,g,b; probes(p+geo*${within ? ".4" : ".5"}, r,g,b); vec4 w = vec4(1., 2.*n);
  vec3 soft = max(vec3(dot(r,w),dot(g,w),dot(b,w)), .12*vec3(r.x,g.x,b.x));
  vec3 R = reflect(-V,n); vec4 wr = vec4(1.,2.4*R); vec3 dull = max(vec3(dot(r,wr),dot(g,wr),dot(b,wr)), .1*vec3(r.x,g.x,b.x));
  float nv = max(dot(n,V),0.); vec3 F = gF0 + (max(vec3(1.-rough),gF0)-gF0)*pow(1.-nv,5.);
  ${lamps[0] === "villa" ? "vec3 around = mirrored(p, R, rough, dull);" : lamps[0] === "sorting" ? "float sharp = uEnvOn*(1.-smoothstep(.34,.62,rough)); vec3 around = sharp > 0. ? mix(dull, textureLod(uEnv2, R, rough*8.5).rgb, sharp) : dull;" : lamps[0] === "works" ? "float sharp = uEnvOn*(1.-smoothstep(.36,.66,rough)); vec3 around = sharp > 0. ? mix(dull, textureLod(uEnv3, R, rough*8.5).rgb, sharp) : dull;" : within ? "vec3 around = dull;" : "float sharp = 1.-smoothstep(.3,.7,rough); vec3 around = sharp > 0. ? mix(dull, textureLod(uSky, vec3(R.x,max(R.y,-.1),R.z), rough*7.).rgb, sharp*smoothstep(-.25,.15,R.y)) : dull;"}
  float hide = clamp(pow(nv+ao, 1.+rough*2.)-1.+ao, 0., 1.);
  return (gDiffuse*mix(1.,ao,.35) + soft*ao)*albedo*(1.-metal) + gSpec*mix(1.,ao,.5) + around*F*hide*(1.-.4*rough); }
`; };

/** The light of the garden, for the ground, the water and what grows. */
export const GARDEN_LIGHT = LIGHT(["garden"], false).replace("SUN_TINT", "vec3 tinted(vec3 p){ return vec3(1.); }");

/** The colours of a leaded window, and what the sun throws through it on to the floor. */
export const STAINED = /* glsl */ `
uniform highp sampler2DArray uStained;
`;
/** For the inside of the wings: which window the sun came through, and where. `uLights`: middle of each and its design; `uLightSize`: outward direction, half its breadth, and its height. */
export const LIGHTS_MAX = 36;
const TINTED = /* glsl */ `
uniform vec4 uLights[${LIGHTS_MAX}], uLightWay[${LIGHTS_MAX}]; uniform int uLightCount;
vec3 tinted(vec3 p){ if(p.y > 5.35) return vec3(1.);
  for(int k=0;k<uLightCount;k++){ vec3 o = vec3(uLightWay[k].x, 0., uLightWay[k].y); float c = dot(o,uSun); if(c < .02) continue; float t = dot(uLights[k].xyz-p, o)/c; if(t < 0.) continue;
    vec3 q = p+uSun*t-uLights[k].xyz; float u = dot(q, vec3(o.z,0.,-o.x)), w = uLightWay[k].z, h = uLightWay[k].w; if(abs(u) > w || q.y < 0. || q.y > h) continue;
    vec4 g = textureLod(uStained, vec3(u/w*.5+.5, q.y/h, uLights[k].w), 1.6+min(t*.42, 3.2)); return g.rgb*g.rgb*1.5*g.a+.015; }
  return vec3(1.); }`;

/** The light of the winter garden, for what grows in it. */
export const WINTER_LIGHT = `${STAINED} ${LIGHT(["winter"], true).replace("SUN_TINT", TINTED)}`;

/** Weather on stone: streaks under ledges, green at the foot. `s` runs along the wall. */
const WEATHER = /* glsl */ `
float drip(float s, float y){ float a = texture(uTex, vec2(s*.31, y*.018)).z, b = texture(uTex, vec2(s*1.7, y*.05+.3)).z; return smoothstep(.42,.72,a*.6+b*.45); }
vec3 weather(vec3 c, float s, inout float rough){
  float y = vP.x > 40. && vP.z < -40. ? vP.y-${f(OBSERVATORY.floor)} : vP.y, streak = drip(s,y)*(smoothstep(2.2,5.0,y)*step(y,5.05)*.55 + smoothstep(12.2,14.1,y)*step(y,14.2)*.5 + smoothstep(7.6,10.1,y)*step(y,10.3)*.3 + .12);
  c *= 1.-streak*vec3(.42,.44,.47); float moss = smoothstep(.75,-.6,y)*smoothstep(.35,.62,texture(uTex, vec2(s*.5,y*.6)).z+.12*smoothstep(.1,-.5,y));
  c = mix(c, vec3(.09,.11,.045), moss*.55); rough = mix(rough,.95,moss*.5); return c; }
`;
const STONE_RAMP = "ramp(vec3(.32,.27,.195), vec3(.545,.48,.37), vec3(.7,.635,.52),";

export const OUT: Record<string, string> = {
  ashlar: /* glsl */ `
    vec4 t = texture(uTex, vU*.6), big = texture(uTex, vec2(vU.x*.05+vN.x, vP.y*.06+vN.z)); vec2 s = vec2(1.06,.49); float row = (vP.y+1.4)/s.y; vec2 q = vec2(vU.x/s.x+.5*mod(floor(row),2.), row), id = floor(q), e = s*.5-abs((fract(q)-.5)*s);
    float d = min(e.x,e.y), joint = seam(d), h = hash(id+vD.y*90.), away = length(fwidth(vP)); albedo = ${STONE_RAMP} t.z*.75+big.z*.4-.09+(h-.5)*.26); albedo *= mix(vec3(1.,.97,.92), vec3(.97,1.,1.02), fract(h*17.)); albedo *= 1.-.62*joint;
    // The edges of the blocks are drawn back a little.
    float edge = smoothstep(.028,.006,d)*smoothstep(.03,.01,away); vec2 way = e.x < e.y ? vec2(sign(fract(q.x)-.5),0.) : vec2(0.,sign(fract(q.y)-.5)); rough = clamp(t.w+.1,0.,1.); n = bumped(n, vU, (t.xy*2.-1.)*.8 + way*edge*.75); albedo = weather(albedo, vU.x, rough); ao = vD.x;`,
  dressed: /* glsl */ `
    vec4 t = texture(uTex, vU*.55); float big = texture(uTex, vP.xz*.11+vP.y*.07).z; albedo = ${STONE_RAMP} t.z*.7+big*.35+.02+(vD.y-.5)*.14); rough = clamp(t.w+.08,0.,1.);
    // Dust and lichen lie on what looks up, soot under what juts out.
    float up = smoothstep(.55,.95,geo.y), lichen = smoothstep(.56,.7,texture(uTex, vP.xz*.9+vP.y).z); albedo *= 1.-.32*up; albedo = mix(albedo, vec3(.34,.35,.2), up*lichen*.45); albedo *= 1.-.28*smoothstep(-.4,-.95,geo.y);
    n = bumped(n, vU, (t.xy*2.-1.)*.6); albedo = weather(albedo, vP.x*.8+vP.z*.6, rough); ao = vD.x;`,
  lead: /* glsl */ `
    float round_ = length(vP.xz) < 9.5 ? atan(vP.z,vP.x)*9. : vU.y; float a = texture(uTex, vec2(round_*.35, vU.x*.035)+vD.y).z, b = texture(uTex, vU*.6).z, c = texture(uTex, vU*2.3+.4).z; albedo = mix(vec3(.17,.185,.2), vec3(.36,.385,.4), smoothstep(.3,.75,a*.65+b*.4)); albedo = mix(albedo, vec3(.23,.29,.26), smoothstep(.55,.8,b)*.35);
    float lap = seam(abs(fract(vU.x/1.9+hash(vec2(floor(vU.y*1.2),3.))*.0)-.5)*1.9-.93); albedo *= 1.-.45*max(0.,lap); metal = .35; rough = .5+.2*(c-.5)+.1*a; n = bumped(n, vU, vec2(b-.5,c-.5)*.35);`,
  paving: /* glsl */ `
    vec2 q = vP.xz; float row = floor(q.y/.62), w = .62+.5*hash(vec2(row,4.)); float x = q.x/w+hash(vec2(row,9.))*7.; vec2 id = vec2(floor(x),row), e = vec2((.5-abs(fract(x)-.5))*w, (.5-abs(fract(q.y/.62)-.5))*.62); float joint = seam(min(e.x,e.y)-.002), h = hash(id);
    vec4 t = texture(uTex, q*.5+h*7.), t2 = texture(uTex, q*.08); albedo = ramp(vec3(.22,.2,.165), vec3(.4,.365,.305), vec3(.54,.5,.42), t.z*.7+t2.z*.4-.05+(h-.5)*.3); float damp = smoothstep(.5,.75,t2.z); rough = clamp(t.w-.05-damp*.15,.3,1.);
    albedo *= 1.-.12*damp; albedo = mix(albedo, vec3(.09,.105,.05), joint*(.45+.5*t2.z)); n = bumped(n, q, (t.xy*2.-1.)*.55); ao = vD.x;`,
  tiles: /* glsl */ `
    // Encaustic tiles in rings: a field of eight-pointed stars between borders.
    float r = length(vP.xz), g = atan(vP.z,vP.x)/6.2831853; vec3 cream = vec3(.56,.5,.385), clay = vec3(.33,.115,.05), slate = vec3(.045,.055,.07), green = vec3(.07,.13,.09), c = cream; float joint = 0., id;
    float d = min(r-${f(DRUM)}, ${f(IN - 0.13)}-r);
    if(d < .3){ float n1 = floor(r*8.4+.5)*4.; vec2 q = vec2(g*n1, clamp(d/.3,0.,1.)); float k = abs(fract(q.x)-.5)*2., cell = 6.2831853*r/n1; id = floor(q.x); c = q.y < .16 || q.y > .84 ? slate : (k < 1.-abs(q.y-.5)/.34 ? clay : cream); joint = max(seam(abs(q.y-.16)*.3), max(seam(abs(q.y-.84)*.3), seam((.5-abs(fract(q.x)-.5))*cell*.6))); }
    else { float ring = floor((r-${f(DRUM + 0.3)})/.6667), rm = ${f(DRUM + 0.3)}+(ring+.5)*.6667, count = floor(rm*6.2831853/.6667+.5); vec2 q = vec2(fract(g*count)-.5, fract((r-${f(DRUM + 0.3)})/.6667)-.5), a = abs(q); id = floor(g*count)*7.+ring*131.;
      float star = max(a.x+a.y*.4142, a.y+a.x*.4142), star2 = max((a.x+a.y)*.7071+abs(a.x-a.y)*.2929, 0.), s1 = min(star, star2), oct = max(max(a.x,a.y),(a.x+a.y)*.7071), corner = (1.-a.x-a.y);
      c = corner < .3 ? slate : oct < .13 ? cream : oct < .185 ? slate : s1 < .335 ? clay : oct < .46 ? cream : green;
      float cell = .6667; joint = max(seam(abs(corner-.3)*cell*.7), max(seam(abs(oct-.185)*cell), max(seam(abs(s1-.335)*cell), max(seam(abs(oct-.13)*cell), seam(abs(oct-.46)*cell))))); joint = max(joint, seam((.5-max(a.x,a.y))*cell)); }
    vec4 t = texture(uTex, vP.xz*.9+id); float h = hash(vec2(id,2.)), wide = texture(uTex, vP.xz*.13).z; albedo = c*(.8+.4*t.z)*(1.+(h-.5)*.18); albedo *= 1.-.5*joint; rough = clamp(.3+.35*(t.w-.6)+.25*(wide-.5)+joint*.4,.16,.9); n = bumped(n, vP.xz, (t.xy*2.-1.)*.06);`,
  soil: /* glsl */ ` vec4 t = texture(uTex, vP.xz*2.1), t2 = texture(uTex, vP.xz*6.); albedo = mix(vec3(.018,.012,.008), vec3(.07,.048,.032), t.z*.6+t2.z*.5-.1); rough = .95; n = bumped(n, vP.xz, (t.xy*2.-1.)*1.6);`,
  terra: /* glsl */ ` vec4 t = texture(uTex, vU*1.3); float salt = smoothstep(.5,.75,texture(uTex, vU*vec2(.7,2.)+vD.y).z); albedo = mix(vec3(.4,.165,.085), vec3(.5,.36,.26), salt*.45)*(.7+.6*t.z); rough = .85; n = bumped(n, vU, (t.xy*2.-1.)*.4);`,
  // Copper that the rain has turned green, in sheets with standing seams: streaked on its way down, and brown where the rain does not wash it.
  patina: /* glsl */ ` vec4 t = texture(uTex, vU*.6); float run_ = texture(uTex, vec2(vU.y*1.1+vD.y*7., vU.x*.09)).z, big = texture(uTex, vU*.13+.3).z; albedo = mix(vec3(.10,.235,.185), vec3(.235,.43,.345), smoothstep(.25,.8,t.z*.35+run_*.5+big*.3)); albedo = mix(albedo, vec3(.085,.07,.045), smoothstep(.62,.86,run_*.6+big*.5)*.55); rough = .62+.2*(t.z-.5); metal = .1; n = bumped(n, vU, (t.xy*2.-1.)*.3); ao = vD.x;`,
  // Blue glass with gold stars, lit from within when it is dark.
  night: /* glsl */ ` vec2 q = vU*vec2(max(vD.z,.3),max(vD.w,.3))*7.; vec2 id = floor(q), e = fract(q)-.5-(vec2(hash(id+vD.x*3.1),hash(id+7.+vD.x))-.5)*.6; float sz = hash(id+19.+vD.x), s_ = step(.45,sz)*smoothstep(.02,0.,length(e)-.035-.09*pow(sz,4.)); albedo = mix(vec3(.006,.014,.05), vec3(.9,.62,.25), s_); metal = s_; rough = mix(.08,.3,s_); glow = mix(vec3(.006,.022,.11)*(.6+.8*texture(uTex,vU*.7+vD.x).z), vec3(1.,.72,.36)*.9, s_)*uDark;`,
  white: /* glsl */ ` float t = texture(uTex, vU*1.4).z, rust = smoothstep(.68,.82,texture(uTex, vU*.6+vP.y*.2).z); albedo = mix(vec3(.66,.67,.61)*(.88+.2*t), vec3(.26,.13,.06), rust*.35); rough = .38+.2*t; ao = vD.x;`,
  gilt: /* glsl */ ` float t = texture(uTex, vU*2.1).z; albedo = mix(vec3(.95,.66,.25), vec3(.62,.38,.13), smoothstep(.45,.8,t)); metal = 1.; rough = .26+.16*t;`,
  brass: BODY.brass, iron: BODY.iron, oak: BODY.oak,
  // Bricks in lime mortar, headers and stretchers by turns, and plaster over them as far as it has come (vX.x).
  brick: /* glsl */ `
    float row = vU.y/.0758; vec2 id; id.y = floor(row); bool head_ = mod(id.y,2.) > .5; float w = head_ ? .1165 : .233, x = vU.x/w+(head_ ? .25 : 0.); id.x = floor(x)+(head_ ? 500. : 0.); vec2 e = vec2((.5-abs(fract(x)-.5))*w, (.5-abs(fract(row)-.5))*.0758); float d = min(e.x,e.y), away = length(fwidth(vU)), h = hash(id+floor(vD.y*50.)); vec4 t = texture(uTex, vU*1.7+h), big = texture(uTex, vU*.09+vD.y);
    float mortar = 1.-smoothstep(.0035,.0065+away*.7,d); albedo = mix(mix(vec3(.31,.135,.078), vec3(.42,.235,.135), fract(h*7.)), vec3(.17,.085,.065), step(.86,h))*(.62+.75*t.z)*(.85+.3*big.z); albedo = mix(albedo, vec3(.47,.43,.36)*(.75+.5*t.z), mortar*.92); rough = .92; vec2 way = e.x < e.y ? vec2(sign(fract(x)-.5),0.) : vec2(0.,sign(fract(row)-.5)); n = bumped(n, vU, (t.xy*2.-1.)*.7+way*smoothstep(.011,.005,d)*smoothstep(.02,.004,away)*.9);
    // The edge of the plaster runs on from one length of wall to the next.
    float round_ = atan(vP.z,vP.x)*length(vP.xz), edge = vX.x*1.5-.28+(texture(uTex, vec2(round_*.075,vP.y*.05)).z-.5)*1.5-vP.y*.075+(texture(uTex, vec2(round_*.09,vP.y*.09)).z-.5)*.3; float on = smoothstep(-.004,.004+away*.4,edge); if(on > 0.){ vec4 q = texture(uTex, vU*.45+.3), q2 = texture(uTex, vU*vec2(.16,.4)); float damp = smoothstep(.5,.2,texture(uTex, vU*.07+.6).z+vP.y*.02); vec3 c = mix(vec3(.62,.585,.51), vec3(.5,.46,.385), damp*.7)*(.86+.16*q.z+.14*q2.z); albedo = mix(albedo, c, on); rough = mix(rough,.85,on); vec3 flat_ = bumped(geo, vU, (q2.xy*2.-1.)*.28); n = normalize(mix(n,flat_,on)); float lip = smoothstep(.05,0.,edge)*on; albedo *= 1.-.18*lip; } ao = vD.x*mix(.55,1.,smoothstep(0.,.5,vP.y));`,
  plaster: /* glsl */ ` vec4 q = texture(uTex, vU*.45+vD.y), q2 = texture(uTex, vU*vec2(.16,.4)+vD.y); albedo = vec3(.64,.605,.53)*(.84+.18*q.z+.14*q2.z); rough = .85; n = bumped(n, vU, (q2.xy*2.-1.)*.22); ao = vD.x;`,
  // The painted turret (frieze.ts): blocks of stone drawn in red with a flower in each, a cloth that hangs along the stairs under a border of leaves, and above everything a night sky with gold stars.
  fresco: /* glsl */ ` vec2 c_ = vP.xz-vec2(${TURRETS[STORIED].x.toFixed(4)},${TURRETS[STORIED].z.toFixed(4)}); float deg = mod(atan(c_.y,c_.x)-${TURRETS[STORIED].a.toFixed(5)}, 6.2831853)*57.29578, side = floor(deg/45.+.5), off = deg-side*45.; side = mod(side,8.); vec2 q = vec2(side*${(2 * TURRET.inner * Math.tan(Math.PI / 8)).toFixed(4)}+${TURRET.inner.toFixed(3)}*tan(off/57.29578), vP.y); bool over = abs(geo.y) > .2; vec2 c2 = c_*(1.+max(0.,9.9-vP.y)*.55/max(length(c_),.4)); float w = length(fwidth(vP))*.7;
    float high = (deg >= 150. ? deg > 180. || vP.y < 5.2 ? deg-150. : deg+210. : deg+210.)*${(DECK / 390).toFixed(6)}; if(deg > 180. && deg < 219. && vP.y > ${(DECK - 0.05).toFixed(2)}) high = ${DECK.toFixed(2)}; float e = vP.y-high; if(e < -.04) e = vP.y;
    vec4 t = texture(uTex, q*.45), t2 = texture(uTex, q*vec2(.16,.4)+.3); float age = .62+.38*smoothstep(.25,.6,t2.z); vec3 red_ = vec3(.36,.085,.045), gold_ = vec3(.56,.36,.11), leaf_ = vec3(.085,.17,.1); albedo = vec3(.67,.6,.46)*(.84+.18*t.z+.14*t2.z); rough = .86;
    vec2 b = vec2(q.x/.42+.5*mod(floor(q.y/.21),2.), q.y/.21), f = fract(b)-.5, d = (.5-abs(f))*vec2(.42,.21), o_ = f*vec2(.42,.21); float m = min(d.x,d.y), turn = atan(o_.y,o_.x), far = length(o_), pair = mod(floor(b.x)+floor(b.y),2.);
    albedo = mix(albedo, red_, (1.-smoothstep(.0016,.0016+w,abs(m-.0075)))*.8*age*smoothstep(.02,.004,w)); float petal = .031*(.55+.45*abs(cos(turn*2.5+.4))); albedo = mix(albedo, pair > .5 ? red_ : leaf_*1.3, (1.-smoothstep(petal-w*.5,petal+w*.5,far))*.85*age); albedo = mix(albedo, gold_, 1.-smoothstep(.008,.008+w,far));
    if(e < 1.13 && !over){
      float x = q.x/.3, h = fract(x)-.5, hem = .955-.06*(1.-4.*h*h), fold = .5+.5*cos(h*12.566+sin(e*4.+floor(x)*2.)*.7); vec3 cloth = mix(vec3(.3,.035,.03), vec3(.47,.085,.055), fold); vec2 i = vec2(q.x/.1, e/.1+.5*mod(floor(q.x/.1),2.)), j = (fract(i)-.5)*.1; float a = atan(j.y,j.x), r_ = length(j); cloth = mix(cloth, gold_*(.7+.6*fold), 1.-smoothstep(-w*.5,w*.5,r_-.019*(.6+.4*abs(cos(a*2.))))); cloth = mix(cloth, mix(vec3(.035,.07,.17), gold_, step(.5,fract(q.x/.05))), step(.03,e)*step(e,.1)); cloth = mix(cloth, gold_, 1.-smoothstep(.004,.004+w,min(abs(e-.03),abs(e-.1)))); cloth = mix(cloth, gold_*1.1, 1.-smoothstep(.006,.006+w,abs(e-hem)));
      albedo = mix(albedo, cloth*(.8+.35*t.z), 1.-smoothstep(hem,hem+w,e));
      float v = e-1.05, wave = .02*sin(q.x*26.), band = step(abs(v),.062); vec3 rib = vec3(.68,.58,.38); rib = mix(rib, leaf_, 1.-smoothstep(.004,.004+w,abs(v-wave))); float lx = q.x/.1208, way = mod(floor(lx),2.)*2.-1.; vec2 l = vec2((fract(lx)-.5)*.1208, v+.012*way); rib = mix(rib, way > 0. ? red_ : leaf_*1.5, 1.-smoothstep(-w*.5,w*.5,length(l*vec2(1.,1.7))-.021)); rib = mix(rib, red_, smoothstep(.05,.05+w,abs(v))); albedo = mix(albedo, rib*(.82+.3*t.z), band); }
    float rim = 8.62+.045*abs(sin(q.x*8.52)), s_ = vP.y-rim; if(over || s_ > -.09){
      if(!over && s_ < 0.) albedo = (s_ < -.06 ? red_ : s_ < -.03 ? vec3(.68,.58,.38) : gold_)*(.82+.3*t.z); else { vec2 k = (over ? c2 : q)/.235, id = floor(k), j = fract(k)-.5-(vec2(hash(id+3.1),hash(id+7.7))-.5)*.5; float sl = length(j), sr = .09+.11*hash(id+1.3), star = 1.-smoothstep(-w*2.,w*2.,sl-sr*(.36+.64*pow(abs(cos(atan(j.y,j.x)*4.)),5.)));
        albedo = vec3(.022,.05,.16)*(.7+.5*t.z+.35*t2.z); albedo = mix(albedo, vec3(.9,.62,.25), star); metal = star*.85; rough = mix(.86,.36,star); } }
    n = bumped(n, q, (t2.xy*2.-1.)*.2); ao = vD.x;`,
  deal: /* glsl */ ` vec4 t = texture(uTex, vU*vec2(.55,1.)+vD.y*7.); albedo = ramp(vec3(.21,.125,.06), vec3(.41,.275,.15), vec3(.56,.42,.255), t.z*.85+.12+(vD.y-.5)*.3); float saw = texture(uTex, vU*vec2(3.1,.23)+vD.y).z; albedo *= .88+.2*saw; if(geo.y < -.9 && vP.y > 5.6){ float b = fract(length(vP.xz)/.19); albedo *= .62+.38*smoothstep(0.,.05,min(b,1.-b)); albedo *= .8+.4*hash(vec2(floor(length(vP.xz)/.19),3.)); } rough = clamp(t.w+.2,.5,.95); n = bumped(n, vU, (t.xy*2.-1.)*.55); ao = vD.x;`,
  // Oak that has stood in the rain for years.
  teak: /* glsl */ ` vec4 t = texture(uTex, vU*vec2(.6,1.)+vD.y*7.); float wet = texture(uTex, vP.xz*.8+vP.y).z; albedo = ramp(vec3(.12,.1,.08), vec3(.27,.25,.215), vec3(.42,.405,.36), t.z*.8+.14+(vD.y-.5)*.3); albedo = mix(albedo, vec3(.12,.135,.075), smoothstep(.6,.8,wet)*.4); rough = clamp(t.w+.25,.6,.95); n = bumped(n, vU, (t.xy*2.-1.)*.8); ao = vD.x;`,
  written: /* glsl */ ` float a = texture(uWords, vU).r; if(vX.x < .5){ a *= smoothstep(.25,.6,texture(uTex, vP.xz*1.1).z)*.85+.1; if(a < .06) discard; albedo = mix(vec3(.36,.325,.27), vec3(.78,.79,.8), a); rough = .95; } else if(vX.x < 1.5){ if(a < .3) discard; albedo = vec3(.03,.022,.015); rough = .7; } else { if(a < .4) discard; albedo = vX.x < 2.5 ? vec3(1.6,1.12,.44) : vX.x < 3.5 ? vec3(.02,.085,.05) : vec3(.72,.04,.02); rough = vX.x < 2.5 ? .4 : .7; }`,
  leather: /* glsl */ ` vec4 t = texture(uTex, vU*1.6); albedo = vX.x > .5 ? ramp(vec3(.006,.022,.012),vec3(.018,.058,.034),vec3(.04,.1,.062),t.z) : ramp(vec3(.03,.008,.006),vec3(.085,.02,.014),vec3(.15,.045,.028),t.z); rough = max(t.w+.02,.5); n = bumped(n,vU,(t.xy*2.-1.)*.5);`,
  // The lobby: grey limestone. vX.x says how it is laid (0 in courses along a wall, 1 as one piece, 2 as one stone after another along a rib or a pier, 3 in the webs of a vault), and vX.y how much lies in shadow there.
  grey: /* glsl */ `
    vec4 t = texture(uTex, vU*.52+vD.y), big = texture(uTex, vec2(vP.x+vP.z, vP.y-vP.z*.6)*.071), fine = texture(uTex, vU*2.3); float joint = 0., h = vD.y, d = 1., cut = vX.x, away = length(fwidth(vP)); vec2 way = vec2(0.);
    if(cut < .5){ vec2 s = vec2(.78,.32); float row = vP.y/s.y; vec2 q = vec2(vU.x/s.x+.5*mod(floor(row),2.)+.17*hash(vec2(floor(row),3.)), row), id = floor(q), e = s*.5-abs((fract(q)-.5)*s); d = min(e.x,e.y); h = hash(id+floor(vD.y*90.)); way = e.x < e.y ? vec2(sign(fract(q.x)-.5),0.) : vec2(0.,sign(fract(q.y)-.5)); }
    else if(cut > 2.5){ vec2 s = vec2(.46,.17); float row = vU.y/s.y; vec2 q = vec2(vU.x/s.x+.5*mod(floor(row),2.)+.2*hash(vec2(floor(row),5.)), row), id = floor(q), e = s*.5-abs((fract(q)-.5)*s); d = min(e.x,e.y); h = hash(id+floor(vD.y*90.)); way = e.x < e.y ? vec2(sign(fract(q.x)-.5),0.) : vec2(0.,sign(fract(q.y)-.5)); }
    else if(cut > 1.5){ float s = .34, q = vU.x/s+vD.y*3.; d = (.5-abs(fract(q)-.5))*s; h = hash(vec2(floor(q),floor(vD.y*90.))); way = vec2(sign(fract(q)-.5),0.); }
    joint = seam(d); float tone = t.z*.72+big.z*.42-.07+(h-.5)*(cut < .5 || cut > 2.5 ? .24 : .13);
    albedo = ramp(vec3(.2,.197,.187), vec3(.415,.41,.387), vec3(.585,.578,.545), tone); albedo *= mix(vec3(1.02,1.,.965), vec3(.965,.99,1.03), fract(h*13.)); albedo *= 1.-.5*joint*(cut > .9 && cut < 1.1 ? 0. : 1.);
    // Water has come through in places, long ago, and smoke has settled over the lamps.
    float stain = smoothstep(.6,.82,texture(uTex, vec2(vP.x-vP.z, vP.y*.45)*.17+.3).z); albedo = mix(albedo, albedo*vec3(.7,.68,.63), stain*.55); albedo *= 1.-.1*smoothstep(3.9,5.4,vP.y);
    float edge = smoothstep(.02,.005,d)*smoothstep(.03,.008,away); rough = clamp(t.w+.12+.1*(fine.z-.5),.45,1.); n = bumped(n, vU, (t.xy*2.-1.)*.62+(fine.xy*2.-1.)*.2+way*edge*.55); ao = vD.x*(1.-vX.y)*mix(.62,1.,smoothstep(0.,.42,vP.y));`,
  // Eight-sided flags with small dark squares between them, worn smooth along the ways.
  flags: /* glsl */ `
    vec2 q = vP.xz/.64, id = floor(q), a = abs(fract(q)-.5); float corner = 1.-a.x-a.y, dark = step(corner,.2), side = (.5-max(a.x,a.y))*.64, slant = abs(corner-.2)*.64*.7071, d = dark > .5 ? slant : min(side,slant); if(dark > .5) id = floor(q+.5)+91.; float joint = seam(d), h = hash(id);
    vec4 t = texture(uTex, vP.xz*.62+h*5.), t2 = texture(uTex, vP.xz*.085), t3 = texture(uTex, vP.xz*2.1); float r = length(vP.xz), worn = max(smoothstep(1.7,.4,abs(vP.z)), smoothstep(2.2,.8,abs(r-19.2)));
    vec3 pale = ramp(vec3(.2,.197,.187), vec3(.345,.34,.322), vec3(.5,.49,.46), t.z*.75+t2.z*.35-.05+(h-.5)*.34), slate = mix(vec3(.035,.038,.042), vec3(.085,.09,.095), t.z*.8+(h-.5)*.4); albedo = mix(pale, slate, dark); albedo *= 1.-.55*joint; rough = clamp(mix(.62,.36,worn*.8)+.3*(t.w-.6)+.16*(t3.z-.5)-dark*.08,.2,.95);
    n = bumped(n, vP.xz, (t.xy*2.-1.)*mix(.3,.12,worn)); ao = mix(.55,1.,smoothstep(0.,.5,min(r-13.36,25.3-r)));`,
  // Wool, knotted: near by one sees the knots, each of one colour. vD.x says which carpet it is; vX is half its length and breadth, vU the place on it.
  carpet: /* glsl */ `
    vec2 k = vU/.0036, cell = (floor(k)+.5)*.0036; float away = length(fwidth(vU)), near = smoothstep(.0032,.0009,away); vec2 q = mix(vU, cell, near), gx = dFdx(vU), gy = dFdy(vU); vec3 c; float which = vD.x, B = which > 1.5 ? .25 : .34;
    if(which > .5 && which < 1.5){ vec2 u = abs(q)/vX.x; c = textureGrad(uWoven, vec3(u,2.), gx/vX.x, gy/vX.x).rgb; }
    else { vec2 e = vX-abs(q); float d = min(e.x,e.y);
      if(d < B){ bool ends = e.x < e.y; float s = ends ? q.y : q.x, half_ = (ends ? vX.y : vX.x), wide = B*2.7, n_ = max(1.,floor(half_*2./wide+.5)), f_ = n_/(half_*2.); vec2 u = vec2((s+half_)*f_, d/B); vec2 g = vec2(f_, 1./B); c = textureGrad(uWoven, vec3(u,1.), (ends ? gx.yx : gx)*g, (ends ? gy.yx : gy)*g).rgb; }
      else { float T = which > 1.5 ? .84 : 1.28; c = textureGrad(uWoven, vec3(q/T+.5, which > 1.5 ? 3. : 0.), gx/T, gy/T).rgb; } }
    c *= c; c = mix(vec3(dot(c,vec3(.3,.6,.1))), c, .87)*.88; vec2 f_ = fract(k)-.5; float h = hash(floor(k)), row = texture(uTex, vec2(q.y*.35+vD.x, .3+q.x*.02)).z, lay = texture(uTex, vU*.8).z, bald = smoothstep(.55,.8,texture(uTex, vU*.23+.4).z);
    albedo = c*(.8+.42*row)*(.86+.3*lay)*mix(1.,.82+.36*h,near); albedo = mix(albedo, albedo*.8+vec3(.025,.02,.014), bald*.3); albedo *= mix(1., .68+.42*smoothstep(.5,.1,length(f_)), near); rough = .95;
    n = bumped(n, vU, near*(f_*vec2(1.5,1.2)+(h-.5)*.5)+(lay-.5)*.35); albedo *= 1.+.5*pow(1.-max(dot(n,V),0.),3.); if(geo.y < .5) albedo = c*.45;`,
  // A volume of the General Catalogue: leather with four raised bands, gold lines beside them, two dark labels and small ornaments between.
  tome: /* glsl */ `
    vec3 S = vSize.xyz; float part = vD.z, y = vB.y+S.y*.5, x = vB.x, deep = S.z*.5-vB.z; bool back = deep < .0088; vec2 uv = back ? vB.yx : vB.yz; vec4 t = texture(uTex, uv*3.3+vD.y*7.);
    float c = S.y/5., row = floor(y/c), mid = (row+.5)*c, k = floor(y/c+.5), d = abs(y-k*c), size = min((S.x-.007)/128., (c-.018)/98.); vec2 px = vec2(x/size+64., (mid-y)/size+(row > 2.5 ? 48. : 128.)), gx = dFdx(px)/4096., gy = dFdy(px)/4096.;
    if(part > .5){ float leaf_ = texture(uTex, vec2(vB.x*31., vB.z*.7)).z; albedo = vec3(.5,.42,.3)*(.6+.55*leaf_); rough = .9; ao = .55; }
    else { albedo = vTint*(.62+.8*t.z); rough = clamp(t.w-.02,.33,.8); n = bumped(n, uv, (t.xy*2.-1.)*.35); float gold = 0.;
      if(back){ bool band = k > .5 && k < 4.5; float s = sign(y-k*c); if(band){ n = normalize(n+vec3(0.,s*1.25*smoothstep(.0012,.004,d)*smoothstep(.0078,.0052,d),0.)); albedo *= 1.+.35*smoothstep(.004,.001,d)-.4*smoothstep(.0052,.0066,d)*smoothstep(.0098,.0075,d); }
        float e = band ? d : d-.004; gold = max(line(e-.0104,.0005), line(e-.0082,.0003)); bool one = row > 2.5 && row < 3.5, two = row > .5 && row < 1.5; float side = S.x*.5-abs(x);
        if(one || two){ float in_ = min(side-.0032, c*.5-.0125-abs(y-mid)); float on = smoothstep(-.0004,.0004,in_); albedo = mix(albedo, vLook.x > .5 ? vec3(.012,.034,.02)*(.6+.8*t.z) : vec3(.018,.014,.013)*(.6+.8*t.z), on); gold = max(gold, line(in_-.0011,.00035)*on);
          if(px.x > 1. && px.x < 127. && (one ? px.y > 2. && px.y < 95. : px.y > 97. && px.y < 158.)) gold = max(gold, smoothstep(.22,.62,textureGrad(uLetters, vec3((vSlot.xy*vec2(128.,160.)+px)/4096., vSlot.z), gx, gy).r)*on); }
        else { vec2 q = vec2(x, y-mid)/min(.0145,S.x*.36); float r = length(q), a = atan(q.y,q.x), petal = abs(cos(a*2.)), f = max(fwidth(r),.02); gold = max(gold, (1.-smoothstep(.0,f,abs(r-.25-.62*petal*petal)-.045))*step(r,1.1)); gold = max(gold, 1.-smoothstep(.13,.13+f,r)); }
        gold *= .55+.45*smoothstep(.2,.5,texture(uTex, uv*5.+.3).z); ao = mix(.45,1.,smoothstep(.0,.055,.372-y))*mix(.6,1.,smoothstep(0.,.005,side)); }
      else ao = mix(.12,.75,smoothstep(.06,0.,deep));
      albedo = mix(albedo, vec3(.98,.7,.3), gold); metal = gold; rough = mix(rough,.3,gold); }`,
  velvet: /* glsl */ ` vec4 t = texture(uTex, vU*1.7+vD.y); float lay = texture(uTex, vP.xz*1.1+vP.y).z; albedo = mix(vec3(.13,.008,.01), vec3(.3,.022,.022), lay)*(.85+.3*t.z); n = bumped(n, vU, (t.xy*2.-1.)*.3); albedo *= .72+1.5*pow(1.-max(dot(n,V),0.),2.2); rough = .92; ao = vD.x;`,
  glow: /* glsl */ ` glow = (vX.y < .5 ? vec3(1.,.7,.42) : vX.y < 1.5 ? vec3(.55,.04,.012) : vX.y < 2.5 ? vec3(.3,.86,.95) : vec3(.42,.95,.34))*7.*LAMPS_ON*vX.x + vec3(.62,.6,.53)*(1.-LAMPS_ON)*2.2; albedo = vec3(0.);`,
  shade: /* glsl */ ` if(vX.x > .5){ albedo = vec3(.8,.78,.7); rough = .5; glow = vec3(1.,.66,.34)*1.5*LAMPS_ON; } else { albedo = vec3(.006,.045,.024); rough = .1; glow = mix(vec3(.004,.03,.014), vec3(.03,.09,.032), .5)*LAMPS_ON; }`,
  // A window of the turrets, the attic and the dome: dark by day, and lamplight behind it later.
  lit: /* glsl */ `
    float lead_ = max(line(fract(vU.x*3.)-.5+.5*0.,.0), 0.); vec2 q = abs(fract(vec2(vU.x*2.,vU.y*max(3.,floor(vX.y/max(vX.x,.2)*2.))))-.5); lead_ = max(1.-smoothstep(.03,.06,.5-q.x), 1.-smoothstep(.03,.06,.5-q.y)); if(vD.x < .5 && vX.x <= 0.) lead_ = 0.;
    albedo = mix(vec3(.012,.014,.016), vec3(.02), lead_); rough = mix(.07,.6,lead_); float h = hash(floor(vP.xz*3.)+floor(vP.y)); n = normalize(n+vec3(h-.5,fract(h*7.)-.5,fract(h*13.)-.5)*.018); // Nobody is up there between the two domes: only a little of the red of the room below comes through. The lantern on top is lit, and in the turrets a single lamp burns.
    float mid_ = step(dot(vP.xz,vP.xz), 100.); glow = (mid_ < .5 ? vec3(1.,.50,.19)*.2 : vP.y < 24. ? vec3(.50,.14,.12)*.11 : vec3(1.,.6,.27)*.9)*uDark*(1.-lead_)*(.75+.35*h);`,
  // The leaded windows of the ring. Whoever is outside sees the glass from its front.
  stained: /* glsl */ `
    vec4 g = texture(uStained, vec3(vU, vD.x)); float t = texture(uTex, vU*vX*1.3).z, wave = texture(uTex, vU*vX*vec2(.6,.35)+.2).z; vec3 out_ = normalize(vN); bool from = gl_FrontFacing; vec3 glass = g.rgb*g.rgb;
    if(from){ albedo = mix(vec3(.02), glass*.05+.006, g.a); rough = mix(.55,.13,g.a); n = normalize(n+vec3(wave-.5,t-.5,wave-.5)*.05*g.a); glow = glass*g.a*(vec3(1.,.66,.36)*uDark*1.05 + .05*textureLod(uSky, -V, 6.).rgb); }
    else { vec3 d = -V, behind = textureLod(uSky, normalize(vec3(d.x,max(d.y,.03)+.08,d.z)+vec3(wave-.5,t-.5,wave-.5)*.25), 4.).rgb; behind = mix(behind, uAir[1].xxx*.5, smoothstep(.12,-.25,d.y)*.7);
      float face = max(dot(out_,uSun),0.); vec3 s = uSunColour*(face > 0. ? sunlight(vP+out_*.42, out_)*(.05+.16*face+.5*pow(max(dot(d,uSun),0.),24.)) : 0.); vec3 deep_ = pow(g.rgb,vec3(2.7)); glow = deep_*g.a*(behind*.48+s*.6)*(.82+.36*t)*(.85+.3*wave); albedo = vec3(.012); rough = .5; }`,
};
/** Glass one sees through. What it gives back is drawn over what is behind it, which it darkens a little. */
const CLEAR = /* glsl */ `
  vec3 g = normalize(vN); if(dot(g,V) < 0.) g = -g; float t = texture(uTex, vP.xy*.21+vP.z*.17).z, streak = texture(uTex, vec2(vP.x*.7+vP.z*.6, vP.y*.09)).z; g = normalize(g+vec3(t-.5,streak-.5,.5-t)*.012);
  vec3 R = reflect(-V,g); float F = .05+.95*pow(1.-max(dot(g,V),0.),5.), dirt = smoothstep(.45,.85,streak)*.05+.012; vec4 r,gg,b; probes(vP+V*.4, r,gg,b); vec4 w = vec4(1.,2.*R); vec3 room = max(vec3(dot(r,w),dot(gg,w),dot(b,w)),vec3(0.))*.9;
  bool inside = length(uEye.xz) < ${f(IN)} && uEye.y > 5.; vec3 back = inside || R.y < -.02 ? room : textureLod(uSky, R, 1.).rgb;
  gDiffuse = gSpec = vec3(0.); gA = .02; gF0 = vec3(.04); if(uSunColour.r > 0.) lit(g, uSun, uSunColour*sunlight(vP, dot(g,uSun) > 0. ? g : -g));
  float a = clamp(F+dirt+.03,0.,1.); o = vec4(min(back*F + gSpec*.6 + (r.x+gg.x+b.x)*vec3(.28,.3,.3)*(dirt+.012), vec3(14.)), a);`;

/** The clear windows of the winter garden's bay and of the villa. From within one sees the garden through them, from a picture of it that was taken near by at that hour: it is seen as if it all lay `reach` from there. From without one looks into the room, or sees only that there is one. `x`, `z`: where the picture is taken; `way`: which way it looks, from the east towards the south. */
export interface Outlook { x: number; y: number; z: number; way: number; reach: number; half: number; strips: number; low: number; high: number }
export const OUTLOOKS: Record<"outlook" | "northlook" | "southlook", Outlook> = {
  outlook: { x: 27.6, y: 1.55, z: 0, way: 0, reach: 16, half: 1.45, strips: 8, low: -0.62, high: 1.05 },
  northlook: { x: 0, y: 1.6, z: -31, way: -Math.PI / 2, reach: 48, half: 1.9, strips: 10, low: -0.62, high: 1.05 },
  southlook: { x: 0, y: 1.6, z: 31, way: Math.PI / 2, reach: 48, half: 1.9, strips: 10, low: -0.62, high: 1.05 },
};
const THROUGH = (L: Outlook, damp: boolean) => /* glsl */ `
  vec3 out_ = normalize(vN); if(dot(out_, uEye-vP) > 0.){ ${CLEAR.replace(/bool inside = [^;]*;/, "bool inside = false;")} if(uSeen < .5){ vec4 r2,g2,b2; probes(vP-out_*1.5, r2,g2,b2); o = vec4(o.rgb+vec3(r2.x,g2.x,b2.x)*.3*(1.-o.a), 1.); } }
  else { vec3 d = -V; vec2 a = vP.xz-vec2(${f(L.x)},${f(L.z)}), h = normalize(d.xz); float q = dot(a,h), far = -q+sqrt(max(q*q-dot(a,a)+${f(L.reach ** 2)},0.)); vec3 w = vP+d*(far/max(length(d.xz),.05))-vec3(${f(L.x)},${f(L.y)},${f(L.z)}); float g = atan(w.z*${f(Math.cos(L.way))}-w.x*${f(Math.sin(L.way))},w.x*${f(Math.cos(L.way))}+w.z*${f(Math.sin(L.way))}), s = clamp((g/${f(L.half)}*.5+.5)*${f(L.strips)},0.,${f(L.strips - 0.001)}), e = (fract(s)-.5)*${f((2 * L.half) / L.strips)}, up = w.y/length(w.xz)/cos(e), v = (up-(${f(L.low)}))/${f(L.high - L.low)};
    vec3 c = v > .995 ? textureLod(uSky, normalize(w), 1.).rgb : texture(uGarden, vec2((floor(s)+.5+clamp(tan(e)/${f(2 * Math.tan(L.half / L.strips))},-.499,.499))/${f(L.strips)}, max(v,.002))).rgb;
    float t = texture(uTex, vP.xy*.21+vP.z*.17).z, streak = texture(uTex, vec2(vP.x*.7+vP.z*.6, vP.y*.09)).z; vec3 n = -out_, R = reflect(-V, n); float F = .04+.96*pow(1.-max(dot(n,V),0.),5.); vec4 r,gg,b; probes(vP+n*.5, r,gg,b); vec4 z = vec4(1.,2.*R); vec3 room = max(vec3(dot(r,z),dot(gg,z),dot(b,z)),vec3(0.));
    float wet = ${damp ? "smoothstep(.5,.85,streak)*smoothstep(2.4,.75,vP.y)" : ".08*streak"}; c = min(c,vec3(60.))*uThrough*mix(.95,.88,wet)+(r.x+gg.x+b.x)*.018*wet; o = vec4(min(mix(c,room,F), vec3(14.)), 1.); }`;

export type Place = "garden" | "crown" | "within" | "hall" | "winter" | "villa" | "sorting" | "den" | "works" | "stars";
/** Rooms whose surfaces are their own, and what those need besides the usual. */
/** What is made for the drone and its pads. `vU` counts from the middle of a pad, a dial or a propeller. */
const FLIER: Record<string, string> = {
  // Whoever of the androids comes out of doors.
  figure: BODY.figure,
  lacquer: /* glsl */ ` const vec3 PAINT[3] = vec3[](vec3(.006,.034,.021), vec3(.6,.53,.4), vec3(.03,.033,.037)); albedo = PAINT[int(vX.x+.5)]; float t = texture(uTex, vU*1.9).z; albedo *= .93+.14*t; rough = .13+.05*t; ao = vD.x;`,
  dial: /* glsl */ ` float k = floor(vX.x+.5), a = k < .5 ? uNeedle.x : k < 1.5 ? uNeedle.y : uNeedle.z, c = cos(a), s = sin(a); vec2 q = vU, t = vec2(c*q.x+s*q.y, -s*q.x+c*q.y), e = (k > .5 && k < 1.5 ? t : vec2(c*q.x-s*q.y, s*q.x+c*q.y)); vec2 at = k > .5 && k < 1.5 ? t : q;
    albedo = texture(uFace, vec2((k+.5+at.x*.49)/3., .5+at.y*.49)).rgb; float w = fwidth(q.x)*1.2+.004; float hand = k > .5 && k < 1.5 ? smoothstep(w,0.,abs(q.x)-.012)*step(.62,q.y) : max(smoothstep(w,0.,abs(e.x)-.035*(1.-max(e.y,0.)*.8))*step(-.2,e.y)*step(e.y,.8), smoothstep(w,0.,length(q)-.09)); albedo = mix(albedo, k > .5 && k < 1.5 ? vec3(.3,.03,.015) : vec3(.012), hand); rough = .28; glow = albedo*vec3(1.,.72,.42)*.5*LAMPS_ON;`,
  pad: /* glsl */ ` float R = vX.x, r = length(vU), px = max(fwidth(r),.004); vec2 q = vec2(vU.x, vU.y), slab = fract(q/.66+.5)-.5; float joint = seam(min(.5-abs(slab.x),.5-abs(slab.y))*.66-.002), h = hash(floor(q/.66+.5)+R); vec4 t = texture(uTex, q*.6+h*5.); float old = texture(uTex, vP.xz*.13).z;
    vec3 dark_ = ramp(vec3(.05,.054,.058), vec3(.11,.115,.12), vec3(.19,.195,.195), t.z*.75+old*.4-.08+(h-.5)*.24), pale = ramp(vec3(.34,.3,.23), vec3(.56,.51,.41), vec3(.7,.65,.55), t.z*.7+old*.4);
    vec2 b = abs(q)/R; float H = max(max(b.x-.29,.2-b.x), b.y-.42), bar = max(b.x-.29, b.y-.045), ring_ = abs(r/R-.76)-.035, mark = min(min(H,bar),ring_)*R, in_ = smoothstep(px,-px,mark); albedo = mix(dark_, pale, in_); float cut = smoothstep(.012+px,.0,abs(mark)); albedo *= 1.-.4*cut; albedo *= 1.-.5*joint*(1.-in_*.6);
    rough = clamp(t.w-.04,.3,1.); n = bumped(n, q, (t.xy*2.-1.)*.45); ao = vD.x;`,
};
const FLIER_NEEDS: Record<string, string> = { dial: "uniform sampler2D uFace; uniform vec4 uNeedle;" };
/** The windscreen, and the propellers when they turn too fast to be seen. */
const VISOR = /* glsl */ `vec3 g = normalize(vN); if(dot(g,V) < 0.) g = -g; vec3 R = reflect(-V,g); float F = .045+.955*pow(1.-max(dot(g,V),0.),5.); vec3 back = textureLod(uSky, vec3(R.x,max(R.y,-.05),R.z), 1.).rgb; gDiffuse = gSpec = vec3(0.); gA = .02; gF0 = vec3(.04); if(uSunColour.r > 0.) lit(g, uSun, uSunColour*sunlight(vP,g)); float a = clamp(F+.02,0.,1.); o = vec4(min(back*F+gSpec*.5, vec3(14.)), a);`;
const WHIRL = /* glsl */ `float r = length(vU), g = atan(vU.y,vU.x), run = smoothstep(.3,.72,uDroneRun.x); if(run <= 0.) discard; vec4 p,q,b; probes(vP, p,q,b); vec3 soft = vec3(p.x+p.z,q.x+q.z,b.x+b.z); if(uSunColour.r > 0.) soft += uSunColour*max(uSun.y,0.)*sunlight(vP+vec3(0.,.3,0.), vec3(0.,1.,0.))*.32; float a = run*(.33+.2*smoothstep(.89,.92,r)+.1*sin(g*2.-uTime*7.)*sin(g*3.+uTime*4.))*smoothstep(1.,.985,r)*smoothstep(.1,.2,r); vec3 c = mix(vec3(.09,.045,.02), vec3(.6,.42,.18), smoothstep(.89,.92,r)); o = vec4(min(far_(c*soft*1.5,vP),vec3(14.))*a, a);`;
/** What only the turrets have, each of which is a world of its own: grove.ts, metro.ts, filing.ts. */
const TOWERS: Record<string, string> = { globe: SORT.globe, timber: SORT.timber, grove: GROVE, bark: BARK, metro: METRO, route: ROUTE, chart: CHART, drawers: DRAWERS, filed: FILED_, thread: STRAND, knob: SORT.metal };
const TOWERS_NEED: Record<string, string> = { grove: GROVE_NEEDS, ...METRO_NEEDS, ...FILING_NEEDS, knob: SORT_NEEDS.metal };
const OWN: Partial<Record<Place, [Record<string, string>, Record<string, string>]>> = { garden: [{ ...FLIER, timber: SORT.timber, metal: SORT.metal, inked: SORT.inked }, { ...FLIER_NEEDS, metal: SORT_NEEDS.metal, inked: SORT_NEEDS.inked }], winter: [WINTER, WINTER_NEEDS], villa: [VILLA, VILLA_NEEDS], sorting: [SORT, SORT_NEEDS], den: [SORT, SORT_NEEDS], works: [ENGINE, ENGINE_NEEDS], stars: [STAR, STAR_NEEDS], ...Object.fromEntries(((["hall", "within", "crown"] as Place[])).map((p) => [p, [{ ...Object.fromEntries(SMALL.map((k) => [k, SORT[k]])), ...(p === "within" && TOWERS) }, { ...SORT_NEEDS, ...(p === "within" && TOWERS_NEED) }]])) };
/** `little`: for the model of the house, which has the same surfaces: see model.ts. */
export function openFragment(kind: string, place: Place, taps: number, little = false) {
  const within = place !== "garden" && place !== "crown", stars = place === "stars", lamps: Shine["part"][] = place === "hall" || place === "winter" || place === "villa" || place === "sorting" || place === "den" || place === "works" ? [place] : within ? ["wing"] : place === "crown" ? ["sun"] : ["garden"];
  const head = /* glsl */ `precision highp float; precision highp int; precision highp sampler2DArray; ${kind === "written" ? "uniform sampler2D uWords;" : ""} ${kind === "carpet" ? "uniform sampler2DArray uWoven;" : kind === "tome" ? "uniform sampler2DArray uLetters; flat in vec3 vTint; flat in vec4 vLook; flat in vec4 vSize; flat in vec3 vSlot; flat in vec3 vOut; in vec3 vB;" : ""} ${kind in OUTLOOKS ? "uniform sampler2D uGarden; uniform float uThrough, uSeen;" : ""}
#define SUN_TAPS ${taps}
${stars ? "" : `#define LAMPS_ON ${LIT[lamps[0]]}`}
in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vD; in vec2 vX; out vec4 o; ${little ? "uniform mat4 uBack; uniform float uDone; uniform sampler2D uPlan;" : ""} ${kind === "brass" ? "uniform mat4 modelMatrix;" : ""} ${NOISE} ${AIR} ${SUNLIGHT} ${stars ? STAR_LIGHT : `${kind === "stained" || within ? STAINED : ""} ${LIGHT(lamps, within).replace("SUN_TINT", within ? TINTED : "vec3 tinted(vec3 p){ return vec3(1.); }")}`} ${SURFACE} ${within ? "vec3 weather(vec3 c, float s, inout float rough){ return c; }" : WEATHER} ${OWN[place]?.[1][kind] ?? ""}`;
  if (kind === "visor" || kind === "whirl") return `${head} void main(){ V = normalize(uEye-vP); ${kind === "visor" ? VISOR : WHIRL} }`;
  if (kind === "clear") return `${head} void main(){ V = normalize(uEye-vP); ${within ? CLEAR.replace(/bool inside = [^;]*;/, "bool inside = true;") : CLEAR} }`;
  if (kind in OUTLOOKS && !little) return `${head} void main(){ V = normalize(uEye-vP); ${THROUGH(OUTLOOKS[kind as keyof typeof OUTLOOKS], kind === "outlook")} }`;
  if (kind === "lattice" || kind === "still" || kind === "jet") return `${head} void main(){ V = normalize(uEye-vP); ${kind === "lattice" ? LATTICE : kind === "still" ? STILL(SPOUT) : JET} }`;
  if (kind in STAR_WHOLE) return `${head} void main(){ V = normalize(uEye-vP); ${STAR_WHOLE[kind]} }`;
  if (kind === "leads" || kind === "pipe") return `${head} void main(){ V = normalize(uEye-vP); ${kind === "leads" ? LEADS : PIPE} }`;
  return /* glsl */ `${head}
void main(){ V = normalize(uEye-vP); vec3 geo = normalize(vN); if(!gl_FrontFacing) geo = -geo; vec3 n = geo, albedo = vec3(.5), glow = vec3(0.); float rough = .6, metal = 0., ao = 1.;
  { ${little ? modelSurface(kind, OUT[kind]) : OWN[place]?.[0][kind] ?? OUT[kind]} }
  vec3 c = glow; ${kind === "glow" ? "" : "c += shade(vP, n, geo, albedo, clamp(rough,.08,1.), metal, ao);"} ${within ? "" : "c = far_(c, vP);"}
  o = vec4(min(c, vec3(14.)), 1.); }`;
}

// ---- The sky ----

/** Painted once for each hour into the six sides of a cube, for the sky itself and for everything that mirrors it. */
export const SKY_VERTEX = /* glsl */ `out vec3 vRay; void main(){ vRay = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position.z = gl_Position.w; }`;
export const SKY_PAINT = /* glsl */ `precision highp float; precision highp int; in vec3 vRay; out vec4 o; uniform vec3 uSun, uSunColour, uOverhead, uSkirt; uniform float uDark; ${NOISE}
float cloud(vec2 p){ float s = 0., a = .5; mat2 m = mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<7;i++){ s += a*noise(p, vec2(8192.)); p = m*p+17.3; a *= .5; } return s; }
void main(){ vec3 d = normalize(vRay); float y = max(d.y,0.), mu = dot(d,uSun), high = uSun.y; vec3 c = mix(uSkirt, uOverhead, pow(y,.5));
  // Towards the evening the light gathers on the side where the sun is, and a rosy band lies over against it.
  float low = 1.-smoothstep(.15,.42,high), side = pow(max(mu*.5+.5,0.),3.); vec3 warm = uSunColour/max(uSunColour.r,.001);
  if(uSunColour.r > .5){ c += uSunColour*(.035*pow(max(mu,0.),6.) + .1*pow(max(mu,0.),40.) + .5*pow(max(mu,0.),400.))*mix(1.,1.7,low); c += low*warm*vec3(1.,.55,.4)*.55*side*exp(-y*7.); c += low*vec3(.22,.1,.16)*pow(max(-mu*.5+.5,0.),2.)*exp(-abs(y-.13)*11.); }
  else c += uSunColour*(.25*pow(max(mu,0.),12.)+1.6*pow(max(mu,0.),220.));
  // Two layers of cloud: heaps below, and thin streaks far above them.
  if(d.y > -.02){ vec2 q = d.xz/(y+.11); float n = cloud(q*.62+4.), m = cloud(q*.62+4.+normalize(uSun.xz+1e-4)*.17), cover = smoothstep(.53,.74,n+.05*(1.-y)), thick = smoothstep(.56,.9,n), toSun = clamp((n-m)*3.4+.5,0.,1.);
    vec3 amb = mix(uSkirt,uOverhead,.3)*.8, sunny = uSunColour*(uSunColour.r > .5 ? mix(.4,.2,low) : 1.1); vec3 body = amb*mix(.92,.5,thick)+sunny*(.18+.62*toSun)*mix(1.,.55,thick)+sunny*pow(max(mu,0.),10.)*.55*(1.-thick);
    c = mix(c, body, cover*.86*smoothstep(-.02,.1,d.y));
    vec2 u = d.xz/(y+.22); u = mat2(.8,.6,-.6,.8)*u; float wisp = smoothstep(.5,.85,cloud(vec2(u.x*.55,u.y*2.4)+31.)); c = mix(c, amb*.75+sunny*(.35+.6*pow(max(mu,0.),4.)), wisp*.3*(1.-cover)*smoothstep(0.,.16,d.y)); }
  // Below the horizon there is only haze over land.
  if(d.y < 0.) c = mix(c, uSkirt*vec3(.34,.38,.27), smoothstep(0.,-.12,d.y));
  o = vec4(max(c,vec3(0.)), 1.); }`;
/** What is sharper than the cube can hold is added when the sky is drawn: the sun, or the moon and the stars. */
export const SKY_SHOW = /* glsl */ `precision highp float; precision highp int; in vec3 vRay; out vec4 o; uniform samplerCube uSky; uniform vec3 uSun, uSunColour, uSkirt; uniform float uTime, uClouded; ${NOISE}
void main(){ vec3 d = normalize(vRay), c = textureLod(uSky, d, 0.).rgb; float mu = dot(d,uSun), veil = clamp(dot(c,vec3(.33))/max(dot(uSkirt,vec3(.33)),1e-3)-.6,0.,1.);
  if(uClouded > .5) ;
  else if(uSunColour.r > .5) c += uSunColour*26.*smoothstep(.99994,.99997,mu)*(1.-.5*veil);
  else { vec3 a = abs(d); vec2 u = a.x > a.y && a.x > a.z ? d.yz/d.x+3. : a.y > a.z ? d.xz/d.y+9. : d.xy/d.z+17.;
    /* How much of the sky a pixel takes is reckoned from the way one looks, not from the place on a side: that jumps where two sides meet, and drew a line of light there. */ float wide = (length(dFdx(d))+length(dFdy(d)))*.8/max(a.x,max(a.y,a.z));
    for(int k=0;k<2;k++){ vec2 q = u*(k==0 ? 34. : 78.), i = floor(q); vec2 h = hash2(i+float(k)*71.); float m = hash(i+3.7), s = k==0 ? .11 : .15, l = length(q-i-.15-h*.7); float e = max(wide*(k==0 ? 34. : 78.),.001); c += (1.-smoothstep(s*.4, s*.4+max(e,.02), l))*pow(m,k==0 ? 7. : 4.)*(k==0 ? 1.1 : .32)*mix(vec3(.75,.85,1.),vec3(1.,.86,.7),fract(m*37.))*(.8+.2*sin(uTime*2.+m*90.))*smoothstep(-.01,.14,d.y)*(1.-veil); }
    float r = acos(clamp(mu,-1.,1.))/.0125; if(r < 1.2){ vec3 T = normalize(cross(uSun,vec3(0.,1.,0.))), B = cross(T,uSun); vec2 m = vec2(dot(d,T),dot(d,B))/.0125; float sea = smoothstep(.42,.62,fbm(m*1.7+5.,vec2(64.))); c = mix(c, vec3(1.7,1.75,1.8)*(1.-.45*sea)*(1.-.25*r*r), smoothstep(1.04,.96,r)); } }
  o = vec4(min(c,vec3(30.)), 1.); }`;
