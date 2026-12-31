"""Turn an archived HTML page into a title and plain typesetting blocks.

No HTML leaves this module. A page becomes a list of blocks holding text and http(s) links, so
scripts, styles, images, frames and event handlers have nowhere to survive.

Block   {"kind": "heading", "level": 2, "runs": [...]}, "paragraph", "quote", "code",
        {"kind": "list", "items": [runs, ...]}, {"kind": "table", "rows": [[runs, ...], ...]}
Run     {"text": "...", "bold": true, "italic": true, "href": "https://..."}
"""

import re
import unicodedata
from urllib.parse import urldefrag, urljoin, urlsplit

import trafilatura
from lxml import etree, html

HTML_TYPES = {"text/html", "application/xhtml+xml"}
CLUTTER = ["//span[contains(concat(' ', @class, ' '), ' mw-editsection ')]"]      # Wikipedia's "edit" links
SEPARATOR = re.compile(r"\s+[|–—·•»:-]\s+|\s*[|»]\s*")
# Control characters and direction overrides could disguise a title or an address.
UNSAFE = re.compile(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]")


def clean(text):
    return " ".join(UNSAFE.sub("", text or "").split())


def decode(body, charset=None):
    for name in (charset, "utf-8"):
        try:
            return body.decode(name)
        except (LookupError, UnicodeDecodeError, TypeError):
            pass
    return trafilatura.utils.decode_file(body)


def safe_link(href, base):
    """An absolute http(s) address, or None."""
    try:
        url = urljoin(base, UNSAFE.sub("", re.sub(r"[\t\r\n]", "", href)).strip())   # as browsers do
        parts = urlsplit(url)
        if parts.scheme not in ("http", "https") or not parts.hostname or parts.username:
            return None
    except ValueError:
        return None
    return None if urldefrag(url)[0] == urldefrag(base)[0] else url


# ---- title ---------------------------------------------------------------------------------------

def _squash(text):
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", plain)


def is_site_name(candidate, url, declared=()):
    """True if the candidate names the site and not the page."""
    name = _squash(candidate)
    if not name:
        return False
    if name in {_squash(d) for d in declared if d}:
        return True
    host = (urlsplit(url).hostname or "").removeprefix("www.")
    if name == _squash(host):
        return True
    words = re.findall(r"\w+", candidate)
    initials = _squash("".join(w[0] for w in words))
    capitals = _squash("".join(w[0] for w in words if w[0].isupper()))
    for label in host.split(".")[:-1]:
        label = _squash(label)
        if name == label or (len(label) >= 3 and label in (initials, capitals)):
            return True
        if len(label) >= 6 and name.endswith(label) and len(name) <= len(label) + 8:
            return True                 # "Agence Science-Presse" on sciencepresse.qc.ca
    return False


def find_title(tree, url):
    """(title, source): source is metadata, heading, title tag or address."""
    def meta(*names):
        for name in names:
            for value in tree.xpath("//meta[@property=$n or @name=$n]/@content", n=name):
                if clean(value):
                    yield clean(value)

    declared = list(meta("og:site_name", "application-name"))

    def without_site(text):
        parts = [p for p in SEPARATOR.split(text) if p]
        kept = [p for p in parts if not is_site_name(p, url, declared)]
        if not kept:
            return None
        if len(kept) == len(parts):
            return text
        # Drop the site name only from the ends, keeping the wording between untouched.
        for part in (parts[0], parts[-1]):
            if part not in kept:
                text = re.sub(rf"^{re.escape(part)}\s*[|–—·•»:-]\s*|\s*[|–—·•»:-]\s*{re.escape(part)}$", "", text)
        return text

    candidates = [("metadata", t) for t in meta("citation_title", "DC.title", "dc.title", "og:title",
                                                "twitter:title")]
    candidates += [("heading", clean(h.text_content())) for h in tree.xpath("//h1")]
    candidates += [("title tag", clean(t.text_content())) for t in tree.xpath("//head/title")[:1]]
    for source, text in candidates:
        if text and not is_site_name(text, url, declared):
            text = without_site(text)
            if text:
                return text[:300], source
    return url, "address"


# ---- body ----------------------------------------------------------------------------------------

def _runs(node, base, style=None):
    style = style or {}
    out = []

    def add(text, extra):
        text = UNSAFE.sub("", text or "")
        if text:
            out.append({"text": text, **extra})

    add(node.text, style)
    for child in node:
        inner = dict(style)
        if child.tag == "ref":
            link = safe_link(child.get("target") or "", base)
            if link:
                inner["href"] = link
        elif child.tag == "hi":
            rend = child.get("rend") or ""
            if "b" in rend:
                inner["bold"] = True
            if "i" in rend:
                inner["italic"] = True
        elif child.tag == "lb":
            out.append({"text": "\n"})
        if isinstance(child.tag, str):
            out += _runs(child, base, inner)
        add(child.tail, style)
    return out


def _has_text(runs):
    return any(r["text"].strip() for r in runs)


def _blocks(node, base):
    out = []
    for child in node:
        if child.tag == "head":
            level = re.sub(r"\D", "", child.get("rend") or "") or "2"
            block = {"kind": "heading", "level": min(6, max(2, int(level[0]))), "runs": _runs(child, base)}
        elif child.tag == "list":
            items = [_runs(i, base) for i in child.iter("item")]
            block = {"kind": "list", "ordered": child.get("rend") == "ol",
                     "items": [i for i in items if _has_text(i)]}
        elif child.tag == "table":
            rows = [[_runs(c, base) for c in row.iter("cell")] for row in child.iter("row")]
            block = {"kind": "table", "rows": [r for r in rows if any(map(_has_text, r))]}
        elif child.tag in ("quote", "code"):
            block = {"kind": child.tag, "runs": _runs(child, base)}
        elif child.tag in ("div", "main", "body"):
            out += _blocks(child, base)
            continue
        elif isinstance(child.tag, str):
            block = {"kind": "paragraph", "runs": _runs(child, base)}
        else:
            continue
        if _has_text(block.get("runs", [])) or block.get("items") or block.get("rows"):
            out.append(block)
    return out


def read_page(body, url, charset=None):
    """{"title", "title_source", "blocks"} for an HTML page. `blocks` may be empty."""
    page = decode(body, charset)
    page = re.sub(r"^\s*<\?xml[^>]*\?>", "", page)      # lxml refuses declared encodings in str
    try:
        tree = html.document_fromstring(page)
    except (etree.ParserError, ValueError):
        return {"title": url, "title_source": "address", "blocks": []}
    title, source = find_title(tree, url)
    base = next((b for b in tree.xpath("//base/@href") if safe_link(b, url)), None)
    xml = trafilatura.extract(page, output_format="xml", include_links=True, include_formatting=True,
                              include_tables=True, include_images=False, include_comments=False,
                              prune_xpath=CLUTTER)
    blocks = []
    if xml:
        parser = etree.XMLParser(resolve_entities=False, no_network=True, huge_tree=True)
        document = etree.fromstring(xml.encode("utf-8"), parser)
        main = document.find("main")
        blocks = _blocks(main if main is not None else document, urljoin(url, base) if base else url)
    # The title is already shown above the text.
    if blocks and blocks[0]["kind"] == "heading" and \
            _squash("".join(r["text"] for r in blocks[0]["runs"])) == _squash(title):
        blocks = blocks[1:]
    return {"title": title, "title_source": source, "blocks": blocks}


def plain_text(blocks):
    def flat(runs):
        return "".join(r["text"] for r in runs).strip()
    out = []
    for b in blocks:
        if b["kind"] == "page":                 # a page number in a PDF, not part of its text
            continue
        if b["kind"] == "list":
            out += ["- " + flat(i) for i in b["items"]]
        elif b["kind"] == "table":
            out += [" | ".join(flat(c) for c in row) for row in b["rows"]]
        else:
            out.append(flat(b["runs"]))
    return "\n".join(out)
