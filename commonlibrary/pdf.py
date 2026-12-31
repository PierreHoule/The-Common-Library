"""Text and metadata from a PDF, extracted in a separate process.

PDF files are untrusted and their parser is native code, so a crash or an endless loop must cost
one book, not the library. Nothing in the file is run: PDFium is used only to read text.

    python -m commonlibrary.pdf < file.pdf              prints JSON
    python -m commonlibrary.pdf mend < file.pdf         prints a PDF that opens, or nothing
"""

import json
import re
import subprocess
import sys
import zlib

from .extract import UNSAFE, clean

MAX_PAGES = 400
TIMEOUT = 60
# Titles that programs write and people never meant.
JUNK = re.compile(r"^(untitled|sans titre|document\d*|slide \d+|powerpoint presentation|title|print|"
                  r"microsoft (word|powerpoint|excel)\b.*|.*\.(pdf|docx?|pptx?|xlsx?|indd|qxd|tex|dvi|rtf|cdr|ai))$", re.I)


def _title(raw, url):
    title = clean(re.sub(r"^microsoft (word|powerpoint|excel) - ", "", raw or "", flags=re.I))
    good = len(title) >= 4 and re.search(r"[^\W\d_]{3}", title) and not JUNK.match(title)
    return (title[:300], "metadata") if good else (url, "address")


# Phonetic letters, private characters, and signs that prose uses sparingly.
ODD = re.compile(r"[\u0250-\u02ff\ue000-\uf8ff\ufffd\x00-\x08\x0e-\x1f\x7f-\x9f!\"#$%&'()*+/<=>@\[\\\]^_`{|}~¡-¿×÷ˆ˜•°ŽÀ-Ý]")


def _scrambled(text):
    """Some files draw letters without saying which letters they are, and the text comes out as nonsense."""
    signs = re.sub(r"\s", "", text)
    return len(ODD.findall(signs)) > 0.3 * max(1, len(signs))


def _paragraphs(text):
    """Join the lines of a page into paragraphs, mending words split at line ends."""
    text = UNSAFE.sub("", text.replace("\r\n", "\n").replace("\r", "\n").replace("\ufffe", "-\n"))
    out, current = [], ""
    for line in text.split("\n"):
        line = line.strip()
        if not line:
            if current:
                out.append(current)
            current = ""
        elif re.search(r"[^\W\d_]-$", current) and line[0].islower():
            current = current[:-1] + line
        else:
            ended = re.search(r"[.!?:»”\"]$", current) and len(current.split()) > 4 and line[0].isupper() \
                and len(current) > 400
            if ended:
                out.append(current)
                current = line
            else:
                current = f"{current} {line}".strip()
    return out + ([current] if current else [])


# ---- files cut short ----
#
# A PDF ends with the list of its objects and, often, the tree of its pages. The crawl stops at 5 MB, so
# a long file loses both, and readers refuse it although most of its pages are there. This finds the
# pages that survived whole and writes a new list and a new tree after them.

OBJECT = re.compile(rb"(?<![0-9])([0-9]{1,8})[ \t\r\n]+([0-9]{1,5})[ \t\r\n]+obj\b")
PAGE = re.compile(rb"/Type\s*/Page(?![A-Za-z])")
PARENT = re.compile(rb"/Parent\s+([0-9]+)\s+[0-9]+\s+R")
UNPACKED = 64 << 20


def _packed(head, data, start, limit):
    """The objects inside an object stream: {number: text}."""
    at = data.find(b"stream", start) + 6
    at += 2 if data[at:at + 2] == b"\r\n" else 1
    end = data.find(b"endstream", at)
    raw = data[at:end if end > 0 else len(data)]
    if b"/FlateDecode" in head:
        raw = zlib.decompressobj().decompress(raw, limit)
    count, first = (int(re.search(rb"/%s\s+([0-9]+)" % k, head)[1]) for k in (b"N", b"First"))
    pairs = [int(n) for n in raw[:first].split()][:count * 2]
    starts = [first + n for n in pairs[1::2]]
    return {n: raw[a:b].strip() for n, a, b in zip(pairs[::2], starts, starts[1:] + [len(raw)]) if a < b}


def mend(data):
    """A copy of a truncated PDF that lists the pages it still has, or None if none survived."""
    if b"/Encrypt" in data:
        return None
    where, inside, pages, left = {}, {}, [], UNPACKED
    for m in OBJECT.finditer(data):
        end = data.find(b"endobj", m.end())
        if end < 0:
            break                               # the object the cut went through
        number, text = int(m[1]), data[m.end():end]
        head = text.split(b"stream", 1)[0]
        if re.search(rb"/Type\s*/ObjStm", head):
            try:
                found = _packed(head, data, m.end(), left)
            except (zlib.error, ValueError, TypeError):
                continue
            left -= sum(map(len, found.values()))
            for n, body in found.items():
                inside[n] = body
                where.pop(n, None)
                if PAGE.search(body) and n not in pages:
                    pages.append(n)
            if left <= 0:
                break
            continue
        where[number] = (m.start(), int(m[2]), head)
        inside.pop(number, None)
        if PAGE.search(head) and number not in pages:
            pages.append(number)
    if not pages:
        return None
    top = max([*where, *inside]) + 1
    text_of = lambda n: inside.get(n) or (where[n][2] if n in where else b"")
    parents = {}
    for n in pages:
        parent = PARENT.search(text_of(n))
        parents.setdefault(int(parent[1]) if parent else top, []).append(n)
    refs = lambda numbers: b" ".join(b"%d 0 R" % n for n in numbers)
    groups = [p for p in parents if p != top]
    # Pages may take their size and fonts from the node above them. Keep these where that node survived.
    for p in groups:
        kept = b"".join(b" " + m[0] for k in (rb"/MediaBox\s*\[[^\]]*\]", rb"/Resources\s+[0-9]+\s+[0-9]+\s+R", rb"/Rotate\s+[0-9]+")
                        if (m := re.search(k, text_of(p))))
        inside[p] = b"<</Type/Pages/Parent %d 0 R/Count %d/Kids[%s]%s>>" % (top, len(parents[p]), refs(parents[p]), kept)
        where.pop(p, None)
    inside[top] = b"<</Type/Pages/MediaBox[0 0 595 842]/Count %d/Kids[%s]>>" % (len(pages), refs(groups + parents.get(top, [])))
    inside[top + 1] = b"<</Type/Catalog/Pages %d 0 R>>" % top
    out, at = bytearray(data), {n: (o, g) for n, (o, g, _) in where.items()}
    out += b"\nendstream\nendobj\n"
    for n, body in inside.items():
        at[n] = (len(out), 0)
        out += b"%d 0 obj\n%s\nendobj\n" % (n, body)
    start = len(out)
    out += b"xref\n0 1\n0000000000 65535 f \n"
    for n in sorted(at):
        out += b"%d 1\n%010d %05d n \n" % (n, *at[n])
    return bytes(out + b"trailer\n<</Size %d/Root %d 0 R>>\nstartxref\n%d\n%%%%EOF\n" % (top + 2, top + 1, start))


def _open(data):
    """The document, and whether it had to be mended."""
    import pypdfium2 as pdfium
    try:
        document = pdfium.PdfDocument(data)
        if len(document):
            return document, False
    except pdfium.PdfiumError:
        pass
    mended = mend(data)
    if not mended:
        raise ValueError("nothing readable")
    return pdfium.PdfDocument(mended), True


def _run(body, *job):
    done = subprocess.run([sys.executable, "-m", "commonlibrary.pdf", *job], input=body, capture_output=True,
                          timeout=TIMEOUT, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    return done.stdout if done.returncode == 0 else b""


def openable(body):
    """The file itself, a mended copy if it does not open as it is, or None. Runs in a separate process."""
    try:
        reply = _run(body, "mend")
    except subprocess.TimeoutExpired:
        return None
    return None if not reply else body if reply == b"whole" else reply


def _extract(data):
    import pypdfium2 as pdfium
    document, mended = _open(data)
    pages, count = [], len(document)
    for n in range(min(count, MAX_PAGES)):
        try:
            page = document[n]
            pages.append(page.get_textpage().get_text_bounded())
            page.close()
        except pdfium.PdfiumError:
            pages.append("")
    return {"pages": count, "text": pages, "title": document.get_metadata_dict().get("Title", ""), "mended": mended}


def read_pdf(body, url, truncated=False):
    """The same shape as extract.read_page, plus pages, searchable, incomplete and note."""
    out = {"title": url, "title_source": "address", "blocks": [], "pages": None,
           "searchable": False, "incomplete": truncated, "note": None}
    try:
        found = json.loads(_run(body) or b"null")
    except (subprocess.TimeoutExpired, ValueError):
        found = None
    if not found:
        out["note"] = "This PDF could not be opened" + (" because the crawl cut it short." if truncated else ".")
        return out
    out["title"], out["title_source"] = _title(found["title"], url)
    out["pages"] = found["pages"]
    letters = 0
    for n, text in enumerate(found["text"], 1):
        paragraphs = _paragraphs(text)
        letters += sum(len(p) for p in paragraphs)
        if paragraphs:
            out["blocks"].append({"kind": "page", "number": n})
            out["blocks"] += [{"kind": "paragraph", "runs": [{"text": p}]} for p in paragraphs]
    if letters < 40 * max(1, min(found["pages"], 5)):
        out["blocks"], out["note"] = [], "Not searchable: this looks like a scan without text."
    elif _scrambled("".join(found["text"])):
        out["blocks"], out["note"] = [], ("Not searchable: this file does not record which letters its characters stand for, "
                                          "so its text cannot be read out. The pages themselves can be shown.")
    else:
        out["searchable"] = True
        if found["pages"] > MAX_PAGES:
            out["incomplete"], out["note"] = True, f"Only the first {MAX_PAGES} pages were read."
    if found["mended"]:
        out["incomplete"] = True
        out["note"] = " ".join(filter(None, [f"The file was cut short. {found['pages']} pages were recovered; "
                                             "the rest are lost.", out["note"]]))
    return out


if __name__ == "__main__":
    if sys.argv[1:] == ["mend"]:
        document, mended = _open(given := sys.stdin.buffer.read())
        sys.stdout.buffer.write(mend(given) if mended else b"whole")
    else:
        json.dump(_extract(sys.stdin.buffer.read()), sys.stdout)
