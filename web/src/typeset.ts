// Sets a volume's text as the pages of a book. The browser lays the text out in columns, one for each page, out of
// sight; each column is then drawn on a page of its own. So lines break, hyphenate and run right to left as they should.

import type { Link, Pages } from "./lectern.ts";
import { day, element, fold, language, make, particulars, type Block, type Mark, type Volume } from "./volume.ts";

export const TALL = 1700;                               // dots in the height of a page; text is set at this size
const TOP = 158, FOOT = 190, INNER = 128, OUTER = 142, INK = "#1b1510", RED = "#74200f", FAINT = "#6f5f4b";
const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,"Yu Mincho","MS Mincho","SimSun","Malgun Gothic",Georgia,serif';
interface Piece { text: string; x: number; y: number; w: number; h: number }
type Pen = CanvasRenderingContext2D;

export function sheet(w: number, h: number): Pen {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d")!;
  c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
  return c;
}
/** A ribbon at the head of a page that has a bookmark or a note. */
export function ribbon(c: Pen, w: number, right: boolean, note: boolean) {
  const x = right ? w - 118 : 70;
  c.fillStyle = note ? "#1f3f5c" : "#8a1c14"; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 48, 0); c.lineTo(x + 48, 128); c.lineTo(x + 24, 104); c.lineTo(x, 128); c.fill();
}
/** The bookplate, pasted inside the cover. */
export function bookplate(v: Volume, w: number, h: number) {
  const c = sheet(w, h), k = h / TALL;
  c.fillStyle = "#b9a27c"; c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgb(95 62 32 / .22)"; c.lineWidth = 2 * k;                            // endpaper: overlapping scales
  for (let row = 0, y = 0; y < h + 60 * k; row++, y += 30 * k) for (let x = (row % 2) * 30 * k; x < w + 60 * k; x += 60 * k) { c.beginPath(); c.arc(x, y, 30 * k, 0, Math.PI); c.stroke(); c.beginPath(); c.arc(x, y, 18 * k, 0, Math.PI); c.stroke(); }
  c.save(); c.scale(k, k);
  const W = Math.min(860, w / k - 150), left = (w / k - W) / 2, { rows, warnings } = particulars(v), lines: [string, string, string][] = [];
  const cut = (text: string, font: string, wide: number, most: number) => {              // addresses have no spaces, so break anywhere
    c.font = font; const out: string[] = [];
    let line = "";
    for (const word of text.split(/(?<=[\s/?&=_-])/)) for (const bit of c.measureText(word).width > wide ? [...word] : [word]) { if (line && c.measureText(line + bit).width > wide) { out.push(line); line = ""; } line += bit; }
    if (line) out.push(line);
    return out.length > most ? [...out.slice(0, most - 1), out[most - 1].slice(0, -2) + "…"] : out;
  };
  for (const [name, value] of rows) if (name !== "Shelfmark") cut(value, `400 34px ${SERIF}`, W - 330, 5).forEach((l, n) => lines.push([n ? "" : name, l, INK]));
  const warn = warnings.flatMap((t) => cut(t, `italic 400 34px ${SERIF}`, W - 130, 6)), H = 460 + lines.length * 48 + (warn.length ? 50 + warn.length * 44 : 0), top = Math.max(60, (TALL - H) / 2 - 60);
  c.fillStyle = "rgb(0 0 0 / .18)"; c.fillRect(left + 5, top + 7, W, H); c.fillStyle = "#fffaf0"; c.fillRect(left, top, W, H);
  c.strokeStyle = INK; c.lineWidth = 5; c.strokeRect(left + 24, top + 24, W - 48, H - 48); c.lineWidth = 1.5; c.strokeRect(left + 35, top + 35, W - 70, H - 70);
  const middle = left + W / 2;
  c.lineWidth = 3.5; c.beginPath();                                                       // an open book
  for (const s of [-1, 1]) { c.moveTo(middle, top + 142); c.quadraticCurveTo(middle + s * 34, top + 112, middle + s * 74, top + 124); c.lineTo(middle + s * 74, top + 78); c.quadraticCurveTo(middle + s * 34, top + 66, middle, top + 96); c.lineTo(middle, top + 142); }
  c.stroke(); c.fillStyle = INK; c.textAlign = "center";
  c.font = `500 46px ${SERIF}`; c.letterSpacing = "9px"; c.fillText("THE COMMON LIBRARY", middle + 4, top + 222, W - 100); c.letterSpacing = "0px";
  c.font = `600 64px ${SERIF}`; c.fillStyle = RED; c.fillText(v.shelfmark ?? "Not on a shelf", middle, top + 318);
  c.fillStyle = INK; c.fillRect(middle - 60, top + 350, 120, 2);
  let y = top + 412;
  c.textAlign = "left";
  for (const [name, text, colour] of lines) { c.font = `italic 400 32px ${SERIF}`; c.fillStyle = FAINT; c.fillText(name, left + 66, y); c.font = `400 34px ${SERIF}`; c.fillStyle = colour; c.fillText(text, left + 262, y); y += 48; }
  y += 26; c.fillStyle = RED; c.font = `italic 400 34px ${SERIF}`;
  for (const l of warn) { c.fillText(l, left + 66, y); y += 44; }
  c.restore();
  return c.canvas;
}

/** Lets the room draw a picture whenever the work so far has taken a few milliseconds. */
function patience(most = 7) { let t = performance.now(); return async () => { if (performance.now() - t < most) return; await new Promise((go) => setTimeout(go, 0)); t = performance.now(); }; }
type Node_ = { node: globalThis.Text; at: number };
/** A run of blocks laid out by itself, starting on a new page. Long volumes are set a section at a time. */
interface Section { box: HTMLElement; nodes: Node_[]; from: number; to: number; page: number; count: number; block: number; rtl: boolean }
const LEAST = 6000, MOST = 14000;                       // characters in a section: a heading after the first, any block after the second

export class Text implements Pages {
  count = 1; ratio: number; paper: [number, number, number] = [0.87, 0.82, 0.72];
  marks: Mark[] = [];
  private wide: number; private step: number; private found = new Map<number, Link[]>(); private sections: Section[] = [];
  private whole = ""; private folded = ""; private hits: [number, number, number][] = []; private hit = -1; private closed = false; private body = -1;
  private fonts = new Map<Element, { font: string; rise: number; colour: string; rtl: boolean; cut: boolean }>();
  private v: Volume;

  private constructor(v: Volume, ratio: number) { this.v = v; this.ratio = ratio; this.wide = Math.round(TALL * ratio) - INNER - OUTER; this.step = this.wide + 80; }

  static async set(v: Volume, ratio: number, size: number) {
    const t = new Text(v, ratio), slip = (label: string, url: string) => { const s = make("span", { className: "slip", textContent: label }); s.dataset.url = url; return s; }, rest = patience(), long = (b: Block): number => b.kind === "list" ? 40 * b.items!.length + 60 : b.kind === "table" ? 90 * b.rows!.length : (b.runs ?? []).reduce((n, r) => n + r.text.length, 40);
    const head = make("header", {}, make("h1", { textContent: v.title }), make("p", { className: "from", textContent: `${v.site ?? new URL(v.url).hostname} · captured ${day(v.captured)}${v.edition ? ` · ${v.edition}` : ""}` }), make("div", { className: "rule" }));
    let now: HTMLElement[] = [head], size_ = 0, block = 0;
    const parts: string[] = [];
    let at = 0;
    if (!v.blocks.length) now.push(make("p", { className: "none", textContent: v.note || "No readable text could be extracted from this page." }));
    const lay = () => {
      const box = make("div", { className: "typeset setting", inert: true, dir: "auto" }), nodes: Node_[] = [], from = at;
      box.append(...now); box.lang = language(v);
      Object.assign(box.style, { width: `${t.wide}px`, height: `${TALL - TOP - FOOT}px`, columnWidth: `${t.wide}px`, columnGap: `${t.step - t.wide}px`, fontSize: `${size}px` });
      document.body.append(box);
      // The whole text in one string, with a break between blocks, to find words and to remember places.
      const all = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      let last: Element | null = null;
      for (let n = all.nextNode() as globalThis.Text | null; n; n = all.nextNode() as globalThis.Text | null) {
        const own = n.parentElement!.closest("p,h1,h2,h3,h4,h5,h6,blockquote,pre,td")!;
        if (own !== last && at) { parts.push("\n"); at++; }
        if (t.body < 0 && !head.contains(n)) t.body = at;
        last = own; nodes.push({ node: n, at }); parts.push(n.data); at += n.data.length;
      }
      const count = Math.max(1, Math.round((box.scrollWidth + t.step - t.wide) / t.step)), page = (t.sections[t.sections.length - 1]?.page ?? 1) + (t.sections[t.sections.length - 1]?.count ?? 0);
      t.sections.push({ box, nodes, from, to: at, page, count, block, rtl: box.matches(":dir(rtl)") });
      t.count = page + count - 1; block += now.length; now = []; size_ = 0;
    };
    for (const b of v.blocks) {
      if (size_ > MOST || (size_ > LEAST && b.kind === "heading")) { lay(); await rest(); if (t.closed) break; }
      now.push(element(b, slip)); size_ += long(b);
      await rest();
    }
    lay(); t.whole = parts.join("");
    return t;
  }
  close() { this.closed = true; for (const s of this.sections) s.box.remove(); }

  /** Which column of its section something is in. Text that runs right to left fills its columns from the right. */
  private column(s: Section, r: DOMRect) { const b = s.box.getBoundingClientRect(); return Math.floor((s.rtl ? b.right + 1 - r.right : r.left + 1 - b.left) / this.step); }
  private byPage(page: number) { return this.sections.findLast((s) => s.page <= page) ?? this.sections[0]; }
  private range(s: Section, from: number, to: number) {
    const holder = (at: number) => { let lo = 0, hi = s.nodes.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (s.nodes[mid].at <= at) lo = mid; else hi = mid - 1; } return s.nodes[lo]; };
    const r = document.createRange(), a = holder(from), b = holder(Math.max(from, to - 1)), put = (h: Node_, at: number) => Math.max(0, Math.min(h.node.length, at - h.at));
    r.setStart(a.node, put(a, from)); r.setEnd(b.node, put(b, to));
    return r;
  }
  /** The page a position falls on. */
  pageAt(at: number) {
    const s = this.sections.findLast((x) => x.from <= at) ?? this.sections[0];
    if (!s.nodes.length) return s.page;
    for (let k = Math.min(at, s.to - 1); k < Math.min(s.to, at + 400); k++) { const r = this.range(s, k, k + 1).getClientRects()[0]; if (r?.width) return Math.min(this.count, this.column(s, r) + s.page); }
    return s.page + s.count - 1;
  }
  /** The first position on a page, which stays the same whatever the size of the text. */
  placeOf(page: number) {
    if (page <= 1) return 0;
    const s = this.byPage(page);
    let lo = s.from, hi = s.to;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.pageAt(mid) < page) lo = mid + 1; else hi = mid; }
    return lo;
  }
  /** The first block on a page, and the page a block begins on: the flat view has the same blocks in the same order. */
  blockAt(page: number) {
    const s = this.byPage(page), k = [...s.box.children].findIndex((e) => { const r = [...e.getClientRects()]; return r.length > 0 && this.column(s, r[r.length - 1]) + s.page >= page; });
    return s.block + Math.max(0, k);
  }
  pageOf(block: number) { const s = this.sections.findLast((x) => x.block <= block) ?? this.sections[0], r = s.box.children[block - s.block]?.getClientRects()[0]; return r ? Math.min(this.count, Math.max(1, this.column(s, r) + s.page)) : s.page; }
  /** The words at a place, leaving out the title and the line below it. */
  quote(at: number) { const from = Math.max(at, this.body); return this.whole.slice(from, from + 160).replace(/\s+/g, " ").trim(); }

  async find(words: string) {
    const want = fold(words.trim()).replace(/\s+/g, " "), rest = patience(), hits: Text["hits"] = [];
    this.hit = -1;
    if (want.length < 2) { this.hits = []; return []; }
    this.folded ||= fold(this.whole).replace(/\s/g, " ");
    for (let k = this.folded.indexOf(want); k >= 0 && hits.length < 3000; k = this.folded.indexOf(want, k + want.length)) { hits.push([k, k + want.length, this.pageAt(k)]); await rest(); }
    this.hits = hits;
    return hits.map((h) => h[2]);
  }
  show(hit: number) { this.hit = hit; }

  links(page: number) { return this.found.get(page) ?? []; }

  private style(e: Element) {
    let f = this.fonts.get(e);
    if (!f) {
      const s = getComputedStyle(e), c = Text.gauge, font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      c.font = font;
      f = { font, rise: Math.round(c.measureText("x").fontBoundingBoxAscent), colour: e.closest(".slip,.none") ? RED : e.closest(".from,.pagemark,.bullet") ? FAINT : INK, rtl: s.direction === "rtl", cut: s.hyphens === "auto" };
      this.fonts.set(e, f);
    }
    return f;
  }
  private static gauge = document.createElement("canvas").getContext("2d")!;

  /** A word, in as many pieces as the lines it is spread over. */
  private pieces(node: globalThis.Text, from: number, to: number, cut: boolean, box: DOMRect, out: Piece[]) {
    const r = document.createRange(), rects = (a: number, b: number) => { r.setStart(node, a); r.setEnd(node, b); return [...r.getClientRects()].filter((q) => q.width > 0); };
    for (let a = from; a < to;) {
      let b = to, q = rects(a, to);
      if (q.length > 1) {
        let lo = a + 1, hi = to - 1;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (rects(a, mid).length > 1) hi = mid - 1; else lo = mid; }
        b = lo; q = rects(a, b);
      }
      if (q[0]) {
        const text = node.data.slice(a, b), broken = cut && b < to && /\p{L}{2}$/u.test(text) && /^\p{L}{2}/u.test(node.data.slice(b, to)) && !/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}\p{sc=Thai}]/u.test(text);
        out.push({ text: broken ? text + "‐" : text, x: q[0].left - box.left, y: q[0].top - box.top, w: q[0].width, h: q[0].height });
      }
      a = b;
    }
  }

  async paint(page: number, w: number, h: number) {
    if (page === 0) return bookplate(this.v, w, h);
    const s = this.byPage(page), c = sheet(w, h), box = s.box.getBoundingClientRect(), own = page - s.page, from = own * this.step * (s.rtl ? -1 : 1), right = page % 2 === 1, dx = (right ? INNER : OUTER) - from, links: Link[] = [], rest = patience(5);
    c.scale(h / TALL, h / TALL);
    const W = TALL * this.ratio, here = (r: { left: number; right: number }) => r.right - box.left > from && r.left - box.left < from + this.wide;
    // Highlights first, so that words lie on top of them.
    this.hits.forEach(([a, b, on], k) => {
      if (Math.abs(on - page) > 1) return;
      for (const r of this.range(s, Math.max(a, s.from), Math.min(b, s.to)).getClientRects()) if (here(r) && b > s.from && a < s.to) { c.fillStyle = k === this.hit ? "#f0b64a" : "#f3dfa8"; c.fillRect(r.left - box.left + dx - 2, r.top - box.top + TOP, r.width + 4, r.height); }
    });
    for (const e of s.box.children) {
      const all = [...e.getClientRects()], parts = all.filter(here);
      if (!parts.length) { if (all.length && this.column(s, all[0]) > own) break; continue; }
      if (e.tagName === "PRE") for (const r of parts) { c.fillStyle = "#efe7d6"; c.fillRect(r.left - box.left + dx - 14, r.top - box.top + TOP, r.width + 28, r.height); }
      for (const row of e.querySelectorAll("tr,.rule")) for (const r of row.getClientRects()) if (here(r)) { c.fillStyle = row.tagName === "TR" ? "rgb(60 44 28 / .35)" : INK; c.fillRect(r.left - box.left + dx, r.bottom - box.top + TOP - 2, r.width, 2); }
      const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), whole = document.createRange();
      for (let n = walk.nextNode() as globalThis.Text | null; n; n = walk.nextNode() as globalThis.Text | null) {
        whole.selectNodeContents(n);
        if (![...whole.getClientRects()].some(here)) continue;
        const owner = n.parentElement!, f = this.style(owner), out: Piece[] = [], url = owner.closest<HTMLElement>(".slip")?.dataset.url;
        const ink = () => {
          c.font = f.font; c.fillStyle = f.colour; c.direction = f.rtl ? "rtl" : "ltr"; c.textAlign = "left";
          for (const p of out.splice(0)) {
            if (p.x < from - 4 || p.x > from + this.wide + 4) continue;
            c.fillText(p.text, p.x + dx, p.y + TOP + f.rise);
            if (!url) continue;
            c.fillRect(p.x + dx, p.y + TOP + f.rise + 6, p.w, 1.6);
            const last = links[links.length - 1], q: Link = { x: (p.x + dx) / W, y: (p.y + TOP) / TALL, w: p.w / W, h: p.h / TALL, url };
            if (last?.url === url && Math.abs(last.y - q.y) < 0.004 && q.x > last.x) last.w = q.x + q.w - last.x; else links.push(q);
          }
        };
        for (const m of n.data.matchAll(/\S+/g)) { this.pieces(n, m.index, m.index + m[0].length, f.cut, box, out); if (out.length > 40) { ink(); await rest(); if (this.closed) return c.canvas; } }
        ink();
      }
    }
    this.found.set(page, links);
    c.textAlign = "center"; c.direction = "ltr"; c.fillStyle = FAINT; c.font = `400 32px ${SERIF}`;
    c.fillText(String(page), W / 2, TALL - 92);
    if (page > 1) {
      c.font = `italic 400 30px ${SERIF}`;
      let head = right ? this.v.site ?? "" : this.v.title.replace(/\s+/g, " ");
      if (c.measureText(head).width > this.wide) { while (head && c.measureText(head + "…").width > this.wide) head = head.slice(0, -2); head += "…"; }
      c.fillText(head, W / 2, 100);
    }
    const mine = this.marks.filter((m) => m.mode === "text" && this.pageAt(m.place) === page);
    if (mine.length) ribbon(c, W, right, mine.some((m) => m.note));
    return c.canvas;
  }
}
