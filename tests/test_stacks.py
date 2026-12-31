"""The Closed Stacks: a small index in Parquet, written as Common Crawl writes it, and every place in it."""

import gzip
import random
import sqlite3
from datetime import datetime, timezone
from types import SimpleNamespace

import pyarrow as pa
import pyarrow.parquet as pq
import pytest

from commonlibrary.index import url_key
from commonlibrary.net import DATA
from commonlibrary.stacks import NoPlan, Stacks, label

CRAWL = "CC-MAIN-2026-51"
FILE = "cc-index/table/cc-main/warc/crawl={}/subset=warc/part-{:05d}-0f3c.c000.gz.parquet"


def stamp(ms):
    return datetime.fromtimestamp(ms // 1000, timezone.utc).strftime("%Y%m%d%H%M%S")


def pages_():
    """1,900 addresses in the order of their keys, some held twice, a run of copies in the middle, a few restricted."""
    dice, out = random.Random(7), []
    for n in range(1500):
        host = dice.choice(["a.test", "news.b.test", "c.example", "long.d.example", "e.org"])
        out.append(f"https://{host}/{dice.choice(['x', 'story', 'very/' * 12 + 'deep'])}/{n}?q=é{n % 7}")
    out += dice.sample(out, 60) + ["https://middle.example/"] * 340
    out += ["https://www.pornhub.com/", "https://xvideos.com/one"]
    rows = [(url_key(u), u, 1_796_000_000_000 + dice.randrange(10**9), dice.choice(["text/html", "application/pdf", None]), dice.choice(["eng", "fra,eng", None]),
             dice.randrange(300, 900_000), dice.choice([None, None, None, "length"])) for u in out]
    return sorted(rows, key=lambda r: (r[0], r[2]))


class Files:
    """The one server, with nothing but whole files behind it."""

    def __init__(self, files):
        self.files, self.asked = files, []

    def get(self, url, ok=(200,), headers=None):
        if url.endswith("cc-index-table.paths.gz"):
            return SimpleNamespace(content=gzip.compress("\n".join([*self.files, "cc-index/x/subset=robotstxt/part-0"]).encode()))
        data, want = self.files[url.removeprefix(DATA)], int(headers["Range"].removeprefix("bytes=-"))
        self.asked.append(min(want, len(data)))
        return SimpleNamespace(content=data[-want:], headers={"Content-Range": f"bytes x-y/{len(data)}"})

    def get_range(self, path, start, length):
        self.asked.append(length)
        return self.files[path][start:start + length]


NAMES = ["url_surtkey", "url", "fetch_time", "content_mime_detected", "content_languages", "warc_record_length", "content_truncated"]
KINDS = [pa.string(), pa.string(), pa.timestamp("ms", tz="UTC"), pa.string(), pa.string(), pa.int32(), pa.string()]


def build(folder, rows, cuts, group=250, version="1.0"):
    """Files whose numbers do not follow the order of the keys, each in groups of `group` rows and pages of 50. And their ranges."""
    files, ranges = {}, []
    for k, number in enumerate((2, 0, 1)):
        part, name = rows[cuts[k]:cuts[k + 1]], FILE.format(CRAWL, number)
        table = pa.table([pa.array(c, t) for c, t in zip(zip(*part), KINDS)], names=NAMES)
        pq.write_table(table, folder / "one.parquet", row_group_size=group, compression="gzip", write_page_index=True, data_page_version=version,
                       use_dictionary=NAMES[3:5] + NAMES[6:], data_page_size=1, write_batch_size=50, version="1.0")
        files[name] = (folder / "one.parquet").read_bytes()
        ranges += [(name, n, part[i][0], part[min(i + group, len(part)) - 1][0], len(part[i:i + group]), 0) for n, i in enumerate(range(0, len(part), group))]
    return files, ranges


def draw(folder, ranges):
    """The ranges as the library keeps them once it has fetched them."""
    (folder / "index").mkdir(exist_ok=True)
    db = sqlite3.connect(folder / "index" / f"{CRAWL}.parquet-ranges.sqlite")
    db.execute("CREATE TABLE row_group (file TEXT, n INT, first TEXT, last TEXT, rows INT, bytes INT)")
    db.execute("CREATE TABLE whole (made TEXT)")
    db.executemany("INSERT INTO row_group VALUES (?,?,?,?,?,?)", ranges)
    db.commit()
    db.close()


@pytest.fixture(scope="module", params=["1.0", "2.0"])
def shelves(request, tmp_path_factory):
    folder, rows = tmp_path_factory.mktemp("stacks"), pages_()
    cuts = [0, 700, 1400, len(rows)]
    files, ranges = build(folder, rows, cuts, version=request.param)
    draw(folder, ranges)
    return SimpleNamespace(folder=folder, rows=rows, files=files, cuts=cuts, ranges=ranges)


@pytest.fixture
def stacks(shelves):
    return Stacks(Files(shelves.files), CRAWL, shelves.folder)


def place(shelves, n):
    floor = max(k for k in range(3) if shelves.cuts[k] <= n)
    return floor, (n - shelves.cuts[floor]) // 250, (n - shelves.cuts[floor]) % 250


def test_the_building_follows_the_keys_and_not_the_numbers_of_the_files(shelves, stacks):
    plan = stacks.plan()
    assert plan["ready"] and plan["volumes"] == len(shelves.rows) and [len(f) for f in plan["floors"]] == [3, 3, 3]
    keys = [k for f in plan["floors"] for _, first, last in f for k in (first, last) if k]
    assert keys == sorted(keys) and all(")" not in k and "/" not in k for k in keys)


def test_every_row_can_be_read_at_its_place_and_restricted_ones_say_nothing(shelves, stacks):
    read = [row for f in range(3) for a in range(3) for row in stacks.rows(f, a, 0, 4096)]
    assert len(read) == len(shelves.rows)
    hidden = 0
    for got, (_, url, at, mime, lang, size, cut) in zip(read, shelves.rows, strict=True):
        if got[0] is None:
            hidden += 1
            assert got == [None, None, None, None, size, False] and ("pornhub" in url or "xvideos" in url)
        else:
            assert got == [url, stamp(at), mime, lang, size, cut is not None]
    assert hidden == 2


def test_any_slice_equals_the_same_slice_of_the_whole(shelves, stacks):
    dice = random.Random(3)
    for _ in range(60):
        f, a, first, count = dice.randrange(3), dice.randrange(3), dice.randrange(250), dice.randrange(1, 130)
        start = shelves.cuts[f] + a * 250 + first
        end = min(start + count, shelves.cuts[f] + (a + 1) * 250, shelves.cuts[f + 1])
        assert [r[4] for r in stacks.rows(f, a, first, count)] == [r[5] for r in shelves.rows[start:max(start, end)]]
    assert stacks.rows(0, 0, 250, 10) == [] and stacks.rows(0, 0, 9999, 10) == []


def test_every_address_is_found_where_it_stands_and_every_copy_by_its_date(shelves, stacks):
    for n, (_, url, at, *_rest) in enumerate(shelves.rows):
        if n % 7 and url.count("/") > 3:                  # all of the copies, and every seventh of the others
            continue
        found = stacks.find(url, stamp(at))
        f, a, r = place(shelves, n)
        there = shelves.rows[shelves.cuts[found["floor"]] + found["aisle"] * 250 + found["row"]]
        assert found["held"] and there[1] == url and stamp(there[2]) == stamp(at)
        assert found["copies"] == sum(row[0] == there[0] for row in shelves.rows)
        assert found["place"] == label(found["floor"], found["aisle"], found["row"])
        if stamp(at) not in {stamp(row[2]) for k, row in enumerate(shelves.rows) if row[1] == url and k != n}:
            assert (found["floor"], found["aisle"], found["row"]) == (f, a, r)


def test_the_same_place_every_time_and_from_every_start(shelves, stacks):
    url = shelves.rows[900][1]
    other = Stacks(Files(shelves.files), CRAWL, shelves.folder)
    other.rows(2, 1, 0, 50)
    assert stacks.find(url) == other.find(url) == stacks.find(url)


def test_an_absent_address_has_the_place_where_it_would_stand(shelves, stacks):
    dice = random.Random(5)
    for k in range(80):
        url = dice.choice(["https://a.test/x/{}zz", "https://0.aaa/{}", "https://zzz.zuerich/{}", "https://news.b.test/story/{}.5", "https://c.example/very/{}"]).format(dice.randrange(1500))
        if any(url_key(url) == r[0] for r in shelves.rows):
            continue
        found = stacks.find(url)
        n = shelves.cuts[found["floor"]] + found["aisle"] * 250 + found["row"]
        assert not found["held"] and 0 <= n < len(shelves.rows)
        assert n == 0 or shelves.rows[n - 1][0] < url_key(url) or n == len(shelves.rows) - 1
        assert shelves.rows[n][0] > url_key(url) or n == len(shelves.rows) - 1 or shelves.rows[n + 1][0] > url_key(url)


def test_a_restricted_address_has_a_place_and_says_that_it_is_restricted(stacks):
    found = stacks.find("https://www.pornhub.com/")
    assert found["held"] and found["restricted"]
    assert stacks.rows(found["floor"], found["aisle"], found["row"], 1)[0][0] is None


def test_a_written_place_is_read_and_a_wrong_one_refused(stacks):
    assert [stacks.read_place(t)["place"] for t in ("1-1-1", " 2 - 3 - 200", "3.1.7", "1/2/250")] == ["1-1-1", "2-3-200", "3-1-7", "1-2-250"]
    assert stacks.read_place("example.org") is None and stacks.read_place("https://1-1-1.test/") is None
    for wrong in ("0-1-1", "4-1-1", "1-4-1", "1-1-0", "1-1-251"):
        with pytest.raises(LookupError):
            stacks.read_place(wrong)


def test_without_a_plan_nothing_is_guessed(shelves, tmp_path):
    empty = Stacks(Files(shelves.files), CRAWL, tmp_path)
    assert not empty.ready and empty.plan()["floors"] == []
    for act in (lambda: empty.rows(0, 0, 0, 1), lambda: empty.find("https://a.test/"), lambda: empty.read_place("1-1-1")):
        with pytest.raises(NoPlan):
            act()


def test_a_long_walk_keeps_no_more_than_a_short_one(shelves, stacks):
    dice = random.Random(1)
    for _ in range(400):
        stacks.rows(dice.randrange(3), dice.randrange(3), dice.randrange(200), 50)
    assert len(stacks.recent) <= 96


def test_the_plan_is_drawn_from_the_ends_of_the_files_and_not_used_half_finished(shelves, tmp_path):
    library = Stacks(Files(shelves.files), CRAWL, tmp_path)
    assert library.build(stop=lambda: True) is False and not library.ready
    assert not Stacks(library.client, CRAWL, tmp_path).ready
    steps = []
    assert library.build(lambda done, total: steps.append((done, total))) and steps[-1] == (3, 3)
    assert library.ready and library.plan() == Stacks(Files(shelves.files), CRAWL, shelves.folder).plan()
    assert Stacks(library.client, CRAWL, tmp_path).ready
