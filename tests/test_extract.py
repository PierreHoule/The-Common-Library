import json

import pytest

from commonlibrary.extract import find_title, plain_text, read_page, safe_link
from lxml import html
from hostile import PROSE, page


def title(head, body="", url="https://iep.utm.edu/roger-bacon/"):
    return find_title(html.document_fromstring(f"<html><head>{head}</head><body>{body}<p>x</p></body></html>"), url)


def test_title_order_and_source():
    head = '<meta property="og:title" content="From metadata"><title>From tag</title>'
    assert title(head, "<h1>From heading</h1>") == ("From metadata", "metadata")
    assert title("<title>From tag</title>", "<h1>From heading</h1>") == ("From heading", "heading")
    assert title("<title>From tag</title>") == ("From tag", "title tag")
    assert title("") == ("https://iep.utm.edu/roger-bacon/", "address")


@pytest.mark.parametrize("name,url", [
    ("Internet Encyclopedia of Philosophy", "https://iep.utm.edu/roger-bacon/"),
    ("Agence Science-Presse", "https://www.sciencepresse.qc.ca/x"),
    ("Quanta Magazine", "https://www.quantamagazine.org/x"),
    ("example.org", "https://www.example.org/x"),
])
def test_site_name_alone_is_not_a_title(name, url):
    assert title(f"<title>{name}</title>", f"<h1>{name}</h1>", url) == (url, "address")


def test_site_name_is_skipped_and_trimmed():
    assert title("<title>Bacon, Roger | Internet Encyclopedia of Philosophy</title>",
                 "<h1>Internet Encyclopedia of Philosophy</h1>") == ("Bacon, Roger", "title tag")
    assert title('<meta property="og:site_name" content="Le Blogue"><title>Le Blogue - A - B</title>') == ("A - B", "title tag")
    assert title("<title>War and Peace - Part One</title>")[0] == "War and Peace - Part One"


def test_links():
    base = "https://a.org/dir/page"
    assert safe_link("../other", base) == "https://a.org/other"
    for bad in ("javascript:x", "java\nscript:x", "data:text/html,x", "file:///c:/x", "#note",
                "https://u:p@a.org/", "https://[bad", "mailto:a@b.org"):
        assert safe_link(bad, base) is None, bad


def test_hostile_page_leaves_only_text_and_web_links():
    result = read_page(page("http://canary.test").encode(), "http://hostile.test/x", "utf-8")
    links = []

    def walk(node):
        if isinstance(node, dict):
            assert set(node) <= {"title", "title_source", "blocks", "kind", "level", "runs", "ordered",
                                 "items", "rows", "text", "bold", "italic", "href"}
            if "href" in node:
                links.append(node["href"])
            [walk(v) for v in node.values()]
        elif isinstance(node, list):
            [walk(v) for v in node]
    walk(result)
    assert "https://example.org/good" in links
    assert all(link.startswith(("http://", "https://")) and "secret" not in link for link in links)
    assert PROSE.strip()[:60] in plain_text(result["blocks"])
    json.dumps(result)


@pytest.mark.parametrize("body", [b"", b"   ", b"\x00\xff\xfe", b"<html></html>",
                                  b"<?xml version='1.0' encoding='utf-8'?><html><body><p>x</p></body></html>"])
def test_odd_pages_do_not_crash(body):
    assert read_page(body, "http://a.org/x")["title"]


def test_direction_overrides_are_removed():
    assert title("<title>safe\u202egnp.exe</title>")[0] == "safegnp.exe"


def test_wikipedia_edit_links_are_dropped():
    body = f"<article><p>{PROSE}</p><h2>Histoire<span class='mw-editsection'>[<a href='/e'>modifier</a>]</span></h2><p>{PROSE}</p></article>"
    text = plain_text(read_page(f"<html><body>{body}</body></html>".encode(), "https://fr.wikipedia.org/wiki/X")["blocks"])
    assert "Histoire" in text and "modifier" not in text
