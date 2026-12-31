// How the pages of the Selected Collection are spread through the villa: which roll lies where, which site is which island, and
// which page belongs to which thinker. Without a browser, so that it can be tested.

import type { Page } from "./specimens.ts";
import { PLACES, type Place } from "./villa.ts";
import type { Isle } from "./villapaint.ts";
import { IN_BASKET } from "./villaplan.ts";
import { TAGS } from "./villashade.ts";

/** How often the pages of one site name another: from, to, and how many pages do. */
export type Ways = [string, string, number][];

/** Where the largest sites lie in the sea, and what they are called there. */
const KNOWN: Record<string, [string, number, number]> = { "plato.stanford.edu": ["STANFORD", 0.02, 0.06], "quantamagazine.org": ["QVANTA", 0.46, -0.36], "sciencepresse.qc.ca": ["AGENCE", -0.47, -0.38], "erudit.org": ["ERVDIT", -0.55, 0.13], "iep.utm.edu": ["IEP", 0.52, 0.12], "fr.wikipedia.org": ["WIKI FR", -0.33, 0.47], "sceptiques.qc.ca": ["SCEPTIQVES", 0, -0.6], "ndpr.nd.edu": ["NOTRE DAME", 0.37, 0.43], "classiques.uqam.ca": ["CLASSIQVES", 0.03, 0.58], "en.wikipedia.org": ["WIKI EN", -0.02, -0.31] };
/** The sites from the largest to the smallest, and the islands of the first ten. */
export function islands(pages: { site: string }[]): { sites: [string, number][]; isles: Isle[] } {
  const n = new Map<string, number>(); for (const p of pages) n.set(p.site, (n.get(p.site) ?? 0) + 1); const sites = [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), ten = sites.slice(0, TAGS), free = Object.entries(KNOWN).filter(([s]) => !ten.some(([t]) => t === s)).map(([, v]) => v);
  return { sites, isles: ten.map(([s, count]) => { const [name, x, y] = KNOWN[s] ?? [(s.split(".").sort((a, b) => b.length - a.length)[0] ?? s).toUpperCase().replace(/U/g, "V").slice(0, 11), ...(free.shift()!.slice(1) as [number, number])]; return { name, pages: count, x, y }; }) };
}
/** The page about a thinker: the one whose title is little more than the name. */
export function about(name: string, pages: Page[]): Page | null {
  const whole = new RegExp(`(^|[^\\p{L}])${name}([^\\p{L}]|$)`, "iu"), rank = (p: Page) => (p.title.toLowerCase().startsWith(name.toLowerCase()) ? 0 : 60) + p.title.length; return pages.filter((p) => whole.test(p.title)).sort((a, b) => rank(a) - rank(b) || a.id - b.id)[0] ?? null;
}
/** How thick the roll of a page is: long texts make thick ones. */
export const girth = (characters: number) => 0.019 + 0.0135 * Math.min(1, Math.max(0, (Math.log10((characters || 0) + 60) - 2.6) / 2.3));
/** The rolls in their places: site by site, the largest first, and within a site by subject and title. Somebody has carried ten of them to the couches, from all over the cabinets. */
export function arrange(all: Page[]) {
  const { sites, isles } = islands(all), rank = new Map(sites.map(([s], k) => [s, k])), sorted = [...all].sort((a, b) => rank.get(a.site)! - rank.get(b.site)! || (a.topic < b.topic ? -1 : a.topic > b.topic ? 1 : 0) || (a.title < b.title ? -1 : a.title > b.title ? 1 : a.id - b.id));
  const some = new Set(sorted.length > IN_BASKET * 3 ? Array.from({ length: IN_BASKET }, (_, k) => sorted[Math.floor(((k + 0.37) / IN_BASKET) * sorted.length)]) : []), laid: { page: Page; place: Place }[] = sorted.filter((p) => !some.has(p)).slice(0, PLACES.length).map((page, n) => ({ page, place: PLACES[n] }));
  return { sites, isles, rank, laid, taken: [...some] };
}
