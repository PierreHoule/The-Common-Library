// Archived text reaches the page only through textContent. Nothing here parses HTML.

const $ = (id) => document.getElementById(id);
// Only French and English topics have been checked against pages read by eye.
const CHECKED = ["fra", "eng"];
const LANGUAGES = { fra: "fr", eng: "en", deu: "de", spa: "es", ita: "it", por: "pt", nld: "nl" };
let latest = 0;

function make(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function external(label, href) {
  return make("a", { href, target: "_blank", rel: "noopener noreferrer", textContent: label });
}

function elsewhere(url) {
  const p = make("p", { className: "elsewhere" }, "Elsewhere: ");
  p.append(external("live page", url), " · ", external("Wayback Machine", "https://web.archive.org/web/" + url));
  return p;
}

function slip(label, url) {
  const button = make("button", { type: "button", className: "slip", title: "Request " + url, textContent: label });
  button.addEventListener("click", () => request({ address: url }));
  return button;
}

function runs(list) {
  return list.map((run) => {
    let node = run.href ? slip(run.text, run.href) : document.createTextNode(run.text);
    if (run.italic) node = make("em", {}, node);
    if (run.bold) node = make("strong", {}, node);
    return node;
  });
}

function block(b) {
  switch (b.kind) {
    case "page": return make("p", { className: "pagemark", textContent: `page ${b.number}` });
    case "heading": return make("h" + b.level, {}, ...runs(b.runs));
    case "quote": return make("blockquote", {}, ...runs(b.runs));
    case "code": return make("pre", {}, ...runs(b.runs));
    case "list": return make(b.ordered ? "ol" : "ul", {}, ...b.items.map((i) => make("li", {}, ...runs(i))));
    case "table": {
      const table = make("table", {}, make("tbody", {}, ...b.rows.map((row) =>
        make("tr", {}, ...row.map((cell) => make("td", {}, ...runs(cell)))))));
      return make("div", { className: "scroll", tabIndex: 0 }, table);
    }
    default: return make("p", {}, ...runs(b.runs));
  }
}

const date = (t) => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;

const language = (v) => (v.languages || "").split(",")[0];
const opinion = (v) => v.topic_checked ? "corrected by you" : v.topic_by_site ? "topic set by site, format provisional" : !CHECKED.includes(language(v)) ? "unverified"
  : Math.min(v.topic_p, v.format_p) < 0.6 ? "provisional, uncertain" : "provisional";

function results(found) {
  const main = $("volume");
  main.lang = "en";
  main.dir = "ltr";
  document.title = found.query + " · The Common Library";
  const list = make("ol", { className: "results" }, ...found.results.map((v) => {
    const open = make("button", { type: "button", className: "slip", textContent: v.title, dir: "auto" });
    open.addEventListener("click", () => request({ volume: v.id }));
    const about = [v.site, v.edition || date(v.captured), v.topic && `${v.topic}, ${v.format} (${opinion(v)})`,
      v.by_words ? "" : "found by meaning"].filter(Boolean).join(" · ");
    const text = make("p", { textContent: v.snippet, dir: "auto" });
    text.lang = open.lang = LANGUAGES[language(v)] || "";
    return make("li", {}, open, make("p", { className: "about", textContent: about }), text);
  }));
  main.replaceChildren(list);
  if (found.guess) list.before(make("p", { className: "about",
    textContent: "No book contains these words. These are the nearest in meaning, and may be unrelated." }));
  if (found.basement) list.after(make("p", { className: "about",
    textContent: `${found.basement} more in the Cellar (adult content and spam), not shown.` }));
  return found.results.length ? "" : "Nothing in the library matches.";
}

function bookplate(v) {
  const rows = [["Address", v.url], ["Captured", date(v.captured)], ["Crawl", v.crawl]];
  if (v.shelfmark) rows.unshift(["Shelfmark", v.shelfmark]);
  if (v.edition) rows.push(["Edition", v.edition]);
  if (v.topic) rows.push(["Topic", `${v.topic}; ${v.format} (${opinion(v)})`]);
  if (v.title_source) rows.push(["Title from", v.title_source === "address" ? "the address; none was reliable" : v.title_source]);
  const plate = make("section", { className: "bookplate" });
  plate.setAttribute("aria-label", "Bookplate");
  plate.append(make("dl", {}, ...rows.flatMap(([k, t]) => [make("dt", { textContent: k }), make("dd", { textContent: t })])));
  if (v.truncated) plate.append(make("p", { className: "warning", textContent: "Incomplete: the crawl cut this document short." }));
  if (v.note) plate.append(make("p", { className: "warning", textContent: v.note }));
  if (v.intact === false) plate.append(make("p", { className: "warning", textContent: "The stored copy does not match its checksum." }));
  plate.append(elsewhere(v.url));
  return plate;
}

function show(v) {
  const main = $("volume");
  main.lang = LANGUAGES[language(v)] || "";
  main.dir = "auto";
  if (v.state === "held") {
    main.replaceChildren(make("h1", { textContent: v.title }), bookplate(v), ...v.blocks.map(block));
    if (!v.blocks.length && !v.note) main.append(make("p", { textContent: "No readable text could be extracted from this page." }));
    document.title = v.title + " · The Common Library";
    return "";
  }
  document.title = "The Common Library";
  main.lang = "en";
  if (v.state === "unsupported") {
    main.replaceChildren(make("p", { textContent: `This is in the crawl, but its format (${v.type || "unknown"}) cannot be read here.` }), bookplate(v));
  } else if (v.state === "truncated_pdf") {
    const anyway = make("button", { type: "button", textContent: "Fetch what there is" });
    anyway.addEventListener("click", () => request({ address: v.asked, accept_truncated: true }));
    main.replaceChildren(make("p", { textContent: "This PDF was cut short by the crawl. It may be partly readable, or not at all." }), make("p", {}, anyway), bookplate(v));
  } else if (v.state === "redirect") {
    main.replaceChildren(make("p", {}, "This address only forwarded to another: ", slip(v.target, v.target)), elsewhere(v.asked));
  } else {
    const tried = v.statuses.length ? ` The crawler tried it and received HTTP ${v.statuses.join(", ")}.` : "";
    main.replaceChildren(make("p", { textContent: `Not in this crawl (${v.crawl}).${tried}` }), elsewhere(v.asked));
  }
  return "";
}

const ADDRESS = /^(https?:\/\/\S+|[^\s/.]+(\.[^\s/.]+)*\.[a-z]{2,}(:\d+)?([/?]\S*)?)$/i;

function post(path, body) {
  return fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

// what: { address }, { query } or { volume }
async function request(what, remember = true) {
  const turn = ++latest;
  if (what.address || what.query) $("address").value = what.address || what.query;
  $("status").textContent = what.address ? "Looking in the index…" : "Looking on the shelves…";
  let message;
  try {
    const reply = await (what.volume ? fetch("/api/volume/" + what.volume)
      : what.query ? post("/api/search", what) : post("/api/volume", what));
    const answer = await reply.json();
    if (turn !== latest) return;                       // a newer request has replaced this one
    if (reply.ok) {
      message = what.query ? results(answer) : show(answer);
      if (remember) history.pushState(what, "");
    } else {
      $("volume").replaceChildren();
      message = answer.error || "The library could not answer.";
    }
  } catch {
    if (turn !== latest) return;
    message = "The library service is not answering. Is it still running?";
  }
  $("status").textContent = message;
  scrollTo(0, 0);
  $("volume").focus({ preventScroll: true });
  storage();
}

async function storage() {
  try {
    const s = await (await fetch("/api/storage")).json();
    const gb = (n) => (n / 1024 ** 3).toFixed(2);
    $("storage").textContent = `Storage: ${gb(s.used)} of ${gb(s.limit)} GB used; page cache ${gb(s.cache)} of ${gb(s.cache_limit)} GB.`
      + (s.warning ? " Nearly full." : "") + (s.data_counted ? "" : ` Data is kept in ${s.data_dir} and not counted.`);
    $("storage").classList.toggle("warning", s.warning);
  } catch { $("storage").textContent = ""; }
}

let size = Number(localStorage.getItem("text-size")) || 1.2;
function resize(step) {
  size = Math.min(2.2, Math.max(0.9, size + step));
  document.documentElement.style.setProperty("--size", size + "rem");
  localStorage.setItem("text-size", size);
}

$("ask").addEventListener("submit", (e) => { e.preventDefault();
  const text = $("address").value.trim();
  if (text) request(ADDRESS.test(text) ? { address: text } : { query: text });
});
$("smaller").addEventListener("click", () => resize(-0.1));
$("larger").addEventListener("click", () => resize(0.1));
addEventListener("popstate", (e) => {
  if (e.state) return request(e.state, false);
  latest++;
  $("volume").replaceChildren();
  $("address").value = $("status").textContent = "";
  document.title = "The Common Library";
});
resize(0);
storage();
const wanted = /^#volume=(\d{1,9})$/.exec(location.hash);          // a book chosen in the room
if (history.state) request(history.state, false);
else if (wanted) request({ volume: Number(wanted[1]) }, false);
else $("address").focus();
