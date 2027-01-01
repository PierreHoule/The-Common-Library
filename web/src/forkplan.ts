// The maze of forking paths in the east park: round hedges, one within the other, in which no way is wrong. At each of four forks one
// goes left or right, the words on the ground go on accordingly, and so there are sixteen tales. Where everything stands, what is
// written, and which tale somebody has walked. Plain arithmetic, tested without a browser. It must not ask ring.ts, which needs it.

const PI = Math.PI, BODY = 0.24;
/** The middle; `gate`: the way from there to the gate; the hedges from the inside out, their thickness and height; how wide the gaps are. */
export const MAZE = { x: 54, z: 51, gate: Math.atan2(-17, -2.5), walls: [2.6, 4.6, 6.6, 8.6, 10.6], thick: 0.68, high: 2.02, gap: 1.36, table: 0.5 };
const M = MAZE, WALL = M.walls, HALF = M.gap / 2;
/** The lanes from the outside in, and the two sides on which one leaves each of them: left or right, then by the gate or opposite, and so on. */
export const LANES = [9.6, 7.6, 5.6, 3.6];
const sides = (lane: number): [number, number] => (lane % 2 ? [M.gate, M.gate + PI] : [M.gate + PI / 2, M.gate - PI / 2]);
/** Behind its two gaps the outermost lane is closed. */
const STOP = PI / 2 + (HALF + M.thick / 2) / LANES[0];
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), at = (a: number, r: number): [number, number] => [M.x + Math.cos(a) * r, M.z + Math.sin(a) * r];

/** The hedges: arcs from one angle to another at a distance from the middle, and the two short ones that close the outer lane. */
export const ARCS: { r: number; from: number; to: number }[] = WALL.flatMap((r, k) => {
  const g = HALF / r; if (k === 4) return [{ r, from: M.gate - STOP, to: M.gate - g }, { r, from: M.gate + g, to: M.gate + STOP }];
  const [a] = sides(3 - k); return [{ r, from: a + g, to: a + PI - g }, { r, from: a + PI + g, to: a + 2 * PI - g }];
});
export const STOPS = [M.gate - STOP, M.gate + STOP];
/** How far a place is from the leaves of the nearest hedge; less than nothing within them. */
export function hedge(x: number, z: number) {
  const dx = x - M.x, dz = z - M.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx); if (r > 14) return r - 11; let best = 99;
  for (const w of ARCS) { const mid = (w.from + w.to) / 2, half = (w.to - w.from) / 2 - M.thick / 2 / w.r, off = turn(a - mid), over = Math.abs(off) - half; if (over <= 0) best = Math.min(best, Math.abs(r - w.r)); else { const [ex, ez] = at(mid + Math.sign(off) * half, w.r); best = Math.min(best, Math.hypot(x - ex, z - ez)); } }
  for (const s of STOPS) { const c = Math.cos(s), n = Math.sin(s), along = Math.max(WALL[3], Math.min(WALL[4], dx * c + dz * n)); best = Math.min(best, Math.hypot(dx - c * along, dz - n * along)); }
  return best - M.thick / 2;
}
/** Whether one cannot stand there because of a hedge or the table in the middle. */
export const grownIn = (x: number, z: number) => { const r = Math.hypot(x - M.x, z - M.z); return r < 11.5 && (r < M.table + BODY || hedge(x, z) < BODY * 0.85); };

// ---- The tales ----

/** What is written in each lane. Every line has to follow from both that can come before it. */
const WORDS: string[][][] = [
  [["A stranger comes at dusk and leaves a book you have never read.", "A friend comes at dawn and asks for a book you never had."]],
  [["You open it, and the first page describes this garden.", "You hide it, and for years no one speaks of it."], ["You look for it and find this garden in its place.", "You write it yourself, and for years no one reads it."]],
  [["So you walk in, and someone walks beside you.", "So you wait at the gate until dark."], ["Then a child finds it and reads aloud.", "Then it is lost, and one line remains."]],
  [["You both reach the last page.", "Neither of you knows the end."], ["It is enough to begin again.", "Someone else will tell the rest."]],
];
/** A tale by the four ways one went, each 0 or 1. */
export const tale = (ways: number[]) => ({ n: ways.reduce((s, w) => s * 2 + w, 0), lines: WORDS.map((lane, k) => lane[k ? ways[k - 1] : 0][ways[k]]) });
export const TALES = 2 ** WORDS.length;
export interface Word { text: string; x: number; z: number; /** The way one walks there. */ fx: number; fz: number }
/** Every word, one after the other across the lane, so that it stands upright before whoever walks there. */
export const words = (): Word[] => WORDS.flatMap((lane, k) => lane.flatMap((pair, a) => pair.flatMap((line, b) => {
  const r = LANES[k], start = k ? sides(k - 1)[a] : M.gate, s = Math.sign(turn(sides(k)[b] - start)), list = line.split(" "), from = 1.0 / r, to = PI / 2 - 0.95 / r;
  return list.map((text, i): Word => { const g = start + s * (from + ((to - from) * i) / (list.length - 1)), [x, z] = at(g, r); return { text, x, z, fx: -Math.sin(g) * s, fz: Math.cos(g) * s }; });
})));

// ---- Who walks there ----

/** In which lane somebody is: 0 outside, 1 to 4, and 5 in the middle. */
export function lane(x: number, z: number) {
  const r = Math.hypot(x - M.x, z - M.z); if (r > WALL[4]) return 0; for (let k = 3; k >= 0; k--) if (r > WALL[k]) return k === 3 && Math.abs(turn(Math.atan2(z - M.z, x - M.x) - M.gate)) > STOP ? 0 : 4 - k; return 5;
}
/** Follows somebody through the gaps. `ways` are the forks taken so far; whoever turns back takes the last one back. */
export class Walk {
  ways: number[] = []; private was = 0; private sure = true;
  /** Where they are now. Says true when they have just come to the middle by a whole tale. */
  step(x: number, z: number) {
    const now = lane(x, z), was = this.was; if (now === was) return false; this.was = now;
    if (!now) { this.ways = []; this.sure = true; return false; } if (Math.abs(now - was) > 1) { this.ways = []; this.sure = false; return false; }
    if (now > was && was > 0) { const a = Math.atan2(z - M.z, x - M.x), [p, q] = sides(was - 1); this.ways = [...this.ways.slice(0, was - 1), Math.abs(turn(a - p)) < Math.abs(turn(a - q)) ? 0 : 1]; } else this.ways = this.ways.slice(0, Math.max(0, now - 1));
    return now === 5 && this.sure && this.ways.length === 4;
  }
}
/** Where the sign stands, to the right of whoever comes to the gate, and which way it looks. */
export const SIGN = (() => { const [x, z] = at(M.gate - 0.17, WALL[4] + 1.0); return { x, z, look: M.gate }; })();
/** Gravel: the lanes, the middle and the way out to the path. */
export const GRAVEL: { w: number; p: [number, number][] }[] = [{ w: 4.7, p: [at(0, 0)] }, ...LANES.map((r, k) => { const a = k ? -PI : M.gate - STOP, b = k ? PI : M.gate + STOP, n = Math.ceil(((b - a) * r) / 0.4); return { w: 1.5, p: Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n, r)) }; }), { w: 1.7, p: Array.from({ length: 24 }, (_, i) => at(M.gate, 9.6 + i * 0.34)) }, ...[0, 1, 2, 3].flatMap((k) => sides(3 - k).map((a) => ({ w: 1.2, p: [-0.5, 0, 0.5].map((d) => at(a, WALL[k] + d)) })))];
export const middle = at;
