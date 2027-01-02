// Everything outside the Rotunda, put together: the ring, the sun room, the garden, the sky, and the light on them.

import { AlwaysDepth, BackSide, Box3, BoxGeometry, CanvasTexture, CubeCamera, CustomBlending, Data3DTexture, DepthTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget, type BufferGeometry, type IUniform, type Texture, type WebGLRenderer } from "three";
import { AROUND, LAYERS, openAir, type Hour } from "./light.ts";
import { EARTH, GROUND_VERTEX, groundFragment, groundMesh, groundPlan, lakeInView, Mirror, WATER_VERTEX, waterFragment, waterMesh } from "./land.ts";
import { GARDEN_LIGHT, LIGHTS_MAX, NEAR_SUN, openFragment, OUTLOOKS, SKY_PAINT, SKY_SHOW, SKY_VERTEX, WIDE_SUN, type Outlook, type Place } from "./outshade.ts";
import { Flora, gaze } from "./flora.ts";
import { Drone } from "./drone.ts";
import { Beds, Grass } from "./garden.ts";
import { LOBBY, TREES } from "./ring.ts";
import { ROOM_VERTEX } from "./shaders.ts";
import { lights, TURNED as STONE, type Kit } from "./shell.ts";
import { TURNED as OAK } from "./room.ts";
import { Turned } from "./turned.ts";
import * as stage from "./stage.ts";
import { put, scene, surface, tex, U } from "./stage.ts";
import { house, railed } from "./house.ts";
import { Maze } from "./maze.ts";
import { posted } from "./waymarks.ts";
import { halos } from "./halo.ts";
import { SIGNS, WORDS } from "./wings.ts";
import { hallAt } from "./lobby.ts";
import { inModel, modelAt } from "./model.ts";
import { winterNeeds } from "./specimens.ts";
import { woven } from "./carpet.ts";
import { Greenery } from "./greenery.ts";
import { Pond } from "./pondlife.ts";
import { painted } from "./sortpaint.ts";
import { Engine } from "./engine.ts";
import { drawn } from "./enginepaint.ts";
import { kept } from "./keeppaint.ts";
import { storied } from "./friezepaint.ts";
import { filed } from "./filingpaint.ts";
import { planted } from "./grovepaint.ts";
import { WAY } from "./metro.ts";
import { lettered } from "./metropaint.ts";
import { charted } from "./skypaint.ts";
import { Stars } from "./starlife.ts";
import { SPOUT } from "./villa.ts";
import { VILLA } from "./villaplan.ts";
import { FLAME, flameVertex, jetVertex } from "./villashade.ts";
import { Villa } from "./villalife.ts";

const USE: Record<string, () => Texture[]> = { oak: () => [tex.oak], leather: () => [tex.leather], deal: () => [tex.oak], teak: () => [tex.oak], velvet: () => [tex.cloth], wax: () => [tex.oak], ebony: () => [tex.oak], boards: () => [tex.oak], wood: () => [tex.oak], wool: () => [tex.cloth], timber: () => [tex.oak], herring: () => [tex.oak], boarded: () => [tex.oak], drawers: () => [tex.oak], filed: () => [tex.oak], woven: () => [tex.cloth], night: () => [tex.nebula] };
/** What only keeps the light out, and what throws no shadow worth drawing. */
const UNSEEN = ["veil", "books"], NO_SHADE = ["clear", "stained", "glow", "shade", "paving", "tiles", "soil", "lit", "written", "flags", "carpet", "outlook", "encaustic", "flagstone", "pebble", "butterflies", "label", "pressed", "rings", "poolbed", "northlook", "southlook", "lattice", "still", "jet", "flame", "leads", "pipe", "bulb", "globe", "jade", "inked", "herring", "boarded", "woven", "cobalt", "band", "quarry", "opal", "chart", "route", "knob", "filed", "night"];
/** What one sees through. */
const SHEER: Record<string, number> = { outlook: 2, northlook: 2, southlook: 2, clear: 2, still: 1, lattice: 2.5, leads: 2.5, pipe: 3, jet: 3 };
/** The words in the wings, one below another. */
function words() {
  const c = document.createElement("canvas"), w = 1024, h = Math.round((w * 0.28) / 1) , g = c.getContext("2d")!; c.width = w; c.height = 128 * WORDS.length; void h; g.fillStyle = "#000"; g.fillRect(0, 0, w, c.height); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  WORDS.forEach((s, k) => {
    const sign = SIGNS.indexOf(s); g.save(); g.translate(w / 2, 128 * k + 68); g.letterSpacing = "0px";
    if (sign === 3) {
      // Capitals with the proportions of Roman inscriptions: some narrow, some as broad as they are high, and a point with three corners between the words.
      g.font = "88px 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif"; const broad: Record<string, number> = { S: 0.98, E: 0.86, L: 0.88, C: 1.12, T: 1, D: 1.08, O: 1.1, I: 1, N: 1.02 }, gap = 9, long = (c: string) => (c === " " ? 44 : g.measureText(c).width * broad[c]) + gap, all = [...s].reduce((n, c) => n + long(c), -gap), fit = Math.min(1, (w * 0.96) / all); g.scale(fit, fit); let x = -all / 2; g.textAlign = "left";
      for (const c of s) { if (c === " ") { g.beginPath(); g.moveTo(x + 10, -9); g.lineTo(x + 34, -9); g.lineTo(x + 22, 13); g.fill(); } else { g.save(); g.translate(x, 0); g.scale(broad[c], 1); g.fillText(c, 0, 0); g.restore(); } x += long(c); }
    } else { g.font = sign === 0 ? "italic 600 104px Georgia, serif" : `600 ${sign > 0 || k >= WORDS.length - 2 ? 74 : 84}px Georgia, serif`; g.letterSpacing = sign === 0 ? "3px" : sign > 0 || k >= WORDS.length - 2 ? "8px" : "0px"; const wide = g.measureText(s).width; const fit = Math.min(1, (w * (k >= WORDS.length - 2 ? 0.97 : 0.94)) / wide); g.scale(fit, /* The long names keep their shape. */ sign < 0 && k >= WORDS.length - 2 ? fit : 1); g.fillText(s, 0, 0); }
    g.restore(); });
  return Object.assign(new CanvasTexture(c), { minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 });
}
export class Outside {
  /** What keeps the sun from the ground: near the house, and in the whole park. */
  readonly near = new Scene(); readonly wide = new Scene(); readonly plan = groundPlan();
  private gl: WebGLRenderer; private taps: number; private sky: WebGLCubeRenderTarget; private paint: Scene; private maps: WebGLRenderTarget[]; private mirror = new Mirror(); private pool: WebGLRenderTarget; private water: Mesh; private blank: ShaderMaterial;
  /** What is only in one wing, and whether that wing is in sight: see `neighbours` in ring.ts. */
  private owned: Record<"winter" | "hall" | "villa" | "sorting" | "den" | "works", Mesh[]> = { winter: [], hall: [], villa: [], sorting: [], den: [], works: [] }; readonly near_ = { winter: true, hall: true, villa: true, sorting: true, den: true, works: true };
  private flora: Flora; private beds: Beds; readonly greenery: Greenery; readonly pond: Pond; private grass: Grass; readonly drone: Drone; readonly maze: Maze; readonly stars: Stars; private probes = new Map<string, Data3DTexture[]>();

  /** The garden as one sees it from the bay of the winter garden, and from the villa: taken once for every hour. */
  private views = [4096, 5120, 5120].map((wide) => new WebGLRenderTarget(wide, 1408, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true })); private panes: Mesh[] = []; private seen = { value: 0 };
  readonly outlook = { uGarden: { value: this.views[0].texture }, uThrough: { value: 1 }, uSeen: this.seen }; private northlook = { uGarden: { value: this.views[1].texture }, uThrough: { value: 1 }, uSeen: this.seen }; private southlook = { uGarden: { value: this.views[2].texture }, uThrough: { value: 1 }, uSeen: this.seen }; readonly villa: Villa;

  /** How far the model of the house has taken on its colours, from the ground up. */
  readonly done = { value: 1 };
  /** The painted signs and pictures of the Sorting Hall. */
  private art: { uArt: { value: Texture } };
  /** The pictures in the turret beside the lobby. */
  private readonly storied = { uArt: { value: storied() as Texture } };
  /** What is painted in the three other turrets. */
  private readonly towers: Record<string, Record<string, IUniform>> = { grove: (({ garden, band }) => ({ uGrove: { value: garden }, uBand: { value: band } }))(planted()), chart: { uChart: { value: lettered() }, ...WAY }, route: WAY, ...((sheet) => ({ drawers: { uFiled: { value: sheet } }, filed: { uFiled: { value: sheet } } }))(filed()) };
  /** The painted skies in the sun room, and what is engraved on the instruments before them. */
  private charted: { uArt: { value: Texture } };
  /** The balusters of the terrace and the gallery, for whoever stands beside them. */ private turned: Turned[];
  /** The stones of the teleportals and their shadows, which can be put away. */ readonly stones: Mesh[];
  /** The plates in the garden. */ private posted: { uArt: { value: Texture } };
  /** What is written on the things in the lobby's niches. */
  private kept: { uArt: { value: Texture } };
  /** Those of the lift's machine room, and what moves there. */
  private plates: { uArt: { value: Texture } }; readonly engine: Engine;

  /** `reach`: how many times farther than usual what grows keeps its fuller forms. The film has the time for it. */
  constructor(gl: WebGLRenderer, taps: number, blank: ShaderMaterial, inner: Scene, reach = 1) {
    this.gl = gl; this.taps = taps; this.blank = blank;
    U.uPlan.value = this.plan.texture;
    const h = house(); this.posted = { uArt: { value: posted() } }; this.charted = { uArt: { value: charted(h.charts) } }; this.kit(h.grounds, "garden", stage.OUTSIDE); this.stones = this.kit(h.stones, "garden", stage.OUTSIDE); this.kit(h.facade, "garden", stage.OUTSIDE, undefined, true); this.kit(h.crown, "crown", stage.CROWN, inner); for (const [kind, part] of Object.entries(h.land)) this.little(kind, part.geometry()); this.art = { uArt: { value: painted(h.art) } }; this.kept = { uArt: { value: kept(h.keepsakes) } }; this.villa = new Villa(gl, taps, h.pictures, h.statues, h.panels, { near: this.near, blank }); this.kit(h.villa, "villa", stage.WITHIN); this.kit(h.wings, "within", stage.WITHIN); this.kit(h.hall, "hall", stage.WITHIN); this.kit(h.winter, "winter", stage.WITHIN); this.kit(h.sorting, "sorting", stage.WITHIN); this.kit(h.den, "den", stage.WITHIN);
    { const { still, moving, labels } = h.works; this.plates = { uArt: { value: drawn(labels) } }; this.kit(still, "works", stage.WITHIN); this.engine = new Engine(moving, (kind, own) => Object.assign(this.skin(kind, "works", kind === "inked" ? this.plates : own), kind === "sheet" ? { side: DoubleSide } : {}), scene); this.owned.works.push(...this.engine.meshes); }
    this.turned = [new Turned(h.balusters, STONE, (v) => surface("dressed", (USE.dressed ?? (() => [tex.stone]))(), {}, v, openFragment("dressed", "crown", taps)), stage.CROWN, [1, 0], 7 * reach), new Turned(railed(), OAK, (v) => surface("oak", [tex.oak], {}, v), stage.ROTUNDA, [0, 0], 5 * reach)];
    const all = lights().filter((l) => !l.clear), o = new Vector3(), at = new Vector3(); if (all.length > LIGHTS_MAX) throw new Error("Too many windows.");
    U.uLightCount.value = all.length; U.uLights.value = Array.from({ length: LIGHTS_MAX }, (_, k) => { const l = all[k]; if (!l) return new Vector4(); at.set(l.h.x ?? 0, l.h.sill, -0.34).applyMatrix4(l.m); return new Vector4(at.x, at.y, at.z, l.design); });
    U.uLightWay.value = Array.from({ length: LIGHTS_MAX }, (_, k) => { const l = all[k]; if (!l) return new Vector4(1, 0, 0, 0); o.set(0, 0, 1).transformDirection(l.m); return new Vector4(o.x, o.z, l.h.w / 2, l.h.spring + l.h.w / 2 - l.h.sill); });
    // The ground and the lake.
    const turf = stage.recipe(gl, "turf", 0.9, 1024, EARTH), gravel = stage.recipe(gl, "gravel", 1.4, 1024, EARTH), earth = { uTurf: { value: turf }, uGravel: { value: gravel } };
    const ground = put(groundMesh(), new ShaderMaterial({ name: "ground", glslVersion: GLSL3, vertexShader: GROUND_VERTEX, fragmentShader: groundFragment(taps, GARDEN_LIGHT), uniforms: { ...U, uTex: { value: tex.stone }, ...earth } }), scene, stage.OUTSIDE);
    put(ground.geometry, blank, this.wide);
    this.pool = new WebGLRenderTarget(2, 2, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true });
    this.water = put(waterMesh(), new ShaderMaterial({ name: "water", glslVersion: GLSL3, vertexShader: WATER_VERTEX, fragmentShader: waterFragment(taps, GARDEN_LIGHT), transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...U, uTex: { value: tex.stone }, uMirror: { value: this.pool.texture }, uMirrorMatrix: { value: this.mirror.matrix }, uMirrorOn: { value: 1 } } }), scene, stage.OUTSIDE);
    this.water.renderOrder = 1;
    this.flora = new Flora(gl, TREES, taps, stage.OUTSIDE, this, reach); this.beds = new Beds(taps, this, this.flora.dark, reach); this.maze = new Maze(taps, this, (kind, own) => this.skin(kind, "garden", own as Record<string, IUniform>), this.flora.dark, reach); this.grass = new Grass(taps); this.greenery = new Greenery(taps, this, this.flora.dark, reach); this.pond = new Pond(taps, this, this.flora.dark);
    this.stars = new Stars(gl, (kind, place, own) => this.skin(kind, place, own), { wide: this.wide, blank, again: () => { if (this.lit) this.shadow(1); } });
    halos(); this.drone = new Drone(gl, (kind, own) => this.skin(kind, "garden", own as Record<string, IUniform>), this.near, this.wide);
    // The sky.
    this.sky = new WebGLCubeRenderTarget(1024, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }); U.uSky.value = this.sky.texture;
    this.paint = new Scene(); const box = new BoxGeometry(2, 2, 2), skin = (fragmentShader: string) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: SKY_VERTEX, fragmentShader, uniforms: U, side: BackSide, depthWrite: false });
    const vault = new Mesh(box, skin(SKY_PAINT)); vault.frustumCulled = false; this.paint.add(vault);
    const dome = put(box, skin(SKY_SHOW), scene, stage.SKY); dome.renderOrder = 0.5;
    this.maps = [NEAR_SUN, WIDE_SUN].map(({ size }) => new WebGLRenderTarget(size, size, { depthTexture: Object.assign(new DepthTexture(size, size, FloatType), { compareFunction: LessEqualCompare, minFilter: LinearFilter, magFilter: LinearFilter }) }));
  }
  /** A material of the wings, for things that are seen from the Rotunda as well. */
  skin(kind: string, place: Place = "within", own: Record<string, IUniform> = {}) { return surface(kind, (USE[kind] ?? (() => [tex.stone]))(), own, ROOM_VERTEX, openFragment(kind, place, this.taps)); }
  /** The same shape once more in the model of the house in the lobby. */
  private little(kind: string, g: BufferGeometry) {
    if (!inModel(kind)) return; const at = modelAt(hallAt(0, LOBBY.model.r)), m = surface(kind, (USE[kind] ?? (() => [tex.stone]))(), { uBack: { value: at.clone().invert() }, uDone: this.done }, ROOM_VERTEX.replace(/gl_Position\.z -=[^;]*;/, ""), openFragment(kind, "hall", this.taps, true)), mesh = put(g, m, scene, stage.WITHIN);
    if (kind === "clear") { Object.assign(m, { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); mesh.renderOrder = 1.5; } if (["stained", "outlook", "northlook", "southlook"].includes(kind)) m.side = DoubleSide;
    mesh.matrix.copy(at); mesh.matrixWorldNeedsUpdate = true; this.owned.hall.push(mesh);
  }
  /** Put a set of parts in the scene, and among what throws a shadow. `walls`: whoever is in a wing sees them too, with or without the garden. */
  kit(kit: Kit, place: Place, layer: number, also?: Scene, walls = false) {
    const all: Mesh[] = []; for (const [kind, part] of Object.entries(kit)) {
      if (!part.p.length || kind === "veil") continue;
      if (UNSEEN.includes(kind)) { const g = part.geometry(); put(g, this.blank, this.near); continue; }
      const g = part.geometry(); if ((layer === stage.OUTSIDE && walls) || layer === stage.CROWN) this.little(kind, g); const m = surface(kind, (USE[kind] ?? (() => [tex.stone]))(), { ...(place === "villa" && this.villa.rooms), ...(kind === "written" ? { uWords: { value: words() } } : kind === "carpet" ? { uWoven: { value: woven() } } : kind === "outlook" ? this.outlook : kind === "northlook" ? this.northlook : kind === "southlook" ? this.southlook : kind === "inked" || kind === "woven" ? (place === "garden" ? this.posted : place === "works" ? this.plates : place === "hall" ? this.kept : place === "within" ? this.storied : place === "crown" ? this.charted : this.art) : place === "winter" ? winterNeeds(kind) : place === "within" ? this.towers[kind] ?? {} : {}) }, kind === "flame" ? flameVertex(VILLA.stand + FLAME.from) : kind === "jet" ? jetVertex(SPOUT) : ROOM_VERTEX, openFragment(kind, place, this.taps)), mesh = put(g, m, scene, layer); all.push(mesh); if (place in this.owned) this.owned[place as "villa"].push(mesh);
      if (kind in OUTLOOKS) this.panes.push(mesh); if (kind in SHEER) { Object.assign(m, { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); mesh.renderOrder = SHEER[kind] + (kind === "clear" && place === "villa" ? 1 : 0); } if (kind === "still") this.villa.water(mesh);
      if (["stained", "outlook", "northlook", "southlook", "lattice", "leads", "sheet", "jade"].includes(kind)) m.side = DoubleSide; if (walls) mesh.layers.enable(stage.WITHIN);
      if (!NO_SHADE.includes(kind) && (place !== "works" || kind === "ivory" || kind === "vault")) for (const s of also ? [this.near, this.wide, also] : [this.near, this.wide]) all.push(put(g, this.blank, s));
      if (["paving", "tiles"].includes(kind)) all.push(put(g, this.blank, this.near));
    } return all;
  }
  /** The probes of an hour, if the light has been worked out. */
  private async lightOf(hour: Hour) {
    if (!this.probes.has(hour.name)) {
      const reply = await fetch(`/light/ring-${hour.name}.bin`).catch(() => null); if (!reply?.ok || !(reply.headers.get("content-type") ?? "").includes("octet")) return null;
      const all = new Uint16Array(await reply.arrayBuffer()), size = all.length / 3;
      this.probes.set(hour.name, [0, 1, 2].map((k) => Object.assign(new Data3DTexture(all.slice(k * size, (k + 1) * size), AROUND.n, AROUND.n, LAYERS), { format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true })));
    }
    return this.probes.get(hour.name)!;
  }
  /** The middle of what throws fine shadows. It is the house, unless the film needs them elsewhere. */
  readonly middle = new Vector3(0, 6, 0);
  /** The sky, the shadows and the light of an hour. The shared values of the sun must have been set. */
  /** `later`: leave what `take` does for the pictures that follow, a little before each: see `settle`. */
  async hour(hour: Hour, later = false) {
    const gl = this.gl, [probes] = await Promise.all([this.lightOf(hour), this.villa.load(), this.stars.hour(hour)]), air = openAir(hour); U.uBaked.value = probes ? 1 : 0; if (probes) [U.uR2.value, U.uG2.value, U.uB2.value] = probes;
    U.uAir.value = [0, 1, 2].map((c) => new Vector4(...(air.slice(c * 4, c * 4 + 4) as [number, number, number, number]))); U.uDark.value = hour.dark; U.uClouded.value = hour.clouded ? 1 : 0; U.uOverhead.value.set(...hour.air[0]); U.uSkirt.value.set(...hour.air[1]); U.uThick.value = hour.name === "morning" || hour.clouded ? 0.0015 : hour.name === "dusk" ? 0.0021 : 0.0024;
    new CubeCamera(0.01, 10, this.sky).update(gl, this.paint);
    this.shadow(0); this.shadow(1);
    this.see(); this.owed = this.take(hour); if (!later) { for (const _ of this.owed); this.owed = null; } gl.setRenderTarget(null); this.lit = true; this.mirrored = false;
  }
  /** Take one of the two pictures of the sun's shadows: near the house, or in the whole park. */
  private shadow(k: 0 | 1) {
    const gl = this.gl, { half, deep, back } = [NEAR_SUN, WIDE_SUN][k], was = gl.getRenderTarget();
    const eye = new OrthographicCamera(-half, half, half, -half, 1, deep), mid = k ? new Vector3() : this.middle, matrix = (k ? U.uWideMatrix : U.uCloseMatrix).value;
    eye.position.copy(U.uSun.value as Vector3).multiplyScalar(deep - back).add(mid); eye.lookAt(mid); eye.updateMatrixWorld();
    matrix.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const slot = k ? U.uWideSun : U.uCloseSun; slot.value = null; gl.setRenderTarget(this.maps[k]); gl.clear(); gl.render(k ? this.wide : this.near, eye); slot.value = this.maps[k].depthTexture; if (!k) this.hush(eye);
    gl.setRenderTarget(was);
  }
  private lit = false;
  /** What swings, where it is, which way its wall faces, and the sun's shadows there without it: the trees need not be drawn again for every step of a door. */
  private swinging: { leaves: Scene; box: Box3; faces: Vector3; eye: OrthographicCamera | null; still: WebGLRenderTarget; quad: Scene; at: Vector4 }[] = [];
  /** Put a shape that moves within a box among what throws a shadow near the house: the front door, and the doors on the roof. */
  swings(g: BufferGeometry, box: Box3, faces: Vector3) {
    let w = this.swinging.find((v) => v.box === box);
    if (!w) {
      const at = new Vector4(), still = new WebGLRenderTarget(2, 2, { depthTexture: Object.assign(new DepthTexture(2, 2, FloatType), { minFilter: NearestFilter, magFilter: NearestFilter }) }), quad = new Scene();
      put(new PlaneGeometry(2, 2), new ShaderMaterial({ glslVersion: GLSL3, depthFunc: AlwaysDepth, vertexShader: "void main(){ gl_Position = vec4(position.xy,0.,1.); }", fragmentShader: "precision highp float; uniform highp sampler2D uDepth; uniform vec4 uAt; out vec4 o; void main(){ gl_FragDepth = texelFetch(uDepth, ivec2(gl_FragCoord.xy-uAt.xy), 0).x; o = vec4(0.); }", uniforms: { uDepth: { value: still.depthTexture }, uAt: { value: at } } }), quad);
      this.swinging.push((w = { leaves: new Scene(), box, faces, eye: null, still, quad, at }));
    }
    return put(g, this.blank, w.leaves);
  }
  /** The sun of an hour has come up: take what stands still, wherever the sun reaches what swings. */
  private hush(eye: OrthographicCamera) {
    const gl = this.gl, n = NEAR_SUN.size;
    for (const w of this.swinging) {
      w.eye = w.faces.dot(U.uSun.value as Vector3) > -0.3 ? eye : null; if (!w.eye) continue;
      const b = w.box.clone().applyMatrix4(U.uCloseMatrix.value as Matrix4), x = Math.floor(b.min.x * n) - 3, y = Math.floor(b.min.y * n) - 3, wide = Math.ceil(b.max.x * n) + 3 - x, high = Math.ceil(b.max.y * n) + 3 - y, part = eye.clone(); w.at.set(x, y, wide, high); w.still.setSize(wide, high);
      part.setViewOffset(n, n, x, n - y - high, wide, high); part.updateMatrixWorld(); gl.setRenderTarget(w.still); gl.clear(); gl.render(this.near, part); this.recast(w.box);
    }
  }
  /** What swings has moved, and so does its shadow. */
  recast(box: Box3) {
    const w = this.swinging.find((v) => v.box === box), gl = this.gl, t = this.maps[0]; if (!w?.eye) return; const was = gl.getRenderTarget(), slot = U.uCloseSun.value; U.uCloseSun.value = null; t.scissor.copy(w.at); t.scissorTest = true; gl.setRenderTarget(t); gl.render(w.quad, w.eye); gl.render(w.leaves, w.eye); t.scissorTest = false; gl.setRenderTarget(was); U.uCloseSun.value = slot;
  }
  /** Show the wings that are in sight: all four of them, unless one stands in one. The fifth is the lift's machine room. */
  see(on: boolean[] = [true, true, true, true, true]) { for (const [k, w] of [[0, "winter"], [1, "sorting"], [1, "den"], [2, "hall"], [3, "villa"], [4, "works"]] as const) if (on[k] !== this.near_[w]) { this.near_[w] = on[k]; for (const m of w === "villa" ? [...this.owned.villa, ...this.villa.walls] : this.owned[w]) m.visible = on[k]; } }
  /** Take the pictures of the garden for the clear windows, strip by strip, and then those that lie on water and polished stone. */
  private *take(hour: Hour): Generator<void, void> {
    for (const [k, name] of (["outlook", "northlook", "southlook"] as const).entries()) yield* this.look(hour, OUTLOOKS[name], this.views[k], this[name], hour.outside[k + 4]);
    this.pond.mirror(this.gl, [stage.WITHIN, stage.CROWN, stage.SKY]); yield; this.villa.mirror(this.gl, [stage.WITHIN, stage.CROWN, stage.SKY]);
  }
  private owed: Generator<void, void> | null = null;
  get owes() { return !!this.owed; }
  /** Which wings are drawn, as `see` takes them. */
  get seen_() { const n = this.near_; return [n.winter, n.sorting, n.hall, n.villa, n.works]; }
  /** Do a little of what was left for later, with all wings in sight. */
  settle() { const whole = gaze.whole; gaze.whole = true; if (this.owed?.next().done) this.owed = null; gaze.whole = whole; }
  /** The rooms of the villa as they are now lie on its water and its bronzes. */
  polish() { this.see(); if (this.lit) this.villa.mirror(this.gl, [stage.WITHIN, stage.CROWN, stage.SKY]); this.gl.setRenderTarget(null); }
  private *look(hour: Hour, { x, y, z, way, half, strips, low, high }: Outlook, view: WebGLRenderTarget, uniforms: { uThrough: { value: number } }, eyes: number) {
    const gl = this.gl, n = 3.2, eye = new PerspectiveCamera(), a = half / strips, t = n * Math.tan(a), wide = view.width / strips; eye.position.set(x, y, z); eye.layers.set(stage.OUTSIDE); eye.layers.enable(stage.CROWN); eye.layers.enable(stage.SKY); uniforms.uThrough.value = (hour.name === "night" ? 1 : 1.7) * hour.outside[0] / eyes;
    for (let k = 0; k < strips; k++) {
      const was = (U.uEye.value as Vector3).clone(), auto = gl.autoClear; U.uEye.value.set(x, y, z); this.update(x, y, z); this.water.visible = false; for (const m of this.panes) m.visible = false; gl.autoClear = false; if (!k) { view.viewport.set(0, 0, view.width, view.height); view.scissorTest = false; gl.setRenderTarget(view); gl.clear(); }
      const g = way - half + (2 * k + 1) * a; eye.lookAt(x + Math.cos(g), y, z + Math.sin(g)); eye.updateMatrixWorld(); eye.projectionMatrix.makePerspective(-t, t, high * n, low * n, n, 900); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); view.viewport.set(k * wide, 0, wide, view.height); view.scissor.set(k * wide, 0, wide, view.height); view.scissorTest = true; gl.setRenderTarget(view); gl.render(scene, eye);
      view.viewport.set(0, 0, view.width, view.height); view.scissorTest = false; gl.autoClear = auto; this.water.visible = true; for (const m of this.panes) m.visible = true; U.uEye.value.copy(was); yield;
    }
  }
  /** What stands near is drawn whole, and what is far off more simply. */
  update(x: number, y: number, z: number) { for (const t of this.turned) t.update(x, y, z); this.flora.update(x, z); this.beds.update(x, z); this.maze.update(x, z); const r = Math.hypot(x, z), near = r < 13 || (x > 0 && (Math.abs(z) < x * 1.7 || r > 26)); this.greenery.show(near && this.near_.winter); this.pond.show(near && this.near_.winter); if (near && this.near_.winter) { this.greenery.update(x, z); this.pond.update(x, y, z); } this.villa.show(this.near_.villa && (r < 13 || (z < 0 && (Math.abs(x) < -z * 1.7 || r > 26)))); this.villa.update(x, y, z); this.grass.update(y, this.slit); }
  resize(w: number, h: number) { this.pool.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); }
  /** Whether the lake may be in sight. Within the wings that is seldom so. */
  wet = true;
  /** Whether no more than a sliver of the garden is to be seen, through a door far away: then without blades of grass, and with the lake's reflection as it was. */
  slit = false; private mirrored = false;
  /** Before the picture itself: what the lake mirrors, if the lake can be seen. */
  reflect(camera: PerspectiveCamera) {
    if (!this.wet || !camera.layers.isEnabled(stage.OUTSIDE) || !lakeInView(camera) || (this.slit && this.mirrored)) return; this.mirrored = true;
    this.mirror.aim(camera); const c = this.mirror.camera, was = (U.uEye.value as Vector3).clone(); U.uEye.value.copy(c.position); c.layers.disableAll(); for (const l of [stage.OUTSIDE, stage.CROWN, stage.SKY]) c.layers.enable(l);
    this.water.visible = false; this.gl.setRenderTarget(this.pool); this.gl.clear(); this.gl.render(scene, c); this.water.visible = true; U.uEye.value.copy(was);
  }
}
