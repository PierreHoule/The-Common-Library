"""Changes by hand: slips, undoing, the bin, collections and volumes that are the same."""

import json

import numpy as np
import pytest

from commonlibrary.catalogue import Catalogue
from commonlibrary.curation import Curation, Refused, prefix_for
from commonlibrary.editions import compare, pieces
from commonlibrary.extract import read_page
from commonlibrary.reading import Reading
from fakecrawl import Reader, article

POEM = "The heron stands in the cold river at first light and waits for the silver fish that never come. " * 6


def page(url, body):
    return read_page(body, url, "UTF-8") | {"pages": None, "searchable": True, "incomplete": False, "note": None, "url": url, "truncated": False}


@pytest.fixture
def desk(tmp_path):
    """Two collections and nine volumes, two of which say the same."""
    c = Catalogue(tmp_path)
    chosen, wild = c.collection("Selected Collection", "S"), c.collection("Cabinet of the Ordinary Web", "C")
    texts = [article(f"Essay {n}", 40 + n) for n in range(5)] + [f"<html><head><title>{t}</title></head><body><article><h1>{t}</h1><p>{POEM}{end}</p></article></body></html>".encode()
                                                                for t, end in (("The Heron", ""), ("The Heron, again", "Printed twice."))] + [article(f"Odd {n}", 70 + n) for n in range(2)]
    with c.db as db:
        for n, body in enumerate(texts):
            url = f"http://{'odd' if n > 6 else 'essay'}.test/{n}"
            c.add(db, wild if n > 6 else chosen, "NOW", {"key": f"test,{n})/", "timestamp": "20261201000000", "filename": f"f{n}", "offset": 0, "length": 9, "digest": f"D{n}",
                                                        "mime": "text/html", "languages": "eng"}, page(url, body))
    reader = Reader()
    c.index(reader, lambda v, t, u: {"topics": [("Literature", 0.4 if "4" in x else 0.9) for x in u], "formats": [("Creative Writing", 0.8)] * len(u)})
    Reading(c)
    yield Curation(c)
    c.close_all()


def do(desk, change, to=None, **which):
    return desk.confirm(desk.draw(change, to, **which)["slip"])


def test_nothing_happens_before_the_slip_is_confirmed(desk):
    slip = desk.draw("withdraw", volumes=[1, 2, 99])
    assert slip["count"] == 2 and slip["said"] == "2 volumes to the bin" and slip["some"] == ["Essay 0", "Essay 1"] and not slip["final"]
    assert len(desk.catalogue.spines()["books"]) == 9
    desk.confirm(slip["slip"])
    assert len(desk.catalogue.spines()["books"]) == 7
    with pytest.raises(Refused):
        desk.confirm(slip["slip"])                                  # a slip works once
    with pytest.raises(Refused):
        desk.confirm("made up")
    with pytest.raises(Refused):
        desk.draw("withdraw", volumes=[99])


def test_a_slip_covers_what_it_counted_and_no_more(desk):
    slip = desk.draw("topic", "Religion", asked={"site": "essay.test", "topic": "Literature"})
    assert slip["count"] == 7
    do(desk, "topic", "Games", volumes=[8])
    assert desk.confirm(slip["slip"])["count"] == 7
    assert desk.catalogue.summaries([8])[8]["topic"] == "Games"


def test_every_change_can_be_undone_in_turn(desk):
    before = desk.catalogue.spines()
    acts = [do(desk, "topic", "Religion", volumes=[1, 2])["act"], do(desk, "topic", "Games", volumes=[2])["act"], do(desk, "format", "News Article", volumes=[1])["act"],
            do(desk, "place", "basement", volumes=[3])["act"], do(desk, "collection", 2, volumes=[4, 5])["act"], do(desk, "withdraw", volumes=[6])["act"]]
    after = desk.catalogue.summaries(range(1, 7))
    assert (after[2]["topic"], after[1]["format"], after[3]["basement"], after[4]["shelfmark"], bool(after[6]["withdrawn"])) == ("Games", "News Article", 1, "C-000004", True)
    with pytest.raises(Refused, match="First undo"):
        desk.undo(acts[0])                                          # volume 2 was moved again since
    for act in reversed(acts):
        desk.undo(act)
    assert desk.catalogue.spines() == before and all(a["undone"] for a in desk.acts())
    with pytest.raises(Refused):
        desk.undo(acts[0])


def test_the_basement_takes_my_word_both_ways(desk):
    do(desk, "topic", "Adult Content", volumes=[1])
    assert [v["id"] for v in desk.find({"place": "basement"})["volumes"]] == [1]
    do(desk, "place", "open", volumes=[1])
    assert desk.find({"place": "basement"})["count"] == 0
    do(desk, "place", None, volumes=[1])
    assert desk.find({"place": "basement"})["count"] == 1


def test_the_bin_empties_for_good_and_only_the_bin(desk):
    do(desk, "withdraw", volumes=[1, 2])
    slip = desk.draw("empty")
    assert slip["final"] and slip["count"] == 2 and "for good" in slip["said"]
    do(desk, "restore", volumes=[2])                                # taken out after the slip was drawn up
    do(desk, "withdraw", volumes=[3])                               # and one more put in
    assert desk.confirm(slip["slip"])["count"] == 1
    assert {v["id"] for v in desk.find({"place": "bin"})["volumes"]} == {3} and not desk.catalogue.summaries([1])
    assert desk.catalogue.db.execute("SELECT count(*) FROM words WHERE words MATCH 'essay'").fetchone()[0] == 4


def test_what_is_withdrawn_is_not_found_nor_acquired_again(desk):
    from commonlibrary.search import Search
    search = Search(desk.catalogue, None)
    search._embedder = Reader()
    assert search("heron")["results"]
    do(desk, "withdraw", asked={"words": "heron"})
    assert not [r for r in search("heron")["results"] if "Heron" in r["title"]] and search.tally("heron") == 0
    assert desk.catalogue.has({"filename": "f5", "offset": 0, "digest": "D5"}, "NOW") == "in the bin"


def test_collections_come_and_go(desk):
    n = desk.create("  Birds of   the River ")
    made = next(c for c in desk.collections() if c["id"] == n)
    assert (made["name"], made["prefix"], made["level"], made["held"]) == ("Birds of the River", "BR", 0, 0)
    for name in ("birds of the river", "", "x" * 61):
        with pytest.raises(Refused):
            desk.create(name)
    do(desk, "collection", n, volumes=[6, 7])
    assert desk.catalogue.summaries([6])[6]["shelfmark"] == "BR-000006"
    desk.amend(n, "River Birds", 1)
    spines = desk.catalogue.spines()
    assert [b[0] for b in spines["books"] if b[1] == "BR"] == [6, 7] and all(b[2] == 1 for b in spines["books"] if b[1] == "BR")
    with pytest.raises(Refused, match="still holds"):
        desk.dissolve(n)
    with pytest.raises(Refused):
        desk.dissolve(1)
    do(desk, "collection", 1, volumes=[6, 7])
    desk.dissolve(n)
    assert len(desk.collections()) == 2
    with pytest.raises(Refused, match="no longer exists"):
        desk.undo(desk.acts()[0]["id"])


def test_shelfmarks_are_never_shared():
    taken = {"S", "C"}
    for name in ("Birds", "Birds of Prey", "Bird Paintings", "Les Oiseaux", "Œuvres", "鳥", "Étoiles", "B", "Birds", "Birds") * 4:
        p = prefix_for(name, taken)
        assert p not in taken and 2 <= len(p) <= 3 and p.isascii() and p.isalpha() and p.isupper()
        taken.add(p)


def test_volumes_that_say_the_same_are_found_and_merged(desk):
    c = desk.catalogue
    assert desk.scan() == 1
    pair = desk.twins()["pairs"][0]
    assert (pair["a"]["id"], pair["b"]["id"]) == (6, 7) and pair["likeness"] > 0.8
    mark = Reading(c).mark("http://essay.test/6", "20261201000000", 7, "The Heron, again", "text", 5, "the cold river", "Lovely")
    act = desk.merge(6, 7, keep=6)["act"]
    gone = c.summaries([7])[7]
    assert gone["withdrawn"] and gone["merged"] == 6 and desk.twins()["count"] == 0
    [followed] = Reading(c).about("http://essay.test/5", "20261201000000")["marks"]
    assert followed["id"] == mark["id"] and followed["volume"] == 6 and followed["note"] == "Lovely"
    desk.undo(act)
    assert not c.summaries([7])[7]["withdrawn"] and Reading(c).about("http://essay.test/6", "20261201000000")["marks"][0]["volume"] == 7
    desk.merge(6, 7, keep=None)                                     # "they are different" is remembered
    assert desk.scan() == 1 and desk.twins()["count"] == 0
    with pytest.raises(Refused):
        desk.merge(6, 6, keep=6)


def test_the_least_certain_come_first(desk):
    found = desk.find({"doubtful": True})
    assert [v["title"] for v in found["volumes"]] == ["Essay 4"]
    do(desk, "topic", "Literature", volumes=[found["volumes"][0]["id"]])
    assert desk.find({"doubtful": True})["count"] == 0              # what I have decided is not in doubt


def test_two_editions_compared():
    old, new = ({"blocks": page("http://a.test/", f"<html><body><article><h1>Tides</h1><p>{POEM}</p><p>The moon pulls the water {w} each day, as sailors know.</p><p>{e}</p></article></body></html>".encode())["blocks"]}
                for w, e in (("twice", "The harbour master kept a table of the tides for ninety years."), ("two times", "A new pier was built across the bay by a company from Hull.")))
    d = compare(old, new)
    assert d["same"] >= 1 and d["gone"] == d["come"] == 2
    changed = next(p["pieces"] for p in d["parts"] if "pieces" in p)
    assert ("-", "twice") in changed and "".join(t for s, t in changed if s != "-").startswith("The moon pulls the water two times each day")
    assert pieces("a b", "a b") == [("=", "a b")]
    json.dumps(d)
    assert np.isclose(sum(len(t) for s, t in pieces("one two", "one three") if s != "+"), 7)
