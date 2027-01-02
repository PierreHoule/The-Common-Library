// The surfaces of the villa: painted plaster, mosaics with every stone cut and laid by itself, veined marble, old bronze, papyrus and
// wool, and water. Used by outshade.ts. What is painted comes from villapaint.ts as a picture.

import { VILLA as PLAN } from "./villaplan.ts";
import { BODY } from "./shaders.ts";
import { mixed } from "./wintershade.ts";

const f = (v: number) => v.toFixed(4), c = (hex: string) => `vec3(${mixed(hex).map(f).join(",")})`, W = PLAN.wall;

/** Small things in one colour each: eyes, wandering stars, labels, a line of paint. How rough each is stands behind its colour. */
export const ENAMEL = { ivory: 0, iris: 1, pupil: 2, mercury: 3, venus: 4, mars: 5, jupiter: 6, saturn: 7, moon: 8, earth: 9, sea: 10, red: 11, tag0: 12, tag1: 13, tag2: 14, tag3: 15, tag4: 16, tag5: 17, tag6: 18, tag7: 19, tag8: 20, tag9: 21, bone: 22, hazel: 23, grey: 24 };
const COLOURS: [string, number][] = [["#efe4c8", 0.45], ["#4a2d16", 0.16], ["#0c0a09", 0.1], ["#c9c2b2", 0.35], ["#e8d9c0", 0.35], ["#d86a3a", 0.4], ["#e9c98a", 0.35], ["#b8a88a", 0.4], ["#f4f0e4", 0.4], ["#3f7fa0", 0.35], ["#1f5266", 0.6], ["#97291a", 0.7],
  ["#a5301f", 0.8], ["#d29a3c", 0.8], ["#21446e", 0.8], ["#50744a", 0.8], ["#efe3c6", 0.8], ["#5a2530", 0.8], ["#3872a6", 0.8], ["#c9774a", 0.8], ["#8d7fb8", 0.8], ["#1b1714", 0.8],
  // Eyes: old bone, and two more kinds of stone.
  ["#cdbb96", 0.38], ["#5d4a22", 0.16], ["#4a5552", 0.16]];
export const WOOL = { wine: 0, blue: 1, cream: 2, gold: 3 };
/** The colours of the ten sites, for the labels on their scrolls and in the captions. */
export const TAGS = 10;

/** What some of the surfaces need besides the usual. */
const SOLID = /* glsl */ `
uniform highp sampler3D uGrain;
float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
/** How rough a surface looks whose turns are finer than a dot of the picture. Without it the curls of a scanned head glitter. */
float finer(float rough, vec3 n){ vec3 x = dFdx(n), y = dFdy(n); return min(.85, sqrt(rough*rough+min(.3, .7*(dot(x,x)+dot(y,y))))); }
float n3(vec3 p){ vec3 i = floor(p), q = fract(p); return texture(uGrain, (i+q*q*(3.-2.*q)+.5)/64.).r; }
float f3(vec3 p){ return n3(p)*.53+n3(p*2.03+7.)*.27+n3(p*4.1+3.)*.13+n3(p*8.3)*.07; }`;
const AGED = /* glsl */ `
/** Old paint on plaster: blotches, fine grain, and places where it has been rubbed thin. */
vec3 aged(vec3 c, vec2 q, float much, inout float rough, inout vec3 n, vec3 geo){
  vec4 a = texture(uTex, q*.13+.2), b = texture(uTex, q*.61), d = texture(uTex, q*3.7+.3); float away = length(fwidth(q)), near = smoothstep(.004,.0008,away);
  c *= 1.+much*((a.z-.5)*.5+(b.z-.5)*.32+(d.z-.5)*.26*near); float thin_ = smoothstep(.6,.8,b.z*.55+a.z*.5)*much; c = mix(c, c*.72+vec3(.075,.062,.046), thin_*.55);
  rough = clamp(.56+.2*(b.w-.6)+.18*thin_, .3, .95); n = bumped(geo, q, (a.xy*2.-1.)*.1+(b.xy*2.-1.)*.14*much+(d.xy*2.-1.)*.1*near); return c; }`;
export const VILLA_NEEDS: Record<string, string> = {
  marble: SOLID, bronze: SOLID, rouge: AGED, fresco: `uniform sampler2D uArt; ${AGED}`, tessera: "uniform sampler2D uArt; uniform vec2 uStones;", remains: `uniform sampler2D uArt; ${SOLID}`, burnt: SOLID,
};
const TESSERA = /* glsl */ `
    // Every stone by itself: its colour, how it leans, and the mortar round it. From afar they run together.
    vec2 q = vU*uStones, id = floor(q), e = fract(q)-.5; float w = max(length(fwidth(q))*.75,1e-4), near = smoothstep(.95,.3,w), h = hash(mod(id,997.)+3.1); vec2 k = hash2(mod(id,997.)+17.7)-.5; e += k*.09;
    bool flat_ = geo.y > .5; float a = k.x*.16, half_ = (flat_ ? .425 : .452)+.03*(h-.5); e = mat2(cos(a),sin(a),-sin(a),cos(a))*e; float d = half_-max(abs(e.x),abs(e.y)), on = smoothstep(-w*.6,w*.6+.012,d); vec3 away_ = texture(uArt, vU).rgb, own = textureLod(uArt, (id+.5)/uStones, 0.).rgb;
    vec4 t = texture(uTex, vU*uStones*.013+h*3.), wide = texture(uTex, vP.xz*.11+.3); own *= .82+.32*fract(h*13.)+.22*(t.z-.5); vec3 mortar = (flat_ ? vec3(.3,.26,.2) : vec3(.085,.09,.1))*(.7+.5*t.z); /* On the wall it is glass, set close. */ albedo = mix(away_*.9, mix(mortar, own, on), near); albedo *= .93+.2*(wide.z-.5);
    rough = clamp(mix(flat_ ? .56 : .44, mix(.9,(flat_ ? .4 : .2)+.24*fract(h*7.),on), near)+.24*(wide.w-.6)+vX.x, .16, .95); vec2 lip = sign(e)*smoothstep(.09,.0,d)*step(abs(abs(e.x)-abs(e.y)),.9)*vec2(step(abs(e.y),abs(e.x)),step(abs(e.x),abs(e.y)));
    vec3 right = geo.y > .5 ? vec3(1.,0.,0.) : normalize(vec3(geo.z,0.,-geo.x)+1e-5), up = geo.y > .5 ? vec3(0.,0.,-1.) : vec3(0.,1.,0.);
    n = normalize(geo+(right*k.x+up*k.y)*(geo.y > .5 ? .05 : .11)*near+(right*lip.x+up*lip.y)*.35*near*on); ao = vD.x;`;

export const VILLA: Record<string, string> = {
  // The painted walls where no picture hangs over them: a black foot, red, a black line, and the blue of the frieze.
  rouge: /* glsl */ `
    float y = vP.y, w = max(fwidth(y)*.8,.0008); albedo = ${c("#97291a")};
    if(vX.x > .5){ albedo = mix(albedo, ${c("#1b1714")}, smoothstep(w,-w,y-${f(W.foot)})); albedo = mix(albedo, ${c("#7d2217")}, smoothstep(w,-w,y-.1035)); albedo = mix(albedo, ${c("#d29a3c")}, smoothstep(.018+w,.018-w,abs(y-${f(W.foot - 0.018)}))); albedo = mix(albedo, ${c("#efe3c6")}, smoothstep(.003+w,.003-w,abs(y-${f(W.foot - 0.05)}))*min(1.,.004/w));
      albedo = mix(albedo, ${c("#1b1714")}, smoothstep(-w,w,y-${f(W.line)})); albedo = mix(albedo, mix(${c("#5c98a8")}, ${c("#2f6480")}, clamp((y-${f(W.frieze)})/1.16,0.,1.)), smoothstep(-w,w,y-${f(W.frieze)})); for(int k=0;k<2;k++) albedo = mix(albedo, ${c("#d29a3c")}, smoothstep(.009+w,.009-w,abs(y-(k==0 ? 3.679 : 4.735)))); albedo = mix(albedo, ${c("#ece0c6")}, smoothstep(-w,w,y-${f(W.high)})); }
    albedo = aged(albedo, vU+vD.y*3., 1., rough, n, geo); ao = vD.x*mix(.62,1.,smoothstep(0.,.45,vP.y));`,
  // vX.x: how rough it is, where that is more than nothing; vX.y: how little it has aged.
  fresco: /* glsl */ ` vec4 art = texture(uArt, vU); vec2 q = abs(geo.y) > .7 ? vP.xz : vec2(dot(vP.xz, normalize(vec2(geo.z,-geo.x)+1e-5)), vP.y); albedo = aged(art.rgb, q, 1.-vX.y, rough, n, geo); if(vX.x > 0.) rough = vX.x; ao = vD.x*(abs(geo.y) > .7 || vX.y > .9 ? 1. : mix(.62,1.,smoothstep(0.,.45,vP.y)));`,
  tessera: TESSERA,
  stucco: /* glsl */ ` vec2 q = abs(geo.y) > .7 ? vP.xz : vec2(vP.x*.83+vP.z*.71, vP.y); vec4 a = texture(uTex, q*.21+vD.y), b = texture(uTex, q*1.3); albedo = ${c("#e9dcc0")}*(.86+.17*a.z+.11*b.z); float low = smoothstep(.75,.55,abs(geo.y))*smoothstep(1.2,.0,vP.y); albedo *= 1.-.12*low; rough = .8+.12*(b.w-.6); n = bumped(n, q, (a.xy*2.-1.)*.12+(b.xy*2.-1.)*.1); ao = vD.x;`,
  // vX.x: 0 white, 1 green with pale splinters, 2 porphyry.
  marble: /* glsl */ `
    vec3 w = vP*vec3(1.,.8,1.)+vD.y*23.; float a = f3(w*2.3), away = length(fwidth(vP)); if(vX.x < .5){ float b = f3(w*1.7+a*2.1+5.), v = 1.-abs(2.*b-1.), z = f3(w*4.6+b*3.), v2 = 1.-abs(2.*z-1.); albedo = ${c("#e6dfd0")}*(.84+.26*a); albedo = mix(albedo, vec3(.36,.36,.37), (pow(v,16.)*.55+pow(v2,26.)*.28)*(1.-.85*vX.y)); albedo = mix(albedo, vec3(.62,.5,.33), smoothstep(.56,.8,b)*.16); rough = .3+.24*(a-.4); }
    else if(vX.x < 1.5){ float b = f3(w*17.+a*5.), s = smoothstep(.56,.7,b), v = 1.-abs(2.*f3(w*7.+a*3.+11.)-1.); albedo = mix(vec3(.018,.048,.03), vec3(.06,.125,.082), clamp(a*1.5-.2,0.,1.)); albedo = mix(albedo, vec3(.2,.29,.22), s*.5); albedo = mix(albedo, vec3(.45,.5,.43), pow(v,30.)*.45); albedo = mix(albedo, vec3(.008,.018,.012), smoothstep(.56,.68,f3(w*13.+9.))*.75); rough = .24+.1*a; }
    else { vec3 q = w*95., i = floor(q); float s = h3(i), d = length(fract(q)-.5-(s-.5)*.4); albedo = vec3(.115,.022,.034)*(.75+.6*a); albedo = mix(albedo, vec3(.46,.33,.31), step(.86,s)*smoothstep(.42,.28,d)*smoothstep(.009,.002,away)+.05*smoothstep(.002,.009,away)); rough = .24+.12*a; }
    float worn = f3(w*5.+2.); rough = clamp(rough+.16*(worn-.45), .14, .8); n = normalize(n+vec3(f3(w*7.)-.5,f3(w*7.+4.)-.5,f3(w*7.+8.)-.5)*.022*(1.-vX.y)); if(vX.y > .5) rough = finer(rough+.12, n); ao = vD.x*mix(.8,1.,smoothstep(0.,.25,vP.y));`,
  // vX.x: 0 brown and handled, 1 darker. What green there is has gathered where no hand comes.
  bronze: /* glsl */ ` vec3 w = vP*7.+vD.y*31.; float a = f3(w), b = f3(w*4.3+a*2.); albedo = mix(vec3(.29,.165,.078), vec3(.15,.088,.046), a*1.2-.1)*(vX.x > .5 ? .65 : 1.); float green = smoothstep(.5,.72,a*.6+b*.45)*smoothstep(.55,-.5,geo.y); albedo = mix(albedo, vec3(.1,.17,.125), green*.4); metal = mix(.94,.5,green*.7); rough = clamp(.4+.2*(b-.35)+green*.25+(vX.x > .5 ? .06 : 0.),.3,.8); n = normalize(n+vec3(n3(w*9.)-.5,n3(w*9.+5.)-.5,n3(w*9.+9.)-.5)*.03*(1.-vX.y)); if(vX.y > .5){ albedo *= 1.25; rough = finer(rough+.2, n); } ao = vD.x;`,
  // The skin of the burnt scroll: charcoal, with a dull shine on its folds.
  burnt: /* glsl */ ` vec3 w = vP*60.; float a = f3(w), b = f3(w*3.1); albedo = mix(vec3(.009,.007,.006), vec3(.045,.034,.026), a*.9)*(.7+.7*b); rough = .5+.4*b; n = normalize(n+vec3(n3(w*5.)-.5,n3(w*5.+3.)-.5,n3(w*5.+6.)-.5)*.5); ao = mix(.35,1.,smoothstep(.25,.6,a));`,
  // vX.x: 0 oak, 1 walnut.
  wood: `${BODY.oak} albedo *= vX.x > .5 ? vec3(.6,.52,.5) : vec3(1.35,1.3,1.25);`,
  enamel: /* glsl */ ` const vec4 PAINT[${COLOURS.length}] = vec4[](${COLOURS.map(([h, r]) => `vec4(${mixed(h).map(f).join(",")},${f(r)})`).join(",")}); vec4 p = PAINT[int(vX.x+.5)]; albedo = p.rgb; rough = p.a; if(vX.y > .5) albedo *= .8+.4*texture(uTex, vU*1.3+vD.y).z; ao = vD.x;`,
  wool: /* glsl */ ` const vec3 DYE[4] = vec3[](${["#7a1f2a", "#2d5a78", "#eadbb8", "#d8b060"].map(c).join(",")}); vec4 t = texture(uTex, vU*2.3+vD.y), lay = texture(uTex, vP.xz*.7+vP.y); albedo = DYE[int(vX.x+.5)]*(.62+.5*t.z)*(.85+.3*lay.z); n = bumped(n, vU, (t.xy*2.-1.)*.45); albedo *= .8+.9*pow(1.-max(dot(n,V),0.),2.5); rough = .92; ao = vD.x;`,
  // vX.x: 0 the outside of a roll, 1 its end, where vU runs from -1 to 1.
  papyrus: /* glsl */ ` float near = smoothstep(.002,.0005,length(fwidth(vP))); vec3 tone = mix(${c("#c9a566")}, ${c("#e6cf9c")}, fract(vD.y*7.3)); if(vX.x > .5){ float r = length(vU), g = atan(vU.y,vU.x)/6.2831853, s = fract(r*7.-g+vD.y), w = max(fwidth(r)*7.,.02); albedo = tone*mix(.62, .42+.62*smoothstep(0.,.35+w,min(s,1.-s)), smoothstep(.45,.1,w)); albedo *= mix(.3,1.,smoothstep(.1,.24,r)); rough = .9; }
    else { float a = texture(uTex, vec2(vU.x*.9+vD.y*5., vU.y*9.)).z, b = texture(uTex, vec2(vU.x*13., vU.y*.8+vD.y)).z; albedo = tone*(.72+.3*a+.24*b*near); rough = .82; n = bumped(n, vU, vec2(b-.5,a-.5)*.5*near); } ao = vD.x;`,
  // Blue at the wick, nearly white above it, and orange towards the tip.
  flame: /* glsl */ ` float h = vX.x, rim = max(dot(normalize(vN),normalize(uEye-vP)),0.); vec3 c = mix(vec3(1.,.47,.1), vec3(1.,.2,.015), smoothstep(.3,1.,h)); c = mix(c, vec3(.5,.2,.16)*.6, smoothstep(.2,.02,h)); glow = c*mix(.9,3.2,rim*(1.-.4*h))*vX.y; albedo = vec3(0.); rough = 1.;`,
  // What was read in the burnt scroll. The burning creeps over it and draws back again, and the letters with it.
  remains: /* glsl */ ` vec4 t = texture(uTex, vU*vec2(2.1,.5)), u = texture(uTex, vU*vec2(5.3,1.3)); vec3 art = texture(uArt, vU).rgb; float edge = .47+.3*sin(uTime*.052)+.06*sin(uTime*.021+1.), q = vU.x-edge+(t.z-.5)*.22+(u.z-.5)*.1, burnt = smoothstep(.05,-.05,q), brown = smoothstep(.24,-.02,q); float ink = 1.-smoothstep(.06,.3,dot(art,vec3(.33)));
    albedo = mix(art*(.85+.3*t.z), art*vec3(.32,.2,.12), brown); albedo = mix(albedo, vec3(.016,.012,.0095)*(.6+.8*u.z), burnt); rough = mix(.85, mix(.62,.4,ink), burnt); albedo = mix(albedo, vec3(.03,.024,.02), burnt*ink*.6); n = bumped(geo, vU*vec2(1.12,.26), (u.xy*2.-1.)*mix(.12,.55,burnt)); ao = vD.x;`,
};

/** The wheels of the sky machine: the same bronze, which turns with them, and is kept clean. */
VILLA.gear = VILLA.bronze.replace("vP*7.+vD.y*31.", "vec3(vU*7.,vD.y*31.)").replace("green*.4", "green*.1").replace("vec3(.29,.165,.078), vec3(.15,.088,.046)", "vec3(.6,.37,.15), vec3(.4,.23,.095)");
VILLA_NEEDS.gear = SOLID;

/** Bronze cut into scales, before a window. It is drawn over what is behind it. */
export const LATTICE = /* glsl */ `
  vec2 p = vU; float d = 9.; for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){ for(int h=0;h<2;h++){ vec2 m = floor(p)+vec2(float(i),float(j))+.5*float(h), q = p-m; if(q.y > .02) continue; float r = length(q); d = min(d, abs(r-.5)); if(r < .5) d = min(d, abs(q.x)); } }
  float w = max(length(fwidth(p))*.6,1e-4), half_ = .0195, a = (1.-smoothstep(half_-w, half_+w, d))*min(1.,half_*1.5/w+.12); if(a < .004) discard; vec3 geo = normalize(vN); if(dot(geo,V) < 0.) geo = -geo; vec2 slope = vec2(dFdx(d),dFdy(d)); vec3 n = geo; float up = clamp(d/half_,0.,1.);
  { vec3 X = dFdx(vP), Y = dFdy(vP); vec3 g = normalize(X*slope.x/max(dot(X,X),1e-12)+Y*slope.y/max(dot(Y,Y),1e-12)+1e-9); n = normalize(geo+g*up*.8*smoothstep(half_*1.4,half_*.4,w)); } float t = texture(uTex, vP.xy*1.3+vP.z).z;
  vec3 c = shade(vP, n, geo, mix(vec3(.27,.17,.08), vec3(.13,.13,.09), t*.7), .4, .85, 1.); o = vec4(min(c,vec3(14.))*a, a);`;

/** The rooms as they are mirrored in what is polished: two pictures of the villa, one from above each pool, corrected for where the walls, the floor and the ceiling are. */
export const MIRRORED = (at: [number, number, number][]) => /* glsl */ `
uniform samplerCube uRoomA, uRoomB; uniform float uRoomsOn;
vec3 reached(vec3 p, vec3 R){ float t = R.y > 0. ? (5.1-p.y)/max(R.y,1e-4) : (p.y+.02)/max(-R.y,1e-4), a = max(dot(R.xz,R.xz),1e-6), b = dot(p.xz,R.xz), r2 = dot(p.xz,p.xz), out_ = b*b-a*(r2-640.), in_ = b*b-a*(r2-178.5); if(out_ > 0.){ float s = (-b+sqrt(out_))/a; if(s > 0.) t = min(t,s); } if(in_ > 0. && b < 0.){ float s = (-b-sqrt(in_))/a; if(s > 0.) t = min(t,s); } return p+R*min(t,15.); }
vec3 mirrored(vec3 p, vec3 R, float rough, vec3 dull){ float sharp = uRoomsOn*(1.-smoothstep(.45,.75,rough)); if(sharp <= 0.) return dull; vec3 q = reached(p,R); float k = smoothstep(-1.6,1.6,p.x), l = max(0.,7.9+2.*log2(max(rough,.05))); vec3 c = k < 1. ? textureLod(uRoomA, q-vec3(${at[0].map(f).join(",")}), l).rgb : vec3(0.); if(k > 0.) c = mix(c, textureLod(uRoomB, q-vec3(${at[1].map(f).join(",")}), l).rgb, k); return mix(dull, min(c,vec3(9.)), sharp); }`;

/** The water of the pools: one looks through it at the mosaic, and the room lies on it. A dolphin spouts into one of them. */
export const STILL = (spout: [number, number, number]) => /* glsl */ `
  vec2 p = vP.xz, s = p-vec2(${f(spout[0])},${f(spout[2])}); float T = uTime, r = length(s); vec2 g = vec2(0.); for(int k=0;k<5;k++){ float a = float(k)*2.4+.4, m = 5.2+float(k)*3.1; vec2 d = vec2(cos(a),sin(a)); g += d*cos(dot(p,d)*m+T*(.9+.23*float(k))+float(k))*.0052; }
  if(r < 2.4) g += s/max(r,.04)*(cos(r*46.-T*7.)*exp(-r*2.6)*.05+cos(r*118.-T*15.)*exp(-r*9.)*.11+(noise(s*60.+T*vec2(5.,-4.),vec2(4096.))-.5)*exp(-r*16.)*.9); vec3 n = normalize(vec3(-g.x,1.,-g.y)); float nv = max(dot(n,V),0.), F = .025+.975*pow(1.-nv,5.); vec3 R = reflect(-V,n); R.y = max(R.y,.02); vec4 a,b,e; probes(vP+vec3(0.,.4,0.), a,b,e); vec3 soft = max(vec3(a.x+a.z,b.x+b.z,e.x+e.z),vec3(0.));
  vec3 c = mirrored(vP, R, .05, soft); gDiffuse = gSpec = vec3(0.); gA = .014; gF0 = vec3(.02); float lit_ = sunlight(vP, vec3(0.,1.,0.)); if(lit_ > 0.) lit(n, uSun, uSunColour*lit_); lamps(vP,n); float through = exp(-.24/max(nv,.35)*1.1); vec3 body = vec3(.02,.07,.07)*(soft+uSunColour*lit_*.12);
  o = vec4(min(c*F+min(gSpec,vec3(30.))+body*(1.-through), vec3(14.)), 1.-(1.-F)*through);
  // Froth where the water falls in: thick in the middle, then in flecks that drift outwards and burst.
  if(r < .34){ float g_ = atan(s.y,s.x)/6.2832; float fleck = noise(vec2(g_*13.+.5,r*62.-T*2.6),vec2(13.,4096.))*.5+noise(vec2(g_*31.,r*120.-T*4.1+9.),vec2(31.,4096.))*.3+noise(s*170.+T*vec2(1.7,-1.3),vec2(4096.))*.2, froth = smoothstep(.3+1.9*r,.6+1.9*r,fleck+.34*exp(-r*r*520.)); o = mix(o, vec4(soft*.85+uSunColour*lit_*.25+gDiffuse*.5,1.), froth*.8); }`;

/** What the dolphin spouts. The third number of each corner says what it is: 0 the stream, 1 a drop that jumps up where it falls in, 2 the bubbles that it takes down, 3 a collar of froth. Seconds are `uTime`. */
export const jetVertex = (spout: [number, number, number]) => /* glsl */ `
in vec4 data; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX; uniform float uTime;
void main(){ vec3 p = position, at = vec3(${spout.map(f).join(",")}); float kind = data.z, k = 1.;
  // The stream wavers, and draws together into beads on its way down.
  if(kind < .5){ float u = uv.x, s = u*1.02, a = s*130.-uTime*58.; p += normal*(.0026*u*u*(sin(a)+.5*sin(a*.37+1.))+.0009*u*sin(a*.19+uv.y*6.2832)); p.xz += .006*u*u*vec2(sin(s*9.-uTime*6.1),cos(s*11.-uTime*7.3)); }
  // Each drop flies its own arc, over and over, and is gone when it is back in the water.
  else if(kind < 1.5){ float i = data.w, t = uTime*(1.9+1.3*fract(i*7.7))+i*19., n = floor(t), q = t-n, a = 6.2832*fract(i*13.7+n*.618), up = .025+.075*fract(i*5.3+n*.37), out_ = .012+.1*fract(i*3.1+n*.73); k = smoothstep(0.,.06,q)*smoothstep(1.,.92,q); p = at+(p-at)*k+vec3(cos(a)*out_*q, up*4.*q*(1.-q)+.004, sin(a)*out_*q); }
  else if(kind > 2.5){ vec3 d = p-at; float a = atan(d.z,d.x), h = .6+.4*sin(a*3.+uTime*9.)*sin(a*5.-uTime*13.+1.); p.y = at.y+d.y*(.75+.5*h); p.xz = at.xz+d.xz*(.9+.25*h); }
  vP = p; vN = normal; vU = uv; vD = data; vX = vec2(k); gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }`;
export const JET = /* glsl */ `if(vX.x < .02) discard; vec3 n = normalize(vN); vec4 r,g,b; probes(vP, r,g,b); vec3 soft = vec3(r.x,g.x,b.x), c; float a, nv, s = sunlight(vP, uSun); gDiffuse = gSpec = vec3(0.); gA = .05; gF0 = vec3(.03);
  if(vD.z < 1.5){ float w = noise(vec2(vU.x*38.-uTime*21., vU.y*5.), vec2(4096.)); if(vD.z < .5) n = normalize(n+vec3(w-.5)*.6); if(s > 0.) lit(n, uSun, uSunColour*s); lamps(vP,n); float e = pow(1.-max(dot(n,V),0.),2.), white_ = vD.z < .5 ? .3*smoothstep(.55,1.,vU.x)*w : .25; a = min(1., .28+.5*e+.2*w+white_); c = soft*(.5+.9*e+white_)+min(gSpec,vec3(8.))+gDiffuse*.05; }
  else { if(s > 0.) lit(n, uSun, uSunColour*s); lamps(vP,n); float foam = noise(vec2(vU.y*14.,vU.x*9.-uTime*(vD.z > 2.5 ? -4. : 5.)),vec2(14.,4096.))*.6+noise(vec2(vU.y*32.,vU.x*23.-uTime*9.),vec2(32.,4096.))*.4; nv = abs(dot(n,V));
    // Bubbles are thick in the middle and lose themselves below; froth lies thickest round the stream.
    a = vD.z > 2.5 ? smoothstep(.1,.5,foam+.45*vU.y)*.85 : smoothstep(.3,.75,foam+.35*(1.-vU.x))*nv*nv*pow(clamp(1.-vU.x,0.,1.),1.4)*.8; c = soft*.9+gDiffuse*.45; if(vD.z < 2.5) c *= vec3(.7,.95,.95); }
  o = vec4(min(c, vec3(14.))*a, a);`;

/** How a flame of oil burns: mostly steady, now and then it ducks. `t`: seconds, `s`: which flame, from 0 to 1. */
export const FLICKER = /* glsl */ `float flicker(float t, float s){ float a = t+s*57.; return 1.+.1*sin(a*9.1+2.*sin(a*2.3))+.07*sin(a*17.3+s*9.)+.16*min(0., sin(a*1.7)+sin(a*2.9+s*5.)); }`;
/** Where flames begin above the lamp, and how high they are. */
export const FLAME = { from: 0.053, high: 0.078 };
/** They sway, stretch and duck. `foot`: how high they begin above the floor. */
export const flameVertex = (foot: number) => /* glsl */ `
in vec4 data; out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vD; out vec2 vX; uniform float uTime; ${FLICKER}
void main(){ vec3 p = position; float s = data.y, h = clamp((p.y-${foot.toFixed(4)})/${FLAME.high}, 0., 1.), f = flicker(uTime,s), a = uTime+s*57.;
  p.y += h*${FLAME.high}*((f-1.)*1.5+.1*sin(a*13.)); p.xz += h*h*.0085*vec2(sin(a*5.3)+.6*sin(a*12.7), cos(a*4.1)+.6*sin(a*10.9+1.));
  vP = p; vN = normal; vU = uv; vD = data; vX = vec2(h,f); gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }`;
