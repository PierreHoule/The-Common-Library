// How far one can foretell: the sums behind the exhibits of the observatory. How far away things are on its floor, a ball that sets off
// without a cause, the next eclipses, and where tonight's planets stand for its telescope. Plain arithmetic, tested without a browser.

import { julian, moonAt, phase, wanderers, type Wanderer } from "./skies.ts";

const PI = Math.PI, RAD = PI / 180, sin = (d: number) => Math.sin(d * RAD), cos = (d: number) => Math.cos(d * RAD), turn = (d: number) => ((d % 360) + 360) % 360;

// ---- The floor: each step outwards is ten times farther than the one before ----

/** A light year in metres, and how far from the middle of the floor something lies that is so many metres away. The pier in the middle is the earth. */
export const YEAR = 9.4607e15, far = (metres: number) => 1.15 + 0.3469 * (Math.log10(metres) - 6.8), away = (r: number) => 10 ** ((r - 1.15) / 0.3469 + 6.8);
/** The rings: what lies there, how far away, how long its light has been on its way, and what one may say of it. */
export const RINGS: [name: string, metres: number, light: string, tells: string][] = [
  ["Moon", 3.844e8, "1 second", "The ring of the moon. Its light takes a little more than one second to reach us."],
  ["Sun", 1.496e11, "8 minutes", "The ring of the sun. If it went out now, we should know in eight minutes. The coloured dots outside it are the planets."],
  ["Neptune", 4.35e12, "4 hours", "The ring of Neptune, the farthest planet. Light needs four hours from there."],
  ["Nearest star", 4.02e16, "4 years", "The ring of the nearest star, Proxima Centauri. Between Neptune and this ring there is almost nothing."],
  ["Orion Nebula", 1344 * YEAR, "1,300 years", "The ring of the cloud in Orion, where stars are born. When its light set out, here it was about the year 700."],
  ["Centre of the Galaxy", 26700 * YEAR, "27,000 years", "The ring of the centre of our galaxy. A black hole as heavy as four million suns sits there."],
  ["Andromeda", 2.5e6 * YEAR, "2.5 million years", "The ring of the Andromeda Galaxy. It is the farthest thing one can see without a telescope."],
  ["Virgo Cluster", 54e6 * YEAR, "54 million years", "The ring of a great swarm of galaxies in Virgo. When its light set out, whales were learning to swim."],
  ["Quasar 3C 273", 2.44e9 * YEAR, "2.4 billion years", "The ring of a quasar: a black hole that swallows gas and outshines its whole galaxy. An amateur's telescope still shows it."],
];
/** The planets among the rings: how far from the sun, in its own distance from the earth, its colour and how large its dot is. */
export const PLANETS: [name: string, far: number, colour: [number, number, number], size: number][] = [["mercury", 0.39, [0.42, 0.34, 0.24], 0.018], ["venus", 0.72, [0.78, 0.64, 0.33], 0.026], ["mars", 1.52, [0.55, 0.12, 0.04], 0.022], ["jupiter", 5.2, [0.64, 0.42, 0.22], 0.05], ["saturn", 9.55, [0.7, 0.54, 0.25], 0.044], ["uranus", 19.2, [0.3, 0.6, 0.66], 0.034], ["neptune", 30.1, [0.1, 0.22, 0.66], 0.034]];

// ---- The dome of John Norton ----

/** Its depth below the top is `c` times the way along it to the power of three halves, as far as `end`. There a push from nothing takes `LASTS` seconds to the edge, and it is shown so many times slower. */
export const NORTON = { c: 0.7316, end: 0.6, slow: 8, ball: 0.032 };
const K = 1.5 * NORTON.c * 9.81;
/** How far along the dome the ball is so long after it set off. This solves Newton's law exactly, and so does staying at the top for ever. */
export const slid = (t: number) => (t <= 0 ? 0 : (K * K * t ** 4) / 144);
/** What pulls it along the dome there. At the top that is nothing. */
export const pull = (s: number) => K * Math.sqrt(Math.max(0, s));
export const LASTS = ((144 * NORTON.end) / (K * K)) ** 0.25;
/** The shape of the dome: for every centimetre along it, how far out and how far down, and how steep it is there. */
export const PROFILE: [out: number, down: number, slope: number][] = (() => { const p: [number, number, number][] = [[0, 0, 0]]; let x = 0; for (let k = 1; k <= NORTON.end * 100; k++) { const s = k / 100, a = Math.asin(1.5 * NORTON.c * Math.sqrt(s - 0.005)); x += 0.01 * Math.cos(a); p.push([x, NORTON.c * s ** 1.5, Math.asin(1.5 * NORTON.c * Math.sqrt(s))]); } return p; })();
/** The middle of the ball so far along: how far out, and how far below the top of the dome. Past the edge it rolls on over the table until the rim stops it. */
export function rolled(s: number): [out: number, down: number] {
  const R = NORTON.ball, n = PROFILE.length - 1; if (s <= NORTON.end) { const k = s * 100, i = Math.min(n - 1, Math.floor(k)), t = k - i, [a, b] = [PROFILE[i], PROFILE[i + 1]], g = a[2] + (b[2] - a[2]) * t; return [a[0] + (b[0] - a[0]) * t + Math.sin(g) * R, a[1] + (b[1] - a[1]) * t - Math.cos(g) * R]; }
  const [x, y] = rolled(NORTON.end), on = 1 - Math.exp(-(s - NORTON.end) * 5.5); return [x + (0.752 - x) * on, y + (0.296 - R - y) * Math.min(1, on * 1.6)];
}

// ---- Eclipses ----

export interface Eclipse { jd: number; kind: "total" | "ring-shaped" | "partial"; /** How far from the middle of the earth the shadow passes, in its radii. */ off: number }
/** Sun and moon together in the sky: how far the moon is ahead, from a half turn behind to a half turn before. */
const ahead = (jd: number) => turn(moonAt(jd).along - wanderers(jd).sun + 180) - 180;
/** The new moon nearest to a day. */
function newMoon(jd: number) { let t = jd; for (let k = 0; k < 8; k++) t -= ahead(t) / 12.19; return t; }
/** The eclipses of the sun from a day on, forwards or backwards. */
export function eclipses(from: number, many: number, way: 1 | -1 = 1): Eclipse[] {
  const out: Eclipse[] = []; let t = newMoon(from + way * 3); for (let k = 0; out.length < many && k < 400; k++, t = newMoon(t + way * 29.53)) {
    if ((t - from) * way < 0.5) continue; const m = moonAt(t), T = (t - 2451545) / 36525, sun = 1.00014 - 0.01671 * cos(357.5291 + 35999.0503 * T), off = Math.abs((m.up * RAD * m.far) / 6378) * 0.9957; if (off > 1.55) continue;
    // The moon covers the sun whole only if its shadow is long enough to reach the ground.
    const reach = (sun * 149597870 * 1737.4) / (695700 - 1737.4); out.push({ jd: t, off, kind: off > 0.997 ? "partial" : reach > m.far - 6378 * Math.sqrt(Math.max(0, 1 - off * off)) ? "total" : "ring-shaped" });
  }
  return out;
}
export const dated = (jd: number) => new Date((jd - 2440587.5) * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// ---- The telescope ----

export type Target = "sun" | "moon" | "jupiter" | "saturn" | "andromeda" | "orion";
export const TARGETS: { name: Target; called: string; night: boolean }[] = [{ name: "moon", called: "The moon", night: true }, { name: "jupiter", called: "Jupiter and its moons", night: true }, { name: "saturn", called: "Saturn", night: true }, { name: "andromeda", called: "The Andromeda Galaxy", night: true }, { name: "orion", called: "The cloud in Orion", night: true }, { name: "sun", called: "The sun, on a card", night: false }];
const FIXED: Partial<Record<Target, [right: number, up: number]>> = { andromeda: [10.685, 41.27], orion: [83.82, -5.39] };
/** Where something stands in the sky of the library, which lies at 45 degrees north: its direction, counted as the garden's angles are, and its height, both in radians. */
export function stands(target: Target, ms: number): { a: number; up: number } {
  const jd = julian(ms), tilt = 23.436; let p = FIXED[target]; if (!p) { const l = wanderers(jd)[target as Wanderer]; p = [Math.atan2(sin(l) * cos(tilt), cos(l)) / RAD, Math.asin(sin(l) * sin(tilt)) / RAD]; }
  const hour = 280.46061837 + 360.98564736629 * (jd - 2451545) - new Date(ms).getTimezoneOffset() / 4 - p[0], up = Math.asin(sin(45) * sin(p[1]) + cos(45) * cos(p[1]) * cos(hour)), west = cos(p[1]) * sin(hour), south = cos(hour) * cos(p[1]) * sin(45) - sin(p[1]) * cos(45);
  return { a: Math.atan2(south, -west), up };
}
const CLOCK: Record<number, string> = { 21: "at nine in the evening", 22: "at ten in the evening", 23: "at eleven in the evening", 0: "at midnight", 1: "at one in the morning", 2: "at two in the morning", 3: "at three in the morning", 4: "at four in the morning", 5: "at five in the morning" };
/** Where the telescope finds something in the night that is coming, and when: at the first full hour at which it stands neither too low for it nor too high. What only shows in another season is found there. */
export function tonight(target: Target, now: number): { a: number; up: number; ms: number; when: string } {
  const d = new Date(now), first = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 5 ? 1 : 0), 21);
  for (let days = 0; days < 400; days += days ? 15 : 5) for (let h = 0; h < 9; h++) { const t = new Date(first); t.setDate(t.getDate() + days); t.setHours(21 + h); const s = stands(target, t.getTime()); if (s.up > 21 * RAD && s.up < 64 * RAD) return { ...s, ms: t.getTime(), when: `${days ? `in ${t.toLocaleDateString("en-GB", { month: "long" })}, ` : ""}${CLOCK[t.getHours()]}` }; }
  return { a: PI / 2, up: 45 * RAD, ms: now, when: "another year" };
}
/** How far to the side of Jupiter its four large moons stand, in its radii, after Meeus: to the west is more than nothing. Io first, then Europa, Ganymede and Callisto. And whether each is before the planet. */
export function jovians(jd: number): { x: number; before: boolean }[] {
  const d = jd - 2451545, V = 172.74 + 0.00111588 * d, M = 357.529 + 0.9856003 * d, N = 20.02 + 0.0830853 * d + 0.329 * sin(V), J = 66.115 + 0.9025179 * d - 0.329 * sin(V), A = 1.915 * sin(M) + 0.02 * sin(2 * M), B = 5.555 * sin(N) + 0.168 * sin(2 * N), k = J + A - B;
  const R = 1.00014 - 0.01671 * cos(M) - 0.00014 * cos(2 * M), r = 5.20872 - 0.25208 * cos(N) - 0.00611 * cos(2 * N), far_ = Math.sqrt(r * r + R * R - 2 * r * R * cos(k)), psi = Math.asin((R / far_) * sin(k)) / RAD, t = d - far_ / 173;
  // They pull at each other, and the two outer ones do not go round in quite a circle.
  const u = [163.8069 + 203.4058646 * t, 358.414 + 101.2916335 * t, 5.7176 + 50.234518 * t, 224.8092 + 21.48798 * t].map((v) => v + psi - B), G = 331.18 + 50.310482 * t, H = 87.45 + 21.569231 * t, p = 2 * (u[0] - u[1]), q = 2 * (u[1] - u[2]);
  const w = [u[0] + 0.473 * sin(p), u[1] + 1.065 * sin(q), u[2] + 0.165 * sin(G), u[3] + 0.843 * sin(H)], a = [5.9057 - 0.0244 * cos(p), 9.3966 - 0.0882 * cos(q), 14.9883 - 0.0216 * cos(G), 26.3627 - 0.1939 * cos(H)];
  return w.map((v, i) => ({ x: a[i] * sin(v), before: cos(v) > 0 }));
}
/** What one is told at the eyepiece. */
export function seenThere(target: Target, ms: number): string {
  if (target === "moon") { const p = phase(wanderers(julian(ms))); return `The moon. Along the line between day and night the mountains throw long shadows. In the almanac it is ${p} tonight.`; }
  if (target === "jupiter") { const m = jovians(julian(ms)), names = ["Io", "Europa", "Ganymede", "Callisto"], order = m.map((v, k) => ({ ...v, n: names[k] })).filter((v) => Math.abs(v.x) > 1).sort((a, b) => b.x - a.x).map((v) => v.n), list = order.length > 1 ? `${order.slice(0, -1).join(", ")} and ${order.at(-1)}` : order.join(""); return `Jupiter, with ${list} where they really stand then, from right to left. Galileo saw them in January 1610 and understood that not everything goes round the earth.`; }
  return { saturn: "Saturn. Its rings are of ice. They would reach two thirds of the way from the earth to the moon, and most of them are only about ten metres thick.", andromeda: "The Andromeda Galaxy. This light is 2.5 million years old. In a telescope of this size it is a soft glow: the colours of photographs need hours of light.", orion: "The cloud in Orion, where stars are being born now. The four bright ones in the middle light up the whole cloud.", sun: "The sun, thrown on a card. Never look at it through a telescope. The dark spots are larger than the earth." }[target];
}
