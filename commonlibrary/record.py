"""Fetch one WARC record by range request and verify it."""

import io
from dataclasses import dataclass
from pathlib import Path

from warcio.archiveiterator import ArchiveIterator


@dataclass
class Record:
    url: str
    date: str
    status: str
    content_type: str
    truncated: str | None
    digest_ok: bool | None
    body: bytes
    cached: bool = False


def parse(raw):
    record = next(iter(ArchiveIterator(io.BytesIO(raw), check_digests=True)))
    body = record.content_stream().read()
    http = record.http_headers
    return Record(
        url=record.rec_headers.get_header("WARC-Target-URI"),
        date=record.rec_headers.get_header("WARC-Date"),
        status=http.get_statuscode() if http else "",
        content_type=(http.get_header("Content-Type") or "") if http else "",
        truncated=record.rec_headers.get_header("WARC-Truncated"),
        digest_ok=record.digest_checker.passed,
        body=body,
    )


def file_name(cap):
    return f"records/{Path(cap['filename']).name.removesuffix('.warc.gz')}/{cap['offset']}.warc.gz"


def fetch(client, cap, cache=None):
    name = file_name(cap)
    raw = cache.get(name) if cache else None
    cached = raw is not None
    if not cached:
        raw = client.get_range(cap["filename"], cap["offset"], cap["length"])
    record = parse(raw)
    if cache and not cached:
        cache.put(name, raw)
    record.cached = cached
    return record
