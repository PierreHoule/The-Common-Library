"""One record in, one readable page out, whatever its format. Pure functions, safe to run in a pool."""

from .extract import HTML_TYPES, plain_text, read_page
from .pdf import read_pdf

PDF = "application/pdf"
READABLE = HTML_TYPES | {PDF}


def read(body, url, mime, charset=None, truncated=False):
    if mime == PDF:
        page = read_pdf(body, url, truncated)
    else:
        page = read_page(body, url, charset)
        page |= {"pages": None, "searchable": bool(plain_text(page["blocks"]).strip()),
                 "incomplete": truncated, "note": None}
    return page | {"url": url, "truncated": truncated}
