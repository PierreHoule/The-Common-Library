"""Language-neutral hints about a page's format: how its text is laid out and what its address says."""

import re
import zlib

import numpy as np

HASHED = 256


def shape(text, url):
    lines = [l for l in text.split("\n") if l.strip()]
    n, size = max(1, len(lines)), max(1, len(text))
    lengths = np.array([len(l) for l in lines] or [0], float)
    count = lambda pattern: len(re.findall(pattern, text))
    layout = [
        np.log(size) / 10, np.log(n) / 6, np.log1p(lengths.mean()) / 6, np.log1p(np.median(lengths)) / 6,
        (lengths < 30).mean(), (lengths > 200).mean(), min(1, lengths.std() / 400),
        10 * count(r"\d") / size, 100 * count(r"\?") / size, 100 * count(r"!") / size,
        100 * count(r"[$€£¥]") / size, 100 * count(r"[\[(]\d{1,3}[\])]") / size, 100 * count(r"[«»“”\"]") / size,
        100 * count(r"[:;]") / size, 50 * count(r"https?://|www\.") / size, 10 * count(r"\b(19|20)\d\d\b") / n / 10,
        sum(l.rstrip().endswith("?") for l in lines) / n, sum(bool(re.match(r"\s*(\d+[.)]|[-•*])\s", l)) for l in lines) / n,
    ]
    rest = re.sub(r"^https?://(www\.)?", "", url.lower())
    host, _, path = rest.partition("/")
    words = ["h:" + w for w in re.split(r"[.\-]", host)] + ["p:" + w for w in re.split(r"[^a-z]+", path) if len(w) > 2]
    words += ["root"] * (not path) + ["query"] * ("?" in path) + ["dated"] * bool(re.search(r"20\d\d/\d\d?", path)) \
        + [f"depth{min(5, path.count('/'))}"] + ["slug"] * (path.count("-") >= 3)
    hashed = np.zeros(HASHED)
    for w in words:
        hashed[zlib.crc32(w.encode()) % HASHED] = 1
    return np.clip(np.concatenate([layout, 0.5 * hashed]), 0, 3).astype(np.float32)
