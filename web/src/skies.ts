// Where the sun, the moon and the five planets that can be seen without a glass stand on a given day, for the sky machine in the
// villa. Plain arithmetic after Meeus and the approximate elements of the Jet Propulsion Laboratory: right to a degree or so for
// two centuries round now, which is finer than the hands of the machine.

const RAD = Math.PI / 180, turn = (d: number) => ((d % 360) + 360) % 360, sin = (d: number) => Math.sin(d * RAD), cos = (d: number) => Math.cos(d * RAD);
/** Half the long axis, eccentricity, inclination, mean longitude, perihelion and node at the year 2000, and how much each changes in a century. */
const ELEMENTS: Record<string, [number[], number[]]> = {
  mercury: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  earth: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
};
export const WANDERERS = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn"] as const;
export type Wanderer = (typeof WANDERERS)[number];
/** The day as astronomers count it. */
export const julian = (ms: number) => ms / 86400000 + 2440587.5;
function heliocentric(name: string, T: number): [number, number, number] {
  const [a, e, i, L, w, node] = ELEMENTS[name][0].map((v, k) => v + ELEMENTS[name][1][k] * T), M = turn(L - w); let E = M + (e / RAD) * sin(M); for (let k = 0; k < 8; k++) E -= (E - (e / RAD) * sin(E) - M) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E), o = w - node, X = x * cos(o) - y * sin(o), Y = x * sin(o) + y * cos(o); return [X * cos(node) - Y * sin(node) * cos(i), X * sin(node) + Y * cos(node) * cos(i), Y * sin(i)];
}
/** How far along the zodiac each stands, in degrees from the beginning of Aries, as seen from the earth. */
export function wanderers(jd: number): Record<Wanderer, number> {
  const T = (jd - 2451545) / 36525, [x, y] = heliocentric("earth", T), slip = 1.396971 * T, from = (n: string) => { const [p, q] = heliocentric(n, T); return turn(Math.atan2(q - y, p - x) / RAD + slip); };
  const D = 297.8501921 + 445267.1114034 * T, S = 357.5291092 + 35999.0502909 * T, M = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const moon = turn(218.3164477 + 481267.88123421 * T + 6.289 * sin(M) + 1.274 * sin(2 * D - M) + 0.658 * sin(2 * D) + 0.214 * sin(2 * M) - 0.186 * sin(S) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * M) + 0.057 * sin(2 * D - S - M) + 0.053 * sin(2 * D + M) + 0.046 * sin(2 * D - S));
  return { sun: turn(Math.atan2(-y, -x) / RAD + slip), moon, mercury: from("mercury"), venus: from("venus"), mars: from("mars"), jupiter: from("jupiter"), saturn: from("saturn") };
}
/** The moon by itself: how far along the zodiac, how far above the path of the sun, in degrees, and how far from the earth in kilometres. */
export function moonAt(jd: number) {
  const T = (jd - 2451545) / 36525, D = 297.8501921 + 445267.1114034 * T, S = 357.5291092 + 35999.0502909 * T, M = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  return { along: wanderers(jd).moon, up: 5.128 * sin(F) + 0.2806 * sin(M + F) + 0.2777 * sin(M - F) + 0.1732 * sin(2 * D - F) + 0.0554 * sin(2 * D - M + F) + 0.0463 * sin(2 * D - M - F) + 0.0326 * sin(2 * D + F) + 0.0172 * sin(2 * M + F),
    far: 385000.56 - 20905.355 * cos(M) - 3699.111 * cos(2 * D - M) - 2955.968 * cos(2 * D) - 569.925 * cos(2 * M) + 48.888 * cos(S) + 246.158 * cos(2 * D - 2 * M) - 152.138 * cos(2 * D - S - M) - 170.733 * cos(2 * D + M) - 204.586 * cos(2 * D - S) };
}
export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
export const sign = (degrees: number) => SIGNS[Math.floor(turn(degrees) / 30)];
const MONTHS = ["Thoth", "Phaophi", "Hathyr", "Choiak", "Tybi", "Mecheir", "Phamenoth", "Pharmouthi", "Pachon", "Payni", "Epeiph", "Mesore"];
/** The day of the Egyptian year, from 0 to 364. It has no leap days, so that its beginning wanders through the seasons. The count begins with King Nabonassar, in 747 before our era. */
export const egyptian = (jd: number) => (((Math.floor(jd + 0.5) - 1448638) % 365) + 365) % 365;
export function egyptianDate(jd: number) { const d = egyptian(jd); return d >= 360 ? `the ${["first", "second", "third", "fourth", "fifth"][d - 360]} of the five days after the last month` : `${(d % 30) + 1} ${MONTHS[Math.floor(d / 30)]}`; }
/** Which face the moon shows. */
export function phase(sky: Record<Wanderer, number>) { const d = turn(sky.moon - sky.sun); return d < 7 || d > 353 ? "new" : d < 83 ? "a waxing crescent" : d < 97 ? "at its first quarter" : d < 173 ? "waxing" : d < 187 ? "full" : d < 263 ? "waning" : d < 277 ? "at its last quarter" : "a waning crescent"; }
