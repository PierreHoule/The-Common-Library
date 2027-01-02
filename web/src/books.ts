// Shelving: turns the catalogue into rows of books, the same way every time.

import { BufferAttribute, DataArrayTexture, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, RedFormat, Vector3, type WebGLRenderer } from "three";
import { dice, frame } from "./build.ts";
import { CASE, GALLERY_ROWS, GROUND_ROWS, HALF, slots, STEP, type Slot } from "./plan.ts";

export interface Book {
  id: number; /** The letters of its shelfmark. */ room: string; /** The floor its collection stands on. */ level: number; topic: string; format: string; site: string; language: string; characters: number;
  title: string; edition: string | null; captured: string;
}
export interface Placed extends Omit<Book, "level"> {
  centre: Vector3; angle: number; lean: number; w: number; h: number; d: number; colour: number[]; seed: number;
  hard: number; wear: number; foil: number; paper: number; facet: number; level: 0 | 1;
  /** Off the shelf, on its way to the lectern or on it. */
  gone?: boolean;
}

export const words = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;

// Leather for scholarship and reference, cloth for the rest. Each language leans towards its own shades.
export const LEATHER = [[0.115, 0.034, 0.018], [0.075, 0.03, 0.016], [0.028, 0.052, 0.034], [0.022, 0.034, 0.062], [0.15, 0.07, 0.03], [0.045, 0.022, 0.018], [0.09, 0.016, 0.018]];
export const CLOTH = [[0.06, 0.085, 0.09], [0.13, 0.05, 0.035], [0.055, 0.07, 0.04], [0.16, 0.12, 0.065], [0.035, 0.04, 0.07], [0.1, 0.085, 0.07], [0.14, 0.085, 0.03], [0.08, 0.035, 0.055], [0.25, 0.21, 0.14]];
const BOUND = new Set(["Academic Writing", "Knowledge Article", "Nonfiction Writing", "Creative Writing", "Legal Notices"]);

export const thickness = (characters: number) => 0.02 + 0.0095 * Math.log2(1 + characters / 1500);

export function dress(b: Book) {
  const own = dice(b.id), site = dice(words(b.site)), hard = BOUND.has(b.format) ? 1 : 0, set = hard ? LEATHER : CLOTH;
  // Books from one site look like a series, with strays.
  const pick = own() < 0.62 ? site() : own(), k = Math.floor(((pick + words(b.language || "?") % 7 / 7 + words(b.format) % 5 / 9) % 1) * set.length);
  const shade = 0.72 + own() * 0.6, warm = (own() - 0.5) * 0.18, base = set[k];
  const colour = [base[0] * shade * (1 + warm), base[1] * shade, base[2] * shade * (1 - warm)];
  const light = colour[0] + colour[1] + colour[2] > 0.42;
  return { colour, hard, seed: own(), wear: Math.pow(own(), 1.5) * 0.9 + 0.1, foil: light ? 0 : 1, paper: !hard && own() < 0.16 ? 1 : 0,
    height: (hard ? 0.235 : 0.215) + (site() - 0.5) * 0.05 + (own() - 0.5) * (own() < 0.7 ? 0.012 : 0.07) };
}

export interface Shelving { books: Placed[]; left: number; cases: { facet: number; level: 0 | 1; topics: [string, number][]; formats: [string, number][] }[]; shelves: { slot: Slot; site: string }[] }

export function shelve(all: Book[]): Shelving {
  const books: Placed[] = [], shelves: Shelving["shelves"] = [], cases: Shelving["cases"] = [];
  let left = 0;
  for (const level of [0, 1] as const) {
    // As loosely as a real library if there is room; closer together rather than leave a book out.
    let best = arrange(all, level, 1);
    for (const loose of [0.5, 0.2, 0]) { if (!best.left) break; const next = arrange(all, level, loose); if (next.left < best.left) best = next; }
    books.push(...best.books); shelves.push(...best.shelves); cases.push(...best.cases); left += best.left;
  }
  return { books, shelves, cases, left };
}
function arrange(all: Book[], level: 0 | 1, loose: number): Shelving {
  const out: Placed[] = [], cases = new Map<string, Placed[]>(), shelves: Shelving["shelves"] = [];
  let left = 0;
  {
    const list = all.filter((b) => b.level === level), rows = slots().filter((s) => s.level === level);
    let used = 1e-6, spent = 1e-6;             // how much of the width used so far was really books
    let need = list.reduce((s, b) => s + thickness(b.characters) + 0.0012, 0), next = 0;
    rows.forEach((slot, index) => {
      const r = dice(slot.facet * 97 + slot.row * 7 + level * 5000 + 11), room = HALF * 2 - 0.01;
      const even = (need * Math.max(1.03, used / spent)) / ((rows.length - index) * room), aim = Math.min(1 - 0.015 * loose, even * (index > rows.length - 5 ? 1.15 : 1 + (r() - 0.5) * 0.24 * loose)) * room;
      const matrix = frame((slot.facet + 0.5) * STEP, CASE), angle = (slot.facet + 0.5) * STEP, row: Placed[] = [];
      let x = -HALF + 0.004 + r() * 0.006;
      const start = x, put = (b: Book, cx: number, cy: number, lean: number, w: number, h: number, look: ReturnType<typeof dress>, pushed: number) => {
        const d = Math.min(0.27, h * (0.66 + look.seed * 0.12)), front = -0.022 - pushed;
        const centre = new Vector3(cx, slot.y + cy, front - d / 2).applyMatrix4(matrix);
        row.push({ ...b, centre, angle, lean, w, h, d, colour: look.colour, seed: look.seed, hard: look.hard, wear: look.wear, foil: look.foil, paper: look.paper, facet: slot.facet, level });
        need -= w + 0.0012; next++;
      };
      const size = (b: Book) => { const look = dress(b); return { look, w: thickness(b.characters), h: Math.min(slot.clear - 0.012, look.height) }; };
      while (next < list.length && x - start < aim) {
        const b = list[next], { look, w, h } = size(b), rest = HALF - 0.004 - x;
        // A few lying flat at the end of a row.
        if (row.length > 6 && rest > 0.3 && r() < 0.035 * loose) {
          const pile: number[] = [];
          let tall = 0, wide = 0;
          for (let k = next; k < Math.min(list.length, next + 2 + Math.floor(r() * 4)); k++) {
            const s = size(list[k]);
            if (tall + s.w > slot.clear * 0.8) break;
            pile.push(k); tall += s.w; wide = Math.max(wide, s.h);
          }
          let y = 0;
          x += 0.012;
          for (const k of pile) { const s = size(list[k]); put(list[k], x + wide / 2 + (r() - 0.5) * 0.02, y + s.w / 2, Math.PI / 2, s.w, s.h, s.look, r() * 0.03); y += s.w; }
          x += wide + 0.014;
          continue;
        }
        const ending = x - start + w >= aim - 0.02 || r() < 0.018 * loose;       // a gap follows, so this one may lean
        if (ending && row.length > 3 && row[row.length - 1].lean === 0 && r() < 0.75 * loose) {
          const lean = 0.07 + r() * 0.15, s = Math.sin(lean), c = Math.cos(lean);
          if (w * c + h * s < rest) { put(b, x + (w * c + h * s) / 2, (w * s + h * c) / 2, lean, w, h, look, r() * 0.02); x += w * c + h * s + 0.01 + r() * 0.03; continue; }
        }
        if (w > rest) break;
        put(b, x + w / 2, h / 2, 0, w, h, look, r() < 0.12 ? 0.012 + r() * 0.03 : r() * 0.009);
        x += w + 0.0012 + (r() < 0.02 * loose ? 0.02 + r() * 0.03 : 0);          // the odd missing volume
      }
      used += x - start; spent += row.reduce((s, b) => s + b.w, 0);
      out.push(...row);
      const key = `${level}:${slot.facet}`;
      cases.set(key, [...(cases.get(key) ?? []), ...row]);
      if (row.length) shelves.push({ slot, site: tally(row, (b) => b.site)[0][0] });
    });
    left += list.length - next;
  }
  return { books: out, left, shelves, cases: [...cases].filter(([, b]) => b.length).map(([key, b]) => {
    const [level, facet] = key.split(":").map(Number);
    return { level: level as 0 | 1, facet, topics: tally(b, (x) => x.topic), formats: tally(b, (x) => x.format) };
  }) };
}
function tally<T>(list: T[], by: (t: T) => string) {
  const m = new Map<string, number>();
  for (const x of list) m.set(by(x), (m.get(by(x)) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}

/** One hardback, in parts that stretch (`base`) and parts that do not (`position`). */
export function bookGeometry(N = 8) {
  const p: number[] = [], b: number[] = [], n: number[] = [], part: number[] = [], index: number[] = [];
  const quad = (v: number[][], normals: number[][], kind: number) => {      // v: [bx,by,bz, ox,oy,oz]
    const o = p.length / 3;
    v.forEach((q, k) => { b.push(q[0], q[1], q[2]); p.push(q[3], q[4], q[5]); n.push(...normals[k % normals.length]); part.push(kind); });
    // Wind it to face its normal, judged on a typical book.
    const at = (k: number) => [v[k][0] * 0.04 + v[k][3], v[k][1] * 0.24 + v[k][4], v[k][2] * 0.17 + v[k][5]], [A, B, C] = [at(0), at(1), at(2)];
    const e = B.map((q, k) => q - A[k]), f = C.map((q, k) => q - A[k]), c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const good = c[0] * normals[0][0] + c[1] * normals[0][1] + c[2] * normals[0][2] > 0;
    index.push(...(good ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
  };
  const box = (lo: number[][], hi: number[][], kind: number, skip: string[] = []) => {
    // lo and hi: [[bx,ox],[by,oy],[bz,oz]]
    for (let axis = 0; axis < 3; axis++) for (const s of [0, 1]) {
      if (skip.includes("xyz"[axis] + s)) continue;
      const [u, v] = [0, 1, 2].filter((k) => k !== axis), normal = [0, 0, 0];
      normal[axis] = s ? 1 : -1;
      quad([[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => {
        const q = [0, 0, 0, 0, 0, 0];
        for (const [k, e] of [[axis, s], [u, i], [v, j]]) { const c = e ? hi[k] : lo[k]; q[k] = c[0]; q[k + 3] = c[1]; }
        return q;
      }), [normal], kind);
    }
  };
  const board = 0.003, joint = 0.006;
  box([[-0.5, 0], [-0.5, 0], [-0.5, 0]], [[-0.5, board], [0.5, 0], [0.5, -joint]], 0);
  box([[0.5, -board], [-0.5, 0], [-0.5, 0]], [[0.5, 0], [0.5, 0], [0.5, -joint]], 0);
  box([[-0.5, board], [-0.5, board], [-0.5, 0.004]], [[0.5, -board], [0.5, -board], [0.5, -joint]], 1, ["x0", "x1", "z1"]);
  const arc = Array.from({ length: N + 1 }, (_, k) => {
    const a = (k / N - 0.5) * Math.PI, nx = 0.006 * Math.sin(a), nz = 0.02 * Math.cos(a), l = Math.hypot(nx, nz);
    return { b: 0.5 * Math.sin(a), o: joint * (Math.cos(a) - 1), n: [nx / l, 0, nz / l] };
  });
  for (let k = 0; k < N; k++) {
    const [q, r] = [arc[k], arc[k + 1]];
    quad([[q.b, -0.5, 0.5, 0, 0, q.o], [r.b, -0.5, 0.5, 0, 0, r.o], [r.b, 0.5, 0.5, 0, 0, r.o], [q.b, 0.5, 0.5, 0, 0, q.o]], [q.n, r.n, r.n, q.n], 0);
    for (const s of [-1, 1]) quad([[q.b, s / 2, 0.5, 0, 0, q.o], [r.b, s / 2, 0.5, 0, 0, r.o], [r.b, s / 2, 0.5, 0, 0, -joint - 0.004], [q.b, s / 2, 0.5, 0, 0, -joint - 0.004]], [[0, s, 0]], 0);
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute("base", new BufferAttribute(new Float32Array(b), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(n), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.setAttribute("part", new BufferAttribute(new Float32Array(part), 1));
  g.setIndex(index);
  return g;
}

export const UPWARDS = new Set(["fra", "spa", "deu", "ita", "por", "cat", "ces", "pol", "ron", "hun"]);     // spines read from the foot
export const reads = (b: Placed) => (b.lean > 1 ? -1 : UPWARDS.has(b.language) ? 1 : -1);

/** `lettered`: how many of them, from the first, have a title on the sheet. */
export function instances(books: Placed[], lettered = books.length) {
  const g = bookGeometry(), make = (size: number, fill: (b: Placed, k: number) => number[]) => {
    const a = new Float32Array(books.length * size);
    books.forEach((b, k) => a.set(fill(b, k), k * size));
    return new InstancedBufferAttribute(a, size);
  };
  g.setAttribute("iPlace", make(4, (b) => [b.centre.x, b.centre.y, b.centre.z, b.angle]));
  g.setAttribute("iSize", make(4, (b) => [b.w, b.h, b.d, b.lean]));
  g.setAttribute("iTint", make(4, (b) => [...b.colour, b.seed]));
  g.setAttribute("iLook", make(4, (b) => [b.hard, b.wear, b.foil, b.paper]));
  g.setAttribute("iSlot", make(3, (b, k) => [k < lettered ? k : -1, -1, reads(b)]));
  g.instanceCount = books.length;
  return g;
}

// ---- Titles ----

export const SERIF = '"Palatino Linotype","Iowan Old Style",Palatino,"Yu Mincho","MS Mincho","SimSun","Malgun Gothic","Segoe UI",Georgia,serif';
export const context = (w: number, h: number) => {
  const c = Object.assign(typeof document === "undefined" ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true })!;
  c.textBaseline = "middle"; c.fillStyle = "#fff";
  return c;
};
export function fit(c: CanvasRenderingContext2D, text: string, width: number) {
  if (c.measureText(text).width <= width) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (c.measureText(text.slice(0, mid) + "…").width <= width) lo = mid; else hi = mid - 1; }
  return text.slice(0, lo).trimEnd() + "…";
}

/** Break words of known widths into lines no wider than `width`. */
function wrap(words: string[], widths: number[], space: number, width: number) {
  const lines: { text: string; long: number }[] = [];
  words.forEach((w, k) => {
    const last = lines[lines.length - 1];
    if (last && last.long + space + widths[k] <= width) { last.text += " " + w; last.long += space + widths[k]; } else lines.push({ text: w, long: widths[k] });
  });
  return lines;
}

/** Letter one spine into a w by h box. Works in tenths of a millimetre, so letters keep their shape on any spine. */
function letter(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, b: Spine) {
  const L = b.h * (b.hard ? 0.66 : 0.84) * 1e4, T = b.w * 0.86 * 1e4, fine = h > 40;
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.translate(x, y); c.scale(w / L, h / T);
  const pad = 40, title = b.title.replace(/\s+/g, " "), foot = fine ? Math.min(340, L * 0.2) : 0, room = L - pad * 2 - foot;
  // The largest letters that let the whole title fit, over as many lines as the spine is wide enough for.
  // Words are measured once, at 100 to the em, and drawn to scale: changing the font is slow.
  const least = fine ? 56 : 95, words = title.split(" ");
  c.font = `600 100px ${SERIF}`;
  const widths = words.map((w) => c.measureText(w).width), space = c.measureText(" ").width;
  let size = Math.min(T * (fine ? 0.52 : 0.4), 135), lines = wrap(words, widths, space, (room / size) * 99);
  while (fine && lines.length * size * 1.12 > T * 0.97 && size * 0.93 >= least) { size *= 0.93; lines = wrap(words, widths, space, (room / size) * 99); }
  const most = fine ? Math.max(1, Math.floor((T * 0.97) / (size * 1.12))) : 1;
  if (lines.length > most) lines = [...lines.slice(0, most - 1), { text: lines.slice(most - 1).map((l) => l.text).join(" "), long: Infinity }];
  c.save(); c.scale(size / 100, size / 100);
  lines.forEach((l, k) => { const wide = (room / size) * 100; c.fillText(l.long > wide ? fit(c, l.text, wide) : l.text, (pad / size) * 100, ((T / 2) / size) * 100 + (k - (lines.length - 1) / 2) * 110); });
  c.restore();
  if (foot) {
    const s = Math.min(T * 0.34, 46); c.font = `400 ${s}px ${SERIF}`; c.textAlign = "right";
    c.fillText(fit(c, b.site, foot - 30), L - pad, T / 2);
  }
  c.restore();
}

/** What its lettering needs to know of a book. */
export type Spine = Pick<Placed, "title" | "site" | "w" | "h" | "hard">;
export interface Lettered { data: Uint8Array; high: number; pages: number }
/** Letters every spine small, for reading from afar, in steps so that a room in use never has to wait for them all. */
export function* lettering(books: Spine[]): Generator<void, Lettered> {
  const size = 4096, per = 3400, pages = Math.max(1, Math.ceil(books.length / per)), high = pages > 1 ? size : 2 ** Math.ceil(Math.log2(Math.max(1, Math.ceil(books.length / 20)) * 24)), data = new Uint8Array(size * high * pages);
  for (let page = 0; page < pages; page++) {
    const c = context(size, high), some = books.slice(page * per, (page + 1) * per);
    for (const [k, b] of some.entries()) { letter(c, (k % 20) * 204 + 2, Math.floor(k / 20) * 24 + 1, 200, 22, b); if (k % 20 === 19) yield; }
    for (let y = 0; y < high; y += 128) { const rows = Math.min(128, high - y), rgba = c.getImageData(0, y, size, rows).data; for (let k = 0, o = (page * high + y) * size; k < size * rows; k++) data[o + k] = rgba[k * 4 + 3]; yield; }
  }
  return { data, high, pages };
}
export function inOne<T>(steps: Generator<void, T>) { for (;;) { const s = steps.next(); if (s.done) return s.value; } }

export class Titles {
  far: DataArrayTexture; near: DataArrayTexture;
  static W = 1024; static H = 96;
  private slotOf = new Map<number, number>(); private free: number[]; private count: number;
  private pen = context(Titles.W, Titles.H); books: Placed[]; private slots: InstancedBufferAttribute;

  private gl: WebGLRenderer;

  /** `near`: how many spines can have a sharp title at once. `sheet`: all of them small, or nothing if that comes later: see `fill`. */
  constructor(gl: WebGLRenderer, books: Placed[], slotsAttribute: InstancedBufferAttribute, anisotropy: number, near = 256, sheet: Lettered | null = inOne(lettering(books))) {
    this.gl = gl; this.books = books; this.slots = slotsAttribute; this.count = near; this.free = Array.from({ length: near }, (_, k) => k);
    this.far = sheet ? this.sheet(sheet) : this.texture(new Uint8Array(1), 1, 1, 1, 1);
    this.near = this.texture(new Uint8Array(Titles.W * Titles.H * near), Titles.W, Titles.H, near, anisotropy);
    gl.initTexture(this.near);
  }
  private sheet(s: Lettered) { return this.texture(s.data, 4096, s.high, s.pages, 4); }
  /** The small titles have been lettered. */
  fill(s: Lettered) { this.far.dispose(); this.far = this.sheet(s); return this.far; }
  dispose() { this.far.dispose(); this.near.dispose(); }
  private texture(data: Uint8Array, w: number, h: number, n: number, anisotropy: number) {
    const t = new DataArrayTexture(data as Uint8Array<ArrayBuffer>, w, h, n);
    Object.assign(t, { format: RedFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy, unpackAlignment: 1, needsUpdate: true });
    return t;
  }
  /** Give the nearest spines in view a sharp title, for about `ms` milliseconds a frame, so that walking stays smooth. */
  update(eye: Vector3, look: Vector3, ms = 2.5, zoom = 1, cone = 0.35) {
    const start = performance.now(), want: [number, number][] = [], v = new Vector3();
    this.books.forEach((b, k) => {
      const d = v.copy(b.centre).sub(eye).length();
      if (d < 4.4 * zoom && (d < 0.7 || v.dot(look) / d > cone)) want.push([d, k]);
    });
    want.sort((a, b) => a[0] - b[0]);
    want.length = Math.min(want.length, this.count);
    const keep = new Set(want.map((w) => w[1]));
    let drawn = 0;
    for (const [, k] of want) {
      if (this.slotOf.has(k)) continue;
      if (drawn && performance.now() - start > ms) break;
      if (!this.free.length) for (const [old, slot] of this.slotOf) if (!keep.has(old)) { this.slotOf.delete(old); this.slots.setY(old, -1); this.free.push(slot); if (this.free.length > 12) break; }
      const slot = this.free.pop();
      if (slot === undefined) break;
      const { W, H } = Titles, c = this.pen;
      c.clearRect(0, 0, W, H); letter(c, 0, 0, W, H, this.books[k]);
      const rgba = new Uint32Array(c.getImageData(0, 0, W, H).data.buffer), ink = new Uint8Array(W * H);
      for (let j = 0; j < ink.length; j++) ink[j] = rgba[j] >>> 24;
      relayer(this.gl, this.near, slot, ink, W, H);
      this.slotOf.set(k, slot); this.slots.setY(k, slot); drawn++;
    }
    if (drawn) this.slots.needsUpdate = true;
    return drawn;
  }
}
/** Replace one layer and its reduced sizes. Three.js would rebuild the reduced sizes of all of them, which takes far longer than a frame. */
export function relayer(gl: WebGLRenderer, of: DataArrayTexture, slot: number, ink: Uint8Array, W: number, H: number) {
    const g = gl.getContext() as WebGL2RenderingContext, texture = (gl.properties.get(of) as { __webglTexture: WebGLTexture }).__webglTexture;
    gl.state.bindTexture(g.TEXTURE_2D_ARRAY, texture);
    const set = (gl.state as unknown as { pixelStorei(name: number, value: number | boolean): void }).pixelStorei;      // Three.js remembers these, so they must go through it
    set(g.UNPACK_FLIP_Y_WEBGL, false); set(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); set(g.UNPACK_ALIGNMENT, 1);
    for (let level = 0, w = W, h = H; ; level++) {
      g.texSubImage3D(g.TEXTURE_2D_ARRAY, level, 0, 0, slot, w, h, 1, g.RED, g.UNSIGNED_BYTE, ink);
      if (w === 1 && h === 1) break;
      const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), half = new Uint8Array(W * H), right = w > 1 ? 1 : 0, below = h > 1 ? w : 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * 2 * below + x * 2 * right; half[y * W + x] = (ink[o] + ink[o + right] + ink[o + below] + ink[o + below + right] + 2) >> 2; }
      ink = half; w = W; h = H;
    }
}

/** The book under a ray, if any is nearer than `far`. */
export function pick(books: Placed[], from: Vector3, dir: Vector3, far: number) {
  let best: Placed | null = null;
  const o = new Vector3();
  for (const b of books) {
    if (b.gone) continue;
    o.copy(from).sub(b.centre);
    const along = -o.dot(dir);
    if (along < 0 || along > far + 0.3 || o.lengthSq() - along * along > 0.05) continue;
    const s = Math.sin(b.angle), c = Math.cos(b.angle), ls = Math.sin(b.lean), lc = Math.cos(b.lean);
    const local = (v: Vector3) => { const x = -s * v.x + c * v.z, z = -c * v.x - s * v.z; return [lc * x + ls * v.y, -ls * x + lc * v.y, z]; };
    const p = local(o), q = local(dir), half = [b.w / 2, b.h / 2, b.d / 2];
    let near = 0, out = far;
    for (let k = 0; k < 3; k++) {
      const t0 = (-half[k] - p[k]) / q[k], t1 = (half[k] - p[k]) / q[k];
      near = Math.max(near, Math.min(t0, t1)); out = Math.min(out, Math.max(t0, t1));
    }
    if (near < out) { best = b; far = near; }
  }
  return best && { book: best, distance: far };
}
/** Give a book somewhere to be, when it does not stand on the shelves of the Rotunda. Its spine looks along (x, z). */
export function setDown(b: Book, centre: Vector3, x: number, z: number, lean: number, clear: number): Placed {
  const look = dress(b), h = Math.min(clear, look.height);
  return { ...b, centre, angle: Math.atan2(-z, -x), lean, w: thickness(b.characters), h, d: Math.min(0.27, h * (0.66 + look.seed * 0.12)), colour: look.colour, seed: look.seed, hard: look.hard, wear: look.wear, foil: look.foil, paper: look.paper, facet: -1, level: 0 };
}
/** Moves single books on their shelves. */
export class Shelves {
  private place!: InstancedBufferAttribute; private index = new Map<number, number>(); private books: Placed[] = [];
  constructor(books: Placed[], g: InstancedBufferGeometry) { this.renew(books, g); }
  /** Other books, or the same in other places. */
  renew(books: Placed[], g: InstancedBufferGeometry) { this.books = books; this.index.clear(); this.place = g.getAttribute("iPlace") as InstancedBufferAttribute; books.forEach((b, k) => this.index.set(b.id, k)); }
  find(id: number | undefined) { const k = id === undefined ? undefined : this.index.get(id); return k === undefined ? null : this.books[k]; }
  /** Out from its place by some metres; less than nothing is back into the wall. */
  shift(b: Placed, out: number) {
    const k = this.index.get(b.id)!;
    this.place.setXYZW(k, b.centre.x - Math.cos(b.angle) * out, b.centre.y, b.centre.z - Math.sin(b.angle) * out, b.angle); this.place.addUpdateRange(k * 4, 4); this.place.needsUpdate = true;
  }
}

export const caseTop = (level: number) => { const r = level ? GALLERY_ROWS : GROUND_ROWS; return r.base + r.pitch.reduce((s, v) => s + v, 0); };
