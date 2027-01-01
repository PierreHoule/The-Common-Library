// The surfaces of the Sorting Hall and of the androids' room: oak in three tones, honey-coloured brick, small oak boards laid in a
// herringbone, brass and enamel, painted signs, leaded panes and glass tubes. Used by outshade.ts. Words and pictures come from
// sortpaint.ts as one large sheet.

import { BODY } from "./shaders.ts";

export const HUE = /* glsl */ `vec3 hue(float v){ float n = floor(v+.5), r = floor(n/2048.), g = floor((n-r*2048.)/32.), b = n-r*2048.-g*32.; vec3 c = vec3(r/31.,g/63.,b/31.); return c*c*(.3*c+.7); }`;
const SHEET = "uniform sampler2D uArt;";
export const SORT_NEEDS: Record<string, string> = { hue: HUE, sheet: HUE, metal: HUE, bulb: HUE, inked: SHEET, woven: SHEET };
const PAINT = /* glsl */ ` vec4 t = texture(uTex, vU*1.7+vD.y*5.), big = texture(uTex, vP.xz*.37+vP.y*.41+vD.y); albedo = hue(vX.x)*(.82+.2*t.z+.16*big.z); rough = clamp(vX.y+.22*(t.w-.6),.12,.97); n = bumped(n, vU, (t.xy*2.-1.)*.16*vX.y); ao = vD.x;`;
/** Of these, what any place may use for its small things. */
export const SMALL = ["hue", "sheet", "metal", "bulb", "inked"];
export const SORT: Record<string, string> = {
  // vX.x: 0 oak, 1 dark, 2 pale.
  timber: `${BODY.oak} albedo *= vX.x > 1.5 ? vec3(2.2,2.35,2.4) : vX.x > .5 ? vec3(.8,.76,.72) : vec3(1.62,1.62,1.5);`,
  honey: /* glsl */ `
    float row = vP.y/.075; vec2 id; id.y = floor(row); float x = vU.x/.225+.5*mod(id.y,2.); id.x = floor(x); vec2 e = vec2((.5-abs(fract(x)-.5))*.225, (.5-abs(fract(row)-.5))*.075); float d = min(e.x,e.y), away = length(fwidth(vP)), h = hash(id+floor(vD.y*50.)); vec4 t = texture(uTex, vU*1.7+h), big = texture(uTex, vec2(vU.x*.09, vP.y*.11)+.3);
    float mortar = 1.-smoothstep(.0032,.0058+away*.7,d); albedo = mix(mix(vec3(.435,.265,.125), vec3(.6,.4,.2), fract(h*7.)), vec3(.3,.14,.063), step(.88,h)*.75)*(.68+.6*t.z)*(.86+.28*big.z); albedo = mix(albedo, vec3(.52,.455,.34)*(.75+.5*t.z), mortar*mix(.85,.5,smoothstep(.01,.03,away))); rough = .9; vec2 way = e.x < e.y ? vec2(sign(fract(x)-.5),0.) : vec2(0.,sign(fract(row)-.5)); n = bumped(n, vU, (t.xy*2.-1.)*.55+way*smoothstep(.01,.005,d)*smoothstep(.02,.004,away)*.8); ao = vD.x*mix(.6,1.,smoothstep(0.,.45,vP.y));`,
  red: /* glsl */ ` vec4 t = texture(uTex, vU*2.1+vD.y*9.), u = texture(uTex, vU*6.+vD.y); albedo = mix(vec3(.27,.075,.036), vec3(.36,.13,.066), fract(vD.y*13.))*(.68+.6*t.z)*(.85+.3*u.z); rough = .9; n = bumped(n, vU, (t.xy*2.-1.)*.6); ao = vD.x;`,
  corbel: /* glsl */ ` vec4 t = texture(uTex, vU*.7+vD.y*3.), u = texture(uTex, vU*2.6); albedo = vec3(.40,.32,.215)*(.7+.42*t.z+.18*u.z); rough = clamp(t.w+.16,.5,1.); n = bumped(n, vU, (t.xy*2.-1.)*.55); ao = vD.x;`,
  // One colour each: vX.x says which, vX.y how rough.
  hue: PAINT, sheet: PAINT,
  metal: /* glsl */ ` float w = texture(uTex, vU*1.7+vP.xy*.6+vD.y).z, fine = texture(uTex, vU*9.).z, old = smoothstep(.4,.78,w+(fine-.5)*.35); vec3 c = hue(vX.x); albedo = mix(c*1.15, c*.42, old*.8); metal = 1.; rough = clamp(mix(vX.y-.04,vX.y+.22,old)+(fine-.5)*.1,.14,.8); ao = vD.x;`,
  bulb: /* glsl */ ` glow = hue(vX.x)*vX.y*(8.*LAMPS_ON+.35); albedo = vec3(0.);`,
  globe: /* glsl */ ` albedo = vec3(.62,.57,.47); rough = .22; glow = vec3(1.,.7,.4)*2.3*LAMPS_ON*(.72+.28*max(dot(n,V),0.)); ao = vD.x;`,
  jade: /* glsl */ ` albedo = vec3(.006,.085,.034); rough = .14; glow = vec3(.02,.2,.075)*LAMPS_ON;`,
  // Small boards of oak, laid in a herringbone: which of them, and where on it.
  herring: /* glsl */ `
    vec2 q = vU/.09; float i = floor(q.x), j = floor(q.y), m = mod(i-j,10.), a, b; vec2 id; if(m < 4.5){ a = (m+q.x-i)/5.; b = q.y-j; id = vec2(i-m,j); } else { float k = 9.-m; a = (k+q.y-j)/5.; b = q.x-i; id = vec2(i+400.,j-k); } float h = hash(mod(id,991.)), away = length(fwidth(vP.xz)), d = min(min(a,1.-a)*.45, min(b,1.-b)*.09); vec2 u = vec2(a*.45+h*7., b*.09+h*3.);
    vec4 t = textureGrad(uTex, u*vec2(.8,1.7), dFdx(vU)*1.1, dFdy(vU)*1.1), wide = texture(uTex, vP.xz*.07); float tone = t.z+(h-.5)*.42; albedo = ramp(vec3(.052,.026,.012), vec3(.215,.112,.05), vec3(.4,.235,.115), tone)*(.86+.28*wide.z); float joint = smoothstep(.0016+away*.7,.0004,d); albedo *= 1.-.62*joint;
    float r = length(vP.xz), worn = r > 13.36 ? smoothstep(1.6,.4,abs(r-18.6)) : 0.; rough = clamp(mix(.5,.36,worn)+.3*(t.w-.55)+.3*joint+.1*(wide.w-.6),.24,.9); n = bumped(n, vU, (t.xy*2.-1.)*.16*smoothstep(.02,.004,away)); ao = r > 13.3 ? mix(.55,1.,smoothstep(0.,.6,min(r-13.36,max(25.4-r, (vP.z-24.)*.0+3.6-length(vP.xz-vec2(0.,25.4)))))) : mix(.55,1.,smoothstep(0.,.5,min(r-8.58,13.06-r)));`,
  // The ceiling: boards that run from the inner wall to the outer one.
  boarded: /* glsl */ ` float r = length(vP.xz), g = atan(vP.x,vP.z)*19.4/.17, id = floor(g), e = (.5-abs(fract(g)-.5))*.17*r/19.4, h = hash(vec2(id,5.)); vec4 t = texture(uTex, vec2(r*.7+h*9., fract(g)*.17+h)); albedo = ramp(vec3(.13,.075,.036), vec3(.32,.2,.1), vec3(.5,.34,.185), t.z+(h-.5)*.3); albedo *= 1.-.6*smoothstep(.006+length(fwidth(vP.xz)),.001,e); rough = .62; ao = vD.x;`,
  // Words and pictures. vX.x: 0 printed, 1 engraved in brass, 2 gold on dark wood, 3 painted on wood.
  inked: /* glsl */ ` vec4 art = texture(uArt, vU); float t = texture(uTex, vP.xz*2.3+vP.y*1.9).z; albedo = art.rgb*(.86+.24*t); if(vX.x < .5) rough = .88; else if(vX.x < 1.5){ float ink = smoothstep(.2,.05,dot(art.rgb,vec3(.33))); metal = .4*(1.-ink); albedo = mix(vec3(.9,.62,.27)*(.66+.5*t), vec3(.012,.009,.006), ink); rough = mix(.36+.16*t,.7,ink); } else if(vX.x < 2.5){ float gold = smoothstep(.09,.3,art.r); metal = gold*.9; albedo = mix(albedo, vec3(.92,.64,.26)*(.75+.4*t), gold); rough = mix(.5,.34,gold); } else rough = .42+.22*t; if(vX.x > 4.5){ float cut_ = smoothstep(.32,.06,dot(art.rgb,vec3(.33))); metal = .92*(1.-cut_); albedo = mix(vec3(.74,.49,.19)*(.7+.45*t), vec3(.012,.009,.006), cut_); rough = mix(.38+.16*t,.7,cut_); } else if(vX.x > 3.5){ glow = art.rgb*art.rgb*art.rgb*.36; albedo = vec3(.012); rough = .16; } ao = vD.x;`,
  woven: /* glsl */ ` vec3 c = texture(uArt, vU).rgb; vec4 t = texture(uTex, vP.xz*2.1), lay = texture(uTex, vP.xz*.7); albedo = c*(.62+.5*t.z)*(.85+.3*lay.z); n = bumped(n, vP.xz, (t.xy*2.-1.)*.45); albedo *= .82+.8*pow(1.-max(dot(n,V),0.),2.5); rough = .94;`,
};
/** Small panes in lead, lozenge by lozenge, drawn over the garden behind them. */
export const LEADS = /* glsl */ `
  vec2 q = vec2(vU.x/.2+vU.y/.3, vU.x/.2-vU.y/.3), e = .5-abs(fract(q)-.5); float d = min(e.x,e.y)/6.01, w = max(length(fwidth(vU))*.6,1e-4), half_ = .0052, a = (1.-smoothstep(half_-w,half_+w,d))*min(1.,half_*1.7/w+.14); vec3 geo = normalize(vN); if(dot(geo,V) < 0.) geo = -geo;
  vec2 id = floor(q); float h = hash(mod(id,331.)); vec4 r,g,b; probes(vP+geo*.4, r,g,b); vec3 tilt = normalize(geo+vec3(h-.5,fract(h*7.)-.5,fract(h*13.)-.5)*.09), R = reflect(-V,tilt); float F = .035+.6*pow(1.-max(dot(tilt,V),0.),5.); vec4 z = vec4(1.,2.*R); vec3 pane_ = max(vec3(dot(r,z),dot(g,z),dot(b,z)),vec3(0.))*F; float veil = F+.02+.05*step(.82,fract(h*31.));
  if(a < .004){ o = vec4(min(pane_,vec3(14.)), veil); return; } vec3 c = shade(vP, geo, geo, vec3(.05,.048,.045), .55, .5, 1.); o = vec4(min(mix(pane_,c,a),vec3(14.)), mix(veil,1.,a));`;
/** The tubes for messages: thin glass with a tinge of green, seen best where it turns away from the eye. */
export const PIPE = /* glsl */ `
  vec3 n = normalize(vN); if(dot(n,V) < 0.) n = -n; float nv = max(dot(n,V),0.), F = .05+.8*pow(1.-nv,3.2); vec3 R = reflect(-V,n); vec4 r,g,b; probes(vP+n*.3, r,g,b); vec4 z = vec4(1.,2.2*R); vec3 room = max(vec3(dot(r,z),dot(g,z),dot(b,z)),vec3(0.)); gDiffuse = gSpec = vec3(0.); gA = .03; gF0 = vec3(.045); lamps(vP,n); if(uSunColour.r > 0. && dot(n,uSun) > 0.) lit(n, uSun, uSunColour*sunlight(vP,n));
  float a = clamp(F*.8+.05,0.,1.); o = vec4(min(room*F*vec3(.93,1.,.95)+vec3(r.x,g.x,b.x)*vec3(.03,.045,.036)+gSpec*.7, vec3(14.)), a);`;
