// The turret between the villa and the winter garden: a garden painted on its walls, as the Romans painted theirs, and a laurel tree
// that holds the stairs. Ten plants stand in it, each drawn after the book that made it known. Here is the tree, and where everything
// stands; grovepaint.ts paints it, and `grove` below puts it on the wall.

import { Matrix4, Vector3 } from "three";
import { dice, type Finish } from "./build.ts";
import { ALONG, middle, ROUND, tread, wall, WIDE, type Told } from "./climb.ts";
import { pack } from "./joiner.ts";
import { DECK, GARDENED, TURRET, TURRETS } from "./ring.ts";
import type { Kit, V3 } from "./shell.ts";

const PI = Math.PI, TAU = PI * 2;
/** The garden itself, once round and up to the dome; and nearer by, what grows along the stairs, from `low` to `high` above them. Under that, on the same sheet, lie two pictures for the walls by the floor: each a place on a wall, and where on the sheet. The first is turned on its side. */
export const GARDEN = { w: 4096, h: 3072, high: 9.1 }, BAND = { w: 8192, h: 2048, low: 0.35, high: 2.55 }, SCALE = BAND.w / ROUND;
export const FLOORED = { silphium: { k: 1, x: 0, y: 0.34, w: 0.74, h: 1.5, at: [4, 1532] }, hen: { k: 2, x: -0.06, y: 0.03, w: 1.1, h: 0.74, at: [1060, 1532] } } as const;

/** What grows in it: its name, the two lines on its tag, and what one is told about it. `k`: its wall. `x`, `e`: where its tag hangs, from the middle of the wall and above the stairs. */
export interface Plant { name: string; lines: [string, string]; k: number; x: number; e: number; tells: string }
export const PLANTS: Plant[] = [
  { name: "Bramble", lines: ["from a book made for", "a princess, about 512"], k: 4, x: 0.3, e: 1.24, tells: "Bramble, after the oldest great herbal that we still have. It was copied in Constantinople about 512, for Princess Juliana, from a Greek doctor who wrote 450 years before. Later a hospital used it every day, for centuries." },
  { name: "Pomegranate", lines: ["Ibn al-Baytar,", "about 1240"], k: 5, x: -0.4, e: 1.24, tells: "Pomegranate. Ibn al-Baytar travelled from Spain to Syria and looked at plants all the way. His book lists some 1,400 foods and medicines in the order of the alphabet." },
  { name: "No name", lines: ["from a book that no one", "can read, about 1420"], k: 6, x: 0.36, e: 1.24, tells: "Nobody knows this plant. It stands in the Voynich manuscript, whose writing no one has ever read, and whose plants no one has ever found. The parchment was made between 1404 and 1438." },
  { name: "Foxglove", lines: ["Leonhart Fuchs,", "1542"], k: 7, x: 0.42, e: 1.24, tells: "Foxglove. It had no Latin name until Leonhart Fuchs gave it one in 1542: Digitalis, from the finger that fits into each flower. Another plant was later named after him: the fuchsia." },
  { name: "Thorn apple", lines: ["Martín de la Cruz,", "1552"], k: 0, x: 0.4, e: 1.24, tells: "Thorn apple. Martín de la Cruz, an Aztec doctor, wrote down in his own language which plants heal. The book was sent to Spain in 1552, and later went to Rome. In 1990 it came home to Mexico." },
  { name: "Bamboo", lines: ["Li Shizhen,", "1596"], k: 1, x: 0.42, e: 1.5, tells: "Bamboo. Li Shizhen read all he could find about medicines, asked farmers and fishermen, and wrote for almost thirty years. His 1,892 entries were printed in 1596, three years after his death." },
  { name: "Pineapple", lines: ["Maria Sibylla Merian,", "1705"], k: 2, x: -0.44, e: 1.24, tells: "Pineapple. At 52, Maria Sibylla Merian sailed to Surinam with her daughter, to draw insects on the plants they live on. She paid for the journey herself. This is the first picture of her book." },
  { name: "Dandelion", lines: ["Elizabeth Blackwell,", "1737"], k: 3, x: -0.525, e: 0.66, tells: "Dandelion. Elizabeth Blackwell drew 500 plants, cut them in copper and coloured the prints by hand, to get her husband out of a debtors' prison. She succeeded. This is the first of them." },
  { name: "Seaweed", lines: ["Anna Atkins,", "1843"], k: 3, x: 0.53, e: 0.72, tells: "Seaweed. Anna Atkins laid it on paper that turns blue in the sun, and so made the first book with photographs in it. No camera was needed." },
];
/** The two by the floor. */
export const BELOW: { name: string; at: keyof typeof FLOORED; tells: string }[] = [
  { name: "Silphium, only sketched", at: "silphium", tells: "Silphium made the city of Cyrene rich, and its coins show it. About 300 BC Theophrastus described it. Pliny tells that the last stalk was sent to the emperor Nero. Nobody has found it since, so here it is only sketched." },
  { name: "A white hen", at: "hen", tells: "It is told that an eagle dropped a white hen into the lap of Livia, the wife of Augustus. In its beak was a sprig of laurel. She planted it, and it grew into a grove. In her house there was a painted garden like this one." },
];
export const LAUREL = "Laurel: the tree of the white hen, whose picture is by the door below. Winners wore a wreath of its leaves, and a laureate still has them in the name.";

/** The tree: a trunk in place of the post that holds the stairs, and a crown under the dome, round the lantern. */
export function grove(P: Kit) {
  const t = TURRETS[GARDENED], c = new Matrix4().makeTranslation(t.x, 0, t.z), r = dice(1843), bark = P.bark, { pole } = TURRET, top = DECK + 1.5;
  const point = (g: number, d: number, y: number): V3 => [Math.cos(t.a + g) * d, y, Math.sin(t.a + g) * d];
  // The trunk, with low ridges that turn slowly as they rise. Its foot spreads a little under the first steps.
  const round = 28, rows = 90, first = bark.p.length / 3, f: Finish = { seed: 0.4, extra: [0, 0] };
  const wide = (g: number, y: number) => { const twist = g + y * 0.34, u = y / top; return (pole * (1.0 + 0.1 * Math.sin(twist * 3) + 0.045 * Math.sin(twist * 5 + 1.7) + 0.02 * Math.sin(twist * 9 + y * 2)) * (1 - 0.1 * u) + 0.012 + 0.1 * Math.exp(-y * 16) * (1 + 0.6 * Math.sin(g * 5)) ) * (u > 0.94 ? Math.sqrt(Math.max(0, 1 - ((u - 0.94) / 0.06) ** 2)) : 1) + 0.0005; };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= round; i++) { const y = (top * j) / rows, g = (i / round) * TAU, at = (G: number, Y: number) => new Vector3(...point(G, wide(G, Y), Y)), p = at(g, y), n = at(g, y + 0.01).sub(at(g, y - 0.01)).cross(at(g + 0.02, y).sub(at(g - 0.02, y))).normalize(); bark.vertex([p.x + t.x, p.y, p.z + t.z], [n.x, n.y, n.z], [y, g * pole], f); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < round; i++) { const o = first + j * (round + 1) + i; bark.i.push(o, o + round + 1, o + 1, o + 1, o + round + 1, o + round + 2); }
  // Its leaves: a blade bent along the middle, darker above than below.
  const GREEN = ["#3f6b34", "#4c7a3a", "#33592c", "#5d8844", "#2c4f2b"].map(pack), BERRY = pack("#1d1426"), side = new Vector3(), up = new Vector3(), n = new Vector3();
  const blade = (at: Vector3, d: Vector3, face: Vector3, l: number) => {
    side.crossVectors(d, face).normalize(); up.crossVectors(side, d).normalize(); const w = l * 0.17, k = GREEN[Math.floor(r() * GREEN.length)], F: Finish = { seed: r(), extra: [k, 0.42] }, q = (a: number, b: number, h: number): V3 => { const v = at.clone().addScaledVector(d, a * l).addScaledVector(side, b * w).addScaledVector(up, h * l - a * a * l * 0.16); return [v.x, v.y, v.z]; };
    for (const s of [-1, 1]) { n.copy(up).addScaledVector(side, -s * 0.34); const o: V3 = [n.x, n.y, n.z]; P.sheet.poly([q(0, 0, 0), q(0.3, s, 0.05), q(0.66, s * 0.86, 0.05), q(1, 0, 0)], o, c, F); }
  };
  /** A twig with its leaves, one after another on either side. */
  const twig = (from: Vector3, way: Vector3, l: number, thick: number, leaves: number) => {
    const bend = new Vector3((r() - 0.5) * 0.5, 0.22 + 0.2 * r(), (r() - 0.5) * 0.5), at = (u: number) => from.clone().addScaledVector(way, u * l).addScaledVector(bend, u * u * l * 0.6), pts = [0, 0.33, 0.66, 1].map(at);
    bark.tube(pts.map((v): V3 => [v.x, v.y, v.z]), thick, 5, c, { seed: r(), extra: [1, 0] });
    for (let j = 0; j < leaves; j++) { const u = 0.16 + (0.84 * (j + 0.5)) / leaves, p = at(u), d = at(Math.min(1, u + 0.05)).sub(at(u - 0.05)).normalize(), turn = j * 2.4 + r(), face = new Vector3(Math.cos(turn), 0.5, Math.sin(turn)).cross(d).normalize(), out = face.clone().cross(d).normalize(); const go = d.clone().multiplyScalar(0.62).addScaledVector(out, 0.78).normalize(); blade(p, go, new Vector3(0, 1, 0).addScaledVector(out, -0.25).addScaledVector(d, 0.1), 0.1 + 0.05 * r()); if (r() < 0.07) for (let b = 0; b < 2; b++) { const v = p.clone().addScaledVector(out, 0.014 + 0.012 * b).addScaledVector(new Vector3(0, 1, 0), -0.014 - 0.012 * b); P.hue.lathe([[0, -0.0075], [0.006, -0.003], [0.006, 0.003], [0, 0.0075]], 6, c.clone().multiply(new Matrix4().makeTranslation(v.x, v.y, v.z)), { seed: r(), extra: [BERRY, 0.25] }); } }
    blade(at(1), at(1).sub(at(0.9)).normalize(), new Vector3(0, 1, 0.1), 0.11);
  };
  // Six boughs. They keep away from the door to the terrace, which is at half a turn, and from the heads of whoever stands at the top.
  const boughs = [0.35, 1.25, 2.1, 4.25, 5.05, 5.85];
  for (const [k, g] of boughs.entries()) {
    const low = Math.abs(g - PI) > 1.5, far = low ? 1.28 : 0.98, high = low ? 8.0 + 0.45 * r() : 8.5, start = new Vector3(...point(g, 0.03, top - 0.62 + 0.04 * k)), end = new Vector3(...point(g + 0.18, far, high)), mid = new Vector3(...point(g - 0.1, far * 0.5, (start.y + high) / 2 + (low ? -0.02 : 0.36)));
    const at = (u: number) => start.clone().multiplyScalar((1 - u) ** 2).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(end, u * u); const pts = Array.from({ length: 9 }, (_, j) => at(j / 8));
    for (let j = 0; j < 8; j++) bark.tube([pts[j], pts[j + 1]].map((v): V3 => [v.x, v.y, v.z]), 0.088 * (1 - j / 9.4), 9, c, { seed: 0.3 + k / 9, extra: [0, 0] });
    for (let j = 0; j < 27; j++) { const u = 0.24 + (0.76 * j) / 26, p = at(u), turn = j * 2.4 + k, y = 0.25 + 0.5 * r(), d = new Vector3(Math.cos(turn) * 0.9, low ? y - 0.15 : y + 0.15, Math.sin(turn) * 0.9).normalize(), l = 0.3 + 0.22 * r(), tip = p.clone().addScaledVector(d, l); if (Math.hypot(tip.x, tip.z) > 1.52 || (Math.hypot(tip.x, tip.z) < 0.3 && tip.y > 7.2)) continue; twig(p, d, l, 0.007, 12); }
  }
  // Here and there the trunk puts out a young shoot, beside the stairs.
  for (let j = 0; j < 9; j++) { const y = 0.75 + j * 0.62, g = (150 + 390 * (y / DECK)) * (PI / 180) - 1.9 + 0.8 * r(), p = new Vector3(...point(g, 0.15, y + 0.9)), d = new Vector3(...point(g, 1, 0.9)).normalize(); twig(p, d, 0.16 + 0.1 * r(), 0.005, 6); }
}
/** Where a plant's tag is, for whoever points at it: the height above the floor. */
export const tagAt = (p: Plant) => tread(p.k) + p.e + (p.x / WIDE) * (tread(5) - tread(4));
export const standsAt = (p: Plant) => middle(p.k) + p.x;

/** What one can ask about here: each plant, the two pictures by the floor, and the tree. */
export const groveTold = (): Told[] => [...PLANTS.map((p): Told => { const w = p.k === 3 ? 0.21 : 0.58, x = p.k === 3 ? p.x : 0, y = tread(p.k); return { m: wall(GARDENED, p.k), lo: [x - w, y + 0.5, -0.05], hi: [x + w, y + 2.4, 0.05], says: p.name, tells: p.tells }; }),
  ...BELOW.map((b): Told => { const a = FLOORED[b.at]; return { m: wall(GARDENED, a.k), lo: [a.x - a.w / 2, a.y, -0.05], hi: [a.x + a.w / 2, a.y + a.h, 0.05], says: b.name, tells: b.tells }; }),
  ...[1.2, 3.2, 5.2, 7.2].map((y): Told => ({ m: new Matrix4().makeTranslation(TURRETS[GARDENED].x, y, TURRETS[GARDENED].z), lo: [-0.19, -1, -0.19], hi: [0.19, 1, 0.19], says: "The laurel tree", tells: LAUREL }))];

const f = (v: number) => v.toFixed(5);
/** The painted wall and the sky over it. */
export const GROVE = /* glsl */ `${ALONG(GARDENED)}
    vec2 q = vec2(s, vP.y); vec4 t = texture(uTex, q*.45), t2 = texture(uTex, q*vec2(.16,.4)+.3); vec3 c;
    if(over){ float d = length(c_); vec2 w = c_*(1.+(10.1-vP.y)*.4/max(d,.3)); float cloud = smoothstep(.42,.72,texture(uTex, w*.17+.2).z*.7+texture(uTex, w*.43).z*.4); c = mix(mix(vec3(.13,.33,.5), vec3(.2,.43,.56), smoothstep(.4,1.8,d)), vec3(.74,.76,.72), cloud*.62); }
    else {
      c = textureGrad(uGrove, vec2(s/${f(ROUND)}, vP.y/${f(GARDEN.high)}), vec2(ds/${f(ROUND)},dFdx(vP.y)/${f(GARDEN.high)}), vec2(dt/${f(ROUND)},dFdy(vP.y)/${f(GARDEN.high)})).rgb;
      vec2 at = vec2(-1.), gx, gy; const vec2 sheet = vec2(${f(BAND.w)},${f(BAND.h)}); float e = vP.y-stair; vec2 dx = vec2(ds,dFdx(vP.y)), dy = vec2(dt,dFdy(vP.y));
      if(e > ${f(BAND.low)} && e < ${f(BAND.high)}){ at = vec2(s, ${f(BAND.high)}-e)*${f(SCALE)}; gx = vec2(dx.x, dx.x*${f((tread(5) - tread(4)) / WIDE)}-dx.y)*${f(SCALE)}; gy = vec2(dy.x, dy.x*${f((tread(5) - tread(4)) / WIDE)}-dy.y)*${f(SCALE)}; }
      ${(([a, b]) => `else if(side == ${a.k}. && abs(across-(${f(a.x)})) < ${f(a.w / 2)} && vP.y > ${f(a.y)} && vP.y < ${f(a.y + a.h)}){ at = vec2(${f(a.at[0])},${f(a.at[1])})+vec2(vP.y-${f(a.y)}, across-(${f(a.x - a.w / 2)}))*${f(SCALE)}; gx = dx.yx*${f(SCALE)}; gy = dy.yx*${f(SCALE)}; }
      else if(side == ${b.k}. && abs(across-(${f(b.x)})) < ${f(b.w / 2)} && vP.y > ${f(b.y)} && vP.y < ${f(b.y + b.h)}){ at = vec2(${f(b.at[0])},${f(b.at[1])})+vec2(across-(${f(b.x - b.w / 2)}), ${f(b.y + b.h)}-vP.y)*${f(SCALE)}; gx = vec2(dx.x,-dx.y)*${f(SCALE)}; gy = vec2(dy.x,-dy.y)*${f(SCALE)}; }`)([FLOORED.silphium, FLOORED.hen])}
      // Grass grows beside the steps.
      if(e > -.05 && e < .42){ float blade = texture(uTex, vec2(s*5.1, e*.7)).z, g2 = texture(uTex, vec2(s*1.3+.4, e*.9)).z; c = mix(c, mix(vec3(.035,.07,.02), vec3(.17,.25,.075), smoothstep(.25,.75,blade*.7+g2*.35)), smoothstep(.42,.33,e+.06*(blade-.5))); }
      if(at.x >= 0.){ vec4 p = textureGrad(uBand, vec2(at.x,sheet.y-at.y)/sheet, vec2(gx.x,-gx.y)/sheet, vec2(gy.x,-gy.y)/sheet); c = mix(c, p.rgb, p.a); } }
    // The plaster under the paint: a little rubbed off, and cracked here and there.
    float bare = smoothstep(.69,.8,texture(uTex, q*.8+.17).z+.1*t2.z); c = mix(c, vec3(.6,.54,.43), bare*.4); albedo = c*(.8+.2*t.z+.16*t2.z); rough = .84; n = bumped(n, q, (t2.xy*2.-1.)*.2); ao = vD.x;`;
/** Smooth grey bark with small pale marks. vX.x: 1 for a green twig. */
export const BARK = /* glsl */ ` vec4 t = texture(uTex, vec2(vU.x*.7, vU.y*3.)+vD.y), t2 = texture(uTex, vec2(vU.x*2.6, vU.y*5.)); float mark = smoothstep(.66,.74,texture(uTex, vec2(vU.x*5., vU.y*2.2)+.4).z); albedo = ramp(vec3(.055,.046,.032), vec3(.155,.135,.098), vec3(.27,.245,.19), t.z*.75+t2.z*.3); albedo = mix(albedo, vec3(.34,.31,.24), mark*.35); albedo = mix(albedo, vec3(.1,.13,.06), smoothstep(.5,.75,t2.z)*.35); if(vX.x > .5) albedo = vec3(.11,.13,.045)*(.7+.5*t.z); rough = .72; n = bumped(n, vU, (t.xy*2.-1.)*.5+(t2.xy*2.-1.)*.25); if(vX.x < .5) albedo *= .66+.34*smoothstep(-1.,.3,sin((vU.y/.16+vU.x*.34)*3.)); ao = vD.x;`;
export const GROVE_NEEDS = "uniform sampler2D uGrove, uBand;";
