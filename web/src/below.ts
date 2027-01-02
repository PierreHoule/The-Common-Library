// The Closed Stacks as they are drawn: only what is near the visitor, made anew from its place in the index each time, so that it is always the same.

import {
  BufferAttribute, BufferGeometry, CustomBlending, DataArrayTexture, DataTexture, DoubleSide, FloatType, FrontSide, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, AdditiveBlending,
  Matrix4, Mesh, NearestFilter, PlaneGeometry, RawShaderMaterial, OneFactor, OneMinusSrcAlphaFactor, Points, RedFormat, RGBAFormat, Scene, ShaderMaterial, Vector3, Vector4, type IUniform, type WebGLRenderer,
} from "three";
import { bookGeometry, CLOTH, context, fit, LEATHER, relayer, SERIF, thickness, UPWARDS, words } from "./books.ts";
import { abroad, BASE, BAY, bays, CROSS, EACH, END, firstOf, FRONT, heading, LAMP, LEDGE, level, LEVEL, LONG, lot, PER, reach, PITCH, SHELVES, SIDES, spot, START, towards, WALLS, whole, WIDE, within, type Aisle, type Listed, type Where } from "./deep.ts";
import * as made from "./deepbuild.ts";
import { CLEAR, deepFragment, GATE_VERTEX, MODULE_VERTEX, SPARK_FRAGMENT, DUSK_FRAGMENT, DUSK_VERTEX, GLYPHS, SPARK_VERTEX, STRIP_VERTEX, WALL_VERTEX } from "./deepshade.ts";
import { BOOK_VERTEX } from "./shaders.ts";
import { chart, starAt, type Listed as Shining, type Star } from "./sky.ts";
import { tex, U } from "./stage.ts";

/** What the service says about one row. The address is null where the filter for adult sites forbids it. */
export type Row = [url: string | null, captured: string | null, mime: string | null, languages: string | null, bytes: number, cut: boolean];
export interface Plan { ready: boolean; crawl: string; download: number; volumes: number; floors: Listed }

const GAP = BAY * LAMP, SPAN = BAY * CROSS, OWN = 9, NEXT = 5, BLOCKS = 140, SHEETS = 44, SHARP = 256, SIGNS = 128, CHUNK = EACH * 4;
export const D: Record<string, IUniform> = {
  uFloor: { value: 0 }, uFloors: { value: 1 }, uBright: { value: 1 }, uOrigin: { value: { x: 0, y: 0, isVector2: true } }, uWing: { value: Array.from({ length: SIDES }, () => new Vector4()) }, uPhase: { value: new Float32Array(SIDES) }, uPlan: { value: null },
  /** How many metres off things have sunk into the dusk for the most part. A film may want to see farther. */ uClear: { value: 105 },
  uCar: { value: new Vector4() }, uNearV: { value: Array.from({ length: SIDES }, () => new Vector4()) }, uRail: { value: Array.from({ length: SIDES }, () => new Vector4()) }, uNearY: { value: { x: 0, y: 0, isVector2: true } }, uDigits: { value: null }, uWords: { value: null }, uFar: { value: null }, uNear: { value: null }, uHigh: { value: 1000 }, uKind: { value: 0 }, uStep: { value: 40 }, uGate: { value: 1 }, /** What the painted dome sends back of its lamps. It is the same at every hour. */ uDay: { value: new Vector3(0.36, 0.47, 0.66) },
};
let letters: DataTexture | null = null;
const LOOK: Record<string, () => unknown[]> = { gilt: () => [tex.stone, letters], oak: () => [tex.oak], book: () => [tex.leather, tex.cloth], wall: () => [tex.stone, null, tex.stone] };
function material(kind: string, vertexShader = MODULE_VERTEX, sheet = false) {
  const t = LOOK[kind]?.() ?? [tex.stone], clear = CLEAR.includes(kind);
  return new ShaderMaterial({ name: `deep ${kind}`, glslVersion: GLSL3, vertexShader, fragmentShader: deepFragment(kind, sheet), side: clear || sheet || kind === "grating" || kind === "enamel" ? DoubleSide : FrontSide, uniforms: { ...U, ...D, uTex: { value: t[0] }, uTex2: { value: t[1] ?? null }, uTex3: { value: t[2] ?? null } },
    ...(clear && { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }) });
}
const cache = new Map<string, ShaderMaterial>(), shared = (kind: string) => { let m = cache.get(kind); if (!m) cache.set(kind, (m = material(kind))); return m; };

type Place = [x: number, y: number, z: number, angle: number, own?: number];
/** Many copies of one piece. */
class Crowd {
  private at: InstancedBufferAttribute; private own: InstancedBufferAttribute; private all: InstancedBufferGeometry[] = []; readonly meshes: Mesh[] = [];
  private most: number; private told = false;
  constructor(to: Scene, kit: made.Kit, most: number, vertex = "") {
    this.most = most;
    this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.own = new InstancedBufferAttribute(new Float32Array(most).fill(-1), 1);
    for (const [kind, part] of Object.entries(kit)) {
      const g = part.geometry(), i = new InstancedBufferGeometry(); i.index = g.index; for (const n of ["position", "normal", "uv", "data"]) i.setAttribute(n, g.getAttribute(n));
      i.setAttribute("iAt", this.at); i.setAttribute("iOwn", this.own); i.instanceCount = 0; this.all.push(i);
      const m = new Mesh(i, vertex ? material(kind, vertex) : shared(kind)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = kind === "fence" ? 5 : kind === "pane" ? 6 : 0; to.add(m); this.meshes.push(m);
    }
  }
  set(places: Place[]) {
    const n = Math.min(places.length, this.most); if (n < places.length && !this.told) { this.told = true; console.warn(`Room for ${this.most} of a kind in the stacks, and ${places.length} wanted.`); }
    for (let k = 0; k < n; k++) { const p = places[k]; this.at.setXYZW(k, p[0], p[1], p[2], p[3]); this.own.setX(k, p[4] ?? -1); }
    this.at.needsUpdate = this.own.needsUpdate = true; for (const g of this.all) g.instanceCount = n; for (const m of this.meshes) m.visible = n > 0;
  }
}

/** A volume as it stands: its place, and what is known of it once its row has been read. */
export interface Volume { floor: number; aisle: number; row: number; known: Row | null; centre: Vector3; h: number; w: number }
interface Block { key: string; at: number; floor: number; wing: number; side: -1 | 1; bay: number; loaded: boolean; sheet: number; edges: Float32Array; tall: Float32Array; drawn: number }
const host = (url: string) => { const m = /^[a-z]+:\/\/([^/?#]*)([^]*)$/i.exec(url); return m ? [m[1].replace(/^www\d?\./, ""), m[2]] : [url, ""]; };
/** `com,wikipedia,en)/wiki` as people write it. */
export const site = (key: string | null) => { if (!key) return "restricted"; const h = key.split(")")[0].split(":")[0].split(","); return /^\d+$/.test(h[0]) ? h.join(".") : h.reverse().join("."); };

export class Below {
  readonly scene = new Scene();
  private origin = { floor: 0, x: 0, z: 0, wing: -1, step: -1 }; private last = "";
  private crowds: Record<string, Crowd>; private ends: Float32Array;
  private books: { g: InstancedBufferGeometry; place: InstancedBufferAttribute; size: InstancedBufferAttribute; tint: InstancedBufferAttribute; look: InstancedBufferAttribute; slot: InstancedBufferAttribute };
  private blocks = new Map<string, Block>(); private free: number[] = []; private most = BLOCKS; private sheets = Array.from({ length: SHEETS }, (_, k) => k);
  private chunks = new Map<string, Row[] | null>(); private asking = 0; private failed = 0;
  private pen = context(2048, 24); private fine = context(1024, 96); private slots: ({ block: Block; k: number } | null)[] = Array.from({ length: SHARP }, () => null); private slotOf = new Map<string, number>();
  private plates = context(1024, 256); private signs = new Map<string, number>(); /** Signs of the shaft, which stay in sight while one walks about on a floor. */ private fixed: string[] = []; private wanted: [string, string[]][] = [];
  /** Set while the visitor is being taken somewhere, when nothing should be fetched on the way. */
  rushing = false;
  /** While a film is made: whatever is there gets its own titles and colours, however far off, since the camera waits for them. */
  keen = false;
  /** How many bays on either side show every volume. Farther off they are painted, and at a run one sees them change from the one to the other, so a film may want more. */
  spread = OWN;
  /** The most of them there are volumes for: fewer where six aisles meet. Farther out the shelves would stand empty. Only for a film there are always enough. */
  get enough() { return this.far ? Infinity : this.origin.step < 0 ? OWN : 24; }
  /** Through a long lens the visitor sees volumes as large as if they stood so many times nearer, so what is near reaches farther, but only where they look. `cone`: how far to the side of the middle still counts. */
  private lens = { zoom: 1, cone: 0.4, look: new Vector3(0, 0, -1) };
  through(zoom: number, cone: number, look: Vector3) { this.lens.zoom = zoom; this.lens.cone = cone; this.lens.look.copy(look); }
  /** Which way along an aisle a lens looks: 1 out, -1 back, 0 neither, or without one. */
  private along(w: number) { const { zoom, look } = this.lens; if (zoom === 1) return 0; const on = look.x * Math.cos(heading(w)) + look.z * Math.sin(heading(w)); return Math.abs(on) < 0.63 ? 0 : Math.sign(on); }
  /** How many bays off a railing is still made of bars, for a film. Farther off it is painted on a strip. */
  private get fenced() { return Math.max(this.spread, this.far ? 40 : OWN); }
  /** Too fast for anybody to read a spine: none is lettered, and nothing is asked for, since every bay costs Common Crawl a few requests. The volumes keep the colours of their places. */ hasty = false;

  /** How many aisles of each floor the index fills. */ private had: number[];
  private far: boolean; private gl: WebGLRenderer; readonly plan: Aisle[][]; /** What to call the crawl. */ readonly crawl: string; private read: (floor: number, aisle: number, first: number, count: number) => Promise<Row[]>;

  /** `far`: whether to have galleries and lamps for the whole depth and for more than a kilometre outwards, for a film in clearer air. */
  constructor(gl: WebGLRenderer, listed: Aisle[][], crawl: string, read: Below["read"], far = false) {
    this.far = far; if (far) { this.most = 320; } this.free = Array.from({ length: this.most }, (_, k) => k);
    const plan = whole(listed); this.had = listed.map((f) => f.length);
    this.crawl = crawl; this.gl = gl; this.plan = plan; this.read = read;
    const floors = plan.length, table = new Float32Array(SIDES * floors * 4); this.ends = new Float32Array(SIDES);
    plan.forEach((f, y) => f.forEach((a, x) => { table.set([LONG, a.rows, bays(a.rows), 0], (y * SIDES + x) * 4); })); this.ends.fill(END + 1.05);
    const sheet = new DataTexture(table, SIDES, floors, RGBAFormat, FloatType); Object.assign(sheet, { minFilter: NearestFilter, magFilter: NearestFilter, needsUpdate: true }); D.uPlan.value = sheet; D.uFloors.value = floors;
    D.uDigits.value = this.digits(); D.uWords.value = this.layers(1024, 256, SIGNS); D.uFar.value = this.layers(2048, 576, SHEETS); D.uNear.value = this.layers(1024, 96, SHARP);
    const s = this.scene, crowd = (kit: made.Kit, most: number) => new Crowd(s, kit, most), all = floors * SIDES;
    this.crowds = { bay: crowd(made.bay(), far ? 420 : 240), bayT: crowd(made.bay(true), far ? 280 : 130), arch: crowd(made.arch(), 260), lamp: crowd(made.pendant(), far ? 300 : 130), rail: crowd(made.rail(), 150), rail0: crowd(made.rail0(), far ? 3000 : 640), bridge: crowd(made.bridge(true), 30), bridge0: crowd(made.bridge(false), 260), end: crowd(made.ending(), 8),
      side0: crowd(made.side(true, false), 60), side1: crowd(made.side(true, true), 60), far0: crowd(made.side(false, false), all), far1: crowd(made.side(false, true), all), side0T: crowd(made.side(true, false, true), SIDES), side1T: crowd(made.side(true, true, true), SIDES), far0T: crowd(made.side(false, false, true), SIDES), far1T: crowd(made.side(false, true, true), SIDES), fence0: crowd(made.fences(false), all), fence1: crowd(made.fences(true), all),
      turret: crowd(made.turret(true), 48), turret0: crowd(made.turret(false), all), first: crowd(made.turret(true, "first"), SIDES), first0: crowd(made.turret(false, "first"), SIDES), last: crowd(made.turret(true, "last"), SIDES), last0: crowd(made.turret(false, "last"), SIDES), up: crowd(made.arrow(true), 60), down: crowd(made.arrow(false), 60), tower: crowd(made.tower(true), 12), tower0: crowd(made.tower(false), floors), cross: crowd(made.crossing(true), 24), cross0: crowd(made.crossing(false), floors * 2), vault: crowd(made.vault(), 1), pit: crowd(made.pit(), 1), car: crowd(made.car(), 1), gate: new Crowd(s, made.leaves(), 2, GATE_VERTEX), band: crowd(made.band(), SIDES * 30), motto: crowd(made.motto(), SIDES) };
    const un = new Matrix4(), back = new Mesh(new PlaneGeometry(2, 2), new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: DUSK_VERTEX, fragmentShader: DUSK_FRAGMENT, uniforms: { ...U, ...D, uUn: { value: un } }, depthWrite: false, depthTest: false }));
    back.frustumCulled = false; back.renderOrder = -1; back.onBeforeRender = (_g, _s, camera) => { un.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); }; s.add(back);
    this.runs(); this.lights(); this.books = this.shelf();
    this.move(new Vector3(0, 0, -14.2), true);
  }

  // ---- What never changes ----

  private layers(w: number, h: number, n: number) {
    const t = new DataArrayTexture(new Uint8Array(w * h * n), w, h, n); Object.assign(t, { format: RedFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8, unpackAlignment: 1, needsUpdate: true });
    this.gl.initTexture(t); (t.image as { data: unknown }).data = null;         // the card has it now
    return t;
  }
  private digits() {
    const wide = GLYPHS.length * 128, c = context(wide, 256); c.font = `700 262px ${SERIF}`; c.textAlign = "center";
    [...GLYPHS].forEach((g, k) => { c.save(); c.translate(k * 128 + 64, 140); c.scale(Math.min(0.86, 118 / c.measureText(g).width), 1); c.fillText(g, 0, 0); c.restore(); });
    const rgba = c.getImageData(0, 0, wide, 256).data, a = new Uint8Array(wide * 256); for (let y = 0; y < 256; y++) for (let x = 0; x < wide; x++) a[(255 - y) * wide + x] = rgba[(y * wide + x) * 4 + 3];
    const t = new DataTexture(a, wide, 256, RedFormat); Object.assign(t, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8, unpackAlignment: 1, needsUpdate: true }); return t;
  }
  /** The stars, once it is known which they are. `prepare` makes the programs for what is in the scene, so that the picture does not stop when they are first drawn. */
  stars: Star[] = [];
  async shine(list: Shining[], prepare: () => Promise<unknown>) {
    if (!list.length || this.stars.length) return;
    const sky = chart(list), c = context(2048, 1024), at = new Map<string, { u0: number; u1: number; v0: number; v1: number; shape: number }>(); c.font = `600 96px ${SERIF}`; c.textAlign = "left";
    sky.names.slice(0, 64).forEach(({ text }, k) => { const x = (k % 8) * 256, y = (k >> 3) * 128, w = Math.min(244, c.measureText(text).width); c.fillText(text, x + 6, y + 60, 244); at.set(text, { u0: x / 2048, u1: (x + w + 12) / 2048, v0: 1 - (y + 128) / 1024, v1: 1 - y / 1024, shape: (w + 12) / 128 }); });
    const rgba = c.getImageData(0, 0, 2048, 1024).data, a = new Uint8Array(2048 * 1024); for (let y = 0; y < 1024; y++) for (let x = 0; x < 2048; x++) a[(1023 - y) * 2048 + x] = rgba[(y * 2048 + x) * 4 + 3];
    letters = new DataTexture(a, 2048, 1024, RedFormat); Object.assign(letters, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8, unpackAlignment: 1, needsUpdate: true });
    sky.names = sky.names.filter((n) => at.has(n.text)); const gilt = new Crowd(this.scene, made.gilt(sky, (t) => at.get(t)!), 1); gilt.set([]); await prepare(); this.crowds.gilt = gilt; this.stars = sky.stars; this.arrange();
  }
  /** The star that somebody in the shaft on the first floor looks at. `from` in the building's own measure. */
  star(from: Vector3, dir: Vector3) { return dir.y > 0.1 && from.y > 0 && Math.max(...Array.from({ length: SIDES }, (_, w) => within(w, from.x, from.z)[1])) < WALLS - 0.2 ? starAt(this.stars, from.toArray(), dir.toArray()) : null; }
  private runs() {
    const aisles = this.plan.flatMap((f, y) => f.flatMap((_a, w) => [-1, 1].map((side) => [w, side, y, END + 1.05]))), put = (g: BufferGeometry, rows: number[][], m: ShaderMaterial, order = 0) => {
      const i = new InstancedBufferGeometry(); i.index = g.index; for (const [n, a] of Object.entries(g.attributes)) i.setAttribute(n, a); i.setAttribute("iRun", new InstancedBufferAttribute(new Float32Array(rows.flat()), 4)); i.instanceCount = rows.length;
      const mesh = new Mesh(i, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; this.scene.add(mesh); };
    for (const [kind, part] of Object.entries(made.strip())) put(part.geometry(), aisles, material(kind, STRIP_VERTEX, true), kind === "fence" ? 5 : 0);
    // The first floor is under a vault, as far as anything stands below it.
    for (const [kind, part] of Object.entries(made.overhead())) put(part.geometry(), Array.from({ length: SIDES * 2 }, (_, k) => [k >> 1, k % 2 ? 1 : -1, 0, this.ends[k >> 1] + 40]), material(kind, STRIP_VERTEX, true));
    // Under the last floor there is ground.
    for (const part of Object.values(made.ground())) put(part.geometry(), Array.from({ length: SIDES * 2 }, (_, k) => [k >> 1, k % 2 ? 1 : -1, this.plan.length - 1, this.ends[k >> 1] + 40]), material("stone", STRIP_VERTEX, true));
    put(made.walls(), Array.from({ length: SIDES * 2 }, (_, k) => [k >> 1, k % 2 ? 1 : -1, 0, this.ends[k >> 1] + 40]), material("wall", WALL_VERTEX, true));
  }
  private lights() {
    const list: number[] = [], rows = this.plan.length;
    const [high, long] = this.far ? [90, 280] : [34, 80];
    for (let w = 0; w < SIDES; w++) for (const s of [0, 1]) for (let y = -high; y <= high; y++) for (let n = 0; n < long; n++) list.push(0, w * 2 + s, y, n);
    for (let y = 0; y < rows; y++) for (let w = 0; w < SIDES; w++) { for (const s of [-1, 1]) list.push(1, w, y, s, 2, w, y, s); list.push(3, w, y, 0); }
    const g = new BufferGeometry(); g.setAttribute("iLamp", new BufferAttribute(new Float32Array(list), 4)); g.setAttribute("position", new BufferAttribute(new Float32Array((list.length / 4) * 3), 3));
    const m = new Points(g, new ShaderMaterial({ glslVersion: GLSL3, vertexShader: SPARK_VERTEX, fragmentShader: SPARK_FRAGMENT, uniforms: { ...U, ...D }, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    m.frustumCulled = false; m.renderOrder = 4; this.scene.add(m);
  }
  private shelf() {
    const g = bookGeometry(4), n = this.most * EACH, make = (name: string, size: number) => { const a = new InstancedBufferAttribute(new Float32Array(n * size), size); g.setAttribute(name, a); return a; };
    const books = { g, place: make("iPlace", 4), size: make("iSize", 4), tint: make("iTint", 4), look: make("iLook", 4), slot: make("iSlot", 3) }; g.instanceCount = n;
    const m = new Mesh(g, material("book", BOOK_VERTEX)); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m);
    return books;
  }

  // ---- Where things are, seen from near the visitor ----

  /** From the building's own measure to the one things are drawn in. */
  shift(p: Vector3) { const o = this.origin; return p.set(p.x - o.x, p.y + o.floor * LEVEL, p.z - o.z); }
  private put(floor: number, x: number, y: number, z: number): [number, number, number] { const o = this.origin; return [x - o.x, y - (floor - o.floor) * LEVEL, z - o.z]; }

  /** Bring everything round to where the visitor's eyes are, in the building's own measure. */
  move(eye: Vector3, now = false) {
    const floor = Math.max(0, Math.min(this.plan.length - 1, level(eye.y - 1.6))), wing = towards(eye.x, eye.z), [, v] = within(wing, eye.x, eye.z), step = v > START ? Math.floor((v - START) / SPAN) : -1, o = this.origin;
    if (floor !== o.floor || step !== o.step || (step >= 0 && wing !== o.wing) || now) {
      const [x, z] = step < 0 ? [0, 0] : abroad(wing, 0, START + step * SPAN); Object.assign(o, { floor, x, z, wing, step });
      D.uFloor.value = floor; D.uOrigin.value.x = x; D.uOrigin.value.y = z;
      for (let w = 0; w < SIDES; w++) { const c = Math.cos(heading(w)), s = Math.sin(heading(w)), away = step >= 0 && w === wing ? START + step * SPAN : x * c + z * s; D.uWing.value[w].set(c, s, away, step >= 0 && w === wing ? 0 : z * c - x * s); D.uPhase.value[w] = (((away - START) % SPAN) + SPAN) % SPAN; }
      this.arrange(); this.last = "";
    }
    const own = `${floor} ${this.spread} ${this.lens.zoom.toFixed(2)} ${Array.from({ length: SIDES }, (_, w) => this.along(w))} ${Array.from({ length: SIDES }, (_, w) => { const [a, b] = within(w, eye.x, eye.z); return Math.floor((b - START) / BAY + Math.max(0, Math.abs(a) - 5) * -0.5); })}`;
    if (own !== this.last) { this.last = own; this.gather(eye); }
  }
  /** The shaft and the bridges: what changes only from floor to floor. */
  private arrange() {
    const o = this.origin, near: Record<string, Place[]> = {}, add = (name: string, p: Place) => (near[name] ??= []).push(p), F = o.floor, deep = o.step > 0, most = this.far ? 300 : 140, turns = this.far ? 300 : 90;
    for (const name of Object.keys(this.crowds)) near[name] = []; this.fixed = []; const sign = (key: string) => { this.fixed.push(key); return this.sign(key); };
    for (let f = 0; f < this.plan.length; f++) {
      const by = Math.abs(f - F), at = this.put(f, 0, 0, 0), top = f ? "" : "T";            // nothing stands on the first floor, so it has no brackets
      for (let w = 0; w < SIDES; w++) {
        const crossed = (w - (f % 3) + 6) % 3 === 0 ? 1 : 0, a = heading(w), corner = a + Math.PI / 6, stair = this.put(f, Math.cos(corner) * 18.45, 0, Math.sin(corner) * 18.45);
        if (by <= 3 && !deep) { add(`side${crossed}${top}`, [...at, a, sign(`${f}-${w}`)]); } else if (by < most) { add(`far${crossed}${top}`, [...at, a]); add(`fence${crossed}`, [...at, a]); }
        // The pieces of a stair look along x, where others look along -z, so they are turned a quarter further.
        const turn = f === 0 ? "first" : f === this.plan.length - 1 ? "last" : "turret";
        if (by <= 2 && !deep) add(turn, [...stair, corner - Math.PI / 2]); else if (by < turns) add(`${turn}0`, [...stair, corner - Math.PI / 2]);
        if (by <= 3 && !deep) { if (f > 0) add("up", [...at, a]); if (f < this.plan.length - 1) add("down", [...at, a]); }
        if (crossed) add(by <= 3 && !deep ? "cross" : "cross0", [...at, a - Math.PI / 2]);
      }
      if (by < most) add(by <= 3 && !deep ? "tower" : "tower0", [...at, heading(f % 3) - Math.PI / 2]);
    }
    for (let f = 9; f < this.plan.length; f += 10) if (Math.abs(f - F) < 60) for (let w = 0; w < SIDES; w++) add("band", [...this.put(f, 0, 0, 0), heading(w), Math.abs(f - F) < 45 ? sign(`${f}-0-band`) : -1]);
    if (F < 30) for (let w = 0; w < SIDES; w++) add("motto", [...this.put(0, 0, 0, 0), heading(w), sign(`0-${w}-motto`)]);
    // Arches between the lamps, near enough to be told from the bricks behind them.
    if (F < 60) for (let w = 0; w < SIDES; w++) { const own = deep && w === o.wing, n = own ? 60 : 24, k0 = own ? Math.max(0, o.step * (SPAN / GAP) - 30) : 0; for (let k = k0; k <= k0 + n; k++) { const v = START + k * GAP; if (v < this.ends[w] + 40) add("arch", [...this.put(0, ...level3(w, v)), heading(w)]); } }
    add("vault", [...this.put(0, 0, 0, 0), -Math.PI / 2]); if (this.crowds.gilt) add("gilt", [...this.put(0, 0, 0, 0), -Math.PI / 2]); add("pit", [...this.put(this.plan.length - 1, 0, 0, 0), -Math.PI / 2]);
    if (o.step >= 0) for (let y = -9; y <= 9; y++) for (let k = Math.max(1, o.step - 5); k <= o.step + 7; k++) { const n = this.length(F + y, o.wing), v = START + k * SPAN; if (v < START + n * BAY - BAY) add(Math.abs(y) < 2 && Math.abs(k - o.step) < 3 ? "bridge" : "bridge0", [...this.put(F + y, ...level3(o.wing, v)), heading(o.wing)]); }
    else for (let w = 0; w < SIDES; w++) for (let y = -6; y <= 6; y++) for (let k = 1; k <= 3; k++) { const v = START + k * SPAN; if (v < START + this.length(F + y, w) * BAY - BAY) add("bridge0", [...this.put(F + y, ...level3(w, v)), heading(w)]); }
    for (const [name, list] of Object.entries(near)) if (!["bay", "bayT", "lamp", "rail", "rail0", "end", "car", "gate"].includes(name)) this.crowds[name].set(list);
  }
  /** How many bays an aisle has on each side, none where there is no such floor. */
  length(floor: number, wing: number) { return this.plan[floor]?.[wing] ? LONG : 0; }

  /** The bays round the visitor, with every one of their volumes. */
  private gather(eye: Vector3) {
    for (const key of this.fixed) this.sign(key);            // wanted still, though nobody has asked for them since the last floor
    const F = this.origin.floor, cases: Place[] = [], highest: Place[] = [], lamps: Place[] = [], rails: Place[] = [], plain: Place[] = [], ends: Place[] = [], want = new Map<string, [number, number, -1 | 1, number, number]>();
    for (let w = 0; w < SIDES; w++) {
      const [u, v] = within(w, eye.x, eye.z), aside = Math.max(0, Math.abs(u) - 4.2) * 0.55, here = Math.floor((v - START) / BAY), way = this.along(w), span = (r: number) => { const n = Math.floor(r - aside / BAY), long = Math.ceil(r * this.lens.zoom - aside / BAY), short = Math.min(n, 2); if (way) return long < 0 ? [0, 0] : [Math.max(0, here - (way < 0 ? long : short)), Math.max(0, here + (way > 0 ? long : short) + 1)]; return n < 0 ? [0, 0] : [Math.max(0, here - n), Math.max(0, here + n + 1)]; }, [a, b] = span(this.spread), [c, d] = span(this.spread > OWN ? 12 : NEXT), [ra, rb] = span(this.fenced);
      D.uRail.value[w].set(START + ra * BAY, START + rb * BAY, 0, 0);
      D.uNearV.value[w].set(START + a * BAY, START + b * BAY, START + c * BAY, START + d * BAY);
      for (let y = -1; y <= 1; y++) {
        const f = F + y, aisle = this.plan[f]?.[w], n = this.length(f, w); if (f < 0 || f >= this.plan.length) continue;
        for (let k = a; k < b; k++) {
          if (aisle && k >= n) break;
          const v0 = START + (k + 0.5) * BAY, inner = y === 0 || (k >= c && k < d);
          for (const side of [-1, 1] as const) {
            const angle = heading(w) + (side * Math.PI) / 2, at = this.put(f, ...level3(w, v0, side * FRONT));
            // The label of a bay farther off cannot be read, and would take the sheet of a sign that can.
            if (inner) { const first = aisle && k < bays(aisle.rows) ? firstOf(aisle.rows, side, k) : Infinity; (f ? cases : highest).push([...at, angle, y === 0 && Math.abs(k - here) <= OWN * (way ? this.lens.zoom : 1) && aisle && first < aisle.rows ? this.sign(`${f}-${w}-${first}`) : -1]); if (aisle && first < aisle.rows) want.set(`${f}-${w}-${side}-${k}`, [f, w, side, k, Math.hypot(v0 - v, side * FRONT - u, y * 6)]); }
            if (!aisle) continue;
            if (k % LAMP === 1) lamps.push([...at, angle]);
          }
        }
        // No railing where a bridge begins.
        if (aisle) for (let k = ra; k < Math.min(rb, n); k++) for (const side of [-1, 1] as const) { const angle = heading(w) + (side * Math.PI) / 2, v0 = START + (k + 0.5) * BAY;
          for (const s of [-1, 1]) { const edge = k + (s > 0 ? 1 : 0); if (!(edge % CROSS === 0 && edge > 0 && START + edge * BAY < START + n * BAY - BAY)) (rails.length < (way ? 150 : 90) && Math.hypot(v0 - v, side * LEDGE - u, y * LEVEL) < 5.5 * (way ? this.lens.zoom : 1) ? rails : plain).push([...this.put(f, ...level3(w, v0 + (s * BAY) / 4, side * (LEDGE + 0.04))), angle]); } }
        if (aisle && n >= a && n <= b) ends.push([...this.put(f, ...level3(w, START + n * BAY + 0.525)), heading(w), this.sign(`${f}-${w}-end`)]);
      }
    }
    D.uNearY.value.x = -1; D.uNearY.value.y = 1;
    this.crowds.bay.set(cases); this.crowds.bayT.set(highest); this.crowds.lamp.set(lamps); this.crowds.rail.set(rails); this.crowds.rail0.set(plain); this.crowds.end.set(ends);
    // The nearest blocks of volumes, as many as there is room for. Those already made stay as they are, apart from where they are drawn.
    const list = [...want].sort((a, b) => a[1][4] - b[1][4]).slice(0, this.most), keep = new Set(list.map(([k]) => k));
    for (const [key, b] of this.blocks) if (!keep.has(key)) this.drop(b);
    for (const [key, [f, w, side, k]] of list) {
      let b = this.blocks.get(key);
      if (!b) { b = { key, at: this.free.pop()!, floor: f, wing: w, side, bay: k, loaded: false, sheet: -1, edges: new Float32Array(SHELVES * (PER + 1)), tall: new Float32Array(EACH), drawn: 0 }; this.blocks.set(key, b); this.fill(b); }
      else this.stand(b);
    }
    for (const at of this.free) { this.books.size.array.fill(0, at * EACH * 4, (at + 1) * EACH * 4); }
    this.books.size.needsUpdate = this.books.place.needsUpdate = this.books.tint.needsUpdate = this.books.look.needsUpdate = this.books.slot.needsUpdate = true;
  }
  private drop(b: Block) { this.blocks.delete(b.key); this.free.push(b.at); this.unletter(b); }
  private unletter(b: Block) { if (b.sheet >= 0) { this.sheets.push(b.sheet); b.sheet = -1; } b.drawn = 0; this.slots.forEach((s, k) => { if (s?.block === b) { this.slotOf.delete(`${b.key} ${s.k}`); this.slots[k] = null; } }); }

  /** Dress the volumes of a bay: by what is known of them, or, before their rows have been read, by their place alone. */
  private fill(b: Block) {
    const { rows } = this.plan[b.floor][b.wing], first = firstOf(rows, b.side, b.bay), A = b.floor * 12 + b.wing * 2 + (b.side < 0 ? 0 : 1), B = b.bay, { size, tint, look, slot } = this.books, chunk = this.chunk(b), sheet = chunk ? this.chunks.get(chunk.key) : null; b.loaded = !!sheet;
    for (let j = 0; j < SHELVES; j++) {
      const S = SHELVES - 1 - j, e = b.edges.subarray(j * (PER + 1), (j + 1) * (PER + 1)), some = Array.from({ length: PER }, (_, k) => sheet?.[chunk!.from + j * PER + k] ?? null);
      if (sheet) { let x = 0; for (let k = 0; k < PER; k++) { e[k] = x; x += some[k] ? thickness((some[k] as Row)[4] * 2.2) : 0.045; } e[PER] = x; const s = (PER * Math.min(1, x / 1.35)) / x; for (let k = 0; k <= PER; k++) e[k] *= s; }
      else for (let k = 0; k <= PER; k++) e[k] = k + (k && k < PER ? 0.42 * (lot(A, B, 8192 + S * 64 + k) - 0.5) : 0);
      for (let k = 0; k < PER; k++) {
        const at = (b.at * EACH + j * PER + k), row = first + j * PER + k; b.tall[j * PER + k] = 0;
        if (row >= rows) { size.setXYZW(at, 0, 0, 0, 0); continue; }
        const own = lot(A, B, S * 64 + k), r = some[k], part = (n: number) => (own * n) % 1; let run = lot(A, B, 20000 + S * 8 + ((k + Math.floor(lot(A, B, 900 + S) * 7)) >> 3)), hard = (run * 17) % 1 < 0.34 ? 1 : 0, paper = 0, base: number[], read = -1;
        const pick = own < 0.62 ? run : own;
        if (!r) base = (hard ? LEATHER : CLOTH)[Math.floor(pick * (hard ? LEATHER : CLOTH).length)];
        else if (r[0] === null) { base = [0.035, 0.036, 0.038]; hard = 0; }                    // restricted: grey, and nothing on it but that word
        else {
          // Bound by kind: cloth for ordinary pages, leather for stricter markup and for documents, boards with a paper label for the rest. The language and the site choose the colour.
          const mime = r[2] ?? "", tongue = (r[3] ?? "").slice(0, 3); run = (words(host(r[0])[0]) % 9973) / 9973; const lean = part(7); run = (run + (lean < 0.58 ? 0 : lean < 0.84 ? 0.37 : 0.71)) % 1; hard = /xhtml|pdf|epub|msword|opendoc/.test(mime) ? 1 : 0; paper = hard || /html/.test(mime) ? (hard ? 0 : (run * 41) % 1 < 0.1 ? 1 : 0) : 1;
          const set = hard ? LEATHER : CLOTH; base = /pdf/.test(mime) ? LEATHER[0] : set[Math.floor((((own < 0.86 ? run : own) + (words(tongue || "?") % 7) / 7) % 1) * set.length)]; read = UPWARDS.has(tongue) ? 1 : -1;
        }
        const shade = 0.72 + 0.6 * part(311), warm = (part(97) - 0.5) * 0.18, c = [base[0] * shade * (1 + warm), base[1] * shade, base[2] * shade * (1 - warm)], h = Math.min(PITCH - 0.034, (hard ? 0.238 : 0.222) + ((run * 31) % 1 - 0.5) * 0.05 + (part(57) - 0.5) * (part(13) < 0.7 ? 0.012 : 0.07));
        b.tall[j * PER + k] = h;
        size.setXYZW(at, ((e[k + 1] - e[k]) / PER) * WIDE - 0.0012, h, Math.min(0.25, h * (0.66 + 0.12 * own)), 0); tint.setXYZW(at, c[0], c[1], c[2], own); look.setXYZW(at, hard, Math.pow(part(29), 1.5) * 0.9 + 0.1, c[0] + c[1] + c[2] > 0.27 ? 0 : 1, paper); slot.setXYZ(at, -1, -1, read);
      }
    }
    if (sheet) { b.sheet = this.sheets.pop() ?? -1; b.drawn = 0; }
    this.stand(b);
  }
  /** Where a volume is drawn forward from its row, for whoever was brought to it. */
  private proud: { key: string; n: number; out: number } | null = null;
  mark(w: Where | null, out = 0.05) {
    const old = this.proud; this.proud = null;
    if (w) { const s = spot(this.plan[w.floor][w.aisle].rows, w.row); this.proud = { key: `${w.floor}-${w.aisle}-${s.side}-${s.bay}`, n: s.shelf * PER + s.slot, out }; if (old?.key === this.proud.key && old.n === this.proud.n && old.out === out) return; }
    for (const p of [old, this.proud]) { const b = p && this.blocks.get(p.key); if (b) { this.stand(b); this.books.place.needsUpdate = true; } }
  }
  /** The volume that somebody has taken with them. It leaves a gap. */
  private lent: { key: string; n: number } | null = null;
  lend(w: Where | null) {
    const old = this.lent; this.lent = null;
    if (w) { const s = spot(this.plan[w.floor][w.aisle].rows, w.row); this.lent = { key: `${w.floor}-${w.aisle}-${s.side}-${s.bay}`, n: s.shelf * PER + s.slot }; }
    for (const p of [old, this.lent]) { const b = p && this.blocks.get(p.key); if (b) { this.stand(b); this.books.place.needsUpdate = true; } }
  }
  private stand(b: Block) {
    const gone = this.lent?.key === b.key ? this.lent.n : -1, out = this.proud?.key === b.key ? this.proud.n : -1;
    const angle = heading(b.wing) + (b.side * Math.PI) / 2, cs = Math.cos(angle), sn = Math.sin(angle), [x, y, z] = this.put(b.floor, ...level3(b.wing, START + (b.bay + 0.5) * BAY, b.side * FRONT)), { place, size } = this.books;
    for (let j = 0; j < SHELVES; j++) for (let k = 0; k < PER; k++) {
      const n = j * PER + k, at = b.at * EACH + n, h = b.tall[n]; if (!h) { place.setXYZW(at, x, y, z, angle); continue; } if (n === gone) { place.setXYZW(at, x, y - 9999, z, angle); continue; }
      const e = j * (PER + 1) + k, across = ((b.edges[e] + b.edges[e + 1]) / 2 / PER - 0.5) * WIDE, own = (n * 0.618 + b.bay * 0.37) % 1, back = (n === out ? this.proud!.out : 0) - 0.026 - (own < 0.12 ? 0.012 + own * 0.2 : own * 0.008) - size.getZ(at) / 2;
      place.setXYZW(at, x - sn * across - cs * back, y + BASE + (SHELVES - 1 - j) * PITCH + h / 2, z + cs * across - sn * back, angle);
    }
  }

  // ---- What the volumes are ----

  private chunk(b: Block) { const { rows } = this.plan[b.floor][b.wing], first = firstOf(rows, b.side, b.bay), n = Math.floor(first / CHUNK); return { key: `${b.floor}-${b.wing}-${n}`, first: n * CHUNK, from: first - n * CHUNK, rows }; }
  /** Ask for the rows of the bays nearest the visitor, on their own floor and in the aisle they stand in, a few at a time. */
  private fetch(eye: Vector3, look: Vector3) {
    if (this.rushing || this.hasty || this.asking > 1 || performance.now() < this.failed) return; if (this.keen) return this.all();
    const wing = towards(eye.x, eye.z), [u, v] = within(wing, eye.x, eye.z), ahead = look.x * Math.cos(heading(wing)) + look.z * Math.sin(heading(wing)); if (v < START - 3.5 || Math.abs(u) > 5) return;
    let best: ReturnType<Below["chunk"]> | null = null, near = 9.5, one: Block | null = null; const way = this.along(wing), nearer = way ? this.lens.zoom : 1;
    for (const b of this.blocks.values()) { if (b.floor !== this.origin.floor || b.wing !== wing || b.loaded) continue; const dv = START + (b.bay + 0.5) * BAY - v, d = Math.hypot(dv - Math.sign(ahead) * Math.min(1.5, Math.abs(ahead) * 2), (b.side * FRONT - u) * 0.6) / nearer; if (way && dv * way < -2.5) continue; if (d < near) { const c = this.chunk(b); if (!this.chunks.has(c.key)) { best = c; near = d; one = b; } } }
    if (!best || !one) return;
    this.ask(best, one.floor, one.wing);
  }
  /** Have the rows of every bay read that is drawn volume by volume. Where many are, only on the floor itself: nobody can read the others. */
  private all() { for (const b of this.blocks.values()) { if (this.asking > 1) return; if (b.loaded || (this.spread > OWN && b.floor !== this.origin.floor)) continue; const c = this.chunk(b); if (!this.chunks.has(c.key)) this.ask(c, b.floor, b.wing); else if (this.chunks.get(c.key)) this.fill(b); } }
  /** Have the first bays of a floor read, all round the shaft, before a film gets there. */
  async foresee(floor: number) {
    for (let w = 0; w < SIDES; w++) for (const side of [-1, 1]) { const rows = this.plan[floor]?.[w]?.rows; if (!rows) continue; const n = Math.floor(firstOf(rows, side, 0) / CHUNK), key = `${floor}-${w}-${n}`; if (firstOf(rows, side, 0) >= rows || this.chunks.has(key)) continue; while (this.asking > 1) await new Promise((f) => setTimeout(f, 20)); this.ask({ key, first: n * CHUNK, rows }, floor, w); }
    while (this.asking) await new Promise((f) => setTimeout(f, 20));
  }
  /** Have the rows about a place read, for somebody who is on the way there. */
  expect(w: Where) { const { rows } = this.plan[w.floor][w.aisle], n = Math.floor(w.row / CHUNK), key = `${w.floor}-${w.aisle}-${n}`; if (!this.chunks.has(key)) this.ask({ key, first: n * CHUNK, rows }, w.floor, w.aisle); }
  /** What is known of one volume, once its bay has been read. */
  known(w: Where) { return this.chunks.get(`${w.floor}-${w.aisle}-${Math.floor(w.row / CHUNK)}`)?.[w.row % CHUNK] ?? null; }
  private ask({ key, first, rows }: { key: string; first: number; rows: number }, floor: number, aisle: number) {
    this.chunks.set(key, null); this.asking++;
    this.read(floor, aisle, first, Math.min(CHUNK, rows - first)).then((r) => {
      this.chunks.delete(key); this.chunks.set(key, r); for (const [old, value] of this.chunks) { if (this.chunks.size <= (this.keen ? 240 : Math.round(28 * this.lens.zoom))) break; if (value) this.chunks.delete(old); }
      let any = false; for (const b of this.blocks.values()) if (!b.loaded && this.chunk(b).key === key) { this.fill(b); any = true; }
      if (any) for (const a of [this.books.size, this.books.place, this.books.tint, this.books.look, this.books.slot]) a.needsUpdate = true;
    }, (e) => { this.chunks.delete(key); this.failed = performance.now() + 8000; console.warn("The rows of a bay could not be read.", e); this.trouble?.(e); }).finally(() => { this.asking--; });
  }
  trouble: ((e: unknown) => void) | null = null;

  /** The volume under a ray, if it is near enough to read. */
  touch(from: Vector3, dir: Vector3, far = 3.2): (Volume & { distance: number }) | null {
    const wing = towards(from.x, from.z), a = heading(wing), c = Math.cos(a), s = Math.sin(a), [u, v] = within(wing, from.x, from.z), du = -s * dir.x + c * dir.z, dv = c * dir.x + s * dir.z, side = du < 0 ? -1 : 1, t = (side * (FRONT + 0.03) - u) / du;
    if (!(t > 0 && t < far)) return null;
    const b = this.blocks.get(`${this.origin.floor}-${wing}-${side}-${Math.floor((v + dv * t - START) / BAY)}`); if (!b) return null;
    const across = (v + dv * t - START) / BAY - b.bay - 0.5, x = ((-side * across * BAY) / WIDE + 0.5) * PER, y = from.y + dir.y * t + this.origin.floor * LEVEL - BASE, S = Math.floor(y / PITCH), j = SHELVES - 1 - S; if (j < 0 || j >= SHELVES || x < 0 || x > PER) return null;
    const e = b.edges.subarray(j * (PER + 1), (j + 1) * (PER + 1)); let k = 0; while (k < PER - 1 && e[k + 1] <= x) k++;
    if (this.lent?.key === b.key && this.lent.n === j * PER + k) return null;
    const h = b.tall[j * PER + k]; if (!h || y - S * PITCH > h + 0.02 || x > e[PER]) return null;
    return { ...this.volume(b, j * PER + k), distance: t };
  }
  private volume(b: Block, n: number): Volume {
    const at = b.at * EACH + n, { place, size } = this.books, o = this.origin, { rows } = this.plan[b.floor][b.wing], c = this.chunk(b);
    return { floor: b.floor, aisle: b.wing, row: firstOf(rows, b.side, b.bay) + n, known: this.chunks.get(c.key)?.[c.from + n] ?? null, centre: new Vector3(place.getX(at) + o.x, place.getY(at) - o.floor * LEVEL, place.getZ(at) + o.z), h: size.getY(at), w: size.getX(at) };
  }

  // ---- Letters ----

  private ink(c: CanvasRenderingContext2D, w: number, h: number) { const rgba = new Uint32Array(c.getImageData(0, 0, w, h).data.buffer), a = new Uint8Array(w * h); for (let k = 0; k < a.length; k++) a[k] = rgba[k] >>> 24; return a; }
  /** Letter a spine: the site, then the rest of the address. Measured in tenths of a millimetre, so that letters keep their shape. */
  private letter(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, b: Block, n: number) {
    const at = b.at * EACH + n, { size, look } = this.books, L = size.getY(at) * (look.getX(at) ? 0.66 : 0.84) * 1e4, T = Math.max(60, size.getX(at) * 0.86 * 1e4), chunk = this.chunk(b), r = this.chunks.get(chunk.key)?.[chunk.from + n]; if (!r) return;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / L, h / T);
    if (r[0] === null) { c.textAlign = "center"; c.font = `400 ${Math.min(T * 0.3, 70)}px ${SERIF}`; c.fillText("R E S T R I C T E D", L / 2, T / 2); c.restore(); return; }
    const [site, path] = host(r[0]), room = L - 80, plain = decode(path === "/" ? "" : path), two = plain.length > 1 && T > 190; let s = Math.min(T * (two ? 0.36 : 0.44), 118); const draw = (text: string, size: number, cy: number, weight: number, least: number) => { c.font = `${weight} 100px ${SERIF}`; const long = c.measureText(text).width, fits = Math.max(this.keen ? least * 0.6 : least, Math.min(size, (room / long) * 100)); c.save(); c.translate(40, cy); c.scale(fits / 100, fits / 100); c.fillText(fit(c, text, (room / fits) * 100 + 1), 0, 0); c.restore(); return fits; };
    if (two) { draw(site, s, T * 0.32, 600, h > 40 ? 62 : 84); draw(plain, s * 0.86, T * 0.7, 400, h > 40 ? 52 : 80); } else draw(site + plain, s, T / 2, 600, h > 40 ? 54 : 84);
    c.restore();
  }
  /** Letter what has come into view, for a few milliseconds a frame. */
  private write(eye: Vector3, look: Vector3, ms: number) {
    const start = performance.now(), late = () => performance.now() - start > ms, gl = this.gl, g = gl.getContext() as WebGL2RenderingContext, { place, slot } = this.books; let any = false;
    if (this.hasty) { while (this.wanted.length && !late()) this.paint(...this.wanted.shift()!); return this.wanted.length > 0; }
    const o = this.origin, e = new Vector3(eye.x - o.x, eye.y + o.floor * LEVEL, eye.z - o.z), near = [...this.blocks.values()].filter((b) => b.loaded && b.floor === o.floor).map((b) => ({ b, d: Math.hypot(place.getX(b.at * EACH + 20) - e.x, place.getZ(b.at * EACH + 20) - e.z) })).sort((x, y) => x.d - y.d);
    // The sharp ones first: those within reach, nearest to where the visitor looks.
    const want: [number, Block, number][] = [], v = new Vector3();
    for (const { b, d } of near) { if (d > 4 * this.lens.zoom) break; for (let n = 0; n < EACH; n++) { if (!b.tall[n]) continue; const at = b.at * EACH + n; v.set(place.getX(at), place.getY(at), place.getZ(at)).sub(e); const l = v.length(), f = v.dot(look) / l; if (l < 3.2 * this.lens.zoom && f > this.lens.cone) want.push([l * (1.6 - f), b, n]); } }
    want.sort((x, y) => x[0] - y[0]); want.length = Math.min(want.length, SHARP - 16);
    const keep = new Set(want.map(([, b, n]) => `${b.key} ${n}`));
    for (const [, b, n] of want) {
      const key = `${b.key} ${n}`; if (this.slotOf.has(key)) continue; if (any && late()) break;
      let k = this.slots.indexOf(null); if (k < 0) { k = this.slots.findIndex((s) => !keep.has(`${s!.block.key} ${s!.k}`)); if (k < 0) break; const old = this.slots[k]!; this.slotOf.delete(`${old.block.key} ${old.k}`); slot.setY(old.block.at * EACH + old.k, -1); }
      this.fine.clearRect(0, 0, 1024, 96); this.letter(this.fine, 0, 0, 1024, 96, b, n); relayer(gl, D.uNear.value, k, this.ink(this.fine, 1024, 96), 1024, 96);
      this.slots[k] = { block: b, k: n }; this.slotOf.set(key, k); slot.setY(b.at * EACH + n, k); any = true;
    }
    // Those too far off give their sheets back.
    for (const { b } of near.slice(SHEETS)) if (b.sheet >= 0) { this.sheets.push(b.sheet); b.sheet = -1; b.drawn = 0; for (let n = 0; n < EACH; n++) slot.setX(b.at * EACH + n, -1); any = true; }
    // Then the small ones, ten at a time. Only the first few reduced sizes are ever needed.
    for (const { b } of near) { if (b.sheet < 0) b.sheet = this.sheets.pop() ?? -1; if (b.sheet < 0) continue;
      while (b.drawn < EACH / 10) { if (late()) break; const y = b.drawn; this.pen.clearRect(0, 0, 2048, 24); for (let x = 0; x < 10; x++) if (b.tall[y * 10 + x]) this.letter(this.pen, x * 204.8 + 2, 1, 200, 22, b, y * 10 + x);
        let ink = this.ink(this.pen, 2048, 24); gl.state.bindTexture(g.TEXTURE_2D_ARRAY, (gl.properties.get(D.uFar.value) as { __webglTexture: WebGLTexture }).__webglTexture); const set = (gl.state as unknown as { pixelStorei(name: number, value: number | boolean): void }).pixelStorei; set(g.UNPACK_FLIP_Y_WEBGL, false); set(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); set(g.UNPACK_ALIGNMENT, 1); g.texParameteri(g.TEXTURE_2D_ARRAY, g.TEXTURE_MAX_LEVEL, 3);
        for (let l = 0, w = 2048, h = 24; l < 4; l++) { g.texSubImage3D(g.TEXTURE_2D_ARRAY, l, 0, (y * 24) >> l, b.sheet, w, h, 1, g.RED, g.UNSIGNED_BYTE, ink); const W = w >> 1, H = h >> 1, half = new Uint8Array(W * H); for (let q = 0; q < H; q++) for (let p = 0; p < W; p++) { const at = q * 2 * w + p * 2; half[q * W + p] = (ink[at] + ink[at + 1] + ink[at + w] + ink[at + w + 1] + 2) >> 2; } ink = half; w = W; h = H; }
        for (let x = 0; x < 10; x++) { const n = y * 10 + x; slot.setX(b.at * EACH + n, b.sheet * EACH + n); } b.drawn++; any = true; }
      if (late()) break; }
    if (any) slot.needsUpdate = true;
    while (this.wanted.length && !late()) this.paint(...this.wanted.shift()!);
    return any || this.wanted.length > 0;
  }

  // ---- Signs ----

  /** The number of the sheet with a sign's words. A sheet is reused when its sign has not been wanted for longest. */
  private sign(key: string) {
    let n = this.signs.get(key);
    if (n !== undefined) { this.signs.delete(key); this.signs.set(key, n); return n; }
    if (this.signs.size < SIGNS) n = this.signs.size; else { const [old, at] = this.signs.entries().next().value!; this.signs.delete(old); n = at; }
    this.signs.set(key, n); const text = this.says(key), k = this.wanted.findIndex((w) => this.signs.get(w[0]) === n || !this.signs.has(w[0])); if (k >= 0) this.wanted.splice(k, 1); this.wanted.push([key, text]);
    return n;
  }
  private says(key: string): string[] {
    const [f, w, what] = key.split("-"), floor = Number(f), a = this.plan[floor][Number(w)];
    if (what === undefined) return [`Aisle ${floor + 1}-${Number(w) + 1}`, ...(a.rows ? [`from ${site(a.first)}`, `to ${site(a.last)}`] : ["Empty: this file of the index", `ends at aisle ${this.had[floor]}`]), reach(a.rows)];
    if (what === "band") return [`${floor + 1}   ·   ${site(this.plan[floor][0].first)}`];
    if (what === "motto") { const all = this.plan.reduce((n, x) => n + x.reduce((m, y) => m + y.rows, 0), 0); return [["The Closed Stacks"], ["Every address", "in its order"], [all.toLocaleString("en"), "volumes"], [this.plan.length.toLocaleString("en"), "floors"], ["Nothing here", "is invented"], ["The web as it stood", this.crawl]][Number(w)]; }
    if (what === "notice") return ["Restricted volumes keep their place", "The filter judges addresses, not contents,", "and it is not perfect"];
    if (what === "end") return [`Here ends aisle ${floor + 1}-${Number(w) + 1}`, "Ten kilometres from the shaft", "The next aisle begins at the shaft"];
    const first = Number(what); return [`${floor + 1}-${Number(w) + 1}`, `${(first + 1).toLocaleString("en")} to ${Math.min(a.rows, first + EACH).toLocaleString("en")}`];
  }
  private paint(key: string, text: string[]) {
    const n = this.signs.get(key), c = this.plates; if (n === undefined) return;
    c.clearRect(0, 0, 1024, 256); c.textAlign = "center"; const wide = key.split("-").length === 3 && !/[a-z]$/.test(key);
    const put = (t: string, size: number, y: number, weight = 600) => { c.font = `${weight} ${size}px ${SERIF}`; const w = c.measureText(t).width; c.save(); c.translate(512, y); c.scale(Math.min(1, 960 / w), 1); c.fillText(t, 0, 0); c.restore(); };
    if (key.endsWith("band")) put(text[0], 150, 134); else if (key.endsWith("motto")) { if (text[1]) { put(text[0], 104, 74); put(text[1], 104, 190); } else put(text[0], 118, 132); }
    else if (key.endsWith("notice")) { put(text[0], 74, 56); put(text[1], 60, 134, 400); put(text[2], 60, 202, 400); }
    else if (wide) put(`${text[0]}  ·  ${text[1]}`, 118, 134); else { put(text[0], 86, 58); put(text[1], 66, 140, 400); put(text[2], 66, 208, 400); }
    if (text[3]) { const [u0, u1, v0, v1] = made.STICKER; c.save(); c.translate(((u0 + u1) / 2) * 1024, ((v0 + v1) / 2) * 256 + 2); c.font = `700 50px "Segoe UI", Arial, sans-serif`; c.scale(Math.min(1.75, 236 / c.measureText(text[3]).width), 1); c.fillText(text[3], 0, 0); c.restore(); }
    relayer(this.gl, D.uWords.value, n, this.ink(c, 1024, 256), 1024, 256);
  }

  /** Once a frame. `eye` is in the building's own measure. */
  update(eye: Vector3, look: Vector3, ms = 2.5) { this.move(eye); if (this.last) this.fetch(eye, look); return this.write(eye, look, ms); }
  get busy() { return this.asking > 0; }
  get stats() { return { blocks: this.blocks.size, loaded: [...this.blocks.values()].filter((b) => b.loaded).length, chunks: this.chunks.size, signs: this.signs.size, sharp: this.slotOf.size }; }
  /** Where the lift's car hangs, how brightly it is lit, and which way its doors look. */
  car(y: number, light: number, turn: number, gate = 1) {
    const at = this.put(0, 0, 0, 0), h = at[1] + y, c = Math.cos(turn + Math.PI / 2), s = Math.sin(turn + Math.PI / 2); this.crowds.car.set([[at[0], h, at[2], turn, this.sign("0-0-notice")]]); D.uCar.value.set(at[0], h + 2.1, at[2], light);
    D.uGate.value = gate; this.crowds.gate.set([[at[0] + c * 1.31, h, at[2] + s * 1.31, turn], [at[0] - c * 1.31, h, at[2] - s * 1.31, turn]]);
  }
}
const level3 = (wing: number, v: number, u = 0): [number, number, number] => { const [x, z] = abroad(wing, u, v); return [x, 0, z]; };
const decode = (path: string) => { try { return decodeURIComponent(path); } catch { return path; } };
