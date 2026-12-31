// The surfaces of the lift's machine room: glazed tiles in cobalt, ivory and white, a painted band, octagons of fired clay, chequered
// iron plates, veined marble, and steel rope. Used by outshade.ts. Paint, metal, wood and signs are those of the Sorting Hall.

import { RIG, WORKS } from "./liftplan.ts";
import { SORT, SORT_NEEDS } from "./sortshade.ts";

const f = (v: number) => v.toFixed(4), W = WORKS;
/** Tiles laid in half bond. Each was dipped and set by hand, so none lies quite level and no two have quite the same colour. */
const GLAZE = /* glsl */ `
void glaze(vec2 size, vec3 a, vec3 b, vec3 grout, inout vec3 albedo, inout vec3 n, inout float rough){
  float row = vU.y/size.y; vec2 id, g, e; id.y = floor(row); float x = vU.x/size.x+.5*mod(id.y,2.); id.x = floor(x); g = vec2(fract(x),fract(row))-.5; e = (.5-abs(g))*size;
  float d = min(e.x,e.y), away = length(fwidth(vU)), h = hash(id+3.7), h2 = hash(id+91.3), near = smoothstep(.016,.002,away), joint = 1.-smoothstep(.0012,.0026+away*.7,d); vec4 t = texture(uTex, vU*1.3+h*5.);
  albedo = mix(a,b,h)*(.88+.22*t.z)*mix(.9,1.06,smoothstep(.0015,.022,d)); albedo = mix(albedo, grout, joint*mix(.5,.92,near)); rough = mix(.13+.1*t.w+away*2.5, .75, joint);
  n = bumped(n, vU, (vec2(h,h2)-.5)*.05+(t.xy*2.-1.)*.035+(e.x < e.y ? vec2(sign(g.x),0.) : vec2(0.,sign(g.y)))*smoothstep(.007,.0015,d)*near*.55); }`;
/** Where something stands in the frame of the great wheel. */
const FRAME = /* glsl */ `vec2 rigged(vec2 p){ p -= vec2(${f(RIG.x)},${f(RIG.z)}); return vec2(dot(p,vec2(${f(RIG.u[0])},${f(RIG.u[1])})), dot(p,vec2(${f(RIG.n[0])},${f(RIG.n[1])}))); }`;
const FOOT = "ao = vD.x*mix(.62,1.,smoothstep(0.,.5,vP.y))*mix(.82,1.,smoothstep(5.05,4.6,vP.y));";
export const ENGINE_NEEDS: Record<string, string> = { ...SORT_NEEDS, cobalt: GLAZE, ivory: GLAZE, vault: GLAZE, rope: "uniform vec2 uRun;" };
export const ENGINE: Record<string, string> = {
  timber: SORT.timber, hue: SORT.hue, sheet: SORT.sheet, metal: SORT.metal, bulb: SORT.bulb, inked: SORT.inked,
  cobalt: `glaze(vec2(.1667,.0833), vec3(.0052,.0185,.072), vec3(.0095,.037,.14), vec3(.0035,.007,.02), albedo, n, rough); ${FOOT}`,
  ivory: `glaze(vec2(.1583,.0792), vec3(.6,.51,.33), vec3(.74,.655,.47), vec3(.36,.3,.2), albedo, n, rough); ${FOOT}`,
  vault: "glaze(vec2(.225,.09), vec3(.66,.585,.425), vec3(.755,.69,.54), vec3(.45,.4,.28), albedo, n, rough); rough = max(rough,.28); ao = vD.x*.92;",
  // Diamonds of crimson with an eye, and a dot of cobalt between them. In 800ths of a metre.
  band: /* glsl */ ` vec2 p = vec2((fract(vU.x/.16)-.5)*128., (vU.y-.5)*128.); float a = max(length(fwidth(vec2(vU.x*800.,vU.y*128.)))*.7,.6), t = texture(uTex, vU*vec2(1.3,.2)).z; vec3 paper = vec3(.8,.72,.55); albedo = mix(paper, vec3(.28,.014,.016), smoothstep(a/40.,-a/40.,abs(p.x)/46.+abs(p.y)/40.-1.)); albedo = mix(albedo, paper, smoothstep(a,-a,length(p)-13.));
    albedo = mix(albedo, vec3(.0085,.034,.147), smoothstep(a,-a,length(vec2(64.-abs(p.x),p.y))-11.)); albedo = mix(albedo, vec3(.58,.3,.045), smoothstep(a,-a,abs(abs(p.y)-54.)-4.)); albedo *= .88+.2*t; float cut = smoothstep(1.,.2,(64.-abs(p.x))/max(a,1.)); albedo *= 1.-.45*cut; rough = .16+.3*cut; ao = vD.x*.95;`,
  quarry: /* glsl */ `
    vec2 q = vP.xz/.1583, c = floor(q+.5), id = floor(q), g = abs(fract(q)-.5); float corner = abs(q.x-c.x)+abs(q.y-c.y), away = length(fwidth(vP.xz))/.1583, inset = smoothstep(.235+away*.5,.235-away*.5,corner), h = hash(id), joint = max(smoothstep(.013+away*.8,.003,abs(corner-.235)), (1.-inset)*smoothstep(.014+away*.8,.003,.5-max(g.x,g.y)));
    vec4 t = texture(uTex, vP.xz*.9+h*7.), wide = texture(uTex, vP.xz*.13); albedo = mix(mix(vec3(.125,.028,.015), vec3(.185,.046,.024), h)*(.75+.5*t.z), vec3(.0105,.018,.052)*(.8+.4*t.z), inset); albedo = mix(albedo, vec3(.05,.03,.021), joint*mix(.85,.3,smoothstep(.02,.2,away)));
    float worn = smoothstep(.4,.62,wide.z); rough = clamp(mix(.42,.28,worn)+.28*(t.w-.6)+joint*.35+away*.12,.2,.9); n = bumped(n, vP.xz, (t.xy*2.-1.)*.09+(vec2(h,fract(h*7.))-.5)*.018*(1.-smoothstep(.1,.4,away)));
    float r = length(vP.xz); vec2 l = rigged(vP.xz), m = max(abs(l-vec2(0.,-1.2))-vec2(.87,.45),0.), s = max(abs(vec2(l.x,abs(l.y)-.52))-vec2(.75,.15),0.); ao = vD.x*mix(.5,1.,smoothstep(0.,.55,min(min(r-${f(W.r0)},${f(W.r1)}-r),min(${f(W.x)}-vP.x,vP.z-${f(W.z)}))))*mix(.45,1.,smoothstep(0.,.45,min(length(m),length(s))));`,
  chequer: /* glsl */ `
    vec2 q = vU/.0625, id = floor(q), g = (fract(q)-.5)*.0625; float s = mod(id.x+id.y,2.) < .5 ? 1. : -1., away = length(fwidth(vU)); vec2 v = vec2(g.x+s*g.y, g.y-s*g.x)*.7071, e = vec2(max(abs(v.x)-.015,0.)*sign(v.x), v.y); float d = length(e)-.0048, up = geo.y > .5 ? smoothstep(.0012+away*.7,-.0006,d) : 0.; vec4 t = texture(uTex, vU*1.9);
    albedo = mix(vec3(.05,.055,.062), vec3(.2,.215,.235), up*(.6+.4*t.z))*(.75+.4*t.z); metal = .8; rough = clamp(mix(.56,.34,up)+.2*(t.w-.6)+away*4.,.2,.9); vec2 way = normalize(e+1e-6); way = vec2(way.x-s*way.y, way.y+s*way.x)*.7071; n = bumped(n, vU, way*smoothstep(.0028,.0008,abs(d))*smoothstep(.006,.0015,away)*.7*step(.5,geo.y)+(t.xy*2.-1.)*.06);
    vec2 l = rigged(vP.xz), m = max(abs(l-vec2(0.,-1.2))-vec2(.87,.45),0.), k = max(abs(vec2(l.x,abs(l.y)-.52))-vec2(.75,.15),0.); if(vP.y < .03) ao = vD.x*mix(.4,1.,smoothstep(0.,.4,min(length(m),length(k))));`,
  // The rim of the great wheel, turned bright on a lathe: fine rings round its axle, and no tarnish. vU: how far round, how far out.
  polished: /* glsl */ ` float fine = texture(uTex, vec2(vU.x*.35,vU.y*23.)).z, w = texture(uTex, vU*vec2(.6,2.)).z; albedo = vec3(.5,.52,.545)*(.86+.28*fine); metal = 1.; rough = .21+.1*(fine-.5)+.07*w; n = bumped(n, vU, vec2(0.,fine-.5)*.05); ao = vD.x;`,
  // A slab from a quarry, polished.
  veined: /* glsl */ ` vec2 q = vP.xy*1.5+vP.z; float w = texture(uTex, q*.3).z, u = texture(uTex, q*.9+.4).z, a = abs(noise(q*vec2(1.6,2.3)+w*3.2, vec2(512.))-.5)*2., b = abs(noise(q*vec2(4.1,3.)+u*2.+9., vec2(512.))-.5)*2.; float vein = .75*pow(1.-a,16.)+.4*pow(1.-b,22.)+.16*smoothstep(.45,.75,w); albedo = mix(vec3(.82,.79,.73), vec3(.2,.23,.29), clamp(vein,0.,.8)); rough = .15+.06*u; ao = vD.x;`,
  opal: /* glsl */ ` albedo = vec3(.75,.7,.6); rough = .16; glow = vec3(1.,.84,.62)*3.1*(.74+.26*max(dot(n,V),0.)); ao = vD.x;`,
  // Six strands, greased, with a mark of white paint for every floor. uRun: how far the rope has run, and how fast it runs.
  rope: /* glsl */ ` float x = vU.x+uRun.x, w = fwidth(vU.x)*30.+fwidth(vU.y)*6., s = .5+.5*cos(6.2832*(6.*vU.y+x*30.)), calm = smoothstep(.9,.2,w)*smoothstep(2.4,.6,uRun.y), mark = .05+.014*uRun.y, d = fract(x/2.9)*2.9; float paint = smoothstep(0.,.006,d)*smoothstep(mark,mark-.006,d); albedo = mix(vec3(.09), mix(vec3(.03),vec3(.15,.155,.165),s), calm); albedo = mix(albedo, vec3(.78,.75,.68), paint*mix(1.,.55,smoothstep(1.,8.,uRun.y))*(.6+.4*mix(.6,s,calm))); metal = .75*(1.-paint); rough = .42; ao = vD.x;`,
};
for (const k of ["quarry", "chequer"]) ENGINE_NEEDS[k] = FRAME;
/** What keeps the light of a lamp from a place: the great wheel, whose spokes sweep their shadows round while it turns, and the motor behind it. */
export const HIDDEN = /* glsl */ `
uniform float uWheel;
float hidden(vec3 p, vec3 L, float d){
  const vec2 U = vec2(${f(RIG.u[0])},${f(RIG.u[1])}), N = vec2(${f(RIG.n[0])},${f(RIG.n[1])}); vec2 a = p.xz-vec2(${f(RIG.x)},${f(RIG.z)}); vec3 q = vec3(dot(a,U), p.y, dot(a,N)), v = vec3(dot(L.xz,U), L.y, dot(L.xz,N)); float free = 1.;
  if(abs(q.z) > .22 && q.z*v.z < 0.){ float s = -q.z/v.z; if(s < d-.12){ vec2 h = q.xy+v.xy*s-vec2(0.,${f(W.wheel.y)}); float r = length(h), w = .012+.15*s/(d-s), g = abs(fract((atan(h.y,h.x)-uWheel)/.7853982+.5)-.5)*.7853982*r;
    float rim = smoothstep(w,-w,abs(r-1.58)-.17), hub = smoothstep(w,-w,r-.35), spoke = smoothstep(w,-w,g-.062)*step(r,1.5)*min(1.,.15/(.03+w)); free = 1.-max(max(rim,hub),spoke); } }
  vec3 half_ = vec3(.7,1.8,.3), c = q-vec3(0.,1.8,-1.2); if(any(greaterThan(abs(c),half_+.05))){ vec3 i = 1./(v+vec3(1e-5)), k = -c*i, m = abs(i)*half_; float s0 = max(k.x-m.x,max(k.y-m.y,k.z-m.z)), s1 = min(k.x+m.x,min(k.y+m.y,k.z+m.z)); if(s0 > 0. && s0 < d) free *= 1.-.92*smoothstep(0.,.04+.22*s0/max(d-s0,.2),s1-s0); }
  return free; }`;
