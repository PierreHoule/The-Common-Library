"""Two captures of one address, side by side: what stayed, what went, what came."""

import re
from difflib import SequenceMatcher

from .extract import plain_text

LONGEST = 1500              # paragraphs compared; far beyond that the comparison would take minutes


def of(catalogue, number):
    """Every volume with the address of this one, oldest first."""
    rows = catalogue.db.execute("SELECT id FROM volume WHERE withdrawn IS NULL AND key = (SELECT key FROM volume WHERE id=?) ORDER BY captured", (number,))
    return [r[0] for r in rows]


def paragraphs(volume):
    return [" ".join(p.split()) for p in plain_text(volume["blocks"]).split("\n") if p.strip()]


def pieces(old, new):
    """[(sign, text)] within one paragraph: '=' in both, '-' only in the old one, '+' only in the new one."""
    a, b = (re.findall(r"\w+|\W+", t) for t in (old, new))
    out = []
    for tag, i, j, k, l in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            out.append(("=", "".join(a[i:j])))
        else:
            out += [(s, t) for s, t in (("-", "".join(a[i:j])), ("+", "".join(b[k:l]))) if t]
    return out


def compare(old, new):
    """{same, gone, come, parts}. Each part is a paragraph as pieces; runs of unchanged ones are only counted."""
    a, b = paragraphs(old)[:LONGEST], paragraphs(new)[:LONGEST]
    parts, same, gone, come = [], 0, 0, 0
    for tag, i, j, k, l in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            same += j - i
            parts.append({"same": j - i, "last": a[j - 1][:300]})
            continue
        left, right = a[i:j], b[k:l]
        while left and right:
            x, y = left.pop(0), right.pop(0)
            if len(x) + len(y) < 8000 and SequenceMatcher(None, x.split(), y.split(), autojunk=False).ratio() > 0.4:
                parts.append({"pieces": pieces(x, y)})
            else:
                parts += [{"pieces": [("-", x)]}, {"pieces": [("+", y)]}]
            gone, come = gone + 1, come + 1
        parts += [{"pieces": [("-", x)]} for x in left] + [{"pieces": [("+", y)]} for y in right]
        gone, come = gone + len(left), come + len(right)
    return {"same": same, "gone": gone, "come": come, "parts": parts, "short": max(len(a), len(b)) >= LONGEST}
