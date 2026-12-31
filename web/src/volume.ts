// A volume as the service sends it, and how its text becomes elements. Archived text only ever goes through textContent.

export interface Run { text: string; href?: string; italic?: boolean; bold?: boolean }
export interface Block { kind: string; level?: number; number?: number; ordered?: boolean; runs?: Run[]; items?: Run[][]; rows?: Run[][][] }
export interface Volume {
  state: "held" | "truncated_pdf" | "unsupported" | "redirect" | "absent"; asked?: string; target?: string; statuses?: number[]; type?: string; mime?: string;
  id?: number; shelfmark?: string; /** Its place in the Closed Stacks, once somebody has asked for it. */ stacks?: string | null; title: string; title_source?: string; url: string; site?: string; captured: string; crawl: string; languages?: string | null; edition?: string | null;
  topic?: string | null; topic_p?: number; format?: string | null; format_p?: number; topic_checked?: number; topic_by_site?: number;
  wild?: number; collection?: string; collection_id?: number; withdrawn?: string | null; merged?: number | null; cart?: number | null; format_checked?: number; basement?: number;
  truncated?: boolean | number; note?: string | null; intact?: boolean; pinned?: number; pages?: number | null; blocks: Block[]; characters?: number; searchable?: boolean | number;
}
export interface Found extends Volume { snippet: string; by_words: string | null }
export interface Mark { id: number; url: string; captured: string; volume: number | null; title: string; mode: "text" | "pages"; place: number; quote: string; note: string; made: string }

export const isPdf = (v: Volume) => (v.mime ?? v.type) === "application/pdf";
/** Chosen by hand, so somebody has looked at the site. Random pages and pages met through a link have been seen by nobody. */
export const vetted = (v: Volume) => v.id !== undefined && !v.wild;
export const day = (t: string) => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
const LANGUAGES: Record<string, string> = { fra: "fr", eng: "en", deu: "de", spa: "es", ita: "it", por: "pt", nld: "nl", rus: "ru", pol: "pl", swe: "sv", ces: "cs", jpn: "ja", zho: "zh", kor: "ko", ara: "ar", heb: "he", fas: "fa" };
const CHECKED = ["fra", "eng"];             // the only languages whose topics were compared with pages read by eye
const spoken = (v: Volume) => (v.languages ?? "").split(",")[0];
export const language = (v: Volume) => LANGUAGES[spoken(v)] ?? "";
export const opinion = (v: Volume) => v.topic_checked ? "corrected by you" : v.topic_by_site ? "topic set by site, format provisional" : !CHECKED.includes(spoken(v)) ? "unverified" : Math.min(v.topic_p ?? 0, v.format_p ?? 0) < 0.6 ? "provisional, uncertain" : "provisional";
export const ADDRESS = /^(https?:\/\/\S+|[^\s/.]+(\.[^\s/.]+)*\.[a-z]{2,}(:\d+)?([/?]\S*)?)$/i;

export class Refusal extends Error {}
export async function ask<T>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST", signal?: AbortSignal): Promise<T> {
  let reply: Response;
  try { reply = await fetch(path, { method, signal, ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) }); }
  catch { throw new Refusal("The library service is not answering. Is it still running?"); }
  if (reply.ok && reply.headers.get("content-type") === "application/octet-stream") return await reply.arrayBuffer() as T;
  const answer = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Refusal(answer.error ?? "The library could not answer.");
  return answer;
}

/** What this code sets on elements. There is no innerHTML here, and nothing that would read markup. */
type Props = Partial<Omit<Known, "max" | "value"> & { max: string | number; value: string | number }>;
type Known = (Pick<HTMLElement, "className" | "textContent" | "title" | "dir" | "inert"> & Pick<HTMLInputElement, "type" | "checked" | "autocomplete" | "spellcheck" | "value" | "disabled" | "placeholder" | "name" | "min" | "max" | "step" | "maxLength" | "id"> & Pick<HTMLTextAreaElement, "rows"> & Pick<HTMLAnchorElement, "href" | "target" | "rel">);
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}
export const button = (label: string, press: () => void, more: Props = {}) => { const b = make("button", { type: "button", textContent: label, ...more }); b.addEventListener("click", press); return b; };
/** The only ways out of the library: the page as it is now, and the Wayback Machine. Both open elsewhere, on request. */
export function elsewhere(url: string) {
  const out = (label: string, href: string) => make("a", { href, target: "_blank", rel: "noopener noreferrer", textContent: label });
  return make("p", { className: "elsewhere" }, "Elsewhere: ", out("live page", url), " · ", out("Wayback Machine", "https://web.archive.org/web/" + url));
}
/** An index card. `mark` stands in its corner. */
export function indexCard(v: Volume, mark: string, snippet: string, nearest: boolean, ...does: HTMLElement[]) {
  const facts = [v.site ?? new URL(v.url).hostname, v.edition || day(v.captured), isPdf(v) ? "PDF" : "", v.topic ? `${v.topic}, ${v.format} (${opinion(v)})` : "", nearest ? "found by meaning" : ""].filter(Boolean).join(" · ");
  const li = make("li", { className: "indexcard" }, make("p", { className: "mark", textContent: mark }), make("h3", { textContent: v.title, dir: "auto" }), make("p", { className: "facts", textContent: facts }));
  if (snippet) li.append(make("p", { textContent: snippet, dir: "auto" }));
  if (v.truncated || v.note) li.append(make("p", { className: "warning", textContent: v.note || "Incomplete: the crawl cut this document short." }));
  li.append(make("p", { className: "row" }, ...does));
  return li;
}
/** What a bookplate says, and the warnings that go with it. */
export function particulars(v: Volume) {
  const rows: [string, string][] = [["Address", v.url], ["Captured", day(v.captured)], ["Crawl", v.crawl]];
  if (v.shelfmark) rows.unshift(["Shelfmark", v.shelfmark]);
  if (v.stacks) rows.push(["In the stacks", v.stacks]);
  if (v.edition) rows.push(["Edition", v.edition]);
  if (v.collection) rows.push(["Collection", v.collection + (v.withdrawn ? ", withdrawn" : v.cart ? ", on the cart" : v.basement ? ", in the Cellar" : "")]);
  if (v.topic) rows.push(["Topic", `${v.topic}; ${v.format} (${opinion(v)})`]);
  if (v.title_source) rows.push(["Title from", v.title_source === "address" ? "the address; none was reliable" : v.title_source]);
  const warnings = [v.truncated ? "Incomplete: the crawl cut this document short." : "", v.note ?? "", v.intact === false ? "The stored copy does not match its checksum." : ""].filter(Boolean);
  return { rows, warnings };
}

/** Links become request slips, whatever a slip is where the text is shown. */
export type Slip = (label: string, url: string) => HTMLElement;
const runs = (list: Run[] | undefined, slip: Slip) => (list ?? []).map((r) => {
  let node: Node = r.href ? slip(r.text, r.href) : document.createTextNode(r.text);
  if (r.italic) node = make("em", {}, node);
  if (r.bold) node = make("strong", {}, node);
  return node;
});
export function element(b: Block, slip: Slip): HTMLElement {
  switch (b.kind) {
    case "page": return make("p", { className: "pagemark", textContent: `page ${b.number}` });
    case "heading": return make(`h${Math.min(6, Math.max(2, b.level ?? 2)) as 2}`, {}, ...runs(b.runs, slip));
    case "quote": return make("blockquote", {}, ...runs(b.runs, slip));
    case "code": return make("pre", {}, ...runs(b.runs, slip));
    case "list": return make("div", { className: "list" }, ...(b.items ?? []).map((i, k) => make("p", { className: "item" }, make("span", { className: "bullet", textContent: b.ordered ? `${k + 1}.` : "•" }), " ", ...runs(i, slip))));
    case "table": return make("table", {}, make("tbody", {}, ...(b.rows ?? []).map((row) => make("tr", {}, ...row.map((cell) => make("td", {}, ...runs(cell, slip)))))));
    default: return make("p", {}, ...runs(b.runs, slip));
  }
}

/**
 * Tables that a page can hold. Long ones go in parts of a few rows, since a browser takes far too long to spread one
 * long table over many pages. Rows of more than a dozen cells do not fit a page. They are calendars, tables used for
 * layout, and tables whose page never marked where a row ends, so their cells are set as running text.
 */
export const inParts = (blocks: Block[]) => blocks.flatMap((b): Block[] => {
  if (b.kind !== "table") return [b];
  if (Math.max(...b.rows!.map((r) => r.length)) > 12) return b.rows!.map((r) => ({ kind: "paragraph", runs: r.filter((c) => c.some((x) => x.text.trim())).flatMap((c, k) => k ? [{ text: " · " }, ...c] : c) }));
  return b.rows!.length > 24 ? Array.from({ length: Math.ceil(b.rows!.length / 20) }, (_, k) => ({ ...b, rows: b.rows!.slice(k * 20, k * 20 + 20) })) : [b];
});

/** Lower case without accents, keeping every character's position. */
export function fold(text: string) {
  let out = "";
  for (let k = 0; k < text.length; k++) { const c = text.charCodeAt(k); out += c < 128 ? text[k].toLowerCase() : (text[k].normalize("NFD")[0].toLowerCase()[0] ?? text[k]); }
  return out;
}
