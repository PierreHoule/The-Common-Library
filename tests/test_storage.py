import json
import os

import pytest

from commonlibrary import storage
from commonlibrary.storage import Budget, Cache, Lock, StorageRefused, data_dir, move_data


@pytest.fixture
def root(tmp_path, monkeypatch):
    monkeypatch.delenv("COMMON_LIBRARY_DATA", raising=False)
    root = tmp_path / "project"
    (root / "data" / "index").mkdir(parents=True)
    (root / "data" / "index" / "map").write_bytes(b"m" * 500)
    (root / "data" / "notes.txt").write_bytes(b"n" * 300)
    return root


def test_budget_counts_everything_and_refuses(root):
    (root / ".venv").mkdir()
    (root / ".venv" / "lib").write_bytes(b"x" * 200)
    b = Budget(root / "data", root, limit=1500, warn=400)
    assert b.used() == 1000
    b.require(500)
    with pytest.raises(StorageRefused):
        b.require(501)
    assert not b.report()["warning"]
    b.added(200)
    assert b.report()["warning"]


def test_without_a_limit_only_the_drive_sets_a_bound(root, tmp_path, monkeypatch):
    GB = storage.GB
    monkeypatch.setattr(storage.shutil, "disk_usage", lambda path: type("Usage", (), {"free": 30 * GB}))
    b = Budget(root / "data", root)
    b.require(28 * GB)
    with pytest.raises(StorageRefused, match="only 30.0 GB free"):
        b.require(28 * GB + 1)
    r = b.report()
    assert (r["used"], r["left"], r["warning"]) == (800, 28 * GB, False)
    monkeypatch.setattr(storage.shutil, "disk_usage", lambda path: type("Usage", (), {"free": 11 * GB}))
    assert b.report()["left"] == 9 * GB and b.report()["warning"]
    elsewhere = tmp_path / "drive"                          # books on another drive are part of the library too
    elsewhere.mkdir()
    (elsewhere / "book").write_bytes(b"b" * 50)
    assert Budget(elsewhere, root).used() == 850


def test_cache_stays_under_its_cap_oldest_first(root):
    b = Budget(root / "data", root)
    c = Cache(root / "data" / "cache", b, limit=250)
    for n, name in enumerate(("a", "b", "c")):
        c.put(f"records/{name}", bytes(100))
        os.utime(c.folder / "records" / name, ns=(n * 10**9, n * 10**9)) if (c.folder / "records" / name).exists() else None
    assert c.get("records/a") is None and c.get("records/b") and c.get("records/c")
    assert c.total == 200 == storage.size_of(c.folder)
    assert b.used() == 1000
    c.put("huge", bytes(251))
    assert c.get("huge") is None and c.total == 200


def test_cache_refuses_when_project_is_full(root):
    c = Cache(root / "data" / "cache", Budget(root / "data", root, limit=850))
    with pytest.raises(StorageRefused):
        c.put("x", bytes(100))
    assert c.total == 0


def test_move_and_move_back(root, tmp_path):
    target = tmp_path / "drive" / "Library"
    assert move_data(target, root) == (2, 800)
    assert data_dir(root) == target
    assert (target / "index" / "map").read_bytes() == b"m" * 500
    assert not (root / "data").exists()
    assert not Budget(target, root).data_inside
    move_data(root / "data", root)
    assert data_dir(root) == root / "data" and (root / "data" / "notes.txt").exists()


def test_failed_copy_leaves_the_original_alone(root, tmp_path, monkeypatch):
    target = tmp_path / "drive"
    real = storage._digest
    monkeypatch.setattr(storage, "_digest", lambda p: "wrong" if target in p.parents else real(p))
    with pytest.raises(StorageRefused):
        move_data(target, root)
    assert (root / "data" / "notes.txt").exists() and (root / "data" / "index" / "map").exists()
    assert not target.exists() and not (root / "settings.json").exists()


def test_move_refusals(root, tmp_path):
    full = tmp_path / "full"
    full.mkdir()
    (full / "mine.txt").write_text("keep")
    for bad in (full, root / "data" / "inner", root, root / "elsewhere"):
        with pytest.raises(StorageRefused):
            move_data(bad, root)
    assert (full / "mine.txt").read_text() == "keep"
    with Lock(root / "data"), pytest.raises(StorageRefused, match="already running"):
        move_data(tmp_path / "new", root)
    assert (root / "data" / "notes.txt").exists()


def test_missing_configured_drive_is_an_error_not_a_new_folder(root, tmp_path):
    (root / "settings.json").write_text(json.dumps({"data_dir": str(tmp_path / "unplugged")}))
    with pytest.raises(StorageRefused, match="not available"):
        data_dir(root)
    assert not (tmp_path / "unplugged").exists()
