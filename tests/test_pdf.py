import pypdfium2 as pdfium
import pypdfium2.raw as raw
import ctypes
import io

from commonlibrary.pdf import _paragraphs, _title, read_pdf


def pdf(lines, title=None, pages=1):
    document = pdfium.PdfDocument.new()
    font = raw.FPDFText_LoadStandardFont(document.raw, b"Helvetica")
    for _ in range(pages):
        page = document.new_page(595, 842)
        for i, line in enumerate(lines):
            item = raw.FPDFPageObj_CreateTextObj(document.raw, font, 12)
            encoded = (line + "\0").encode("utf-16-le")
            raw.FPDFText_SetText(item, ctypes.cast(ctypes.create_string_buffer(encoded), ctypes.POINTER(ctypes.c_ushort)))
            raw.FPDFPageObj_Transform(item, 1, 0, 0, 1, 50, 780 - 20 * i)
            raw.FPDFPage_InsertObject(page.raw, item)
        raw.FPDFPage_GenerateContent(page.raw)
    out = io.BytesIO()
    document.save(out)
    return out.getvalue()


URL = "https://a.org/f.pdf"
LINES = ["The history of libraries is long and", "full of curious episodes that repay reading."] * 3


def test_text_and_pages():
    page = read_pdf(pdf(LINES, pages=2), URL)
    assert page["searchable"] and page["pages"] == 2 and not page["incomplete"]
    assert [b["number"] for b in page["blocks"] if b["kind"] == "page"] == [1, 2]
    assert "libraries is long and full of" in page["blocks"][1]["runs"][0]["text"]


def test_scan_broken_and_truncated():
    assert "scan" in read_pdf(pdf([]), URL)["note"]
    broken = read_pdf(b"%PDF-1.7 nonsense", URL)
    assert "could not be opened" in broken["note"] and not broken["searchable"]
    whole = pdf(LINES)
    cut = read_pdf(whole[:len(whole) // 2], URL, truncated=True)
    assert cut["incomplete"]


def test_titles_and_paragraphs():
    assert _title("Microsoft Word - Rapport annuel 2025", URL) == ("Rapport annuel 2025", "metadata")
    for junk in ("", "untitled", "report_final.docx", "123-456", "Microsoft Word - x.doc"):
        assert _title(junk, URL) == (URL, "address")
    assert _paragraphs("biblio-\nthèque\n\nAutre") == ["bibliothèque", "Autre"]
