// A copy of a part of "Borrowed scenery", an earlier project: an aquarium after Takashi Amano. It has been adapted to stand in
// this library. One unit is 10 cm; the tank measures 12 by 5 by 5.
/* Cardinal tetras, lemon tetras and harlequin rasboras: outlines, fins and skins.
   Outlines are measured from side-view photographs, in fractions of total length: x from .5 (snout) to -.5 (tail tip), y up.
   Skins are computed per pixel rather than painted, so they stay sharp at any distance.
   The idea of shading the cardinal's stripe as tilted reflecting plates comes from Stillwater, an earlier aquarium by the same owner.
   So do the harlequins, redrawn here from photographs. */
import * as THREE from "three";
import { A } from "./core.js";
export default async function () {
/* ---------- GLSL shared by all three species ---------- */
const common = `
float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
float sq(float v){ return v*v; }
/* Overlapping scales. p is in scale widths with x towards the snout, and each scale's rounded rear edge lies over the
   next one back. Returns the scale's centre, the distance in from its free edge, and the offset across it. */
vec4 scaleAt(vec2 p){
  const float R=.78; float k0=floor(p.y+.5); vec4 best=vec4(-1e4,0.,1.,0.);
  for(int j=-1;j<=1;j++){ float k=k0+float(j), dy=p.y-k; if(abs(dy)>=R) continue;
    float c=sqrt(R*R-dy*dy), o=.5*mod(k,2.), cx=floor(p.x+c-o)+o; if(cx>best.x) best=vec4(cx,k,p.x-cx+c,dy); }
  return best;
}
/* what a mirror-like flank sees around it: bright surface above, dim water to the sides */
vec3 around(vec3 r,vec3 sun){ return mix(uScat*.55+uSky*.2,sun*.75+uSky*.8,smoothstep(-.1,.95,r.y)); }
/* colour of light reflected by a stack of crystal plates, by peak wavelength in nm */
vec3 plates(float w){
  vec3 c=mix(vec3(.16,.02,.62),vec3(.01,.09,.95),smoothstep(425.,455.,w));
  c=mix(c,vec3(.0,.36,1.05),smoothstep(452.,476.,w)); c=mix(c,vec3(.0,.82,1.02),smoothstep(474.,493.,w));
  c=mix(c,vec3(.05,1.02,.74),smoothstep(492.,508.,w)); return mix(c,vec3(.36,1.,.34),smoothstep(508.,535.,w));
}`;

/* Everything these skins need: body coordinates, one scale, its tilted normal, and the light falling on it. */
const setup = (len, high, gill = '.318') => `
  float x=vL.x, y=vL.y, arc=vE.x, girth=vE.y;
  float rowH=${high}*mix(.55,1.,smoothstep(.04,.14,girth)); vec2 sc=vec2(x*${len},arc/rowH);
  float px=max(fwidth(x),fwidth(arc)), near=1.-smoothstep(.28,.72,max(fwidth(sc.x),fwidth(sc.y)));
  vec4 s=scaleAt(sc); float id=h1(dot(s.xy,vec2(7.13,31.7))+vS.x*9.), id2=h1(id*91.7+3.1);
  float gillX=${gill}-3.4*sq(y+.004), body=smoothstep(.006,-.012,x-gillX), on=near*body, edge=smoothstep(.2,.02,s.z);
  vec4 n1=texture2D(uNoi,vec2(x,arc)*2.1+vS.x*5.), n2=texture2D(uNoi,vec2(x,arc)*9.+vS.x*3.);
  vec2 gq=vec2(x,arc)*vec2(270.,310.); float gw=max(fwidth(gq.x),fwidth(gq.y)), fine=1.-smoothstep(.35,.95,gw); gq.x+=.5*mod(floor(gq.y),2.);
  float speck=h1(dot(floor(gq),vec2(3.71,57.13))); vec2 gf=fract(gq)-.5-.22*vec2(fract(speck*17.3)-.5,fract(speck*41.9)-.5);
  float grain=mix(1.,clamp(1.62-3.7*dot(gf,gf),.25,1.62),1.-smoothstep(.12,.42,gw));
  vec3 Tu=normalize(vec3(0.,1.,0.)-N*N.y+vec3(1e-4)), D=normalize(vD);
  vec3 Ns=normalize(N+on*(Tu*(s.w*.24+(id-.5)*.15)+D*(.05-.24*exp(-s.z*4.5)+(id2-.5)*.13)));
  vec3 sun=sunAt(vP), hv=normalize(E+uL); float up=N.y*.5+.5, ao=.55+.45*up, ny=max(dot(N,E),0.);
  vec3 amb=mix(uGnd,uSky,up)*ao;`;
const shade = trans => `
  float nl=dot(Ns,uL), dif=max(nl,0.)*.78+.22*max(nl*.5+.5,0.)+${trans}*max(.45-nl*.55,0.);
  alb=mix(alb,vec3(lum(alb))*vec3(.8,.85,1.),uNight*.35); col=alb*(sun*dif*mix(1.,ao,.35)+amb);`;

/* ---------- cardinal ---------- */
const cardinalSkin = setup('46.', '.0205') + `
  float ys=y-s.w*rowH*.42*on, ragged=(n1.r-.5)*.010+(n2.g-.5)*.009;
  /* smoky brown back with a net of darker scale pockets, slate-blue where it meets the stripe */
  vec3 alb=mix(vec3(.050,.058,.095),vec3(.120,.082,.048),smoothstep(.062,.098,y+ragged)); alb*=.72+.6*n1.g; alb*=mix(1.,.42,edge*on);
  /* red: a patch on the gill cover, then everything from there to the root of the tail */
  float belly=mix(-.084,-.150,smoothstep(.14,-.03,x))+.022*smoothstep(.18,.32,x);
  float silver=smoothstep(.006,-.008,y-belly+ragged*2.4+(id-.5)*.013*on);
  vec3 red=mix(vec3(.62,.006,.008),vec3(.80,.018,.010),n1.b); red*=.84+.34*n2.b; red*=mix(1.,.80+.44*id,on);
  float ch=(x+.55*abs(y+.012))*76., cf=1.-smoothstep(.2,.55,fwidth(ch)); red*=1.-.42*cf*smoothstep(.06,-.10,x)*smoothstep(.25,.9,.5+.5*sin(ch*6.283));
  red*=1.-.30*edge*on; float keel=y+.079-.34*(-.02-x)+.012*sin(x*20.); red*=1.-.72*exp(-sq(keel*105.))*smoothstep(.03,-.03,x)*smoothstep(-.24,-.17,x);
  vec3 pearl=mix(vec3(.60,.50,.42),vec3(.50,.52,.53),smoothstep(-.085,-.11,y))*(.66+.60*n1.r);
  vec3 flank=mix(red,pearl,silver);
  float cheek=smoothstep(.0,.014,x-gillX), opercle=smoothstep(.0,.050,.388-x-6.*sq(y+.030)+(n2.r-.5)*.034+(n1.g-.5)*.02)*smoothstep(-.088,-.066,y+(n2.g-.5)*.022)*smoothstep(.020,.004,y); vec3 headC=mix(vec3(.36,.38,.38),vec3(.085,.085,.10),smoothstep(-.022,.03,y))*(.65+.7*n2.r);
  flank=mix(flank,mix(headC,red,opercle*.92),cheek);
  float lo=.018+.004*sin(x*9.)+.006*smoothstep(.30,.42,x), hi=lo+.047*mix(.30,1.,smoothstep(-.262,-.02,x))*mix(1.,.70,smoothstep(.22,.42,x));
  float e=max(.0032,px*.75); alb=mix(flank,alb,smoothstep(-e,e,ys-lo-.004+ragged*.6));
  /* gill slit and mouth */
  float gill=x-gillX, lid=smoothstep(.085,.05,abs(y+.006)); alb*=1.-.42*exp(-sq(gill*230.))*lid;
  float jaw=y+.004+1.5*sq(x-.5); alb*=1.-.7*exp(-sq(jaw*330.))*smoothstep(.462,.476,x);
${shade('.45')}
  /* guanine: silver belly, cheek and gill cover mirror the water around them */
  float g=max(silver*body*(1.-smoothstep(-.02,-.08,x)*.7),cheek*(1.-opercle)*.8*smoothstep(.05,.0,y));
  float patchy=smoothstep(.55,.9,id*.6+n1.a*.6)*smoothstep(-.10,.05,x)*exp(-sq((ys-lo+.009)*85.))*body; g=max(g,patchy*.42);
  vec3 env=around(reflect(-E,Ns),sun); col+=g*env*(.15+.5*pow(1.-ny,2.))*(.7+.6*id)+(g*.6+.05)*pow(max(dot(Ns,hv),0.),26.)*sun*(.35+1.1*speck*fine);
  col+=vec3(1.,.42,.25)*pow(max(dot(Ns,hv),0.),34.)*sun*.09*body;
  /* bronze flecks on the back */
  col+=vec3(1.,.72,.38)*smoothstep(.86,.99,speck)*fine*grain*smoothstep(.055,.085,y)*body*(sun*.42*pow(max(dot(Ns,hv),0.),6.)+uSky*.10);
  /* THE STRIPE. Crystal plates lie in the skin tipped about 14 degrees towards the back, so overhead light leaves sideways to a viewer
     at eye level. Each scale has its own tilt and spacing. Favourable angles shift the colour from cobalt through cyan to turquoise
     and add a white glint; turning away, shade and night let it fall back to blue and violet. */
  float q=clamp((ys-lo)/max(hi-lo,.004),0.,1.), wide2=px*.35;
  float band=smoothstep(-e,e,ys-lo+wide2+ragged*.45)*smoothstep(-e*1.3,e*1.3,hi-ys+wide2+ragged*.7)*smoothstep(-.262,-.225,x);
  float snout=smoothstep(.40,.43,x)*smoothstep(-.012,.02,y); band*=mix(1.,.62,smoothstep(.37,.45,x)); band=max(band,snout*.5);
  vec3 Nm=normalize(mix(N,Ns,.45)+Tu*.25), Np=normalize(Nm+D*(speck-.5)*.22*fine+Tu*(fract(speck*7.3)-.5)*.16*fine);
  float c=max(dot(Np,hv),0.), cm=max(dot(Nm,hv),0.), lobe=pow(cm,26.), broad=pow(cm,6.), face=max(dot(E,Nm),0.);
  float lit01=clamp(lum(sun)/max(lum(uSun),.05),0.,1.4);
  float w=451.+22.*face*face+(20.*broad+26.*lobe)*(.35+.65*lit01)+14.*clamp(E.y,-.5,.8)+(.60-q)*17.+26.*(x-.06)+(id-.5)*9.*on+(speck-.5)*13.*fine+(vS.x-.5)*6.-34.*uNight;
  vec3 ir=plates(w); float level=lum(uSky)*(.72+.75*face*face)+lum(sun)*(.14+1.05*lobe+.24*broad);
  level*=mix(1.22,.66,smoothstep(.12,1.,q))*mix(1.,.82+.36*id,on)*mix(1.,.55+.9*speck,fine*.8)*grain*(1.-.26*edge*on);
  vec3 neon=ir*level*mix(1.,1.25,uNight);
  /* the lower rows catch the light first: a white-hot thread that slides along the fish as it bends */
  float thread=smoothstep(.55,.10,q)*smoothstep(-.05,.10,q);
  neon+=mix(vec3(.70,1.,.96),vec3(.98,1.,.70),smoothstep(.40,.0,q))*(lum(sun)*(.08+1.15*lobe)+lum(uSky)*.26*broad)*(.10+1.05*thread)*mix(.62,1.9*speck*speck,fine)*grain;
  col=mix(col,neon,band*.96);
  col+=ir*level*.16*exp(-sq((ys-lo-.028)*17.))*(1.-band)*smoothstep(-.24,-.12,x);`;

const cardinalEye = `
  vec3 iris=mix(vec3(.30,.27,.15),vec3(.015,.13,.20),smoothstep(-.62,.15,b.y)); iris=mix(iris,plates(486.+22.*b.x-40.*uNight)*.62,.85*smoothstep(-.10,.62,b.y+.12*noi));`;

/* membranes nearly clear, red running out along the inner rays of the tail */
const cardinalFin = `
  vec3 tint=mix(vec3(.40,.41,.39),vec3(.62,.61,.56),ray); float a=.030+.25*ray;
  if(fin>5.5){ float r=smoothstep(.62,.24,v+.95*abs(u-.5)*abs(u-.5)+.10*(1.-ray)+(noi-.5)*.10); tint=mix(tint,vec3(.62,.012,.016),r); a=mix(a,.96,r); }
  else if(fin>3.5&&fin<4.5){ tint=mix(tint,vec3(.72,.22,.18),.4*smoothstep(.5,.0,v)); a+=.10*smoothstep(.35,.0,v); }
  else if(fin>4.5){ a=.34; tint=vec3(.60,.61,.60); }
  a+=.14*lead;`;

/* ---------- lemon ---------- */
const lemonSkin = setup('40.', '.0245') + `
  float gutEdge=.045+.10*sq(y+.05)*8., gut=smoothstep(-.016,.022,x-gutEdge+(n1.r-.5)*.02)*smoothstep(.052,-.012,y+(n1.g-.5)*.02);
  /* a translucent olive-lemon body: scale pockets above, faint muscle bands behind, and a silver gut sac showing through */
  vec3 alb=mix(vec3(.68,.58,.090),vec3(.310,.265,.018),smoothstep(-.06,.115,y)); alb*=.78+.44*n1.b;
  float ch=(x-.60*abs(y-.008))*52., cf=1.-smoothstep(.2,.55,fwidth(ch)); alb*=1.-.13*cf*(1.-gut)*body*smoothstep(.0,1.,.5+.5*sin(ch*6.283));
  alb=mix(alb,vec3(.76,.69,.30),gut*.70); alb*=1.-(.09+.20*smoothstep(.0,.08,y))*edge*on; alb*=1.+(.22*id-.11)*on;
  float cheek=smoothstep(.0,.02,x-gillX); alb=mix(alb,mix(vec3(.60,.54,.22),vec3(.27,.235,.036),smoothstep(-.03,.05,y))*(.62+.76*n2.r),cheek);
  float back=smoothstep(.055,.0,girth-arc); alb=mix(alb,vec3(.13,.12,.045),back*.65);
  alb=mix(alb,vec3(.09,.085,.05),.35*exp(-sq((x-.272)*46.)-sq((y-.028)*26.)));
  float gill=x-gillX, lid=smoothstep(.115,.07,abs(y+.012)); alb*=1.-.45*exp(-sq(gill*150.))*lid;
  float jaw=y+.005+1.3*sq(x-.5); alb*=1.-.65*exp(-sq(jaw*300.))*smoothstep(.458,.472,x);
${shade('.75')}
  /* the clear hind body lets some of the water behind it through */
  col=mix(col,uScat*1.0+uSky*.08,(1.-gut)*(1.-cheek)*(1.-back)*.09*ny);
  /* silver that breaks into pale green, blue and gold from scale to scale as the fish turns */
  vec3 env=around(reflect(-E,Ns),sun)*vec3(1.06,1.,.70); float g=mix(.26,1.,gut); g=mix(g,.62*smoothstep(.06,-.02,y)+.12,cheek)*(1.-.6*back);
  vec3 opal=.5+.5*cos(6.283*(vec3(.02,.24,.50)+ny*1.15+id*.42*on+x*1.4+n1.a*.35)); opal=mix(vec3(1.),opal*1.6,.60);
  float rim=on*exp(-sq((s.z-.17)*8.)), pearl=max(g,.42*body*(1.-back));
  col+=g*env*(.15+.55*pow(1.-ny,2.))*opal*(.45+1.1*mix(.5,id,on)); col+=pearl*env*rim*opal*vec3(.95,1.,.80)*(.10+.34*id2);
  col+=g*pow(max(dot(Ns,hv),0.),22.)*sun*opal*(.34+.95*id2*on)*mix(1.,.45+1.2*speck,fine)*grain; col+=pearl*pow(max(dot(Ns,hv),0.),10.)*sun*rim*opal*(.12+.70*id2*id);
  /* a fine pale line along the flank */
  float line=y-.013-.010*exp(-sq((x-.1)*6.)), lw=max(.0052,px*.8); col+=vec3(.66,.80,.56)*exp(-sq(line/lw))*body*smoothstep(-.31,-.24,x)*(lum(sun)*.15+lum(uSky)*.30)*(.6+.8*mix(.5,id2,on))*(1.-.45*gut)*(.0052/lw);`;

const lemonEye = `
  vec3 iris=mix(vec3(.60,.40,.22),vec3(.86,.028,.008),smoothstep(-.62,-.05,b.y+.18*b.x));`;

/* yellow and black fins; males wear a broader black border under the tail */
const lemonFin = `
  float male=step(.5,vS.x); vec3 tint=mix(vec3(.40,.42,.30),vec3(.62,.64,.48),ray); float a=.040+.27*ray;
  vec3 Y=vec3(.93,.70,.025)*(.80+.45*ray), K=vec3(.010,.011,.013)+.035*ray; float j=(noi-.5)*.12;
  if(fin>2.5&&fin<3.5){
    float ink=smoothstep(.055,.025,u)*smoothstep(.12,.4,v)+smoothstep(.40,.55,v+j-.30*smoothstep(.55,.1,u))*smoothstep(.14,.30,u+j*.6)*smoothstep(.95,.62,u); ink=clamp(ink,0.,1.);
    float gold=smoothstep(.62,.36,u+j)*smoothstep(-.02,.10,v); tint=mix(tint,Y,gold); a=mix(a,.90,gold); tint=mix(tint,K,ink); a=mix(a,.93,ink);
  } else if(fin>3.5&&fin<4.5){
    float gold=smoothstep(.235,.15,u+j*.7); tint=mix(tint,Y,gold); a=mix(a,.95,gold);
    float reach=mix(.80,.60,male)-.24*smoothstep(.34,.18,u), ink=smoothstep(reach-.06,reach+.07,v+j*.5)*smoothstep(.12,.21,u+j*.4); tint=mix(tint,K,ink); a=mix(a,.94,ink);
  } else if(fin>4.5&&fin<5.5){ float ink=smoothstep(.40,.62,v); tint=mix(vec3(.74,.70,.40),K,ink); a=.90; }
  else if(fin>1.5&&fin<2.5){ float gold=.86; tint=mix(tint,Y,gold); a=mix(a,.80,.7); float ink=smoothstep(.80,.93,u+j); tint=mix(tint,K,ink); a=mix(a,.85,ink); }
  else if(fin>5.5){ tint=mix(tint,vec3(.62,.56,.16),smoothstep(.45,.0,v)*.6); a+=.14*smoothstep(.3,.0,v); }
  a+=.13*lead;`;

/* ---------- harlequin rasbora ---------- */
const harlequinSkin = setup('42.', '.0290', '.290') + `
  float male=step(.5,vS.x), ind=fract(vS.x*2.), ragged=(n1.r-.5)*.012+(n2.g-.5)*.008;
  /* copper back, rosy flank, silver shoulder and belly */
  float high=smoothstep(.025,.125,y+ragged), low=smoothstep(-.040,-.105,y+ragged);
  vec3 alb=mix(vec3(.92,.315,.150),vec3(.40,.115,.034),high); alb=mix(alb,vec3(.78,.60,.53),low*.88);
  alb=mix(alb,vec3(.90,.46,.34),.58*smoothstep(.07,.13,x)*smoothstep(.075,.0,y)); alb*=.80+.40*n1.b; alb*=mix(1.,.90+.20*ind,1.);
  alb*=1.-(.16+.26*high)*edge*on; alb*=1.+(.24*id-.12)*on;
  /* the wedge: square-fronted under the dorsal fin, narrowing along the tail. Sharp and drawn out below in males, rounder in females */
  float t=clamp((x+.28)/.36,0.,1.15), upper=.012+.020*t+.055*t*t*t, lower=-.0125-.115*pow(t,3.2);
  float front=.099-6.*sq(max(y-.02,0.))+mix(-4.2*sq(max(-y-.045,0.)),.12*max(-y-.05,0.),male);
  float border=max(max(y-upper,lower-y),max(x-front,-.290-x)); border=min(border,length(vec2((x+.288)*1.5,y-.001))-.017); border+=ragged*.35+(id-.5)*.005*on;
  float e=max(.0034,px*.75), wedge=smoothstep(e,-e,border);
  /* a line of bright copper runs above the wedge and a rosy one below it */
  float glow=exp(-sq((y-upper-.013)*68.))*smoothstep(.11,.03,x), rose=exp(-sq((lower-y-.011)*80.))*smoothstep(.06,-.03,x);
  alb=mix(alb,vec3(.95,.27,.055),glow*.80); alb=mix(alb,vec3(.90,.36,.32),rose*.62);
  alb=mix(alb,mix(vec3(.030,.030,.052),vec3(.010,.010,.016),max(edge*on,.35*n2.b)),wedge);
  /* head: copper crown, silver cheek, a dark bar along the gill */
  float cheek=smoothstep(.0,.016,x-gillX); vec3 headC=mix(vec3(.70,.50,.42),vec3(.38,.11,.036),smoothstep(-.045,.028,y+.03*(x-.4)))*(.66+.68*n2.r);
  headC=mix(headC,vec3(.30,.10,.075),.55*exp(-sq((x-.335)*36.)-sq((y+.030)*24.))); alb=mix(alb,headC,cheek);
  float gill=x-gillX, lid=smoothstep(.030,.010,y)*smoothstep(-.085,-.055,y); alb*=1.-.72*exp(-sq(gill*120.))*lid;
  float jaw=y+.017+.35*(x-.5); alb*=1.-.65*exp(-sq(jaw*300.))*smoothstep(.462,.476,x);
${shade('.40')}
  /* mirror platelets: strongest on shoulder and belly, warm above, pearl and violet below, a blue breath over the wedge */
  vec3 env=around(reflect(-E,Ns),sun); float g=.30+.55*low+.40*smoothstep(.09,.14,x)*(1.-high); g=mix(g,.60*smoothstep(.02,-.03,y)+.14,cheek)*(1.-.45*high);
  vec3 opal=.5+.5*cos(6.283*(vec3(.0,.30,.58)+ny*1.05+id*.38*on+x*1.2+n1.a*.3)); opal=mix(mix(vec3(1.15,.62,.42),vec3(1.0,.93,.95),low),opal*1.5,.30);
  vec3 lust=mix(opal,vec3(.20,.30,1.0),wedge); g=mix(g,.20,wedge); float hot=max(glow,rose*.7)*(1.-wedge);
  float rim=on*exp(-sq((s.z-.17)*8.)), spec=pow(max(dot(Ns,hv),0.),22.), soft=pow(max(dot(Ns,hv),0.),9.);
  col+=g*env*(.14+.55*pow(1.-ny,2.))*lust*(.45+1.1*mix(.5,id,on));
  col+=g*spec*sun*lust*(.30+.85*id2*on)*mix(1.,.45+1.2*speck,fine)*grain+(1.-wedge*.75)*rim*soft*sun*lust*(.08+.48*id2*id);
  col+=vec3(1.,.36,.10)*hot*(sun*(.10+.55*soft)+uSky*.16)*mix(1.,.5+speck,fine)*(1.-uNight*.7);`;

const harlequinEye = `
  vec3 iris=mix(vec3(.80,.60,.26),vec3(.86,.20,.03),smoothstep(-.25,.55,b.y+.10*b.x));`;

/* orange-red along the leading rays, clearing towards the trailing edge */
const harlequinFin = `
  vec3 tint=mix(vec3(.46,.44,.36),vec3(.66,.62,.50),ray); float a=.035+.26*ray, j=(noi-.5)*.12; vec3 F=vec3(.86,.150,.018)*(.74+.45*ray);
  if(fin>5.5){ float o=min(u,1.-u), k=smoothstep(.36,.10,o+j*.6+.10*smoothstep(.3,1.,v))*smoothstep(1.06,.72,v+j); k=max(k,.7*smoothstep(.22,.0,v)); tint=mix(tint,F,k); a=mix(a,.90,k); }
  else if(fin>2.5&&fin<3.5){ float k=smoothstep(.78,.22,u+j); tint=mix(tint,F,k); a=mix(a,.88,k); float ink=smoothstep(.10,.03,u)*smoothstep(.15,.5,v)+smoothstep(.72,.92,v+j)*smoothstep(.62,.25,u); ink=clamp(ink,0.,1.)*.72; tint=mix(tint,vec3(.045,.016,.012),ink); a=mix(a,.88,ink); }
  else if(fin>3.5){ float k=smoothstep(.42,.05,u+j)*.72; tint=mix(tint,F,k); a=mix(a,.70,k); }
  else if(fin>1.5){ float k=.42*smoothstep(.25,.85,u); tint=mix(tint,F,k); a=mix(a,.55,k); }
  a+=.12*lead;`;

/* ---------- shapes ---------- */
/* fins: [id, rays, base curve along the body, free edge from the leading ray to the last, outward bow] */
A.tetra = {
  common,
  cardinal: {
    yc: 0, keel: 0, skin: cardinalSkin, iris: cardinalEye, finSkin: cardinalFin,
    pts: [[.5, .003, -.009, .004], [.497, .011, -.017, .010], [.486, .021, -.028, .019], [.466, .035, -.044, .030], [.428, .057, -.066, .043], [.36, .082, -.088, .055], [.263, .106, -.110, .064], [.167, .117, -.119, .066], [.089, .118, -.119, .063], [.012, .108, -.112, .056], [-.065, .090, -.096, .046], [-.143, .071, -.074, .034], [-.22, .053, -.046, .023], [-.278, .044, -.037, .015], [-.318, .042, -.035, .008]],
    eye: [.429, .009, .0355], pec: [.268, -.052, .125, .055], pel: [.095, -.112, .095, .055],
    fins: [
      [3, 11, [[.088, .114], [.045, .110], [.0, .104], [-.03, .096]], [[-.112, .184], [-.111, .168], [-.103, .146], [-.093, .126], [-.083, .110]], .010],
      [4, 20, [[-.028, -.106], [-.085, -.088], [-.15, -.070], [-.21, -.048], [-.25, -.040]], [[-.150, -.192], [-.166, -.188], [-.160, -.160], [-.166, -.132], [-.193, -.098], [-.228, -.066], [-.262, -.044]], -.008],
      [5, 4, [[-.212, .052], [-.232, .049]], [[-.246, .078], [-.256, .072], [-.250, .058]], .003],
      [6, 19, [[-.296, .041], [-.306, .022], [-.309, .003], [-.306, -.016], [-.296, -.034]], [[-.486, .128], [-.497, .116], [-.478, .078], [-.450, .040], [-.434, .004], [-.450, -.032], [-.478, -.070], [-.497, -.108], [-.486, -.120]], .012]
    ]
  },
  lemon: {
    yc: 0, keel: 0, skin: lemonSkin, iris: lemonEye, finSkin: lemonFin,
    pts: [[.5, .003, -.011, .004], [.497, .011, -.020, .010], [.486, .023, -.036, .019], [.464, .040, -.055, .030], [.414, .071, -.090, .043], [.354, .098, -.116, .052], [.274, .126, -.140, .058], [.194, .143, -.155, .059], [.124, .150, -.161, .057], [.054, .143, -.156, .050], [-.006, .124, -.136, .043], [-.086, .096, -.100, .033], [-.166, .072, -.063, .023], [-.226, .057, -.045, .015], [-.276, .050, -.039, .010], [-.30, .049, -.038, .007]],
    eye: [.424, .004, .0375], pec: [.266, -.062, .125, .055], pel: [.120, -.150, .115, .060],
    fins: [
      [3, 11, [[.120, .144], [.075, .141], [.035, .134], [.008, .126]], [[-.104, .262], [-.104, .244], [-.090, .214], [-.070, .180], [-.056, .146]], .014],
      [4, 25, [[.020, -.142], [-.06, -.110], [-.13, -.077], [-.19, -.053], [-.244, -.043]], [[-.128, -.262], [-.146, -.256], [-.142, -.206], [-.158, -.160], [-.194, -.118], [-.228, -.082], [-.262, -.050]], -.010],
      [5, 4, [[-.196, .063], [-.220, .058]], [[-.226, .100], [-.246, .096], [-.244, .068]], .004],
      [6, 19, [[-.282, .048], [-.293, .026], [-.297, .005], [-.293, -.016], [-.282, -.037]], [[-.488, .142], [-.498, .128], [-.474, .084], [-.442, .042], [-.422, .003], [-.442, -.036], [-.474, -.082], [-.498, -.130], [-.488, -.144]], .014]
    ]
  },
  harlequin: {
    yc: 0, keel: 0, skin: harlequinSkin, iris: harlequinEye, finSkin: harlequinFin,
    pts: [[.5, -.012, -.024, .004], [.496, -.003, -.032, .010], [.482, .010, -.045, .018], [.457, .026, -.064, .028], [.406, .047, -.090, .041], [.342, .073, -.119, .051], [.278, .101, -.140, .057], [.214, .124, -.153, .060], [.15, .138, -.160, .059], [.087, .143, -.159, .055], [.036, .127, -.142, .049], [-.028, .099, -.101, .040], [-.092, .078, -.062, .030], [-.156, .065, -.043, .022], [-.219, .057, -.036, .016], [-.27, .053, -.035, .012], [-.302, .052, -.036, .007]],
    eye: [.403, -.024, .0385], pec: [.262, -.076, .125, .055], pel: [.095, -.152, .125, .062],
    fins: [
      [3, 10, [[.082, .137], [.045, .126], [.005, .110], [-.030, .097]], [[-.052, .262], [-.070, .250], [-.072, .214], [-.072, .172], [-.078, .134]], .016],
      [4, 11, [[-.030, -.094], [-.070, -.070], [-.110, -.051], [-.146, -.040]], [[-.128, -.190], [-.146, -.182], [-.150, -.142], [-.158, -.104], [-.176, -.066]], -.010],
      [6, 19, [[-.284, .051], [-.295, .029], [-.299, .008], [-.295, -.013], [-.284, -.034]], [[-.486, .152], [-.499, .136], [-.470, .088], [-.420, .044], [-.392, .008], [-.420, -.030], [-.470, -.076], [-.499, -.128], [-.486, -.144]], .016]
    ]
  }
};
}
