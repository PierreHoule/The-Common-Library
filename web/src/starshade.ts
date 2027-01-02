// Light and surfaces within the observatory. It has lamps, probes and shadows of its own, in its own measure (see observatoryplan.ts):
// x is u, y the height over the floor of the hall, and z is v. By day the sun comes in by the open door and by the slit of the dome.

import { DOME_LIGHTS, HALL_LIGHTS, OBSERVATORY as O, round, STARGRID as G, STAR_LAYERS, type StarLamp } from "./observatoryplan.ts";
import { SMALL, SORT, SORT_NEEDS } from "./sortshade.ts";
import { PAINTED } from "./nebula.ts";
import { FLOOR } from "./starpaint.ts";

const f = (v: number) => v.toFixed(4), v2 = (p: number[]) => `vec2(${p.map(f).join(",")})`, all = [...HALL_LIGHTS, ...DOME_LIGHTS];
const list = (l: StarLamp[]) => `const vec4 STAR[${l.length}] = vec4[](${l.map((q) => `vec4(${[q.u, q.h, q.v, q.range].map(f).join(",")})`).join(",")}); const float BURN[${l.length}] = float[](${l.map((q) => f(q.down ? q.power : -q.power)).join(",")});`;
/** What a place in the garden's measure is in that of the observatory. */
const OWN = /* glsl */ `const vec3 MID = vec3(${f(O.x)},${f(O.floor)},${f(O.z)}); vec3 turned_(vec3 d){ return vec3(.70710678*(d.z-d.x), d.y, -.70710678*(d.x+d.z)); } vec3 own(vec3 p){ return turned_(p-MID); }
bool under(vec3 q){ return q.y > ${f(O.deck - 0.02)} && dot(q.xz,q.xz) < ${f(4.75 ** 2)}; }
#define LAMPS_ON (under(own(vP)) ? uDark : 1.)`;
/** What keeps the light of a lamp from a place: the pier, the tables, the ball of glass and its stand, the benches, and the desk. */
const HIDDEN = (() => {
  const disc = (a: number, r: number, h: number, R: number) => `free *= plate(q,l,d,${v2(round(a, r))},${f(h)},${f(R)});`, bench = (a: number, r: number, h: number, deep: number, half: number) => `free *= board(q,l,d,${v2([Math.cos(a), Math.sin(a)])},${f(r)},${f(h)},vec2(${f(deep)},${f(half)}));`, H = round(O.hole.a, O.hole.r);
  return /* glsl */ `
float plate(vec3 q, vec3 l, float d, vec2 c, float h, float R){ if(q.y > h-.03 || l.y < .02) return 1.; float s = (h-q.y)/l.y; if(s > d) return 1.; float w = .015+.07*s; return smoothstep(-w,w,length(q.xz+l.xz*s-c)-R); }
float board(vec3 q, vec3 l, float d, vec2 a, float r, float h, vec2 half_){ if(q.y > h-.03 || l.y < .02) return 1.; float s = (h-q.y)/l.y; if(s > d) return 1.; vec2 p = q.xz+l.xz*s; p = abs(vec2(dot(p,a)-r, dot(p,vec2(-a.y,a.x))))-half_; float w = .015+.07*s; return smoothstep(-w,w,max(p.x,p.y)); }
float hidden(vec3 q, vec3 l, float d){ bool up = q.y > ${f(O.deck - 0.02)}; float a = dot(l.xz,l.xz), t = clamp(-dot(q.xz,l.xz)/max(a,1e-5), 0., d), R = up ? ${f(O.stand - 0.26)} : ${f(O.pier - 0.07)}, free = smoothstep(R-.05,R+.05,length(q.xz+l.xz*t));
  if(up){ ${bench(O.desk.a, O.desk.r, O.deck + 0.76, O.desk.deep, O.desk.half)} return free; } if(free < .01 || q.y > 2.6) return free;
  ${disc(O.norton.a, O.norton.r, 0.84, 0.8)} ${disc(O.eclipse.a, O.eclipse.r, 0.89, 0.22)} ${disc(O.hole.a, O.hole.r, 0.8, 0.45)} ${disc(O.ends.a, O.ends.r - 0.95, 1.0, 0.33)} ${O.benches.map((c) => bench(c, O.bench.r, 0.47, 0.25, 0.95)).join(" ")}
  vec3 c = vec3(${f(H[0])},${f(O.hole.high)},${f(H[1])})-q; float k = clamp(dot(c,l),0.,d); if(dot(c,c) > ${f(O.hole.R ** 2 + 0.01)}) free *= mix(.3,1.,smoothstep(${f(O.hole.R - 0.16)},${f(O.hole.R + 0.05)},length(l*k-c))); return free; }`;
})();
/** Where the sun comes in: on the floor of the hall by the door, as far as that is open, and under the dome by its slit, past the telescope. */
const SUN = /* glsl */ `uniform float uAjar; uniform vec4 uSlit;
float gate(vec3 c, float half_, float w){ return smoothstep(w,-w,abs(c.z)-half_)*(c.y > ${f(O.door.spring)} ? smoothstep(w,-w,length(vec2(c.z,c.y-${f(O.door.spring)}))-${f(O.door.half)}) : 1.)*step(0.,c.y); }
float starsun(vec3 p, vec3 geo){ vec3 q = own(p), s = turned_(uSun); if(s.y < .02) return 0.;
  if(q.y < ${f(O.deck - 0.05)}){ if(uAjar <= 0. || s.x < .03 || q.x > 8.6 || dot(q.xz,q.xz) > 68.) return 0.; float a = (8.0-q.x)/s.x, b = (8.72-q.x)/s.x; float free = gate(q+s*a, ${f(O.door.half)}*uAjar, .004+.005*a)*gate(q+s*b, ${f(O.door.half)}, .004+.005*b); if(free <= 0.) return 0.; free *= smoothstep(.72,.8,length(q.xz+s.xz*clamp(-dot(q.xz,s.xz)/dot(s.xz,s.xz),0.,40.))); return free*sunlight(p,geo); }
  if(dot(q.xz,q.xz) > ${f((O.dome + 0.1) ** 2)}) return 0.;
  vec3 c = q-vec3(0.,${f(O.spring)},0.); float b = dot(c,s), t = -b+sqrt(max(b*b-dot(c,c)+${f((O.dome - 0.06) ** 2)},0.)); vec3 e = c+s*t; if(e.y < 0.) return 0.; float along = e.x*uSlit.x+e.z*uSlit.y, side = -e.x*uSlit.y+e.z*uSlit.x, w = .012+.005*t, free = smoothstep(w,-w,abs(side)-${f(O.slit - 0.04)})*smoothstep(-.05,.1,along); if(free <= 0.) return 0.;
  // The tube of the telescope, as the nearest place on it to the way the light takes.
  vec3 D_ = vec3(uSlit.xy*uSlit.z, uSlit.w).xzy, m = vec3(0.,${f(O.deck + O.pivot - O.spring)},0.)-c; float k = dot(s,D_), u = (k*dot(m,s)-dot(m,D_))/max(1.-k*k,1e-3); u = clamp(u,${f(-O.tail)},${f(O.front)}); vec3 on = m+D_*u; float h = max(dot(on,s),0.); if(length(on) > .3) free *= smoothstep(.16-.02*h,.24+.02*h,length(on-s*h)); return free*sunlight(p+uSun*(t+.5), uSun); }`;
export const STAR_LIGHT = /* glsl */ `${OWN}
uniform highp sampler3D uStarR, uStarG, uStarB; uniform float uStarBaked, uStarEnvOn, uBaked, uPower; uniform samplerCube uStarEnv, uDomeEnv; ${list(all)}
void probes(vec3 p, out vec4 r, out vec4 g, out vec4 b){ vec3 q = own(p); bool up = q.y > ${f(O.deck - 0.1)}; vec3 t = vec3((q.xz-vec2(${f(G.u)},${f(G.v)}))/vec2(${f(G.U)},${f(G.V)}), (up ? ${f(G.hall.n)}+clamp((q.y-${f(G.dome.h)})/${f(G.dome.high)}*${f(G.dome.n)},.5,${f(G.dome.n - 0.5)}) : clamp((q.y-(${f(G.hall.h)}))/${f(G.hall.high)}*${f(G.hall.n)},.5,${f(G.hall.n - 0.5)}))/${f(STAR_LAYERS)});
  // On the stair the light of the hall passes into that of the dome without an edge.
  { float lo = ${f(G.hall.h + (G.hall.high * (G.hall.n - 0.5)) / G.hall.n)}, hi = ${f(G.dome.h + (G.dome.high * 0.5) / G.dome.n)}; if(q.x < -8.7 && q.y > lo && q.y < hi) t.z = (${f(G.hall.n - 0.5)}+(q.y-lo)/(hi-lo))/${f(STAR_LAYERS)}; }
  if(uStarBaked > .5){ r = texture(uStarR,t); g = texture(uStarG,t); b = texture(uStarB,t); } else { float k = up ? uDark*.02+(1.-uDark)*.3 : .16; r = vec4(k,0.,k*.1,0.); g = r*.8; b = r*.66; } }
${HIDDEN} ${SUN}
vec3 V; float gA; vec3 gF0, gDiffuse, gSpec;
void lit(vec3 n, vec3 l, vec3 e){
  float nl = dot(n,l); if(nl <= 0.) return; vec3 h = normalize(l+V); float nh = max(dot(n,h),0.), nv = max(dot(n,V),.02), vh = max(dot(V,h),0.);
  float a2 = gA*gA, d = nh*nh*(a2-1.)+1., k = gA*.5; float D = a2/(d*d), G = 1./((nl*(1.-k)+k)*(nv*(1.-k)+k));
  gDiffuse += e*nl; gSpec += e*nl*min(D*G*.25, 40.)*(gF0+(1.-gF0)*pow(1.-vh,5.)); }
/** The lamps of the hall burn at every hour, and the red ones under the dome when it is dark. */
void lamps(vec3 p, vec3 n){ vec3 q = own(p), m = turned_(n), w = turned_(V); bool up = under(q); if(up && uDark <= 0.) return; vec3 keep = V, colour = up ? vec3(.42,.032,.010)*uDark : vec3(1.,.77,.52); V = w;
  for(int k = up ? ${HALL_LIGHTS.length} : 0; k < (up ? ${all.length} : ${HALL_LIGHTS.length}); k++){ vec3 L = STAR[k].xyz-q; float range = STAR[k].w, d2 = dot(L,L); if(d2 > range*range) continue; float d = sqrt(d2); L /= d; if(dot(m,L) <= 0.) continue; float f_ = 1.-pow(d/range,4.), cone = BURN[k] > 0. ? smoothstep(.02,.62,L.y) : 1.; if(cone <= 0.) continue; cone *= hidden(q,L,d); lit(m, L, colour*(abs(BURN[k])*f_*f_*cone/(d2+.03))); }
  V = keep; }
/** What lies on polished things. The picture was taken from one place, so the way from there to what is seen is worked out: the wall, the roof or the floor. */
vec3 room(vec3 p, vec3 R, float rough){ vec3 q = own(p), d = turned_(R); vec3 c_; if(q.y > ${f(O.deck - 0.1)}) c_ = textureLod(uDomeEnv, R, rough*7.5).rgb; else { float a = dot(d.xz,d.xz), b = dot(q.xz,d.xz), c = dot(q.xz,q.xz)-62.; float t = a > 1e-5 ? (-b+sqrt(max(b*b-a*c,0.)))/a : 99.; if(d.y > 1e-4) t = min(t, (${f(O.high)}-q.y)/d.y); else if(d.y < -1e-4) t = min(t, -q.y/d.y);
  vec3 h = q+d*max(t,.05)-vec3(${f(round(O.hole.a, O.hole.r)[0])},${f(O.hole.high)},${f(round(O.hole.a, O.hole.r)[1])}); c_ = textureLod(uStarEnv, vec3(-.70710678*(h.x+h.z), h.y, .70710678*(h.x-h.z)), rough*8.5).rgb; } return c_; }
vec3 shade(vec3 p, vec3 n, vec3 geo, vec3 albedo, float rough, float metal, float ao){
  vec3 nx = dFdx(n), ny = dFdy(n); gA = sqrt(clamp(rough*rough*rough*rough + min(.35*(dot(nx,nx)+dot(ny,ny)),.2), 9e-6, 1.)); rough = sqrt(gA); gF0 = mix(vec3(.04), albedo, metal); gDiffuse = vec3(0.); gSpec = vec3(0.);
  if(dot(geo,uSun) > 0. && uSunColour.r > 0.){ float s = starsun(p,geo); if(s > 0.) lit(n, uSun, uSunColour*s); }
  lamps(p,n); vec4 r,g,b; probes(p+geo*.22, r,g,b); vec4 w = vec4(1., 2.*n);
  vec3 soft = max(vec3(dot(r,w),dot(g,w),dot(b,w)), .12*vec3(r.x,g.x,b.x)), R = reflect(-V,n); vec4 wr = vec4(1.,2.4*R); vec3 dull = max(vec3(dot(r,wr),dot(g,wr),dot(b,wr)), .1*vec3(r.x,g.x,b.x));
  float nv = max(dot(n,V),0.), sharp = uStarEnvOn*(1.-smoothstep(.34,.66,rough)); vec3 F = gF0 + (max(vec3(1.-rough),gF0)-gF0)*pow(1.-nv,5.), around = sharp > 0. ? mix(dull, room(p,R,rough), sharp) : dull;
  float hide = clamp(pow(nv+ao, 1.+rough*2.)-1.+ao, 0., 1.);
  return (gDiffuse*mix(1.,ao,.35) + soft*ao)*albedo*(1.-metal) + gSpec*mix(1.,ao,.5) + around*F*hide*(1.-.4*rough); }`;

/** Small stars of gold, one here and there in a field of squares: how much of one there is at a place. */
export const SPECKS = /* glsl */ `float specks(vec2 q, float often){ vec2 id = floor(q), e = fract(q)-.5-(vec2(hash(id+3.1),hash(id+7.7))-.5)*.6; float s = hash(id+19.), w = length(fwidth(q))*.6+.01; return step(1.-often,s)*smoothstep(w,-w,length(e)-.03-.1*pow(hash(id+41.),5.))*min(1.,.05/w); }`;
export const STAR_NEEDS: Record<string, string> = { ...Object.fromEntries(SMALL.map((k) => [k, SORT_NEEDS[k] ?? ""])), starfloor: "uniform sampler2D uBrass; uniform vec4 uPlanet[7]; uniform vec3 uPlanetTint[7];", starroof: `uniform sampler2D uGold; ${SPECKS}`, starglass: "uniform sampler2D uArt;", night: SPECKS, hole: "uniform float uGas;" };
export const STAR: Record<string, string> = {
  ...Object.fromEntries([...SMALL, "timber", "corbel"].map((k) => [k, SORT[k]])),
  // The floor: dark terrazzo, ground smooth, with everything that lies out there in brass. The planets are of enamel.
  starfloor: /* glsl */ ` vec2 u = own(vP).xz; float r = length(u), away = length(fwidth(u)); vec4 t = texture(uTex, u*.9), big = texture(uTex, u*.11+.3); albedo = mix(vec3(.0055,.0105,.030), vec3(.010,.021,.056), big.z); rough = .15+.1*(t.w-.5)+.06*big.z;
    for(int k=0;k<3;k++){ float s = k == 0 ? 26. : k == 1 ? 58. : 105.; vec2 c = u*s, id = floor(c)+float(k)*71., e = fract(c)-.5-(hash2(id)-.5)*.5; float h = hash(id+9.), a = hash(id+5.)*3.14; e = mat2(cos(a),sin(a),-sin(a),cos(a))*e; float d = max(abs(e.x)*1.3,abs(e.y)+abs(e.x)*.4)-.12-.2*hash(id+13.), w = away*s*.7+.02; float chip = step(k == 0 ? .62 : .45,h)*smoothstep(w,-w,d)*min(1.,.3/w); albedo = mix(albedo, h > .93 ? vec3(.2,.21,.24) : h > .8 ? vec3(.030,.055,.11) : vec3(.016,.022,.036), chip*.8); }
    vec3 warm = vec3(.045,.018,.008)*smoothstep(7.3,8.05,r); albedo += warm; float mask = texture(uBrass, u/${f(FLOOR.wide)}+.5).r, strip = thin(abs(fract((atan(u.y,u.x)+.19635)/.392699+.5)-.5)*.392699*r, .0016)*step(1.2,r)*.55; mask = max(mask, strip*step(r,7.93));
    for(int k=0;k<7;k++){ float d = length(u-uPlanet[k].xy)-uPlanet[k].z, w = away*.7+.0006; float rim = smoothstep(w,-w,abs(d)-.0035); if(d < w) { albedo = mix(albedo, uPlanetTint[k], smoothstep(w,-w,d)); mask *= 1.-smoothstep(w,-w,d); } mask = max(mask, rim*min(1.,.0035/w)); }
    albedo = mix(albedo, vec3(.93,.64,.27)*(.72+.4*t.z), mask); metal = mask; rough = mix(rough,.27+.12*t.z,mask); ao = mix(.5,1.,smoothstep(0.,.35,8.-r))*mix(.45,1.,smoothstep(1.,1.5,r));`,
  // The oldest light there is, all round: as the sky looks when one sees only what is warmer or cooler by a hundred-thousandth part. It shines.
  oldest: /* glsl */ ` vec3 q = own(vP); vec2 s = vec2(atan(q.z,q.x)*8.+40., q.y); const vec2 P = vec2(4096.); float n = 0., far_ = length(fwidth(s)); vec2 w = s*1.1; n += .30*(noise(w,P)-.5); w = mat2(.8,.6,-.6,.8)*s*3.1+7.; n += .42*(noise(w,P)-.5); w = mat2(.6,.8,-.8,.6)*s*7.6+13.; n += .74*(noise(w,P)-.5); w = mat2(.28,.96,-.96,.28)*s*13.+29.; n += .95*(noise(w,P)-.5); w = mat2(.8,-.6,.6,.8)*s*22.+41.; n += .72*(noise(w,P)-.5)*smoothstep(.06,.02,far_); w = s*39.+3.; n += .36*(noise(w,P)-.5)*smoothstep(.035,.01,far_);
    float v = clamp(.5+n*.80,0.,1.)*4.; vec3 c = mix(vec3(.006,.016,.075), vec3(.014,.060,.20), smoothstep(0.,1.1,v)); c = mix(c, vec3(.20,.215,.205), smoothstep(.95,2.05,v)); c = mix(c, vec3(.56,.37,.145), smoothstep(1.95,2.95,v)); c = mix(c, vec3(.50,.155,.036), smoothstep(2.9,3.9,v)); float edge = min(q.y-.55, 3.75-q.y); glow = c*.28*(.45+.55*smoothstep(0.,.7,edge)); albedo = c*.1; rough = .2;`,
  // The ceiling: the figures of the zodiac in gold, and small stars between them.
  starroof: /* glsl */ ` vec3 q = own(vP); vec4 t = texture(uTex, q.xz*.8), big = texture(uTex, q.xz*.13); albedo = mix(vec3(.0065,.0145,.046), vec3(.0125,.028,.082), big.z*.7+t.z*.3); rough = .82; float gold = q.y < 5. ? max(smoothstep(.25,.6,texture(uGold, q.xz/${f(FLOOR.wide)}+.5).r), specks(q.xz*6.5,.22)*.8) : specks(q.xz*7.,.5); albedo = mix(albedo, vec3(.95,.68,.3), gold); metal = gold*.85; rough = mix(rough,.36,gold); glow = vec3(.9,.6,.24)*gold*.05;`,
  // The blind windows of the stair and of the room under the dome: by day a little light comes through the painting.
  night: /* glsl */ `${PAINTED} albedo = c*.45; rough = .22; glow = c*.16*(1.-uDark);`,
  // The tiles of the stair. On the floor eight-sided ones with small blue ones between them; on the wall lozenges that climb with the steps, under a blue border, and plaster above it.
  stairtile: /* glsl */ ` vec3 q = own(vP); vec2 w = q.xz-vec2(${f(O.tower.u)},0.); float away = length(fwidth(vP)), joint = 0., seam_ = .0016+away*.6, h_; vec4 t = texture(uTex, vU*.9); const vec3 CREAM = vec3(.60,.55,.44), BLUE = vec3(.022,.060,.150), GREY = vec3(.27,.36,.40); rough = .68;
    if(abs(geo.y) > .5){ const float S = .29; vec2 g = w/S+.5, id = floor(g), e = abs(fract(g)-.5); float corner = 1.-e.x-e.y, r = length(w); h_ = hash(id+3.); albedo = mix(CREAM, GREY, mod(id.x+id.y,2.)); joint = max(smoothstep(seam_,0.,(.5-max(e.x,e.y))*S), smoothstep(seam_,0.,abs(corner-.27)*S*.707)); if(corner < .27) albedo = BLUE; if(r > 1.38){ albedo = BLUE; joint = 0.; h_ = .5; } joint = max(joint, smoothstep(seam_,0.,abs(r-1.38))); }
    else { float a = atan(w.y,w.x), g_ = mod(a-${f(O.tower.foot)}, 6.283185), rise = ${f(O.deck / O.tower.climb)}, one = g_*rise, two = min(${f(O.deck)}, (g_+6.283185)*rise), base = q.y > two-.02 && g_ < 5.79 ? two : q.y > one-.02 ? one : 0.; float s = q.y-base;
      const float P = ${f((2 * Math.PI * O.tower.inner) / 62)}; if(s < 1.06){ vec2 g = vec2(a*${f(O.tower.inner)}, q.y)/P, v = vec2(g.x+g.y, g.x-g.y), id = floor(v), e = .5-abs(fract(v)-.5); h_ = hash(mod(id,62.)+5.); albedo = mod(id.x,2.) < .5 == mod(id.y,2.) < .5 ? CREAM : mod(id.x,2.) < .5 ? GREY : CREAM; joint = smoothstep(seam_,0.,min(e.x,e.y)*P*.707); }
      else if(s < 1.17){ float x = a*${f(O.tower.inner)}/(P*2.); h_ = hash(vec2(floor(x),2.)); albedo = BLUE; joint = smoothstep(seam_,0.,min(min(s-1.06,1.17-s),(.5-abs(fract(x)-.5))*P*2.)); }
      else { h_ = .5; albedo = vec3(.47,.40,.26)*(.9+.2*t.z); rough = .92; } }
    albedo = mix(albedo*(.86+.28*h_)*(.92+.16*t.z), vec3(.30,.27,.22), joint*min(1.,.0022/(away*.5+.0012))*.85); ao = vD.x > 1. ? 1. : max(vD.x,.6);`,
};
/** The glass with the two ends of a star. */
export const STAR_GLASS = /* glsl */ ` vec3 n = normalize(vN); if(dot(n,V) < 0.) n = -n; float nv = max(dot(n,V),0.), F = .04+.75*pow(1.-nv,5.); vec4 a = texture(uArt, vU); vec3 R = reflect(-V,n), m = (uStarEnvOn > .5 ? room(vP,R,.06) : vec3(.05)); float veil = .87+F*.12; o = vec4(min(a.rgb*a.rgb*a.a*1.25+m*F+vec3(.0025,.005,.013), vec3(14.)), max(veil, a.a));`;
/**
 * A black hole in a ball of glass. Every ray of light is followed through the ball, step by step, as gravity bends it, and then shows
 * whatever of the room it comes from. Some never come out. `uGas`: how brightly a ring of hot gas glows round it.
 */
export const STAR_HOLE = /* glsl */ ` vec3 C = MID+vec3(${(() => { const [u, v] = round(O.hole.a, O.hole.r); return `${f(-Math.SQRT1_2 * (u + v))},${f(O.hole.high)},${f(Math.SQRT1_2 * (u - v))}`; })()}), d = -V, p = vP-C; const float R = ${f(O.hole.R)}, rs = .155; vec3 n = normalize(p); float nv = max(dot(V,n),0.), edge = pow(1.-nv,5.), fade = smoothstep(0.,.55,nv); vec3 h = cross(p,d), x = p, v = d, col = vec3(0.), disc = vec3(0.), N = normalize(vec3(.30,1.,.34)); float h2 = dot(h,h), al = 0.; bool in_ = false;
  for(int i=0;i<150;i++){ float r = length(x); if(r < rs){ in_ = true; break; } if(r > R*1.01 && dot(x,v) > 0.) break; float s = .034*clamp(r/rs*.42,.16,1.5); v += -1.5*rs*h2*x/(r*r*r*r*r)*fade*s; vec3 was = x; x += v*s;
    if(uGas > 0.){ float a = dot(was,N), b = dot(x,N); if(a*b < 0.){ vec3 c = mix(was,x,a/(a-b)); float q = length(c); if(q > rs*2.6 && q < rs*4.1){ float t = (q-rs*2.6)/(rs*1.5); vec3 T = normalize(cross(N,c)); float g = pow(1./(1.+.42*dot(T,v)),3.), ang = atan(dot(c,cross(N,vec3(1.,0.,0.))),dot(c,vec3(1.,0.,0.)))-uTime*2.2/pow(q/rs,1.5); float k = smoothstep(0.,.1,t)*smoothstep(1.,.45,t)*(.75+.25*sin(q*190.+.8*sin(ang*3.)))*(.8+.2*sin(ang*5.+q*60.)); disc += (1.-al)*k*g*uGas*mix(vec3(1.15,.66,.27),vec3(.55,.14,.032),t); al += (1.-al)*k*.7*uGas; } } } }
  if(!in_) col = uStarEnvOn > .5 ? textureLod(uStarEnv, v, .6).rgb : vec3(.02); col = col*(1.-al)+disc; vec3 R_ = reflect(d,n); col += (uStarEnvOn > .5 ? room(vP,R_,.05) : vec3(.05))*(.035+edge*.7); gDiffuse = gSpec = vec3(0.); gA = .012; gF0 = vec3(.04); lamps(vP,n); o = vec4(min(col+gSpec*.5, vec3(14.)), 1.);`;
/** What is drawn by a program of its own. */
export const STAR_WHOLE: Record<string, string> = { starglass: STAR_GLASS, hole: STAR_HOLE };
