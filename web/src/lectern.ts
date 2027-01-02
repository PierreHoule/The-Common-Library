// The lift that brings a volume up from below, and the open book on the lectern.

import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, Quaternion, Vector3, Vector4, type Mesh, type ShaderMaterial } from "three";
import { Part, frame } from "./build.ts";
import { LECTERN } from "./plan.ts";
import { slope } from "./room.ts";
import { mix, motion, place, put, smooth, surface, tex, tween } from "./stage.ts";
import { COVER, letter, type Binding } from "./tome.ts";

/** Something that can be shown on the pages of a book. Page 0 is the bookplate inside the cover; real pages start at 1. */
export interface Pages {
  count: number;
  /** Width over height of a page. */
  ratio: number;
  /** Colour of the paper. */
  paper: [number, number, number];
  paint(page: number, width: number, height: number): Promise<HTMLCanvasElement | OffscreenCanvas>;
  /** Where the links are, in fractions of the page from its top left corner. */
  links(page: number): Link[];
  close(): void;
}
export interface Link { x: number; y: number; w: number; h: number; url?: string; page?: number }

const SLOPE = slope(), ROOT = frame(LECTERN.angle, LECTERN.d), UNSLOPE = SLOPE.clone().invert(), UNROOT = ROOT.clone().invert();
const LEDGE = -0.209, BOARD = COVER, N = 26, DOWN = -2.35;
const shift = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** A strip of the given columns, one unit wide in texture, whose points are moved as the book moves. */
class Strip {
  geometry = new BufferGeometry(); private p: BufferAttribute; private n: BufferAttribute; private u: BufferAttribute; private d: BufferAttribute;
  constructor(columns: number, flip = false) {
    const v = (columns + 1) * 2, make = (k: number) => new BufferAttribute(new Float32Array(v * k), k);
    this.p = make(3); this.n = make(3); this.u = make(2); this.d = make(4);
    const index: number[] = [];
    for (let k = 0; k < columns; k++) { const o = k * 2, q = [o, o + 2, o + 3, o, o + 3, o + 1]; index.push(...(flip ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q)); }
    for (const [name, a] of [["position", this.p], ["normal", this.n], ["uv", this.u], ["data", this.d]] as const) this.geometry.setAttribute(name, a);
    this.geometry.setIndex(index);
  }
  /** Column k from (x, low, z) to (x, high, z). */
  set(k: number, a: number[], b: number[], n: number[], u: number, v0: number, v1: number, ao = 1, extra = 1) {
    this.p.setXYZ(k * 2, a[0], a[1], a[2]); this.p.setXYZ(k * 2 + 1, b[0], b[1], b[2]);
    for (const j of [0, 1]) { this.n.setXYZ(k * 2 + j, n[0], n[1], n[2]); this.u.setXY(k * 2 + j, u, j ? v1 : v0); this.d.setXYZW(k * 2 + j, ao, 0.4, extra, 0); }
  }
  done() { for (const a of [this.p, this.n, this.u, this.d]) a.needsUpdate = true; }
}

interface Sheet { mesh: Mesh; strip: Strip; material: ShaderMaterial; page: number }
interface Print { texture: CanvasTexture; shown: number; ready: boolean; again: number }

export class Lectern {
  /** Set while a volume is on the lectern or in the lift. */
  binding: Binding | null = null;
  pages: Pages | null = null;
  /** Left page of the open spread; always even. */
  left = 0;
  state: "empty" | "riding" | "closed" | "open" = "empty";
  height = 1700;                    // of a page, in dots
  onready: (page: number) => void = () => {};
  private pw = 0.17; private ph = 0.25; private T = 0.04; private theta = Math.PI; private x = 0; private ride = 0; private turning = -1; private lap = 1;
  private vw = 0.4; private vh = 0.25;          // what the reader's seat allows for, easing towards the size of the book
  private carAt = 0; private wait = 0; private waiting = false; private stale = true;
  private prints = new Map<number, Print>(); private round = 0;
  private car: Mesh[]; private wheel: Mesh; private hand: Mesh; private cable: Mesh; private weight: Mesh[]; private slip: Mesh;
  private back: Mesh; private front: Mesh; private spine: { mesh: Mesh; strip: Strip };
  private blocks: { mesh: Mesh; strips: Strip }[]; private sheets: Record<"left" | "right" | "over" | "under", Sheet>;
  private bound: ShaderMaterial; private plain: ShaderMaterial; private cover: CanvasTexture; private all: Mesh[];

  constructor() {
    const oak = surface("oak", [tex.oak]), brass = surface("brass", [tex.stone]), iron = surface("iron", [tex.stone]), leather = surface("leather", [tex.leather]), I = new Matrix4();
    const part = (fill: (p: Part) => void) => { const p = new Part(); fill(p); return p.geometry(); };
    const { w, deep, high } = LECTERN.lift, tilt = new Matrix4().makeRotationX(LECTERN.slope - Math.PI / 2), long = 0.44;
    // The car: a tilted tray hung in a yoke. Its own origin is the middle of the slope, at the lift's place.
    this.car = [
      put(part((p) => { p.box(0, 0, -0.016, w - 0.075, long - 0.03, 0.03, tilt, { seed: 0.3, bevel: 0.007 }); p.box(0, -0.216, 0.008, w - 0.075, 0.016, 0.03, tilt, { seed: 0.6, bevel: 0.005 }); p.box(0, -0.2, 0, w - 0.08, 0.05, deep - 0.09, I, { seed: 0.7 }); }), oak),
      put(part((p) => p.poly([[-0.18, -0.2, 0.0006], [0.18, -0.2, 0.0006], [0.18, 0.2, 0.0006], [-0.18, 0.2, 0.0006]], [0, 0, 1], tilt, { seed: 0.2 })), leather),
      put(part((p) => {
        for (const s of [-1, 1]) { p.box(s * (w / 2 - 0.028), 0.15, 0, 0.012, 0.76, 0.03, I, { grain: 1, bevel: 0.003 }); p.box(s * (w / 2 - 0.028), -0.2, 0, 0.014, 0.05, deep - 0.09, I, { bevel: 0.003 }); }
        p.box(0, 0.53, 0, w - 0.045, 0.02, 0.03, I, { bevel: 0.004 }); p.lathe([[0.0, 0.54], [0.014, 0.54], [0.014, 0.56], [0.006, 0.575], [0.006, 0.6]], 12, I);
      }), brass),
    ];
    this.wheel = put(part((p) => {
      const turn = new Matrix4().makeRotationX(Math.PI / 2), ring = (r: number, thick: number, z: number) => p.tube(Array.from({ length: 36 }, (_, k) => [Math.cos((k / 36) * Math.PI * 2) * r, Math.sin((k / 36) * Math.PI * 2) * r, z] as [number, number, number]), thick, 7, I, {}, true);
      ring(0.1, 0.007, -0.011); ring(0.1, 0.007, 0.011); ring(0.094, 0.006, 0);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; p.tube([[0, 0, 0], [Math.cos(a) * 0.05 - Math.sin(a) * 0.008, Math.sin(a) * 0.05 + Math.cos(a) * 0.008, 0], [Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0]], 0.006, 6, I); }
      p.lathe([[0, -0.03], [0.012, -0.03], [0.02, -0.018], [0.02, 0.018], [0.012, 0.03], [0, 0.03]], 14, turn);
    }), brass);
    this.hand = put(part((p) => { p.box(0.026, 0, 0, 0.062, 0.005, 0.002, I, { bevel: 0.0006 }); p.lathe([[0.007, -0.001], [0.007, 0.003], [0, 0.004]], 12, new Matrix4().makeRotationX(Math.PI / 2)); }), iron);
    this.cable = put(part((p) => { for (const s of [-0.006, 0.006]) p.tube([[s, 0, 0], [s, 1, 0]], 0.0018, 5, I); }), iron);
    this.weight = [put(part((p) => p.box(0, 0, 0, 0.1, 0.24, 0.024, I, { bevel: 0.004 })), iron), put(part((p) => p.tube([[0, 0, 0], [0, 1, 0]], 0.0018, 5, I)), iron)];
    const paper = surface("page", [tex.stone, tex.stone], { uTint: { value: new Vector3(0.78, 0.72, 0.58) }, uInk: { value: 0 } });
    this.slip = put(part((p) => p.poly([[-0.05, -0.08, 0.002], [0.05, -0.08, 0.002], [0.05, 0.06, 0.002], [-0.05, 0.06, 0.002]], [0, 0, 1], tilt.clone().multiply(new Matrix4().makeRotationZ(0.12)), { extra: [1, 0] })), paper);
    this.slip.visible = false;

    // The book. Boards are unit boxes, stretched to size.
    const canvas = Object.assign(document.createElement("canvas"), { width: 700, height: 1000 });
    this.cover = this.print(canvas);
    const look = { uTint: { value: new Vector3() }, uLook: { value: new Vector4() }, uTex3: { value: tex.cloth } };
    this.bound = surface("binding", [tex.leather, this.cover], look); this.plain = surface("edge", []);
    const board = () => put(new BufferGeometry(), this.bound);
    this.back = board(); this.front = board();
    const strip = new Strip(8, true);
    this.spine = { strip, mesh: put(strip.geometry, this.bound) };
    this.blocks = [0, 1].map(() => { const s = new Strip(N * 2 + 3); return { strips: s, mesh: put(s.geometry, this.plain) }; });
    this.plain.side = 2;
    const sheet = (flip: boolean): Sheet => { const s = new Strip(N, flip), material = surface("page", [tex.stone, null!], { uTint: { value: new Vector3(1, 1, 1) }, uInk: { value: 0 } }); return { strip: s, material, mesh: put(s.geometry, material), page: -1 }; };
    this.sheets = { left: sheet(false), right: sheet(false), over: sheet(false), under: sheet(false) };
    this.sheets.over.material.side = this.sheets.under.material.side = 0;
    this.all = [this.back, this.front, this.spine.mesh, ...this.blocks.map((b) => b.mesh), ...Object.values(this.sheets).map((s) => s.mesh)];
    this.settle(); this.shape();
  }

  private print(image: HTMLCanvasElement | OffscreenCanvas) {
    const t = new CanvasTexture(image as HTMLCanvasElement);
    Object.assign(t, { colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8 });
    return t;
  }

  // ---- The lift ----

  /** Put the car, wheel, cables and dial where they belong for a height. */
  private settle() {
    const { x, deep, high } = LECTERN.lift, y = LECTERN.height + this.carAt, top = high + 0.21;
    for (const m of this.car) place(m, ROOT.clone().multiply(shift(x, y, 0)));
    place(this.slip, ROOT.clone().multiply(shift(x, y, 0)));
    place(this.wheel, ROOT.clone().multiply(shift(x, top, 0)).multiply(new Matrix4().makeRotationZ(this.carAt / 0.1)));
    const run = top - (y + 0.6);
    place(this.cable, ROOT.clone().multiply(shift(x, y + 0.6, 0)).multiply(new Matrix4().makeScale(1, Math.max(0.01, run), 1)));
    const wy = 0.5 - (this.carAt / DOWN) * -1.15, wz = -deep / 2 + 0.032;
    place(this.weight[0], ROOT.clone().multiply(shift(x, wy, wz))); place(this.weight[1], ROOT.clone().multiply(shift(x, wy + 0.12, wz)).multiply(new Matrix4().makeScale(1, top - wy - 0.12, 1)));
    const deepness = Math.min(1, this.carAt / DOWN) * 0.55 + this.wait;
    place(this.hand, ROOT.clone().multiply(shift(x, high - 0.125, deep / 2 + 0.0275)).multiply(new Matrix4().makeRotationZ(Math.PI * (-0.15 + deepness * 1.3))));
  }
  private async travel(to: number, seconds: number) {
    const from = this.carAt;
    if (Math.abs(from - to) < 0.001) return;
    await tween(seconds * Math.max(0.3, Math.abs(from - to) / -DOWN), (k) => { this.carAt = mix(from, to, smooth(k)); if (this.state === "riding") { this.ride = this.carAt; this.stale = true; } this.settle(); });
  }
  /** Send the lift down with a slip, or with whatever is on it. */
  async sendDown(slip = false) { this.slip.visible = slip; await this.travel(DOWN, 0.8); this.waiting = true; }
  async callUp() { this.waiting = false; await this.travel(0, 1.05); this.slip.visible = false; }

  /** While the lift is below, its dial shows that something is happening. */
  update(dt: number) {
    const want = this.waiting ? 0.24 + 0.2 * Math.sin(performance.now() / 700) : 0;
    if (!motion.still && Math.abs(want - this.wait) > 1e-4) { this.wait += (want - this.wait) * (1 - Math.exp(-dt * 3)); this.settle(); }
    for (const s of Object.values(this.sheets)) {
      const p = this.prints.get(s.page), ink = s.material.uniforms.uInk;
      if (p?.ready) { p.shown = motion.still ? 1 : Math.min(1, p.shown + dt * 5); ink.value = p.shown; } else ink.value = 0;
    }
    const ease = motion.still ? 1 : 1 - Math.exp(-dt * 6);
    this.vw += ((this.pages ? this.pw * 2 : this.vw) - this.vw) * ease; this.vh += (this.ph - this.vh) * ease;
    if (this.stale) this.shape();
  }

  // ---- The volume ----

  /** Dress the book like its spine on the shelf and lay it, closed, in the lift below. */
  load(b: Binding) { this.slip.visible = false; this.x = LECTERN.lift.x - b.width / 2; this.ride = this.carAt = DOWN; this.state = "riding"; this.dress_(b); }
  /** The librarian has just laid it here, closed. */
  /** Nothing lies on it any more, from one moment to the next. */
  clear() { this.state = "empty"; this.binding = null; this.stale = true; }
  receive(b: Binding) { this.x = 0; this.ride = 0; this.state = "closed"; this.dress_(b); }
  /** Where a closed book lies, for whoever lays it. */
  rest(b: Binding) { return SLOPE.clone().multiply(shift(0, LEDGE + (b.height + 0.008) / 2, 0.0014)); }
  private dress_(b: Binding) {
    this.vw = 0.4; this.vh = b.height; this.binding = b; this.theta = Math.PI; this.left = 0; this.turning = -1;
    this.size(b.width, b.height); this.T = Math.max(0.008, b.thick - BOARD * 2);
    this.bound.uniforms.uTint.value.set(...(b.colour as [number, number, number])); this.bound.uniforms.uLook.value.set(b.hard, b.wear, b.foil, b.seed);
    const c = (this.cover.image as HTMLCanvasElement).getContext("2d")!, W = 700, H = 1000;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#000"; c.fillRect(0, 0, W, H); letter(c, b, W, H);
    this.cover.needsUpdate = true; this.settle(); this.stale = true;
  }
  /** Up from below, then across onto the lectern. */
  async deliver() {
    await this.callUp();
    const from = this.x;
    this.state = "closed"; this.ride = 0;
    await tween(0.5, (k) => { this.x = mix(from, 0, smooth(k)); this.stale = true; });
  }
  /** A different size of page: a PDF keeps the shape of its own. */
  private size(w: number, h: number) {
    this.pw = w; this.ph = h;
    const box = (x: number) => { const p = new Part(); p.box(x * (w / 2 + 0.002), 0, BOARD / 2, w + 0.004, h + 0.008, BOARD - 0.0002, new Matrix4(), { grain: 1, seed: 0.5, bevel: 0.0008, extra: [-1, 0] }); return p; };
    const front = box(-1), y = (h + 0.008) / 2 - 0.001, z = -0.0001, at = (px: number, py: number) => front.vertex([px, py, z], [0, 0, -1], [px, py], { seed: 0.5 }, [Math.min(1, -px / w), py / (h + 0.008) + 0.5]);
    const q = [at(-w - 0.003, -y), at(-0.0001, -y), at(-0.0001, y), at(-w - 0.003, y)];
    front.i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    for (const [mesh, p] of [[this.back, box(1)], [this.front, front]] as const) { mesh.geometry.dispose(); mesh.geometry = p.geometry(); }
    this.stale = true;
  }

  /** Open at a page. The bookplate shows only at the very beginning. */
  async open(pages: Pages, page = 1) {
    this.forget();
    this.pages = pages;
    const b = this.binding!;
    // As large as the lectern takes, in the shape of the pages.
    const h = Math.min(b.height, 0.29, 0.29 / pages.ratio), w = Math.min(0.29, h * pages.ratio);
    this.size(w, w / pages.ratio);
    for (const s of Object.values(this.sheets)) s.material.uniforms.uTint.value.set(...pages.paper);
    this.left = this.even(page); this.lay();
    this.state = "open";
    const from = this.theta;
    await tween(0.85, (k) => { this.theta = mix(from, 0, smooth(k)); this.stale = true; });
    this.nearby();
  }
  /** Change what the open book shows, for example text for page images. */
  async swap(pages: Pages, page: number) { await this.shut(0.4); await this.open(pages, page); }
  async shut(seconds = 0.7) {
    if (this.state !== "open") return;
    const from = this.theta;
    await tween(seconds, (k) => { this.theta = mix(from, Math.PI, smooth(k)); this.stale = true; });
    this.state = "closed"; this.pages?.close(); this.pages = null; this.forget();
  }
  /** Into the returns box. */
  /** Shut the volume and push it into the wall, or, `along`, leave it to whoever takes it up. */
  async putBack(along = false) {
    await this.shut();
    if (this.state !== "closed") return;
    if (along) { await tween(0.3, (k) => { this.ride = 0.16 * k * k; this.stale = true; }); this.ride = 0; this.state = "empty"; this.binding = null; this.stale = true; return; }
    const from = this.x;
    await tween(0.45, (k) => { this.x = mix(from, LECTERN.back.x - LECTERN.back.w / 2 + 0.035, k * k); this.stale = true; });
    this.state = "empty"; this.binding = null; this.stale = true;
  }

  // ---- Pages ----

  private even(page: number) { return Math.max(0, Math.min(this.pages!.count, page)) & ~1; }
  get last() { return this.pages ? this.even(this.pages.count) : 0; }
  private forget() { this.round++; for (const p of this.prints.values()) p.texture?.dispose(); this.prints.clear(); for (const s of Object.values(this.sheets)) s.page = -1; }
  /** Have a page painted, unless it is already. */
  private want(page: number) {
    const pages = this.pages;
    if (!pages || page < 0 || page > pages.count || this.prints.has(page)) return;
    const h = Math.round(this.height), w = Math.round(h * pages.ratio), print: Print = { texture: null!, shown: 0, ready: false, again: 0 }, round = this.round;
    this.prints.set(page, print);
    pages.paint(page, w, h).then((image) => {
      if (round !== this.round || this.prints.get(page) !== print || print.again) return;
      print.texture = this.print(image); print.ready = true; this.dress(); this.onready(page);
    }, (e) => { if (round === this.round) { console.error(e); this.prints.delete(page); } });
  }
  private dress() {
    for (const s of Object.values(this.sheets)) { const p = this.prints.get(s.page); s.material.uniforms.uTex2.value = p?.ready ? p.texture : tex.stone; }
  }
  private lay() {
    this.sheets.left.page = this.left; this.sheets.right.page = this.left + 1; this.sheets.over.page = this.sheets.under.page = -1;
    this.want(this.left); this.want(this.left + 1); this.dress(); this.stale = true;
  }
  /** Keep the pages either side of the open ones at hand, and let the rest go. */
  private nearby() {
    for (const [k, p] of this.prints) if (k < this.left - 2 || k > this.left + 3) { p.texture?.dispose(); this.prints.delete(k); }
    const round = this.round, at = this.left;
    [this.left + 2, this.left + 3, this.left - 1, this.left - 2].forEach((page, k) => setTimeout(() => { if (round === this.round && at === this.left) this.want(page); }, 30 + k * 40));
  }
/** Paint the open pages again, for a highlight or a ribbon, without their going blank. */
  refresh() {
    const pages = this.pages, round = this.round;
    if (!pages) return;
    const h = Math.round(this.height), w = Math.round(h * pages.ratio);
    for (const [n, p] of [...this.prints]) {
      if (n < this.left || n > this.left + 1) { p.texture?.dispose(); this.prints.delete(n); continue; }
      const turn = ++p.again;
      pages.paint(n, w, h).then((image) => {
        if (round !== this.round || this.prints.get(n) !== p || p.again !== turn) return;
        const old = p.texture;
        p.texture = this.print(image); p.ready = true; old?.dispose(); this.dress();
      }, console.error);
    }
    this.nearby();
  }
  /** Other pages in the open book, such as the same text at another size. */
  exchange(pages: Pages, page: number) { this.forget(); this.pages?.close(); this.pages = pages; this.left = this.even(page); this.lay(); this.nearby(); }
  /** Go to a page: the next or last leaf turns over; anything further is a quicker flick. */
  async go(page: number) {
    if (this.state !== "open" || this.turning >= 0) return false;
    const to = this.even(page), from = this.left;
    if (to === from) return false;
    const ahead = to > from, { over, under, left, right } = this.sheets;
    this.lap = ahead ? 1 : -1;
    // Turning leaf: its front is the old or new right page, its back the new or old left one.
    over.page = ahead ? from + 1 : to + 1; under.page = ahead ? to : from;
    if (ahead) right.page = to + 1; else left.page = to;
    for (const n of [to, to + 1]) this.want(n);
    this.dress();
    await tween(Math.abs(to - from) > 2 ? 0.4 : 0.55, (k) => { this.turning = ahead ? k : 1 - k; this.left = mix(from, to, k); this.stale = true; });
    this.turning = -1; this.left = to; this.lay(); this.nearby();
    return true;
  }

  // ---- Shape ----

  /** How far the paper rises above the board, at a distance from the spine. */
  private rise(x: number, t: number, other: number, open: number) {
    const gutter = Math.min(t, 0.3 * Math.min(t, other) + 0.12 * t), k = 0.011 + 0.22 * t, q = x / this.pw;
    return mix(t, gutter + (t - gutter) * (1 - Math.exp(-x / k)) + 0.0035 * Math.sin(Math.PI * Math.min(1, q * 1.05)) * (1 - q * 0.4), open);
  }
  private shape() {
    this.stale = false;
    const shown = this.binding !== null;
    for (const m of this.all) m.visible = shown;
    if (!shown) return;
    const { pw, ph, T, theta } = this, open = smooth(1 - theta / Math.PI), done = this.pages ? Math.min(1, this.left / Math.max(2, this.pages.count)) : 0;
    const t = [Math.max(0.0016, T * done), Math.max(0.0016, T * (1 - done))], hinge = (T + 2 * BOARD + 0.0016) * smooth(theta / Math.PI), half = ph / 2;
    const base = shift(0, 0, 0).multiply(ROOT).multiply(shift(0, this.ride, 0)).multiply(UNROOT).multiply(SLOPE).multiply(shift(this.x, LEDGE + (ph + 0.008) / 2, 0.0014));
    const lid = base.clone().multiply(shift(0, 0, hinge)).multiply(new Matrix4().makeRotationY(theta));
    place(this.back, base); place(this.front, lid);
    // Spine: round when closed, out of sight beneath when open.
    const bulge = 0.011 * smooth(theta / Math.PI);
    for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI, x = -0.0012 - bulge * Math.sin(a), z = hinge * (0.5 - 0.5 * Math.cos(a)); this.spine.strip.set(k, [x, -half - 0.004, z], [x, half + 0.004, z], [-Math.sin(a) - 0.01, 0, -Math.cos(a)], z, -half, half, 1, -1); }
    this.spine.strip.done(); place(this.spine.mesh, base);
    const xs = Array.from({ length: N + 1 }, (_, k) => pw * Math.pow(k / N, 1.7));
    const top: number[][] = [];
    for (const side of [0, 1]) {
      const s = side ? 1 : -1, zs = xs.map((x) => BOARD + this.rise(x, t[side], t[1 - side], open)), { strips, mesh } = this.blocks[side];
      top.push(zs);
      // Tail, fore-edge and head in one run round the block.
      let c = 0;
      for (let k = 0; k <= N; k++) strips.set(c++, [s * xs[k], -half, BOARD], [s * xs[k], -half, zs[k]], [0, -1, 0], xs[k], BOARD, zs[k], 0.85);
      strips.set(c++, [s * pw, -half, BOARD], [s * pw, -half, zs[N]], [s, 0, 0], -half, BOARD, zs[N], 0.9); strips.set(c++, [s * pw, half, BOARD], [s * pw, half, zs[N]], [s, 0, 0], half, BOARD, zs[N], 0.9);
      for (let k = N; k >= 0; k--) strips.set(c++, [s * xs[k], half, BOARD], [s * xs[k], half, zs[k]], [0, 1, 0], xs[k], BOARD, zs[k], 0.85);
      strips.done(); place(mesh, side ? base : lid);
      this.paper(side ? this.sheets.right : this.sheets.left, xs.map((x) => s * x), zs.map((z) => z + 0.0002), side === 0, open);
      place((side ? this.sheets.right : this.sheets.left).mesh, side ? base : lid);
    }
    // The leaf that is turning.
    const leaf = this.turning >= 0;
    this.sheets.over.mesh.visible = this.sheets.under.mesh.visible = leaf;
    if (!leaf) return;
    const a = Math.PI * smooth(this.turning), wide = Math.pow(Math.sin(a), 0.7), X: number[] = [], Z: number[] = [], lead = 1.05 * Math.sin(a) * this.lap;
    let x = 0, z = (top[0][0] + top[1][0]) / 2;
    for (let k = 0; k <= N; k++) {
      if (k) { const mid = (xs[k] + xs[k - 1]) / 2 / pw, g = a + lead * (mid * 1.5 - 0.62), d = xs[k] - xs[k - 1]; x += Math.cos(g) * d; z += Math.sin(g) * d; }
      const lie = this.turning < 0.5 ? [xs[k], top[1][k]] : [-xs[k], top[0][k]];
      X.push(mix(lie[0], x, wide)); Z.push(Math.max(mix(lie[1], z, wide), (X[k] > 0 ? BOARD + this.rise(Math.min(pw, X[k]), t[1], t[0], 1) : BOARD + this.rise(Math.min(pw, -X[k]), t[0], t[1], 1)) + 0.0007));
    }
    this.paper(this.sheets.over, X, Z, false, 1, 0.0002); this.paper(this.sheets.under, X, Z, true, 1, -0.0002);
    place(this.sheets.over.mesh, base); place(this.sheets.under.mesh, base);
  }
  /** Lay a sheet along a curve. `verso` pages have their inner edge on the right. */
  private paper(sheet: Sheet, X: number[], Z: number[], verso: boolean, open: number, off = 0) {
    const half = this.ph / 2, order = X.map((_, k) => (verso ? N - k : k));
    order.forEach((k, c) => {
      const p = Math.max(0, k - 1), q = Math.min(N, k + 1), dx = X[q] - X[p], dz = Z[q] - Z[p], l = Math.hypot(dx, dz) || 1, s = verso ? -1 : 1;
      // A turned leaf's back is seen from the other side.
      const n = [(-dz / l) * s, 0, (dx / l) * s], x = X[k] + n[0] * Math.abs(off), z = Z[k] + n[2] * Math.abs(off), u = Math.pow(k / N, 1.7), ao = 1 - 0.55 * open * Math.exp(-u * 17);
      sheet.strip.set(c, [x, -half, z], [x, half, z], n, verso ? 1 - u : u, 0, 1, 1, ao);
    });
    sheet.strip.done();
  }

  // ---- Seeing and touching ----

/** Where to look from so that the book, open or closed, fills the view. `aside` moves it over for a panel on the right. */
  seat(aspect: number, zoom = 1, pan = { x: 0, y: 0 }, aside = 0) {
    const fov = 40, tan = Math.tan((fov * Math.PI) / 360), room = mix(0.9, 0.6, aside), far = Math.max(this.vh / 2 / (tan * 0.81), this.vw / 2 / (tan * aspect * room)) / zoom + this.T * 0.9;
    const middle = new Vector3(pan.x + aside * far * tan * aspect * 0.3, LEDGE + this.vh / 2 + pan.y - far * tan * 0.075, this.T * 0.45), from = new Vector3(0, -0.13, 1).normalize().multiplyScalar(far).add(middle);
    const eye = from.clone().applyMatrix4(SLOPE), up = new Vector3(0, 1, 0).transformDirection(SLOPE), turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, middle.applyMatrix4(SLOPE), up));
    return { eye, turn, fov, far };
  }
  /** How far the view may be moved from the middle of the book. */
  get bounds() { return { x: this.pw, y: this.ph / 2 }; }
  /** What a ray meets: a page and the place on it, the closed book, or the desk as a whole. */
  touch(from: Vector3, dir: Vector3) {
    const o = from.clone().applyMatrix4(UNSLOPE), d = dir.clone().transformDirection(UNSLOPE);
    if (this.state === "open" && this.turning < 0) {
      for (const side of [0, 1]) {
        const s = side ? 1 : -1, t = Math.max(0.0016, this.T * (side ? 1 - this.left / Math.max(2, this.pages!.count) : this.left / Math.max(2, this.pages!.count))), z = BOARD + t + 0.0014, k = (z - o.z) / d.z, x = (o.x + d.x * k) * s, y = o.y + d.y * k - LEDGE - 0.004;
        if (k > 0 && x > 0 && x < this.pw && y > 0 && y < this.ph) return { page: this.left + side, u: side ? x / this.pw : 1 - x / this.pw, v: 1 - y / this.ph };
      }
    }
    const q = from.clone().applyMatrix4(UNROOT), e = dir.clone().transformDirection(UNROOT), box = (lo: number[], hi: number[]) => {
      let near = 0, out = 4.5;
      [q.x, q.y, q.z].forEach((p, k) => { const v = [e.x, e.y, e.z][k], a = (lo[k] - p) / v, b = (hi[k] - p) / v; near = Math.max(near, Math.min(a, b)); out = Math.min(out, Math.max(a, b)); });
      return near < out ? near : Infinity;
    };
    if (box([-0.36, 0.85, -0.26], [0.7, 1.32, 0.26]) < Infinity) return "desk" as const;
    if (box([LECTERN.left, 0, -0.25], [-0.36, 2.3, 0.25]) < Infinity) return "lift" as const;
    return null;
  }
/** Where a place on an open page is in the room: the other way round from `touch`. */
  point(page: number, u: number, v: number) {
    const side = page & 1, done = this.left / Math.max(2, this.pages!.count), t = Math.max(0.0016, this.T * (side ? 1 - done : done));
    return new Vector3(side ? u * this.pw : (u - 1) * this.pw, LEDGE + 0.004 + (1 - v) * this.ph, BOARD + t + 0.0014).applyMatrix4(SLOPE);
  }
  /** Pages that are painted and at hand. */
  get held() { return [...this.prints].filter(([, p]) => p.ready).map(([k]) => k); }
}
