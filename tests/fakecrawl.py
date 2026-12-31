"""A crawl small enough to hold in memory: a map, blocks of index rows and page records, served as Common Crawl serves them."""

import gzip
import hashlib
import io
import json
import threading

import numpy as np
from warcio.statusandheaders import StatusAndHeaders
from warcio.warcwriter import WARCWriter

from commonlibrary.index import url_key
from commonlibrary.net import CDX_API, DATA

STAMP = "20261201000000"


def article(title, seed, words=90):
    """A page of prose that differs from every other."""
    stock = "river lantern mountain copper violin harbour winter theorem garden engine paper sparrow marble telescope kitchen forest".split()
    dice = np.random.default_rng(seed)
    text = "".join("<p>" + " ".join(dice.choice(stock, 40)).capitalize() + f" {title}.</p>" for _ in range(max(1, words // 40)))
    return f"<html><head><title>{title}</title></head><body><article><h1>{title}</h1>{text}</article></body></html>".encode()


def warc(url, body, mime="text/html"):
    out = io.BytesIO()
    w = WARCWriter(out, gzip=True)
    w.write_record(w.create_warc_record(url, "response", payload=io.BytesIO(body),
                                        http_headers=StatusAndHeaders("200 OK", [("Content-Type", mime)], protocol="HTTP/1.1")))
    return out.getvalue()


class Crawl:
    """`pages`: (address, body, fields that differ). `per_block` rows go in each block of the index."""

    def __init__(self, name, pages, per_block=40, stamp=STAMP):
        self.name, self.records, rows = name, {}, []
        for n, (url, body, more) in enumerate(pages):
            mime = more.get("mime", "text/html")
            record = warc(url, body, mime) if body is not None else b""
            self.records[f"{name}/{name}-w{n}"] = record
            rows.append((url_key(url), more.get("timestamp", stamp), json.dumps({
                "url": url, "mime": mime, "mime-detected": mime, "status": str(more.get("status", 200)), "digest": more.get("digest") or hashlib.sha1(body or url.encode()).hexdigest(),
                "length": str(len(record)), "offset": "0", "filename": f"{name}/{name}-w{n}", "charset": "UTF-8", "languages": more.get("languages", "eng"),
                **{k: more[k] for k in ("truncated", "redirect") if k in more}})))
        rows.sort()
        self.prefix, self.index, lines, at = f"cc-index/collections/{name}/indexes/", b"", [], 0
        for n, start in enumerate(range(0, len(rows), per_block)):
            part = rows[start:start + per_block]
            packed = gzip.compress("".join(f"{k} {t} {d}\n" for k, t, d in part).encode())
            lines.append(f"{part[0][0]} {part[0][1]}\tcdx-00000.gz\t{at}\t{len(packed)}\t{n + 1}\n")
            self.index += packed
            at += len(packed)
        self.map = "".join(lines).encode()


class Net:
    """The two servers of Common Crawl. `at`: file name to an exception, or to something to call before answering."""

    def __init__(self, *crawls, at=None):
        self.crawls, self.at, self.asked, self.lock = {c.name: c for c in crawls}, at or {}, [], threading.Lock()

    def get(self, url, **_):
        with self.lock:
            self.asked.append(url)
        if url == CDX_API + "collinfo.json":
            content = json.dumps([{"id": n, "name": n} for n in sorted(self.crawls, reverse=True)]).encode()
        else:
            name = url.removeprefix(DATA).split("/")[2]
            content = self.crawls[name].map
        return type("Reply", (), {"content": content, "json": lambda self: json.loads(content)})()

    def get_range(self, path, offset, length):
        with self.lock:
            self.asked.append(path)
        if (trouble := self.at.get(path)) is not None:
            if isinstance(trouble, BaseException):
                raise trouble
            trouble()
        for c in self.crawls.values():
            if path.startswith(c.prefix):
                return c.index[offset:offset + length]
            if path in c.records:
                return c.records[path]
        raise OSError(path)


class Reader:
    """Stands in for the embedding model: a vector from the words, so that like texts lie near each other."""
    name, dimension = "fake", 384

    def passages(self, texts):
        out = np.zeros((len(texts), 384), np.float32)
        for row, t in zip(out, texts):
            for w in t.lower().split():
                row[int(hashlib.md5(w.strip(".,").encode()).hexdigest(), 16) % 384] += 1
        return out / np.linalg.norm(out, axis=1, keepdims=True)

    def query(self, text):
        return self.passages([text])[0]


def sorter(vectors, texts, urls):
    return {"topics": [("Science & Tech.", 0.9)] * len(urls), "formats": [("Knowledge Article", 0.8)] * len(urls)}
