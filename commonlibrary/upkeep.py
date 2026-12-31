"""Back-ups of the catalogue, and an account of the space that everything takes.

A back-up is one zip file with the catalogue and its vectors, and a list of checksums. Page records, models and index maps
are not in it, because all of them can be downloaded again. Restoring checks every sum before anything is replaced.
"""

import hashlib
import json
import re
import sqlite3
import zipfile
from datetime import datetime, timezone

from .storage import ROOT, StorageRefused, size_of

PARTS = ("catalogue.sqlite", "embeddings.f16")
NAME = re.compile(r"library-\d{8}-\d{6}(-before-restoring)?\.zip")


def sum_of(file, report=lambda n: None):
    digest = hashlib.sha256()
    while part := file.read(1 << 20):
        digest.update(part)
        report(len(part))
    return digest.hexdigest()


def backup(library, report=lambda done, total: None, stop=lambda: False, mark=""):
    """Write a back-up. Returns its name, or None if it was called off."""
    folder, source = library.folder / "backups", library.catalogue.folder
    size = sum((source / p).stat().st_size for p in PARTS if (source / p).exists())
    library.budget.require(2 * size)                                       # a plain copy exists for a moment beside the zip
    folder.mkdir(exist_ok=True)
    name = f"library-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}{mark}.zip"
    copy, part = folder / "catalogue.part", folder / (name + ".part")
    try:
        with library.catalogue.writing:                                    # so that the vectors belong to the rows
            with sqlite3.connect(copy) as target:
                library.catalogue.db.backup(target)
            target.close()
            vectors = library.catalogue.vectors_path.read_bytes() if library.catalogue.vectors_path.exists() else b""
        manifest, done = {"made": datetime.now(timezone.utc).isoformat(timespec="seconds"), "crawl": library.crawl, "sums": {},
                          "volumes": library.catalogue.db.execute("SELECT count(*) FROM volume").fetchone()[0]}, 0
        with zipfile.ZipFile(part, "w", zipfile.ZIP_DEFLATED, compresslevel=1) as z:
            with open(copy, "rb") as f, z.open(PARTS[0], "w", force_zip64=True) as out:
                digest = hashlib.sha256()
                while block := f.read(1 << 20):
                    if stop():
                        return None
                    out.write(block)
                    digest.update(block)
                    report(done := done + len(block), size)
            manifest["sums"][PARTS[0]] = digest.hexdigest()
            z.writestr(PARTS[1], vectors)
            manifest["sums"][PARTS[1]] = hashlib.sha256(vectors).hexdigest()
            z.writestr("manifest.json", json.dumps(manifest))
        with zipfile.ZipFile(part) as z:                                   # a back-up that cannot be read back is none
            _verify(z)
        part.replace(folder / name)
        library.budget.added((folder / name).stat().st_size)
        return name
    finally:
        copy.unlink(missing_ok=True)
        part.unlink(missing_ok=True)


def _verify(z):
    try:
        manifest = json.loads(z.read("manifest.json"))
        for p in PARTS:
            with z.open(p) as f:
                if sum_of(f) != manifest["sums"][p]:
                    raise ValueError
        return manifest
    except (KeyError, ValueError, TypeError, zipfile.BadZipFile, OSError, EOFError):
        raise StorageRefused("That back-up is damaged. Nothing was changed.") from None


def path_of(library, name):
    path = library.folder / "backups" / name
    if not NAME.fullmatch(name) or not path.is_file():
        raise StorageRefused("There is no such back-up.")
    return path


def backups(library):
    out = []
    for p in sorted((library.folder / "backups").glob("*.zip"), key=lambda p: -p.stat().st_mtime_ns):
        if NAME.fullmatch(p.name):
            try:
                with zipfile.ZipFile(p) as z:
                    manifest = json.loads(z.read("manifest.json"))
                out.append({"name": p.name, "bytes": p.stat().st_size, "made": manifest["made"], "volumes": manifest["volumes"], "sound": True})
            except (KeyError, ValueError, zipfile.BadZipFile, OSError):
                out.append({"name": p.name, "bytes": p.stat().st_size, "made": None, "volumes": None, "sound": False})
    return out


def unpack(library, name):
    """Check a back-up and lay its parts beside the catalogue, ready to take its place."""
    path, target = path_of(library, name), library.catalogue.folder
    try:
        z = zipfile.ZipFile(path)
    except (zipfile.BadZipFile, OSError):
        raise StorageRefused("That back-up is damaged. Nothing was changed.") from None
    with z:
        _verify(z)
        library.budget.require(sum(z.getinfo(p).file_size for p in PARTS))
        for p in PARTS:
            with z.open(p) as source, open(target / (p + ".new"), "wb") as out:
                while block := source.read(1 << 20):
                    out.write(block)
    db = sqlite3.connect(target / (PARTS[0] + ".new"))
    try:
        sound = db.execute("PRAGMA quick_check").fetchone()[0] == "ok" and db.execute("SELECT count(*) FROM volume").fetchone()
        # Orders that were under way then are not resumed by themselves now.
        db.execute("UPDATE job SET state='stopped', error='The library was restored from a back-up.' WHERE state IN ('queued', 'running', 'cataloguing')")
        db.commit()
    except sqlite3.DatabaseError:
        sound = False
    finally:
        db.close()
    if not sound:
        for p in PARTS:
            (target / (p + ".new")).unlink(missing_ok=True)
        raise StorageRefused("That back-up does not hold a catalogue. Nothing was changed.")


def swap(folder):
    """Put the unpacked parts in place. The catalogue must be closed."""
    for tail in ("-wal", "-shm"):
        (folder / (PARTS[0] + tail)).unlink(missing_ok=True)
    for p in PARTS:
        (folder / (p + ".new")).replace(folder / p)


def account(library, root=ROOT):
    """Where the space goes, in the order of the shelves on the wall gauge."""
    data = library.folder
    parts = {"catalogue": size_of(data / "catalogue"), "maps": size_of(data / "index"), "models": size_of(data / "models"),
             "cache": size_of(data / "cache"), "pinned": size_of(data / "pinned"), "backups": size_of(data / "backups")}
    whole = library.budget.used()
    inside = sum(parts.values()) if library.budget.data_inside else 0
    return {"parts": parts, "programs": max(0, whole - inside)}
