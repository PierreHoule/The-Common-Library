import gzip
import io
import time

import pytest
import requests
from warcio.statusandheaders import StatusAndHeaders
from warcio.warcwriter import WARCWriter

from commonlibrary.index import ClusterIndex, cdx_api, url_key
from commonlibrary.extract import plain_text, read_page
from commonlibrary.library import choose
from commonlibrary.net import Blocked, Client
from commonlibrary.record import fetch
from commonlibrary.storage import Budget, Cache


class Reply:
    def __init__(self, status, content=b"", headers=None):
        self.status_code, self.content, self.headers = status, content, headers or {}
        self.text = content.decode("utf-8", "replace")

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(str(self.status_code))


def client_with(replies):
    sleeps = []
    c = Client(sleep=sleeps.append)
    c.session.get = lambda url, **kw: replies.pop(0)
    return c, sleeps


# Expected values are keys taken from the real December 2026 index.
@pytest.mark.parametrize("url,key", [
    ("https://plato.stanford.edu/entries/kant/", "edu,stanford,plato)/entries/kant"),
    ("http://www.lapresse.ca/xtra/", "ca,lapresse)/xtra"),
    ("https://prek-math-te.stanford.edu/member-login/?redirect_to=https%3A%2F%2Fprek-math-te.stanford.edu%2Fmember-account%2F",
     "edu,stanford,prek-math-te)/member-login?redirect_to=https://prek-math-te.stanford.edu/member-account/"),
    ("plato.stanford.edu/entries/kant", "edu,stanford,plato)/entries/kant"),
])
def test_url_key(url, key):
    assert url_key(url) == key


def test_backoff_grows_then_succeeds():
    c, sleeps = client_with([Reply(503), Reply(429), Reply(403), Reply(200, b"ok")])
    assert c.get("x").content == b"ok"
    assert len(sleeps) == 3 and sleeps == sorted(sleeps)


def test_steady_pace():
    c = Client(per_second=50)
    c.session.get = lambda url, **kw: Reply(200, b"")
    t = time.perf_counter()
    for _ in range(11):
        c.get("x")
    assert time.perf_counter() - t >= 0.18          # 10 waits of 0.02 s, less one tick of the clock that the client goes by


def test_stops_when_blocked():
    c, sleeps = client_with([Reply(403)] * 5)
    with pytest.raises(Blocked):
        c.get("x")
    assert c.requests == 5 and len(sleeps) == 4


def test_not_found_is_not_retried():
    c, sleeps = client_with([Reply(404)])
    with pytest.raises(requests.HTTPError):
        c.get("x")
    assert not sleeps


def test_short_or_unranged_reply_is_an_error():
    c, _ = client_with([Reply(206, b"abc")])
    with pytest.raises(IOError):
        c.get_range("f", 0, 10)
    c, _ = client_with([Reply(200, b"whole file")])     # server ignored the Range header
    with pytest.raises(requests.HTTPError):
        c.get_range("f", 0, 10)


def test_api_404_means_absent_only_when_it_says_so():
    c, _ = client_with([Reply(404, b'{"message": "No Captures found for: x"}')])
    assert cdx_api(c, "CC", "http://x.org/") == []
    c, _ = client_with([Reply(404, b"<html>no such collection</html>")])
    with pytest.raises(IOError):
        cdx_api(c, "CC", "http://x.org/")


def row(key, url):
    return (f'{key} 20261201000000 {{"url": "{url}", "status": "200", "mime": "text/html", '
            f'"length": "1", "offset": "0", "filename": "f"}}\n')


def test_cluster_lookup_across_block_boundaries(tmp_path):
    keys = [f"org,a)/{n:03d}" for n in range(9)]
    # /005 has three captures spread over blocks 2 and 3; block 3 *starts* with the wanted key.
    rows = [row(k, "http://a.org/" + k[-3:]) for k in keys[:6]] + \
           [row(keys[5], "http://a.org/005")] * 2 + [row(k, "http://a.org/" + k[-3:]) for k in keys[6:]]
    blob, lines = b"", []
    for n in range(0, len(rows), 3):
        block = gzip.compress("".join(rows[n:n + 3]).encode())
        head = " ".join(rows[n].split(" ")[:2])
        lines.append(f"{head}\tcdx-0.gz\t{len(blob)}\t{len(block)}\t{n // 3 + 1}")
        blob += block
    (tmp_path / "index").mkdir()
    (tmp_path / "index" / "CC.cluster.idx").write_text("\n".join(lines) + "\n", newline="\n")
    c = Client()
    c.get_range = lambda path, offset, length: blob[offset:offset + length]
    index = ClusterIndex(c, "CC", tmp_path)
    for n in range(9):
        assert len(index.lookup(f"https://www.a.org/{n:03d}/")) == (3 if n == 5 else 1)
    for absent in ("http://a.org/0045", "http://0.org/", "http://z.org/"):
        assert index.lookup(absent) == []


def test_choose_skips_redirects_and_takes_newest():
    caps = [{"status": 200, "timestamp": "1"}, {"status": 200, "timestamp": "2"},
            {"status": 301, "timestamp": "3"}]
    assert choose(caps)["timestamp"] == "2"
    assert choose(caps[2:]) is None


def warc(body, ctype):
    out = io.BytesIO()
    w = WARCWriter(out, gzip=True)
    w.write_record(w.create_warc_record(
        "http://a.org/", "response", payload=io.BytesIO(body),
        http_headers=StatusAndHeaders("200 OK", [("Content-Type", ctype)], protocol="HTTP/1.1")))
    return out.getvalue()


def test_record_encoding_and_cache(tmp_path):
    para = "<p>" + "Le café où l'élève étudiait est fermé depuis l'été dernier. " * 5 + "</p>"
    page = f"<html><head><title>Été</title></head><body><article>{para * 3}</article></body></html>"
    raw = warc(page.encode("windows-1252"), "text/html; charset=windows-1252")
    c = Client()
    calls = []
    c.get_range = lambda *a: calls.append(a) or raw
    cap = {"filename": "x/CC-1.warc.gz", "offset": 7, "length": len(raw)}
    cache = Cache(tmp_path / "cache", Budget(tmp_path, tmp_path))
    record = fetch(c, cap, cache)
    assert record.digest_ok
    page = read_page(record.body, "http://a.org/x", "windows-1252")
    assert page["title"] == "Été" and "élève étudiait" in plain_text(page["blocks"])
    assert fetch(c, cap, cache).cached and len(calls) == 1
