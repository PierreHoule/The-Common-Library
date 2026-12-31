// The surfaces of the winter garden: painted walls and iron, tiles, flagstones and pebbles, the slice of a tree, and the butterflies,
// whose wings are worked out for every point of them instead of being kept as pictures. Used by outshade.ts.

import { CABINET, LAID } from "./cabinetplan.ts";
import { RINGS } from "./crawls.ts";
import { BODY } from "./shaders.ts";

const f = (v: number) => v.toFixed(4);
/** A colour as it is mixed, for the light to fall on. */
export const mixed = (hex: string) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const c = (hex: string) => `vec3(${mixed(hex).map(f).join(",")})`;

/** What some of them need besides the usual. */
export const WINTER_NEEDS: Record<string, string> = {
  encaustic: `uniform sampler2D uPathway; const vec4 WAY = vec4(${[LAID.x, LAID.z, 1 / LAID.w, 1 / LAID.h].map(f).join(",")});`,
  label: "uniform sampler2D uLabels;", pressed: "uniform sampler2D uPressed;",
  rings: `const float RING[${RINGS.length}] = float[](${RINGS.map((v) => v.toFixed(5)).join(",")});
int ringOf(float q){ int a = 0, b = ${RINGS.length - 1}; for(int k=0;k<8;k++){ int m = (a+b)/2; if(RING[m] < q) a = min(m+1,b); else b = m; } return b; }
float lobes(float a, float q){ return 1.+(.4+.8*q)*(1.-.88*q*q)*(.012*sin(a*2.+1.+q*.8)+.018*sin(a*3.+2.2+q*.8)+.008*sin(a*5.+.4+q*.8)+.004*sin(a*9.+3.+q*.8)); }`,
  butterflies: `uniform sampler2D uPages, uWings; uniform vec4 uCases[64];
struct Bug { vec4 a, b, c, d; vec3 ground, deep, second, border, spot; };
vec4 page_(int k, int j){ return texelFetch(uPages, ivec2((k%128)*9+j, k/128), 0); }
// One wing: how far out a point lies between the root (0) and the edge (1), and where along the edge.
void wing(vec2 p, bool fore, float kind, float w, Bug B, inout vec3 col, inout float cover, inout float lift){
  vec2 O = fore ? vec2(.03,-.02) : vec2(.04,.05), v = p-O; float r = length(v), row = (kind*2.+(fore ? .5 : 1.5))/float(textureSize(uWings,0).y), g = atan(v.y,v.x)/6.2831853+.5; vec4 e = texture(uWings, vec2(g,row));
  float R = max(e.x,.02), q = r/R, k = e.y, wide = max(r*6.2831853/max(abs(e.z),.2),.001), aa = w/R*.75; if(q > 1.+aa*2.) return; float on = smoothstep(1.+aa,1.-aa,q), rim = B.a.x, bands = B.a.y, off = B.a.z, step_ = B.a.w; float m = 0.;
  vec3 G = B.c.w > .5 && !fore ? B.second : B.ground, x = mix(B.deep, G, clamp((r-.02)/.39,0.,1.)); float in_ = smoothstep(1.-rim+aa, 1.-rim-aa, q);
  for(int b=0;b<3;b++){ if(float(b) >= bands) break; float at = 1.-rim-.13-float(b)*step_-off, half_ = .5*(b==0 ? B.b.x : b==1 ? B.b.y : B.b.z); if(at < .25) break; m = 1.-smoothstep(half_-w, half_+w, abs(q-at)*R); x = mix(x, b==1 ? B.border : B.second, m*(b==1 ? .75 : .95)*min(1.,half_*2./w)); }
  if(B.c.y > .5){ float n = floor(k+.5); if(n > .5 && n < 4.5) x = mix(x, B.border, .8*(1.-smoothstep(.011-w,.011+w,abs(k-n)*wide))*step(.35+.09*n,q)*step(q,.57+.09*n)); }
  x = mix(B.border, x, in_); if(fore && B.c.z > .5) x = mix(B.border, x, smoothstep(.24,.42,length(p-B.d.xy)));
  // Veins from the root to the edge, round a cell.
  float n = floor(k+.5), vein = 0.; if(n > -.5 && n < 7.5) vein = (1.-smoothstep(.004-w*.5,.004+w,abs(k-n)*wide))*step(.42+.05*sin(n*1.7),q); vein = max(vein, (1.-smoothstep(.005-w*.5,.005+w,abs(q-.43-.04*sin(k*1.1))*R))*step(0.,k)*step(k,6.)); x = mix(x, B.border, vein*(.3+.5*B.b.w)*min(1.,.011/w));
  // Spots between them along the edge, and eyes farther in.
  float mid = floor(k)+.5; if(B.c.x > .5 && mid > 0. && mid < 7.){ float q0 = 1.-max(.055,rim*.52), z = .014+.022*fract(B.d.z*(mid+3.7))*min(1.,rim*9.); vec2 d = vec2((k-mid)*wide, (q-q0)*R/1.25); x = mix(x, B.spot, 1.-smoothstep(z-w,z+w,length(d))); }
  for(int j=0;j<3;j++){ if(float(j) >= B.d.w) break; float at = fore ? 1.+float(j)*2. : 2.+float(j); if(fore && j > 0 && B.d.z > .5) break; float z = (fore ? .055 : .068)*(.7+.6*fract(B.d.z*(float(j)+5.3))); vec2 d = vec2((k-at)*wide, (q-.7)*R); float l = length(d); if(l > z+w) continue; x = mix(x, B.spot, 1.-smoothstep(z-w,z+w,l)); x = mix(x, B.border, 1.-smoothstep(z*.78-w,z*.78+w,l)); x = mix(x, B.second, 1.-smoothstep(z*.46-w,z*.46+w,l)); x = mix(x, vec3(.95), 1.-smoothstep(z*.16-w,z*.16+w,length(d+z*.2))); }
  x = mix(x, B.border, (1.-smoothstep(.0065-w*.5,.0065+w,abs(q-1.)*R))*min(1.,.013/w)); if(fore) col *= 1.-.35*smoothstep(1.12,1.,q)*(1.-on); col = mix(col, x, on); cover = max(cover, on); lift = mix(lift, sin(k*6.2831853)*.12+(fore ? .1 : -.05), on); }
/** A page's butterfly at a point: the unit is half its breadth, y runs down. The paper behind it must be in col. \`w\`: how large a point of the picture is. */
void butterfly(vec2 p, int k, float w, inout vec3 col, inout float cover, inout float lift){
  Bug B; vec4 t = page_(k,0); B.a = page_(k,1); B.b = page_(k,2); B.c = page_(k,3); B.d = page_(k,4); vec4 g = page_(k,5), h = page_(k,6), i = page_(k,7), j = page_(k,8); B.ground = g.rgb; B.deep = h.rgb; B.second = i.rgb; B.border = j.rgb; B.spot = vec3(g.a,h.a,i.a); vec2 s = vec2(abs(p.x),p.y);
  vec2 v = vec2(abs(p.x-.035),p.y-.05); float shadow = 0.; for(int f_=0;f_<2;f_++){ vec2 O = f_==0 ? vec2(.03,-.02) : vec2(.04,.05), u = v-O; vec4 e = texture(uWings, vec2(atan(u.y,u.x)/6.2831853+.5, (t.x*2.+float(f_)+.5)/float(textureSize(uWings,0).y))); shadow = max(shadow, smoothstep(1.1+w,.88-w,length(u)/max(e.x,.02))); } col *= 1.-.34*shadow;
  wing(s, false, t.x, w, B, col, cover, lift); wing(s, true, t.x, w, B, col, cover, lift);
  float body = 0., y = p.y; vec3 q = vec3(length((p-vec2(0.,.2))/vec2(.032,.2)), length((p-vec2(0.,-.03))/vec2(.046,.095)), length((p-vec2(0.,-.145))/.03)); float near = min(q.x,min(q.y,q.z)), a_ = w/.032; body = 1.-smoothstep(1.-a_*.5,1.+a_,near);
  vec3 fur = (q.x < q.y ? vec3(.11,.062,.032) : vec3(.19,.115,.058))*(1.-.75*abs(p.x)/.046)*(q.x < min(q.y,q.z) ? .75+.25*sin(y*140.) : 1.); col = mix(col, fur, body*min(1.,.05/w)); cover = max(cover,body);
  // Its feelers.
  vec2 a0 = vec2(.012,-.17), a1 = vec2(.065,-.31), a2 = vec2(.17,-.43); vec2 ba = a1-a0, pa = s-a0, bc = a2-a1, pc = s-a1; float l = min(length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)), length(pc-bc*clamp(dot(pc,bc)/dot(bc,bc),0.,1.))); l = min(l, length((s-vec2(.175,-.436))/vec2(1.5,1.1))-.006); col = mix(col, vec3(.02,.012,.007), (1.-smoothstep(.0055-w*.4,.0055+w,l))*min(1.,.011/w)); }`,
};

const GLAZE = /* glsl */ `float wave = texture(uTex, vU*7.+id*.37).z; vec2 round_ = vec2(smoothstep(.012,.0,e.x)*sign(fract(q.x)-.5), smoothstep(.012,.0,e.y)*sign(fract(q.y)-.5))*smoothstep(.02,.004,length(fwidth(vP)));`;
export const WINTER: Record<string, string> = {
  // Painted plaster; and below vX.y a dado of glazed tiles, unless vX.x says that it is painted all over.
  painted: /* glsl */ `
    vec4 t = texture(uTex, vU*vec2(.5,.23)+vD.y), t2 = texture(uTex, vU*.09+vD.y*3.); vec3 wash = ${c("#ece6d3")}; albedo = wash*(.86+.16*t.z+.12*t2.z)*mix(vec3(1.), vec3(.97,1.,.985), t2.z); rough = .78; n = bumped(n, vU, (t.xy*2.-1.)*.1); ao = vD.x;
    if(vX.x < .5 && vP.y < vX.y){ float up = (vP.y-.14)/.1408; vec2 size = vec2(.142,.1408), q = vec2(vU.x/size.x+.5*mod(floor(up),2.), up), id = floor(q), e = (.5-abs(fract(q)-.5))*size; float h = hash(id+floor(vD.y*71.)), joint = seam(min(e.x,e.y)-.0012); ${GLAZE}
      albedo = ${c("#3f7f68")}*(.66+.5*h)*(.82+.36*wave); albedo = mix(albedo, ${c("#2a5145")}, .35*smoothstep(.006,.0,min(e.x,e.y))); albedo = mix(albedo, vec3(.24,.23,.18), joint); rough = mix(.13+.1*wave, .85, joint); n = bumped(geo, vU, round_*.55*(1.-joint)+(texture(uTex, vU*2.1+h).xy*2.-1.)*.035+(vec2(h,fract(h*7.))-.5)*.03); }
    ao *= mix(.6,1.,smoothstep(0.,.35,vP.y));`,
  /** Moulded tiles: along the top of the dado, at its foot, and round the pool. */
  faience: /* glsl */ ` float h = vD.y, wave = texture(uTex, vU*5.+h).z; vec3 c_ = vX.x > 3.5 ? ${c("#26493d")} : vX.x > 2.5 ? ${c("#cfdcc0")} : ${c("#3f7f68")}; albedo = c_*(.78+.24*h+.24*wave); if(vX.x > 2.5){ float s = .142, d = (.5-abs(fract(vU.x/s)-.5))*s, joint = seam(d-.0008); albedo = mix(albedo, vec3(.2,.2,.16), joint*.8); } rough = .13+.12*wave; n = bumped(n, vU, (texture(uTex, vU*1.9+h).xy*2.-1.)*.05); ao = vD.x*mix(.6,1.,smoothstep(0.,.35,vP.y));`,
  /** Painted iron: 0 green, 1 pale, 2 the dark green of the benches. */
  wrought: /* glsl */ ` float w = texture(uTex, vU*3.1+vD.y).z, big = texture(uTex, vec2(vP.x+vP.z,vP.y)*.7).z; vec3 c_ = vX.x > 1.5 ? ${c("#27503f")} : vX.x > .5 ? ${c("#bcd8c6")} : ${c("#6a9c86")}; albedo = c_*(.84+.26*w); float chip = smoothstep(.8,.86,w*.75+big*.35)*(vX.x > 1.5 ? .5 : .25); albedo = mix(albedo, vec3(.1,.045,.02), chip); rough = mix(.5+.16*w,.85,chip); n = bumped(n, vU, (texture(uTex, vU*4.).xy*2.-1.)*.12); ao = vD.x;`,
  /** Tiles of clay in several colours, a flower on each; and where the path runs, the ground in which its stones lie. */
  encaustic: /* glsl */ `
    float off = texture(uPathway, (vP.xz-WAY.xy)*WAY.zw).r, away = length(fwidth(vP.xz)); vec4 t = texture(uTex, vP.xz*.9), wide = texture(uTex, vP.xz*.11);
    if(off < -.055){ vec4 g = texture(uTex, vP.xz*2.7), g2 = texture(uTex, vP.xz*7.3); float moss = smoothstep(.36,.6,wide.z*.5+g.z*.55); albedo = mix(vec3(.13,.105,.07)*(.5+.9*g2.z), mix(vec3(.022,.04,.011), vec3(.075,.12,.03), g2.z*.7+g.z*.4), moss); rough = .96; n = bumped(n, vP.xz, (g.xy*2.-1.)*.9+(g2.xy*2.-1.)*.8); ao = .62; }
    else { vec2 q = vP.xz/.4, id = floor(q), p = (fract(q)-.5)*.4; float w = max(away*.7,.0004), h = hash(id), chess = mod(id.x+id.y,2.); vec2 a = abs(p), d = vec2(abs(p.x+p.y),abs(p.x-p.y))*.7071;
      #define CUT(x) smoothstep(w,-w,(x))
      vec3 c_ = mix(${c("#e6dcc2")}, ${c("#dccfae")}, chess); float u = max(a.x,a.y), v = min(a.x,a.y), petal = v-.031*pow(max(0.,sin(clamp((u-.018)/.094,0.,1.)*3.14159)),.62)*(1.1-.35*(u/.11)); c_ = mix(c_, ${c("#4f8a72")}, CUT(max(petal,max(.018-u,u-.112)))); c_ = mix(c_, ${c("#7fae95")}, CUT(max(v-.0022,max(.034-u,u-.094)))*.8);
      float U = max(d.x,d.y), V = min(d.x,d.y), slim = V-.0145*sin(clamp((U-.02)/.066,0.,1.)*3.14159); c_ = mix(c_, ${c("#b9643f")}, CUT(max(slim,max(.02-U,U-.086)))); c_ = mix(c_, ${c("#e0b04c")}, CUT(length(p)-.013));
      vec2 k = .2-a; float corner = pow(k.x,.56)+pow(k.y,.56)-pow(.058,.56); c_ = mix(c_, ${c("#33584c")}, smoothstep(w*3.,-w*3.,corner*.09)); c_ = mix(c_, ${c("#e0b04c")}, CUT(abs(length(k)-.071)-.0016)*.0);
      float joint = seam(min(k.x,k.y)-.0006), worn = smoothstep(.35,.7,wide.z); albedo = c_*(.8+.3*t.z)*(1.+(h-.5)*.14)*mix(1.,.9,worn); albedo = mix(albedo, ${c("#8b8067")}*.8, joint*.8); float damp = smoothstep(.55,.72,texture(uTex, vP.xz*.063+.4).z); rough = clamp(.3+.4*(t.w-.6)+.22*(wide.z-.5)-.12*damp+joint*.4,.12,.9); n = bumped(n, vP.xz, (t.xy*2.-1.)*.055+(vec2(h,fract(h*9.))-.5)*.012); albedo = mix(albedo, vec3(.07,.08,.035), smoothstep(-.02,-.055,off)*.8); ao = mix(.55,1.,smoothstep(0.,.5,length(vP.xz)-13.36)); }`,
  flagstone: /* glsl */ ` float h = vD.y, g = vX.x, a = h*40.; vec2 q = mat2(cos(a),sin(a),-sin(a),cos(a))*vP.xz+vec2(h,g)*9.; vec4 t = texture(uTex, q*.75), big = texture(uTex, q*.19), fine = texture(uTex, q*3.1); vec3 warm = mix(${c("#cfc7b2")}, ${c("#c2b393")}, g), cool = mix(${c("#b9bdb4")}, ${c("#a9a698")}, g); albedo = mix(warm, cool, step(.62,h))*(.5+.42*t.z+.3*big.z+.1*fine.z)*(.84+.3*h); albedo = mix(albedo, vec3(.36,.2,.1), smoothstep(.62,.8,big.z*.6+t.z*.45)*.3*step(.4,g)); rough = clamp(.6+.4*(t.w-.6)-.16*smoothstep(.5,.75,big.z),.3,.95); n = bumped(n, vP.xz, (t.xy*2.-1.)*.42+(fine.xy*2.-1.)*.14); ao = vD.x; float moss = (1.-vD.x)*smoothstep(.35,.6,t.z+.15); albedo = mix(albedo, vec3(.055,.09,.025), moss*.75);`,
  pebble: /* glsl */ ` float h = vD.y, t = texture(uTex, vP.xz*4.+h*9.).z; albedo = mix(mix(${c("#e2ddcf")}, ${c("#a8a496")}, smoothstep(.45,.7,h)), mix(${c("#7d7a72")}, ${c("#b98f6b")}, step(.92,h)), step(.8,h))*(.78+.36*t); rough = .42; ao = mix(.4,1.,smoothstep(.0,.03,vP.y));`,
  /** Boards painted long ago: laid in rings on the ceiling, or cut to a shape (1). */
  boards: /* glsl */ ` vec4 t = texture(uTex, vU*vec2(.7,1.4)+vD.y*5.); albedo = ${c("#ece9da")}*(.86+.2*t.z); if(vX.x < .5){ float r = length(vP.xz)/.115, b = fract(r), id = floor(r), d = min(b,1.-b)*.115; albedo *= .93+.1*hash(vec2(id,3.)); albedo *= 1.-.5*seam(d-.001); n = bumped(n, vec2(r*.115,0.), vec2(smoothstep(.008,.0,d)*sign(b-.5)*.5,0.)); } rough = .56+.2*t.z; n = bumped(n, vU, (t.xy*2.-1.)*.1); ao = vD.x;`,
  slate: /* glsl */ ` vec4 t = texture(uTex, vU*.9+vD.y); albedo = ${c("#3d4447")}*(.6+.6*t.z); rough = .3+.25*t.z; n = bumped(n, vU, (t.xy*2.-1.)*.12); ao = vD.x;`,
  ebony: /* glsl */ ` vec4 t = texture(uTex, vU*vec2(.7,1.1)+vD.y*7.); albedo = mix(vec3(.018,.014,.012), vec3(.06,.042,.03), t.z); rough = .3+.2*t.z; n = bumped(n, vU, (t.xy*2.-1.)*.12); ao = vD.x;`,
  wax: /* glsl */ ` vec4 t = texture(uTex, vU*vec2(.8,1.2)+vD.y*7.); albedo = ramp(vec3(.16,.075,.028), vec3(.33,.17,.068), vec3(.5,.3,.14), t.z*.85+.08+(vD.y-.5)*.35); rough = clamp(t.w-.06,.26,.8); n = bumped(n, vU, (t.xy*2.-1.)*.35); ao = vD.x;`,
  poolbed: /* glsl */ ` vec4 t = texture(uTex, vP.xz*.8), t2 = texture(uTex, vP.xz*3.3); albedo = mix(vec3(.022,.034,.022), vec3(.12,.125,.07), t.z*.6+t2.z*.35); rough = .9; { vec2 q = vP.xz*3.4; float t_ = uTime*.35, a = noise(q+vec2(t_,-t_*.6),vec2(4096.)), b = noise(q*1.7-vec2(t_*.8,t_),vec2(4096.)), web = pow(1.-abs(a+b-1.),9.); albedo *= .8+1.5*web; } n = bumped(n, vP.xz, (t.xy*2.-1.)*.8);`,
  /** Paper: what lies behind the butterflies until they come, and packets of seeds. */
  card: /* glsl */ ` float t = texture(uTex, vU*2.3+vD.y).z; albedo = ${c("#f0e7cf")}*(.88+.16*t); if(vX.x > .5){ float h = vD.y; vec3 tint = .32+.3*cos(6.2831853*(h*3.7+vec3(0.,.33,.61))); albedo *= mix(vec3(.75,.68,.55), vec3(1.), fract(h*9.)); albedo = mix(albedo, tint*vec3(.8,.75,.55), .5*step(.3,fract(h*23.))); } rough = .85; ao = vD.x;`,
  label: /* glsl */ ` vec4 t = texture(uLabels, vU); albedo = t.rgb*t.rgb*(.9+.12*texture(uTex, vU*9.).z); rough = .75;`,
  pressed: /* glsl */ ` vec4 t = texture(uPressed, vU); albedo = t.rgb*t.rgb*(.9+.14*texture(uTex, vP.xz*3.).z); rough = .85;`,
  /** Seeds in a jar. */
  grain: /* glsl */ ` vec2 q = vec2(atan(vN.z,vN.x)*.07*(1.-abs(vN.y))+vP.x*abs(vN.y), vP.y+vP.z*abs(vN.y))/.0075; vec2 id = floor(q+vec2(.5*mod(floor(q.y),2.),0.)); vec2 e = fract(q+vec2(.5*mod(floor(q.y),2.),0.))-.5; float h = hash(id+vD.y*50.), l = length(e+(vec2(h,fract(h*7.))-.5)*.3); vec3 a_ = vX.x < .5 ? vec3(.36,.19,.06) : vX.x < 1.5 ? vec3(.05,.035,.03) : vX.x < 2.5 ? vec3(.5,.4,.2) : vX.x < 3.5 ? vec3(.3,.06,.035) : vec3(.56,.5,.4); albedo = a_*(.55+.7*h)*mix(1.,.25,smoothstep(.3,.55,l)); rough = .5;`,
  bark: /* glsl */ ` float a = vU.x*9., t = texture(uTex, vec2(a*.2,vU.y*1.3)).z, k = texture(uTex, vec2(a*.75,vU.y*3.)).z; albedo = mix(vec3(.025,.016,.01), vec3(.17,.105,.06), t*.7+k*.4-.1); rough = .95; n = bumped(n, vU, vec2(k-.5,t-.5)*2.2);`,
  /** The slice of a tree: a ring for every crawl, as wide as that crawl is large. */
  rings: /* glsl */ `
    vec2 p = vU*2.-1.; if(vX.x < 0.) p.x = -p.x; float r = length(p)/.972, a = atan(p.y,p.x), q = r; for(int k=0;k<2;k++) q = r/lobes(a,min(q,1.)); q += .0011*sin(a*31.+q*40.)+.0007*sin(a*53.+q*90.); if(r > 1.012) discard;
    float w = max(fwidth(q),1e-5); int j = ringOf(clamp((q-.012)/.988,0.,1.)); float lo = j > 0 ? RING[j-1] : 0., hi = RING[j], s = clamp(((q-.012)/.988-lo)/max(hi-lo,1e-4),0.,1.), h = hash(vec2(float(j),7.)), old = 1.-float(j)/${f(RINGS.length)};
    vec3 heart = mix(${c("#b98348")}, ${c("#d9a968")}, .3+.5*h+.35*(1.-old)), sap = mix(${c("#ead7ab")}, ${c("#dfc48c")}, h); albedo = mix(sap, heart, smoothstep(.14,.24,old)); float grow = s*s*s, away = smoothstep(.45,.1,(hi-lo)/w*.12); albedo *= mix(1.-.5*grow*(.7+.5*h), .82, away); float edge = (1.-smoothstep(0.,1.,((hi-lo)*(1.-s))/max(w*1.1,.0008)))*(.35+.4*h); albedo = mix(albedo, ${c("#5b3318")}, edge*(1.-away*.6));
    vec4 g = texture(uTex, vec2(a*5.,q*.55)), pores = texture(uTex, p*3.3); albedo *= .88+.2*g.z; albedo *= 1.-.22*smoothstep(.62,.75,pores.z)*(1.-s); float ray_ = smoothstep(.75,.95,hash(vec2(floor(a*190.),floor(q*9.+hash(vec2(floor(a*190.),1.))*9.)))); albedo = mix(albedo, albedo*1.22, ray_*.45*(1.-smoothstep(.002,.02,w)));
    // Where it has dried it is cracked.
    float split = 0.; for(int k=0;k<3;k++){ float at = k==0 ? .7 : k==1 ? 3.6-6.2831853 : 5.1-6.2831853, l = k==0 ? 1. : k==1 ? .4 : .24, u = k==0 ? .0052*q*q+.0006 : .0016*smoothstep(1.,.5,q/l), jag = noise(vec2(q*34.,float(k)*7.),vec2(4096.))-.5, fine_ = noise(vec2(q*150.,float(k)*5.+3.),vec2(4096.))-.5, d = abs(a-at-.028*(noise(vec2(q*6.,float(k)*3.),vec2(4096.))-.5)-.008*jag)*q; u *= .75+.7*fine_+.4*jag; split = max(split, smoothstep(u+w*.8,u-w*.4,d)*step(q,l)*smoothstep(.02,.1,q)); } albedo = mix(albedo, vec3(.05,.024,.011), split*.93); albedo = mix(albedo, vec3(.03,.02,.012), smoothstep(.985,1.,q));
    float shine = .34+.22*g.z; rough = mix(shine,.9,split); n = bumped(n, p*1.12, (pores.xy*2.-1.)*.05+vec2(p/max(r,.01))*(edge*.12));`,
  /** The cases: which page belongs to a point follows from its case and its place there. vD.x is the case, vX its breadth and height, vU the place on it from its upper left corner. */
  butterflies: /* glsl */ `
    float t = texture(uTex, vU*2.3+vD.y).z; albedo = ${c("#f4ecd6")}*(.9+.12*t); rough = .82; vec4 K = uCases[int(vD.x+.5)]; float w0 = length(fwidth(vU))*.6; vec2 side_ = min(vU,vX-vU); ao = mix(.62,1.,smoothstep(0.,.05,min(side_.x,side_.y)));
    if(K.x > .5){ vec2 cell = vX/K.xy, q = vU/cell, id = clamp(floor(q),vec2(0.),K.xy-1.); int k = int(K.z+.5)+int(id.y*K.x+id.x); if(id.y*K.x+id.x < K.w-.5){ vec4 P_ = page_(k,0); float size = min(cell.x,cell.y)*.5*P_.y*.98; vec2 p = (vU-(id+vec2(.5,.455))*cell)/size; float cover = 0., lift = 0., w = w0/size; vec3 c_ = albedo;
        // The slip of paper under it.
        vec2 l = abs(vU-(id+vec2(.5,.93))*cell)-cell*vec2(.2,.034); float slip = smoothstep(w0,-w0,max(l.x,l.y)); c_ = mix(c_*(1.-.2*smoothstep(.004,0.,max(l.x,l.y))*(1.-slip)), vec3(.93,.91,.84), slip); float writing = smoothstep(w0*1.3,0.,abs(l.y+cell.y*.03)-cell.y*.004)*step(l.x,-cell.x*.03)*step(.35,texture(uTex, vec2(vU.x*9.,id.y*.3+vU.y)).z); c_ = mix(c_, vec3(.12,.085,.05), writing*.75*slip);
        if(dot(p,p) < 1.7) butterfly(p, k, w, c_, cover, lift); albedo = c_; vec2 dust = texture(uTex, vU*19.).xy*2.-1.; if(cover > .01){ n = bumped(n, vU*vec2(1.,-1.), vec2(sign(p.x)*(.16+lift),lift*.4)*cover+dust*.12*cover); float g = 1.-max(dot(n,V),0.); rough = mix(rough,.44,cover); albedo *= 1.+cover*(.25*g+.1*dust.x); vec3 sheen = P_.w > .5 ? vec3(.08,.3,.75) : albedo*.5; albedo += cover*sheen*smoothstep(.02,.5,g)*.5*step(.01,cover)*(albedo.b > albedo.r*1.2 ? 1. : .25); } } }`,
  terra: /* glsl */ ` vec4 t = texture(uTex, vU*1.3+vD.y); float salt = smoothstep(.5,.75,texture(uTex, vU*vec2(.7,2.)+vD.y).z); albedo = mix(${c("#b27453")}, vec3(.5,.36,.26), salt*.3)*(.62+.5*t.z); rough = .82; n = bumped(n, vU, (t.xy*2.-1.)*.3); ao = vD.x;`,
};
void BODY; void CABINET;
