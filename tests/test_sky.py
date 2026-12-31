"""The painted sky: which sites are its stars, and how large."""

import json

import pytest

from commonlibrary import sky as painting
from commonlibrary.sky import BLOCK, registered, sky, suffixes, survey

CRAWL = "CC-MAIN-2026-51"


@pytest.fixture(scope="module")
def known():
    return suffixes()


def index(folder, hosts):
    """A list of blocks as Common Crawl writes it. `hosts`: the host of each block, from its end."""
    (folder / "index").mkdir(exist_ok=True)
    path = folder / "index" / f"{CRAWL}.cluster.idx"
    path.write_text("".join(f"{h})/page/{n} 20261201000000\tcdx-00000.gz\t{n * 9}\t9\t{n + 1}\n" for n, h in enumerate(hosts)), "utf-8", newline="\n")
    return path


@pytest.mark.parametrize("host, name", [
    ("com,example", "example.com"), ("com,example,www,a", "example.com"), ("uk,co,bbc,news", "bbc.co.uk"), ("uk,co", None), ("com", None),
    ("jp,kawasaki,city,www", "city.kawasaki.jp"), ("jp,kawasaki,foo,bar", "bar.foo.kawasaki.jp"), ("jp,kawasaki,foo", None),
    ("com,blogspot,somebody", "blogspot.com"), ("xn--p1ai,foo", "foo.xn--p1ai"), ("127,0,0,1", None), ("localhost", None)])
def test_a_site_is_what_somebody_registered(known, host, name):
    assert registered(host.split(","), known) == name


def test_the_largest_sites_come_first_and_ports_and_numbers_are_no_sites(tmp_path, known):
    path = index(tmp_path, ["1,2,3,4"] * 9 + ["com,example"] * 3 + ["com,example,www:8080"] * 2 + ["fr,un"] * 4 + ["fr,deux"] * 4 + ["uk,co,shop"])
    assert survey(path, known) == [("example.com", 5), ("deux.fr", 4), ("un.fr", 4), ("shop.co.uk", 1)]
    assert survey(path, known, most=2) == [("example.com", 5), ("deux.fr", 4)]


def test_a_restricted_site_keeps_its_star_and_not_its_name(tmp_path):
    index(tmp_path, ["com,pornhub,www"] * 5 + ["org,example"] * 2)
    assert sky(tmp_path, CRAWL) == [["", None, 5 * BLOCK], ["org", "example.org", 2 * BLOCK]]
    assert "pornhub" not in (tmp_path / "index" / f"{CRAWL}.sky.json").read_text("utf-8")


def test_it_is_worked_out_once_and_again_if_the_result_is_damaged(tmp_path, monkeypatch):
    index(tmp_path, ["org,example"] * 2)
    first, saved = sky(tmp_path, CRAWL), tmp_path / "index" / f"{CRAWL}.sky.json"
    monkeypatch.setattr(painting, "survey", lambda *a: pytest.fail("worked out a second time"))
    assert sky(tmp_path, CRAWL) == first
    monkeypatch.undo()
    for damage in ("", "[]", '{"version": 0, "stars": []}', '{"version": 1}'):
        saved.write_text(damage, "utf-8")
        assert sky(tmp_path, CRAWL) == first and json.loads(saved.read_text("utf-8"))["stars"] == first


def test_without_the_list_the_sky_is_bare_and_nothing_is_kept(tmp_path):
    assert sky(tmp_path, CRAWL) == [] and not (tmp_path / "index").exists()
    index(tmp_path, ["org,example"])
    assert len(sky(tmp_path, CRAWL)) == 1
