"""The painted sky over the Closed Stacks: the largest sites of the crawl, one star each.

The list of blocks that the address index is searched by (`cluster.idx`) names the first address of every 3,000 captures, in the order of
their keys. A site that begins many blocks therefore holds about 3,000 captures for each. That is close enough to rank the large ones, and
nothing has to be fetched for it. Captures are not only pages: refusals, redirects and copies count as well.
"""

import json
from collections import Counter

from .restricted import looks_adult

BLOCK = 3000                    # captures between two lines of the list
MOST = 1500                     # stars
VERSION = 1


def suffixes():
    """What names are registered under, such as `com` or `co.uk`: the public list as it came with the program, never fetched."""
    import tldextract
    return frozenset(tldextract.TLDExtract(suffix_list_urls=(), cache_dir=None).tlds)


def registered(labels, known):
    """The part of a host that somebody registered. `labels` is the host from its end: com, example, www. None for a number or a bare suffix."""
    if labels[0].isdigit():
        return None
    size, name = 1, ""
    for k, label in enumerate(labels, 1):
        above, name = name, f"{label}.{name}" if name else label
        if "!" + name in known:
            size = k - 1
            break
        if name in known or above and "*." + above in known:
            size = k
    return ".".join(reversed(labels[:size + 1])) if len(labels) > size else None


def survey(path, known=None, most=MOST):
    """The sites that begin most blocks, largest first: [name, blocks]."""
    known, sites, last, name = known or suffixes(), Counter(), None, None
    with open(path, encoding="utf-8", errors="replace") as lines:
        for line in lines:
            host = line.split(")", 1)[0].split(" ", 1)[0].split(":", 1)[0]
            if host != last:                                # one site after another, so most lines ask what the line before asked
                last, name = host, registered(host.split(","), known)
            if name:
                sites[name] += 1
    return sorted(sites.items(), key=lambda s: (-s[1], s[0]))[:most]


def sky(folder, crawl):
    """[ending, site, captures] of every star. A site that the filter would restrict keeps its star, but not its name."""
    source, saved = folder / "index" / f"{crawl}.cluster.idx", folder / "index" / f"{crawl}.sky.json"
    try:
        kept = json.loads(saved.read_text("utf-8"))
        if kept["version"] == VERSION:
            return kept["stars"]
    except (OSError, ValueError, KeyError, TypeError):
        pass
    if not source.exists():
        return []                                           # nobody has looked an address up yet; the sky is still bare
    stars = [["", None, n * BLOCK] if looks_adult(f"http://{name}/") else [name.rsplit(".", 1)[-1], name, n * BLOCK] for name, n in survey(source)]
    part = saved.with_suffix(".part")
    part.write_text(json.dumps({"version": VERSION, "stars": stars}, ensure_ascii=False), "utf-8")
    part.replace(saved)
    return stars
