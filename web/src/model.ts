// The model of the library under its glass: the house's own outside, drawn a second time and very small, on a square of lawn. It has
// the house's own surfaces too. In the film it is plaster first and its colours come up from the ground (`uDone`); in the library it
// has them always.

import { Matrix4 } from "three";
import { dice } from "./build.ts";
import { border, POSTS, TREES, TURRETS } from "./ring.ts";
import { kit, type Kit, type V3 } from "./shell.ts";

export const MODEL = { /** How many times smaller it is. */ small: 22, /** Top of its table, and of its glass case. */ table: 0.86, glass: 2.78 };
const LAND = -1.4, EDGE = 34.6;
/** What of the house can be seen from outside, or through the glass of the sun room. */
const SEEN = ["dressed", "ashlar", "white", "lead", "gilt", "paving", "tiles", "soil", "lit", "stained", "outlook", "northlook", "southlook", "terra", "clear", "turf", "leafy", "within", "flame"];
export const inModel = (kind: string) => SEEN.includes(kind);
/** From the house's own measure to the table. `m` is the frame of the table. */
export const modelAt = (m: Matrix4) => m.clone().multiply(new Matrix4().makeTranslation(0, MODEL.table + 0.018 - LAND / MODEL.small + 0.012, 0)).multiply(new Matrix4().makeScale(1 / MODEL.small, 1 / MODEL.small, 1 / MODEL.small));

/** The lawn it stands on, with the real garden's forecourt, paths, lamps and beds, and the great trees of the park drawn in close: a copper beech, a cedar, oaks and limes. */
export function modelLand(): Kit {
  const P = kit(), I = new Matrix4(), r = dice(77), y = LAND, T = Math.PI * 2;
  P.turf.box(0, y - 0.13, 0, EDGE * 2, 0.26, EDGE * 2, I, { bevel: 0.08 });
  // What stands indoors is left out: dark floors under the roof lights and within the drum, so that nobody looks through the house at the lawn.
  P.within.lathe([[25.2, 3.6], [13.2, 3.6]], 72, I); P.within.lathe([[7.7, 3.4], [7.7, 13.5]], 72, I); for (const t of TURRETS) P.within.lathe([[1.7, y], [1.7, 8.6]], 16, new Matrix4().makeTranslation(t.x, 0, t.z));
  /** A tuft of model maker's foam: a ball, with a skin so uneven that it reads as leaves. `kind`: 0 green, .25 copper, .5 blue green; from 1 on, flowers. */
  const tuft = (at: V3, w: number, high: number, kind: number, n: number, seed: number, rough = 0.2) => {
    const rows = Math.max(3, Math.round(n * 0.55)), first = P.leafy.p.length / 3, q: V3[] = [], bump = (d: V3) => { const g = seed * 60; return 1 + rough * (0.55 * Math.sin(d[0] * 5.1 + g) * Math.sin(d[1] * 4.7 + g * 1.3) * Math.sin(d[2] * 5.3 + g * 0.7) + 0.75 * Math.sin(d[0] * 11.3 + g * 2) * Math.sin(d[1] * 12.1 + g) * Math.sin(d[2] * 10.7 + g * 1.7)) + (n > 12 ? rough * 0.45 * (r() - 0.5) : 0); };
    for (let j = 0; j <= rows; j++) for (let k = 0; k < n; k++) { const v = (j / rows) * Math.PI, u = ((k + (j % 2) * 0.5) / n) * T, d: V3 = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)], b = bump(d); q.push([at[0] + d[0] * w * b, at[1] + d[1] * high * b, at[2] + d[2] * w * b]); }
    const nn = q.map(() => [0, 0, 0] as V3), faces: [number, number, number][] = [], face = (a: number, b: number, c: number) => { const A = q[a], B = q[b], C = q[c], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const o of [a, b, c]) for (const x of [0, 1, 2]) nn[o][x] += m[x]; faces.push([a, b, c]); };
    for (let j = 0; j < rows; j++) for (let k = 0; k < n; k++) { const a = j * n + k, b = j * n + ((k + 1) % n), c = a + n, d = b + n; if (j % 2) { face(a, b, d); face(a, d, c); } else { face(a, b, c); face(b, d, c); } }
    q.forEach((v, k) => { const m = nn[k], l = Math.hypot(...m) || 1; P.leafy.vertex(v, [m[0] / l, m[1] / l, m[2] / l], [0, (v[1] - at[1]) / high], { seed, extra: [kind, 1] }); }); for (const f of faces) P.leafy.i.push(...f.map((o) => o + first));
  };
  const trunk = (x: number, z: number, high: number, w: number) => P.leafy.lathe([[w * 1.5, 0], [w, high * 0.12], [w * 0.6, high]], 9, new Matrix4().makeTranslation(x, y, z), { extra: [0, 0] });
  // The beds against the walls, as they are planted outside: spires of blue and violet at the back, red and rose before them, white along the edge.
  for (let a = 0; a < T; a += 0.0085) for (let k = 0; k < 8; k++) { const d = 26.25 + k * 0.4 + r() * 0.35, g = a + (r() - 0.5) * 0.012, x = Math.cos(g) * d, z = Math.sin(g) * d, bed = border(x, z); if (bed < 0) continue;
    const drift = Math.sin(g * 21) + Math.sin(g * 34 + 2), high = 0.35 + bed * 0.75 + r() * 0.25, kind = r() < 0.4 ? 0 : bed < 0.3 ? 1.75 : bed > 0.62 ? (drift > 0.1 ? 1 : 1.12) : drift > 0.5 ? 1.5 : drift > -0.5 ? 1.12 : 1.36; tuft([x, y + high * 0.45, z], 0.13 + r() * 0.08, high * 0.55, kind, 5, r(), 0.3); }
  // The shrubs that really stand there, and the lamps along the walk.
  for (const t of TREES) if (t.kind === "shrub" && Math.max(Math.abs(t.x), Math.abs(t.z)) + t.h * 0.7 < EDGE) for (let k = 0; k < 3; k++) { const g = k * 2.1 + t.x, d = t.h * 0.3; tuft([t.x + Math.cos(g) * d, y + t.h * 0.36, t.z + Math.sin(g) * d], t.h * 0.42, t.h * (0.42 + 0.08 * k), 0, 16, r()); }
  for (const p of POSTS) if (Math.max(Math.abs(p.x), Math.abs(p.z)) < EDGE - 0.4) { const m = new Matrix4().makeTranslation(p.x, y, p.z); P.lead.lathe([[0.17, 0], [0.13, 0.25], [0.06, 0.4], [0.05, 2.5], [0.17, 2.6]], 8, m); P.flame.lathe([[0.1, 2.6], [0.17, 2.85], [0.12, 3.05], [0, 3.1]], 8, m); }
  // The trees: a round head of many tufts; the cedar in level shelves.
  const head = (x: number, z: number, high: number, wide: number, kind: number) => { trunk(x, z, high * 0.6, high * 0.032); const n = 26; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, g = k * 2.39996, v = 1 - 1.75 * t, d = Math.sqrt(Math.max(0, 1 - v * v)); const f = 0.66 + r() * 0.12; tuft([x + Math.cos(g) * d * wide * f, y + high * (0.62 + 0.27 * v), z + Math.sin(g) * d * wide * f], wide * (0.36 + r() * 0.1), high * 0.125, kind, 18, r(), 0.26); } tuft([x, y + high * 0.62, z], wide * 0.72, high * 0.27, kind, 22, r(), 0.2); };
  const cedar = (x: number, z: number, high: number) => { trunk(x, z, high * 0.95, high * 0.035); for (let l = 0; l < 6; l++) { const t = l / 5, wide = high * (0.4 - 0.29 * t * t), n = 7 - l; for (let k = 0; k < n; k++) { const g = (k / n) * T + l * 1.3, d = l === 5 ? 0 : wide * (0.58 + r() * 0.12); tuft([x + Math.cos(g) * d, y + high * (0.34 + 0.62 * t) + r() * 0.2, z + Math.sin(g) * d], wide * (0.5 + 0.1 * r()), high * 0.045, 0.5, 18, r(), 0.3); } } };
  head(29.4, 29.2, 10.5, 4.6, 0); head(-29.6, 29.4, 9.8, 4.2, 0.25); cedar(28.6, -28.6, 11.5); head(-30.6, -30.2, 8.2, 3.5, 0); head(20.6, 32, 5.6, 2.2, 0); head(-20.8, -32.2, 5.2, 2.0, 0);
  return P;
}

/** Surfaces the house has not, and windows seen from so far off that they are panes of colour. `L` is a place in the house's own measure. `uPlan` is the picture of the real garden from above: see land.ts. */
const PANES = ` float up = clamp((L.y+.2)/4.6,0.,1.); vec2 bar = abs(fract(vU*vec2(1.55,1.35))-.5); float lead_ = smoothstep(.44,.47,max(bar.x,bar.y)); albedo = mix(vec3(.014,.017,.019),vec3(.05,.045,.04),lead_); rough = mix(.3,.6,lead_); glow = mix(vec3(.066,.038,.014)*(1.-.8*up)+vec3(.006,.007,.008),vec3(.004),lead_);`;
const OWN: Record<string, string> = {
  turf: ` vec4 k = texture(uPlan, L.xz/360.+.5); float t = texture(uTex, L.xz*.11).z, u = texture(uTex, L.xz*.7).z, off = k.x*7.-2., mown = smoothstep(-.35,.35,sin(L.z*1.55)); vec3 lawn = mix(vec3(.032,.062,.015), vec3(.088,.135,.036), t*.5+u*.35+mown*.15);
    vec3 grit = mix(vec3(.27,.225,.155), vec3(.46,.40,.30), u); float on = smoothstep(.14,-.06,off), edge = smoothstep(.34,.1,abs(off-.06)); albedo = mix(lawn*(1.-.3*edge), grit, on); albedo = mix(albedo, vec3(.04,.028,.018)*(.6+u), smoothstep(.4,.7,k.y)); rough = .95; if(geo.y < .5) albedo = vec3(.13,.075,.04);`,
  leafy: ` float t = texture(uTex, L.xz*.9+L.y*.7).z, u = texture(uTex, L.zy*2.3+L.x*.4).z, k = vD.z; vec3 dark = vec3(.008,.022,.006), pale = vec3(.07,.115,.028); if(k > .2) { dark = vec3(.016,.004,.006); pale = vec3(.095,.022,.024); } if(k > .4) { dark = vec3(.006,.018,.012); pale = vec3(.036,.07,.045); }
    if(k > .9) { pale = k > 1.7 ? vec3(.58,.56,.50) : k > 1.45 ? vec3(.40,.03,.028) : k > 1.3 ? vec3(.42,.12,.21) : k > 1.1 ? vec3(.20,.11,.38) : vec3(.075,.085,.36); dark = mix(vec3(.03,.07,.02), pale, smoothstep(-.7,.1,vU.y)*.8); }
    float leaf = noise(L.xz*5.5+L.y*2.3,vec2(4096.))*.6+noise(L.zy*9.+L.x*4.1,vec2(4096.))*.4; albedo = mix(dark, pale, clamp((leaf-.32)*1.9*.7+t*.3+u*.15+.2*vU.y+(vD.y-.5)*.25,0.,1.)); n = normalize(n+(vec3(noise(L.xy*6.+3.,vec2(4096.)),noise(L.yz*6.+9.,vec2(4096.)),noise(L.zx*6.+5.,vec2(4096.)))-.5)*1.3); geo = n; if(vD.w < .5) albedo = vec3(.11,.075,.05); ao = k < .9 ? .62+.38*smoothstep(-.9,.5,vU.y) : 1.; rough = .92;`,
  within: ` albedo = vec3(.05,.036,.026); rough = .9; glow = vec3(.05,.027,.011);`,
  flame: ` albedo = vec3(.5); glow = vec3(1.,.72,.4)*.75;`,
  stained: ` vec4 g = texture(uStained, vec3(vU, vD.x)); vec3 glass = g.rgb*g.rgb; albedo = mix(vec3(.03), glass*.4+.01, g.a); rough = mix(.6,.12,g.a); glow = glass*g.a*.24;`,
  outlook: PANES, northlook: PANES, southlook: PANES,
};
/** The house's own surfaces have the grey of its great size and of the weather. Painted small, and lit by lamps, they need the colours of a clear morning. */
const PAINT: Record<string, string> = {
  dressed: `albedo = mix(albedo, vec3(.70,.64,.52), .3);`, white: `albedo = mix(albedo, vec3(.70,.64,.52), .25);`, ashlar: `albedo = mix(albedo, vec3(.62,.565,.46), .3);`, paving: `albedo = mix(albedo, vec3(.55,.50,.41), .3);`,
  lead: `albedo = mix(albedo, vec3(.125,.15,.185), .6); metal *= .4; rough = max(rough,.4);`,
};
/** The surface of a part of the model. `like`: how the house itself has it. The colours come in from the edge of the lawn to the walls and rise to the lantern, behind a thin line of light. A small lamp in the top of the case shines on it. */
export const modelSurface = (kind: string, like: string | undefined) => /* glsl */ ` vec3 L = (uBack*vec4(vP,1.)).xyz; { ${OWN[kind] ?? like!.replace(/\bvP\b/g, "L")} ${PAINT[kind] ?? ""} }
  n = normalize(mix(geo,n,.35)); ao = max(ao,.55); float grain = texture(uTex, L.xz*.05+L.y*.031).z, low_ = 1.-smoothstep(.1,2.5,L.y+1.4), line_ = uDone*1.16-.06-(L.y+1.4)/38.4*.72-.2*clamp(1.-length(L.xz)/49.,0.,1.)-grain*.04, there = smoothstep(0.,.018,line_);
  vec3 top = normalize((uBack*vec4(vP+n,1.)).xyz-L); glow += albedo*(1.-metal)*ao*vec3(1.,.93,.80)*(.03+.15*max(dot(top,normalize(vec3(-.45,.75,.5))),0.));
  albedo = mix(vec3(.62,.585,.51)*(.9+.12*grain), albedo, there); rough = mix(.85,rough,there); metal *= there; glow = glow*there + vec3(1.,.72,.36)*mix(.5,.3,low_)*smoothstep(mix(-.03,-.008,low_),0.,line_)*(1.-smoothstep(.004,mix(.05,.014,low_),line_))*step(.001,uDone)*step(uDone,.999);`;
