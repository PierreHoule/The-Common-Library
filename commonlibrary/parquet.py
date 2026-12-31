"""Just enough of the Parquet format to read single pages of a remote file.

Common Crawl's index files carry page indexes: for every page of every column, where it lies, which row it begins with, and
the smallest and largest value in it. With those, any row can be read for the price of one page, about 60 to 200 KB,
where the libraries at hand would fetch the whole column of a row group.
"""

import struct

import numpy as np
import pyarrow as pa

PLAIN, DICTIONARY = 0, (2, 8)
CODECS = {0: None, 1: "snappy", 2: "gzip", 6: "zstd"}


def thrift(data, at=0):
    """One structure in Thrift's compact encoding, as {field number: value}, and where it ends."""
    def number():
        nonlocal at
        out = shift = 0
        while True:
            byte = data[at]
            at += 1
            out |= (byte & 127) << shift
            shift += 7
            if byte < 128:
                return out

    def signed():
        n = number()
        return (n >> 1) ^ -(n & 1)

    def value(kind):
        nonlocal at
        if kind in (1, 2):
            return kind == 1
        if kind == 3:
            at += 1
            return data[at - 1]
        if kind in (4, 5, 6):
            return signed()
        if kind == 7:
            at += 8
            return struct.unpack("<d", data[at - 8:at])[0]
        if kind == 8:
            n = number()
            at += n
            return bytes(data[at - n:at])
        if kind in (9, 10):
            head = data[at]
            at += 1
            n = head >> 4
            if n == 15:
                n = number()
            if head & 15 in (1, 2):
                at += n
                return [b == 1 for b in data[at - n:at]]
            return [value(head & 15) for _ in range(n)]
        if kind == 12:
            out, field = {}, 0
            while True:
                head = data[at]
                at += 1
                if not head:
                    return out
                field = field + (head >> 4) if head >> 4 else signed()
                out[field] = value(head & 15)
        raise ValueError(f"unknown Thrift type {kind}")

    return value(12), at


class Column:
    """Where one column of one row group lies in the file."""

    def __init__(self, chunk, optional, unit):
        meta = chunk[3]
        self.kind, self.codec, self.optional, self.unit = meta[1], CODECS[meta[4]], optional, unit
        self.start = min(meta[9], meta.get(11) or meta[9])
        self.length = meta[7]
        self.end = self.start + self.length
        self.offsets, self.bounds = (chunk[4], chunk[5]), (chunk[6], chunk[7])


def footer(tail):
    """The columns of every row group, from the end of a file. None if `tail` does not reach far enough back."""
    if tail[-4:] != b"PAR1":
        raise ValueError("not a Parquet file")
    size = struct.unpack("<I", tail[-8:-4])[0]
    if size + 8 > len(tail):
        return None
    meta, _ = thrift(tail[-8 - size:-8])
    fields = {f[4].decode(): (f.get(3) == 1, {9: 1_000, 10: 1_000_000}.get(f.get(6))) for f in meta[2][1:]}
    for f in meta[2][1:]:                       # newer writers say it in another place: TIMESTAMP, unit
        if unit := f.get(10, {}).get(8, {}).get(2):
            fields[f[4].decode()] = (f.get(3) == 1, 1000 ** next(iter(unit)))
    groups = []
    for g in meta[4]:
        columns = {}
        for chunk in g[1]:
            name = chunk[3][3][0].decode()
            if 4 in chunk and 6 in chunk:
                columns[name] = Column(chunk, *fields[name])
        groups.append(columns)
    return groups


def _runs(data, width, count):
    """The hybrid of repeated values and packed bits that dictionary numbers and null flags are written in."""
    out, at, have, size = [], 0, 0, (width + 7) // 8
    while have < count:
        head = shift = 0
        while True:
            byte = data[at]
            at += 1
            head |= (byte & 127) << shift
            shift += 7
            if byte < 128:
                break
        if head & 1:
            n = (head >> 1) * 8
            bits = np.unpackbits(np.frombuffer(data, np.uint8, (head >> 1) * width, at), bitorder="little")
            out.append(bits.reshape(n, width) @ (1 << np.arange(width)) if width else np.zeros(n, np.int64))
            at += (head >> 1) * width
        else:
            n = head >> 1
            out.append(np.full(n, int.from_bytes(data[at:at + size], "little"), np.int64))
            at += size
        have += n
    return np.concatenate(out)[:count] if out else np.zeros(0, np.int64)


def _plain(data, kind, count):
    if kind == 1:
        return np.frombuffer(data, "<i4", count).tolist()
    if kind == 2:
        return np.frombuffer(data, "<i8", count).tolist()
    if kind != 6:
        raise ValueError(f"unexpected column type {kind}")
    out, at = [], 0
    for _ in range(count):
        n = int.from_bytes(data[at:at + 4], "little")
        out.append(data[at + 4:at + 4 + n])
        at += 4 + n
    return out


def pages(data, column):
    """Every value in some whole pages that follow each other. Texts come as bytes and missing ones as None."""
    out, words, at = [], None, 0
    while at < len(data):
        head, at = thrift(data, at)
        body = data[at:at + head[3]]
        at += head[3]
        if head[1] == 0:
            if column.codec:
                body = pa.decompress(body, head[2], column.codec, asbytes=True)
            count, encoding, there = head[5][1], head[5][2], None
            if column.optional:
                size = int.from_bytes(body[:4], "little")
                there = _runs(body[4:4 + size], 1, count)
                body = body[4 + size:]
        elif head[1] == 3:                      # the second kind of page keeps its null flags outside the compressed part
            info = head[8]
            count, encoding, there, levels = info[1], info[4], None, info[5] + info[6]
            if column.optional:
                there = _runs(body[info[6]:levels], 1, count)
            body = body[levels:]
            if column.codec and info.get(7, True):
                body = pa.decompress(body, head[2] - levels, column.codec, asbytes=True)
        elif head[1] == 2:
            words = _plain(pa.decompress(body, head[2], column.codec, asbytes=True) if column.codec else body, column.kind, head[7][1])
            continue
        else:
            continue
        real = int(there.sum()) if there is not None else count
        if encoding in DICTIONARY:
            if words is None:
                raise ValueError("a page came without its dictionary")
            values = [words[k] for k in _runs(body[1:], body[0], real)] if real else []
        elif encoding == PLAIN:
            values = _plain(body, column.kind, real)
        else:
            raise ValueError(f"unknown encoding {encoding}")
        if real < count:
            rest = iter(values)
            values = [next(rest) if t else None for t in there]
        out += values
    return out
