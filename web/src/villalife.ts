// What the villa needs besides its walls: its paintings, which are made while one looks round elsewhere; the bronzes, carved
// beforehand; the scrolls, one for every page of the Selected Collection; the sky machine, set for today; still water; and two
// pictures of the rooms that lie on whatever is polished.

import {
  BufferAttribute, CircleGeometry, CubeCamera, CylinderGeometry, Data3DTexture, DataTexture, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, NearestFilter, PlaneGeometry, RedFormat, RepeatWrapping, SRGBColorSpace,
  SphereGeometry, Texture, Vector2, Vector3, WebGLCubeRenderTarget, type BufferGeometry, type IUniform, type Mesh, type Scene, type ShaderMaterial, type WebGLRenderer,
} from "three";
import { dice, Part } from "./build.ts";
import { BOUNCE } from "./light.ts";
import { openFragment, ROOMS } from "./outshade.ts";
import type { Job } from "./painter.ts";
import { move } from "./room.ts";
import { rotX, rotY, rotZ } from "./shell.ts";
import { CASTS, skin, unpack, type Figure } from "./sculpt.ts";
import { ROOM_VERTEX } from "./shaders.ts";
import { egyptian, egyptianDate, julian, phase, sign, WANDERERS, wanderers, type Wanderer } from "./skies.ts";
import type { Page } from "./specimens.ts";
import type { Ways } from "./papyri.ts";
import { motion, place, put, scene, smooth, surface, tex, U, WITHIN } from "./stage.ts";
import { THINKERS } from "./thinkers.ts";
import { painting } from "./threads.ts";
import { BASKET_AT, CASE_AT, DIAL_Z, EMBLEMS, FRIEZE, HUB, LABEL, lying, MACHINE_AT, OPEN_AT, shelf, wheel, WHEELS, type Panel, type Picture, type Statue } from "./villa.ts";
import { ashore, SEA_STONES, WALL_STONES, type Isle } from "./villapaint.ts";
import { about, arrange, girth } from "./papyri.ts";
import { spot, VILLA as V } from "./villaplan.ts";
import { ENAMEL, TAGS } from "./villashade.ts";

const PI = Math.PI, TAU = PI * 2, CELL = V.hole;
/** What lies in a direction: how far off, what it is, and the page that belongs to it, if there is one. */
export type Met = { far: number } & ({ kind: "scroll"; page: Page } | { kind: "emblem"; name: string; page: Page | null } | { kind: "isle"; site: string; pages: number } | { kind: "machine" | "charred" | "open"; page?: Page | null });

// ---- Scrolls ----

/** The scrolls with their labels. Each page has the same thickness and colour for ever, and its label the colour of its site. */
function rolls(tag: Map<string, number>, at: { m: Matrix4; page: Page; hangs: boolean; R: number }[]) {
  const papyrus = new Part(), wood = new Part(), enamel = new Part(), side = new CylinderGeometry(1, 1, 1, 14, 1, true).rotateX(PI / 2), end = new CircleGeometry(1, 14), rod = new CylinderGeometry(0.0048, 0.0048, 0.03, 7).rotateX(PI / 2), knob = new SphereGeometry(0.0085, 8, 6), label = new PlaneGeometry(0.017, 0.042);
  { const u = end.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 2 - 1, u.getY(k) * 2 - 1); const v = side.attributes.uv; for (let k = 0; k < v.count; k++) v.setXY(k, v.getX(k) * 0.19, v.getY(k) * 0.28); }
  for (const { m, page, hangs, R } of at) {
    const r = dice(page.id * 7 + 3), f = (extra: [number, number]) => ({ seed: r(), extra }), long = 0.28, body = m.clone().multiply(rotZ(r() * TAU)); papyrus.bring(side, body.clone().multiply(move(0, 0, -long / 2)).multiply(new Matrix4().makeScale(R, R * 0.985, long)), f([0, 0])); papyrus.bring(end, body.clone().multiply(new Matrix4().makeScale(R, R * 0.985, 1)), { seed: 0, extra: [1, 0] });
    if (r() < 0.62) { const ivory = r() < 0.4; wood.bring(rod, m.clone().multiply(move(0, 0, 0.012)), f([1, 0])); if (ivory) enamel.bring(knob, m.clone().multiply(move(0, 0, 0.028)), f([ENAMEL.ivory, 0])); else wood.bring(knob, m.clone().multiply(move(0, 0, 0.028)), f([0, 0])); }
    if (hangs) enamel.bring(label, m.clone().multiply(move((r() - 0.5) * R * 1.3, -R * 0.45 - 0.004 * r(), 0.0045)).multiply(rotZ((r() - 0.5) * 0.3)).multiply(rotX(-0.06)), f([ENAMEL.tag0 + Math.min(TAGS - 1, tag.get(page.site) ?? TAGS - 1), 1]));
  }
  for (const g of [side, end, rod, knob, label]) g.dispose(); return { papyrus, wood, enamel };
}

// ---- The bronzes ----

/** Where a figure is hollow, less light comes, and old green stays: from how its surface bends. */
function hollows({ p, n, i }: Figure) {
  const N = p.length / 3, sum = new Float32Array(N), many = new Float32Array(N), edge = (a: number, b: number) => { const x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], l = Math.hypot(x, y, z) || 1; sum[a] += (x * n[a * 3] + y * n[a * 3 + 1] + z * n[a * 3 + 2]) / l; many[a]++; }; for (let k = 0; k < i.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { edge(i[k + a], i[k + b]); edge(i[k + b], i[k + a]); }
  let v = sum.map((s, k) => s / (many[k] || 1)); for (let pass = 0; pass < 4; pass++) { const w = v.slice(), c = new Float32Array(N).fill(1); for (let k = 0; k < i.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { w[i[k + a]] += v[i[k + b]]; c[i[k + a]]++; } v = w.map((s, k) => s / c[k]); }
  const d = new Float32Array(N * 4); for (let k = 0; k < N; k++) { d[k * 4] = Math.min(1, Math.max(0.3, 1 - 6 * v[k])); d[k * 4 + 1] = 0.5; } return d;
}
/** `scan`: from a real cast, much finer than what is carved here. Veins keep away from such a face. */
function cast(f: Figure, scan: boolean) { const g = skin(f); g.setAttribute("data", new BufferAttribute(hollows(f), 4)); g.setAttribute("uv", new BufferAttribute(new Float32Array((f.p.length / 3) * 2).map((_, k) => (scan ? k & 1 : 0)), 2)); return g; }

// ---- All of it ----

const tone = (name: string) => { const [r, g, b] = BOUNCE[name] ?? [0.4, 0.3, 0.2]; return Object.assign(new DataTexture(new Float32Array([r, g, b, 1]), 1, 1, undefined, FloatType), { needsUpdate: true }); };
const STONES: Record<string, [number, number]> = { white: [128, 128], cubes: [128, 128], wave: [128, 128], sea: [SEA_STONES, SEA_STONES], pool: [440, 252], vines: WALL_STONES };

/** A cube of numbers drawn by lot, from which the veins of the marble and the stains of the bronze are made. Working them out for every point of the picture took too long. */
const grain = () => { const r = dice(64), t = new Data3DTexture(Uint8Array.from({ length: 64 ** 3 }, () => r() * 256), 64, 64, 64); return Object.assign(t, { format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, wrapR: RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); };

export class Villa {
  private cubes = [0, 1].map(() => new WebGLCubeRenderTarget(512, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }));
  /** What every surface in the villa has besides its own: the two pictures of the rooms, and the grain of stone and bronze. */
  readonly rooms: Record<string, IUniform> = { uRoomA: { value: null }, uRoomB: { value: null }, uRoomsOn: { value: 0 }, uGrain: { value: grain() } };
  private taps: number; private gl: WebGLRenderer; private pictures = new Map<string, { art: IUniform; mesh: Mesh }>(); private panels: Panel[]; private statues: Statue[]; private casters: { near: Scene; blank: ShaderMaterial };
  private heads: { near: Mesh; far: Mesh; at: Vector3 }[] = []; private extras: Mesh[] = []; private scrolls: Mesh[] = []; private wheels: { mesh: Mesh; m: Matrix4; rounds: number }[] = []; private hands: { who: Wanderer; meshes: Mesh[]; z: number }[] = []; private crank!: Mesh; /** What is not mirrored: the water itself. */ private wet: Mesh[] = [];
  private thread: Worker | null = null; private asked = new Map<number, (t: Texture | null) => void>(); private count = 0;
  private pages: Page[] = []; private lie = new Map<string, Page>(); private box: { page: Page; at: Vector3; up: Vector3 }[] = []; private isles: { isle: Isle; site: string }[] = []; private persons = new Map<string, Page | null>(); private laid: Page | null = null; private now = julian(Date.now()); private turned = -1; private since = 0;
  /** Once every wall is painted. */ ready: Promise<void>; private told: () => void = () => {};

  constructor(gl: WebGLRenderer, taps: number, pictures: Picture[], statues: Statue[], panels: Panel[], casters: { near: Scene; blank: ShaderMaterial }) {
    this.gl = gl; this.taps = taps; this.panels = panels; this.statues = statues; this.casters = casters; this.ready = new Promise((f) => (this.told = f));
    for (const p of pictures) { const art = { value: tone(p.tone) }; this.pictures.set(p.art, { art, mesh: put(p.part.geometry(), this.material(p.kind, { uArt: art, ...(STONES[p.art] && { uStones: { value: new Vector2(...STONES[p.art]) } }) }), scene, WITHIN) }); }
    this.machine();
  }
  private material(kind: string, more: Record<string, IUniform> = {}) { return surface(kind, [kind === "wood" ? tex.oak : kind === "wool" ? tex.cloth : tex.stone], { ...this.rooms, ...more }, ROOM_VERTEX, openFragment(kind, "villa", this.taps)); }
  /** Whoever puts the villa's own parts in place says which of them are water, so that they are not mirrored in themselves. */
  /** The painted walls and the floors. */
  get walls() { return [...this.pictures.values()].map((p) => p.mesh); }
  water(mesh: Mesh) { this.wet.push(mesh); }

  // Paintings.

  private paint(job: Job): Promise<Texture | null> {
    if (!this.thread) { this.thread = painting(); this.thread.onmessage = ({ data }: MessageEvent<{ n: number; picture?: ImageBitmap; error?: string }>) => { const done = this.asked.get(data.n); this.asked.delete(data.n); if (data.error) console.error("A picture in the villa could not be painted.", data.error); done?.(data.picture ? Object.assign(new Texture(data.picture), { flipY: false, colorSpace: SRGBColorSpace, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 16, needsUpdate: true }) : null); }; this.thread.onerror = (e) => { console.error("The painters of the villa have stopped.", e.message); for (const f of this.asked.values()) f(null); this.asked.clear(); }; }
    const n = ++this.count; return new Promise((done) => { this.asked.set(n, done); this.thread!.postMessage({ n, job }); });
  }
  private async hang(art: string, job: Job) {
    const p = this.pictures.get(art); if (!p) return; const t = await this.paint(job); if (!t) return; if (STONES[art]) t.magFilter = NearestFilter; if (["white", "cubes", "wave", "red", "meander"].includes(art)) t.wrapS = t.wrapT = RepeatWrapping;
    this.gl.initTexture(t); (t.image as ImageBitmap).close?.(); (p.art.value as Texture).dispose(); p.art.value = t;
  }
  /** Paint the walls and lay the floors. The rooms are mirrored afresh once that is done. */
  async decorate(after: () => void) {
    const walls = new Map<string, Job>(), sized = (what: string, k?: number) => this.panels.find((p) => p.what === what && (k === undefined || p.k === k)); for (const s of [0, 1]) walls.set(`window${s}`, { what: "wall", w: sized("window")!.w, kind: "window", seed: 5 + s });
    walls.set("bay", { what: "wall", w: sized("bay")!.w, kind: "none", seed: 9 }); walls.set("pier", { what: "wall", w: sized("pier")!.w, kind: "pier", seed: 11 });
    for (const p of this.panels) { const key = `${p.what}${p.k}`; if (p.what === "inner") walls.set(key, { what: "wall", w: p.w, kind: p.holes.length ? "door" : "cabinet", gap: p.holes[0]?.w, list: FRIEZE[key], seed: 20 + p.k, m: 460 }); if (p.what === "half") walls.set(key, { what: "wall", w: p.w, kind: "none", list: FRIEZE[key], seed: 30 + p.k, m: 460 }); }
    const high = V.wall.high - V.wall.foot, jobs: [string, Job][] = [["white", { what: "white" }], ["red", { what: "red" }], ["wave", { what: "wave" }], ["cubes", { what: "cubes" }], ["pool", { what: "pool" }], ["coffer", { what: "coffer" }], ["meander", { what: "meander" }], ...walls, ["garden", { what: "garden", w: 13.7, h: high }], ["vines", { what: "vines", w: 13.7, h: high }], ["names", { what: "names", names: V.herms.flatMap((h) => [h.name, ...(h.back ? [h.back] : [])]) }], ["cure", { what: "cure" }], ["label", { what: "label", names: LABEL }]];
    await Promise.all([...jobs.map(([art, job]) => this.hang(art, job)), this.dial()]); after(); this.told();
  }
  private dial() { const sky = wanderers(this.now); return this.hang("dial", { what: "dial", turn: (sky.sun / 180) * PI - ((egyptian(this.now) + 0.5) / 365) * TAU }); }

  // Pages.

  /** A roll for every page, an island for every site, and a page for each of the thinkers. */
  settle(all: Page[], ways: Ways = [], text: (id: number) => Promise<string> = async () => "") {
    const { sites, isles, rank, laid, taken } = arrange(all), at: Parameters<typeof rolls>[1] = [], shelves = V.cabinets.map((_, c) => shelf(c)); this.pages = all; this.lie.clear(); this.box = []; this.persons = new Map(THINKERS.map((n) => [n, about(n, all)])); this.isles = isles.map((isle, k) => ({ isle, site: sites[k][0] }));
    for (const { page, place: p } of laid) { const R = girth(page.characters), r = dice(page.id + 11), [x, y] = lying(p, R); this.lie.set(`${p.c}/${p.i}/${p.j}/${p.s}`, page); at.push({ m: shelves[p.c].clone().multiply(move(x, y, 0.352 + 0.022 * r())).multiply(rotY((r() - 0.5) * 0.05)), page, hangs: true, R }); }
    taken.forEach((page, k) => { const a = k * 2.4 + 0.3, d = k < 3 ? 0.045 : 0.103, R = Math.min(0.027, girth(page.characters)), m = BASKET_AT.clone().multiply(move(Math.cos(a) * d, 0.405 + 0.03 * Math.sin(k * 5), Math.sin(a) * d)).multiply(rotY(a)).multiply(rotX(-PI / 2 + 0.1)); at.push({ m, page, hangs: k % 2 === 0, R }); const o = new Vector3().applyMatrix4(m); this.box.push({ page, at: o, up: new Vector3(0, 0, 1).transformDirection(m) }); });
    const parts = rolls(rank, at); if (this.scrolls.length) Object.values(parts).forEach((p, k) => { this.scrolls[k].geometry.dispose(); this.scrolls[k].geometry = p.geometry(); }); else { this.scrolls = Object.entries(parts).map(([kind, p]) => put(p.geometry(), this.material(kind), scene, WITHIN)); this.extras.push(...this.scrolls); }
    void this.hang("sea", { what: "sea", isles, ways: ways.map(([a, b, n]) => [rank.get(a) ?? -1, rank.get(b) ?? -1, n] as [number, number, number]).filter(([a, b]) => a >= 0 && b >= 0 && a < isles.length && b < isles.length) });
    const open = this.persons.get("Epicurus") ?? all[0] ?? null; if (open && open.id !== this.laid?.id) { this.laid = open; void text(open.id).then((t) => this.hang("page", { what: "page", title: open.title, text: t })).catch(() => {}); }
    return this.lie.size + this.box.length;
  }
  /** How many scrolls there are, and where that of a page is: its end, and a place before it. */
  get held() { return this.lie.size + this.box.length; }
  lies(id: number) { for (const [k, p] of this.lie) if (p.id === id) { const [c, i, j, s] = k.split("/").map(Number), [x, y] = lying({ c, i, j, s }, girth(p.characters)), m = shelf(c); return { at: new Vector3(x, y, 0.37).applyMatrix4(m).toArray(), from: new Vector3(x, 0, 1.15).applyMatrix4(m).toArray(), title: p.title }; } return null; }
  emblem(name: string) { const e = EMBLEMS.find((q) => q.name === name); return e ? { at: new Vector3().applyMatrix4(e.m).toArray(), page: this.persons.get(name) ?? null } : null; }
  isle(site: string) { const i = this.isles.find((q) => q.site === site); if (!i) return null; const [x, z] = spot(0, V.sea.r); return [x + i.isle.x * V.sea.R, 0, z + i.isle.y * V.sea.R]; }
  /** What lies in this direction. */
  touch(from: Vector3, way: Vector3): Met | null {
    let best: Met | null = null; const p = new Vector3(), d = new Vector3(), un = new Matrix4(), into = (m: Matrix4) => { un.copy(m).invert(); p.copy(from).applyMatrix4(un); d.copy(way).transformDirection(un); }, take = (m: Met, most: number) => { if (m.far > 0 && m.far < Math.min(most, best?.far ?? 99)) best = m; };
    V.cabinets.forEach(([, , n], c) => { into(shelf(c)); if (d.z > -0.03 || p.z < 0.38) return; const t = (0.37 - p.z) / d.z, x = p.x + d.x * t, y = p.y + d.y * t, i = Math.floor((x + (n * CELL) / 2) / CELL), j = Math.floor((y - V.low) / CELL); if (i < 0 || j < 0 || i >= n || j >= V.tiers) return; let near = 9, page: Page | null = null; for (const s of [0, 1, 2]) { const q = this.lie.get(`${c}/${i}/${j}/${s}`); if (!q) continue; const [u, v] = lying({ c, i, j, s }, girth(q.characters)), e = Math.hypot(u - x, v - y); if (e < near) { near = e; page = q; } } if (page) take({ kind: "scroll", page, far: t }, 4.5); });
    for (const b of this.box) { const o = b.at.clone().sub(from), t = o.dot(way), e = o.addScaledVector(way, -t).length(); if (e < 0.05) take({ kind: "scroll", page: b.page, far: t - 0.02 }, 4.5); }
    for (const e of EMBLEMS) { into(e.m); if (d.z > -0.03 || p.z < 0) continue; const t = -p.z / d.z; if (Math.hypot(p.x + d.x * t, p.y + d.y * t) < e.R + 0.03) take({ kind: "emblem", name: e.name, page: this.persons.get(e.name) ?? null, far: t }, 12); }
    if (way.y < -0.05) { const t = -from.y / way.y, [cx, cz] = spot(0, V.sea.r), x = (from.x + way.x * t - cx) / V.sea.R, y = (from.z + way.z * t - cz) / V.sea.R; for (const { isle, site } of this.isles) if (Math.hypot((x - isle.x) / 1.25, y - isle.y - 0.02) < ashore(isle.pages) * 1.25) take({ kind: "isle", site, pages: isle.pages, far: t }, 9); }
    const cube = (m: Matrix4, lo: number[], hi: number[]) => { into(m); let a = 0, b = Infinity; [p.toArray(), d.toArray()].reduce((o, w) => { o.forEach((v, k) => { const s = (lo[k] - v) / w[k], e = (hi[k] - v) / w[k]; a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e)); }); return o; }); return a < b ? a : 99; };
    take({ kind: "machine", far: cube(MACHINE_AT, [-0.75, 0.3, -0.3], [0.8, 2.5, 0.34]) }, 6); take({ kind: "charred", far: cube(CASE_AT, [-0.65, 0.88, -0.36], [0.65, 1.47, 0.36]) }, 5); take({ kind: "open", page: this.laid, far: cube(OPEN_AT, [-0.27, -0.02, -0.17], [0.27, 0.06, 0.17]) }, 4);
    return best;
  }

  // The bronzes.

  private loading: Promise<void> | null = null;
  /** Fetch them, once, before the shadows are drawn. Without them the plinths stay empty. */
  load() { return (this.loading ??= (async () => {
    const [bronzes, casts] = await Promise.all(["bronzes", "casts"].map(async (n) => { const reply = await fetch(`/light/${n}.bin`).catch(() => null); return reply?.ok && (reply.headers.get("content-type") ?? "").includes("octet") ? reply.arrayBuffer() : null; }));
    const all = { ...(bronzes && unpack(bronzes)), ...(casts && unpack(casts, CASTS)) }, made = new Map<string, BufferGeometry>(), shape = (n: string) => { if (!made.has(n)) made.set(n, cast(all[n], CASTS.includes(n))); return made.get(n)!; }, bronze = this.material("bronze"), marble = this.material("marble"), burnt = this.material("burnt");
    for (const { figure, stone, m } of this.statues) if (all[figure]) {
      const one = (n: string) => { const mesh = put(shape(n), n === "charred" ? burnt : stone ? marble : bronze, scene, WITHIN); place(mesh, m); mesh.visible = this.shown; return mesh; }, near = one(figure), far = figure.replace("head", "far"); if (figure.startsWith("head")) this.heads.push({ near, far: one(far), at: new Vector3().applyMatrix4(m) }); else this.extras.push(near);
      if (figure !== "charred") place(put(shape(far), this.casters.blank, this.casters.near), m);
    }
  })()); }

  // The sky machine.

  private machine() {
    const gear = this.material("gear"), gold = this.material("gilt"), paint = this.material("enamel"), wood = this.material("wood");
    for (const [k, [R, teeth, x, y, z, rounds]] of WHEELS.entries()) { const p = new Part(); wheel(p, R, teeth); const s = p.d; for (let v = 1; v < s.length; v += 4) s[v] = (k * 0.37) % 1; const mesh = put(p.geometry(), gear, scene, WITHIN); this.wheels.push({ mesh, m: MACHINE_AT.clone().multiply(move(x, y, z)), rounds }); this.extras.push(mesh); }
    const LOOK: Record<Wanderer, [number, number]> = { moon: [0.29, 0.03], mercury: [0.34, 0.014], venus: [0.375, 0.017], sun: [0.45, 0.034], mars: [0.41, 0.016], jupiter: [0.43, 0.021], saturn: [0.455, 0.018] };
    WANDERERS.forEach((who, k) => { const [long, R] = LOOK[who], arm = new Part(), ball = new Part(), f = { seed: k * 0.13, extra: [who === "sun" ? 0 : ENAMEL[who], 0] as [number, number], bevel: 0.002 }; arm.box(0, long / 2 - 0.03, 0, who === "sun" ? 0.013 : 0.007, long + 0.06, 0.004, new Matrix4(), f); arm.bring(new CylinderGeometry(0.02, 0.02, 0.006, 20).rotateX(PI / 2), new Matrix4(), f); (who === "sun" ? arm : ball).bring(new SphereGeometry(R, 24, 16), move(0, long, 0.006), f); const meshes = [put(arm.geometry(), gold, scene, WITHIN), ...(who === "sun" ? [] : [put(ball.geometry(), paint, scene, WITHIN)])]; this.hands.push({ who, meshes, z: DIAL_Z + 0.012 + k * 0.007 }); this.extras.push(...meshes); });
    { const p = new Part(), f = { seed: 0.4, extra: [0, 0] as [number, number] }; p.bring(new CylinderGeometry(0.014, 0.014, 0.16, 12).rotateZ(PI / 2), move(-0.02, 0, 0), f); p.box(0.055, 0.075, 0, 0.018, 0.19, 0.026, new Matrix4(), f); p.bring(new CylinderGeometry(0.018, 0.022, 0.1, 14).rotateZ(PI / 2), move(0.11, 0.15, 0), f); this.crank = put(p.geometry(), wood, scene, WITHIN); this.extras.push(this.crank); }
    this.set(0);
  }
  /** Set the machine for today and so much of a year later. */
  private set(year: number) {
    if (year === this.turned) return; this.turned = year; const sky = wanderers(this.now + year * 365.2422); for (const { mesh, m, rounds } of this.wheels) place(mesh, m.clone().multiply(rotZ(rounds * year * TAU))); for (const { who, meshes, z } of this.hands) for (const mesh of meshes) place(mesh, MACHINE_AT.clone().multiply(move(0, HUB, z)).multiply(rotZ((-sky[who] / 180) * PI))); place(this.crank, MACHINE_AT.clone().multiply(move(0.72, HUB - 0.3, 0)).multiply(rotX(year * 12 * TAU)));
  }
  /** What the machine says of today, and a turn of its handle: a year goes by in a quarter of a minute, and comes back. */
  crankUp() {
    this.since = U.uTime.value as number; const sky = wanderers(this.now), list = (w: Wanderer[]) => w.map((n) => `${n[0].toUpperCase()}${n.slice(1)} in ${sign(sky[n])}`).join(", ");
    return `After the machine from Antikythera, set for today: the sun is in ${sign(sky.sun)}, the moon in ${sign(sky.moon)} and ${phase(sky)}, ${list(["mercury", "venus", "mars", "jupiter", "saturn"])}. By the Egyptian calendar on its rim it is ${egyptianDate(this.now)}.`;
  }

  // Where everything is now.

  private shown = true;
  show(on: boolean) { if (on === this.shown) return; this.shown = on; for (const m of this.extras) m.visible = on; if (!on) for (const h of this.heads) h.near.visible = h.far.visible = false; }
  update(x: number, y: number, z: number) {
    if (!this.shown) return; for (const h of this.heads) { const near = Math.hypot(h.at.x - x, h.at.y - y, h.at.z - z) * (U.uLens.value as number) < 7; h.near.visible = near; h.far.visible = !near; }
    if (this.since) { const t = (U.uTime.value as number) - this.since, k = motion.still ? 0 : t < 15 ? smooth(t / 15) : t < 17 ? 1 : 1 - smooth((t - 17) / 6); if (t > 23 || motion.still) this.since = 0; this.set(this.since ? k : 0); }
  }
  /** Take the two pictures of the rooms. While that is done nothing is polished. */
  mirror(gl: WebGLRenderer, layers: number[]) {
    const was = (U.uEye.value as Vector3).clone(), R = this.rooms; R.uRoomsOn.value = 0; R.uRoomA.value = R.uRoomB.value = null; for (const m of this.wet) m.visible = false;
    this.cubes.forEach((target, k) => { const eye = new CubeCamera(0.1, 400, target); eye.position.set(...ROOMS[k]); eye.traverse((o) => { o.layers.disableAll(); for (const l of layers) o.layers.enable(l); }); (U.uEye.value as Vector3).set(...ROOMS[k]); eye.update(gl, scene); });
    for (const m of this.wet) m.visible = true; (U.uEye.value as Vector3).copy(was); R.uRoomA.value = this.cubes[0].texture; R.uRoomB.value = this.cubes[1].texture; R.uRoomsOn.value = 1;
  }
}
