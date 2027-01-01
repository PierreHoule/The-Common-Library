"""Where data lives and how much of it there may be.

Budget    as much as the drive with the data holds, less 2 GB that always stay free: warn when 10 GB are left.
          Whoever wants the library to stay small sets LIMIT, for the programs and the data together
Cache     disposable downloads, capped at 1 GB, oldest removed first
move_data copy, verify, switch over, and only then remove the originals

    python -m commonlibrary.storage                  show usage
    python -m commonlibrary.storage move D:\\Library  move the data directory
"""

import hashlib
import json
import os
import re
import shutil
import sys
import threading
import time
from contextlib import nullcontext
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GB = 1024 ** 3
LIMIT = None                           # bytes, such as 12 * GB; None: only the drive sets a bound
WARN, CACHE_LIMIT = 10 * GB, 1 * GB
DRIVE_RESERVE = 2 * GB                 # never fill a drive completely


class StorageRefused(RuntimeError):
    """The drive or the storage limit has no room for the job, or the data directory is unusable."""


def size_of(folder):
    total, stack = 0, [str(folder)]
    while stack:
        try:
            with os.scandir(stack.pop()) as entries:
                for e in entries:
                    if e.is_dir(follow_symlinks=False):
                        # Junctions lead elsewhere; counting them could count twice or loop.
                        if not getattr(e.stat(follow_symlinks=False), "st_file_attributes", 0) & 0x400:
                            stack.append(e.path)
                    else:
                        total += e.stat(follow_symlinks=False).st_size
        except FileNotFoundError:
            continue                    # removed while we were looking
    return total


# ---- location --------------------------------------------------------------------------------

def data_dir(root=ROOT):
    """The configured data directory. A missing configured one is an error, never recreated."""
    configured = os.environ.get("COMMON_LIBRARY_DATA")
    settings = Path(root) / "settings.json"
    if not configured and settings.exists():
        configured = json.loads(settings.read_text("utf-8")).get("data_dir")
    if configured:
        path = Path(configured)
        if not path.is_dir():
            raise StorageRefused(f"The data directory {path} is not available. Is its drive connected?")
        return path.resolve()
    path = Path(root) / "data"
    path.mkdir(exist_ok=True)
    return path.resolve()


class Lock:
    """Held while anything uses the data directory, so it cannot be moved underneath us."""

    def __init__(self, folder):
        self.path = Path(folder) / ".lock"
        self.file = None

    def __enter__(self):
        self.file = open(self.path, "a+b")
        try:
            self.file.seek(0)
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(self.file.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(self.file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            self.file.close()
            raise StorageRefused("The library is already running. Close it first.") from None
        return self

    def __exit__(self, *_):
        self.file.close()               # closing releases the lock
        self.path.unlink(missing_ok=True)

    def move(self, folder):
        """Hold another folder instead, because the data went there."""
        after = Lock(folder).__enter__()
        self.__exit__()
        self.path, self.file = after.path, after.file


# ---- limits ------------------------------------------------------------------------------------

class Budget:
    def __init__(self, data, root=ROOT, limit=LIMIT, warn=WARN, rescan=60):
        self.data, self.root = Path(data).resolve(), Path(root).resolve()
        self.limit, self.warn, self.rescan = limit, warn, rescan
        self.lock = threading.Lock()
        self.measured, self.at = 0, None

    @property
    def data_inside(self):
        return self.data.is_relative_to(self.root)

    def used(self):
        with self.lock:
            if self.at is None or time.monotonic() - self.at > self.rescan:
                self.measured = size_of(self.root) + (0 if self.data_inside else size_of(self.data))
                self.at = time.monotonic()
            return self.measured

    def left(self):
        """Bytes that may still come."""
        left = shutil.disk_usage(self.data).free - DRIVE_RESERVE
        return max(0, left if self.limit is None else min(left, self.limit - self.used()))

    def require(self, estimate):
        """Raise unless `estimate` more bytes may be written to the data directory."""
        if self.limit is not None and self.used() + estimate > self.limit:
            raise StorageRefused(f"This needs {estimate / GB:.2f} GB, but the library holds "
                                 f"{self.used() / GB:.2f} of its {self.limit / GB:.0f} GB limit.")
        free = shutil.disk_usage(self.data).free
        if estimate + DRIVE_RESERVE > free:
            raise StorageRefused(f"This needs {estimate / GB:.2f} GB, but drive {self.data.anchor} has only {free / GB:.1f} GB free, "
                                 f"and {DRIVE_RESERVE / GB:.0f} GB always stay free.")

    def added(self, n):
        with self.lock:
            self.measured += n

    def report(self, cache=None):
        used, left = self.used(), self.left()
        return {"used": used, "left": left, "warn": self.warn, "warning": left < self.warn,
                "data_dir": str(self.data), "data_inside": self.data_inside,
                "cache": cache.total if cache else None, "cache_limit": cache.limit if cache else None}


class Cache:
    """Files that can always be downloaded again. Pinned ones move next door, out of reach of the limit."""

    def __init__(self, folder, budget, limit=CACHE_LIMIT):
        self.folder, self.budget, self.limit = Path(folder), budget, limit
        self.pinned = self.folder.with_name("pinned")
        self.folder.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.total = size_of(self.folder)

    def get(self, name):
        for folder in (self.folder, self.pinned):
            try:
                return (folder / name).read_bytes()
            except FileNotFoundError:
                pass
        return None

    def pin(self, name, keep=True):
        """Keep a file for good, or return it to the cache. False if the library does not hold it."""
        source, target = (self.folder, self.pinned) if keep else (self.pinned, self.folder)
        with self.lock:
            if not (source / name).exists():
                return (target / name).exists()
            (target / name).parent.mkdir(parents=True, exist_ok=True)
            size = (source / name).stat().st_size
            (source / name).replace(target / name)
            self.total += -size if keep else size       # the project as a whole holds as much as before
            if self.total > self.limit:
                self._evict(keep=target / name)
        return True

    def put(self, name, content):
        if len(content) > self.limit:
            return
        self.budget.require(len(content))
        path = self.folder / name
        with self.lock:
            path.parent.mkdir(parents=True, exist_ok=True)
            before = path.stat().st_size if path.exists() else 0
            part = path.with_name(path.name + ".part")
            part.write_bytes(content)
            part.replace(path)
            self._changed(len(content) - before)
            if self.total > self.limit:
                self._evict(keep=path)

    def clear(self):
        """Throw every disposable download away. Pinned files are elsewhere."""
        with self.lock:
            before = self.total
            for path in list(self.folder.rglob("*")):
                if path.is_file():
                    size = path.stat().st_size
                    path.unlink()
                    self._changed(-size)
        return before - self.total

    def _changed(self, n):
        self.total += n
        self.budget.added(n)

    def _evict(self, keep):
        files = sorted(((p.stat().st_mtime_ns, p) for p in self.folder.rglob("*")
                        if p.is_file() and p != keep), key=lambda t: t[0])
        for _, path in files:
            if self.total <= self.limit:
                return
            size = path.stat().st_size
            path.unlink()
            self._changed(-size)


# ---- moving --------------------------------------------------------------------------------------

def _digest(path):
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def destination(target, root=ROOT):
    """Check a new place for the data. Returns (from, to), or raises StorageRefused."""
    root, target = Path(root).resolve(), Path(target).absolute()
    if os.environ.get("COMMON_LIBRARY_DATA"):
        raise StorageRefused("COMMON_LIBRARY_DATA is set and overrides settings.json. Unset it first.")
    source = data_dir(root)
    if target.drive.upper() == "G:" or re.search(r"google drive|my drive|onedrive|dropbox|icloud", str(target), re.I):
        raise StorageRefused("That folder is copied to an online service. The library's data stays on this computer.")
    if not Path(target.anchor).is_dir():
        raise StorageRefused(f"Drive {target.anchor} is not available.")
    target = target.resolve()
    if target.is_relative_to(source) or source.is_relative_to(target):
        raise StorageRefused("The new directory may not contain the old one, or the reverse.")
    if target.is_relative_to(root) and target != root / "data":
        raise StorageRefused("Inside the project, only its own 'data' folder may hold the data.")
    if target.exists() and any(target.iterdir()):
        raise StorageRefused(f"{target} is not empty.")
    return source, target


def move_data(target, root=ROOT, limit=LIMIT, lock=None, report=lambda done, total: None):
    """Move the data directory. The originals survive until every copy has been verified. `lock`, if it is held already,
    ends up on the new folder."""
    root = Path(root).resolve()
    source, target = destination(target, root)
    with nullcontext(lock) if lock else Lock(source) as held:
        files = [p for p in source.rglob("*") if p.is_file() and p != held.path]
        needed = sum(p.stat().st_size for p in files)
        existed = target.exists()
        target.mkdir(parents=True, exist_ok=True)
        copied, done = [], 0
        try:
            Budget(target, root, limit=limit).require(needed)
            for p in files:
                copy = target / p.relative_to(source)
                copy.parent.mkdir(parents=True, exist_ok=True)
                copied.append(copy)
                shutil.copy2(p, copy)
                if _digest(p) != _digest(copy):
                    raise StorageRefused(f"The copy of {p.name} does not match. Nothing was moved.")
                report(done := done + p.stat().st_size, needed)
            settings = root / "settings.json"
            current = json.loads(settings.read_text("utf-8")) if settings.exists() else {}
            part = settings.with_suffix(".part")
            part.write_text(json.dumps(current | {"data_dir": str(target)}, indent=2), "utf-8")
            part.replace(settings)
        except BaseException:
            for copy in copied:         # remove only what this call created
                copy.unlink(missing_ok=True)
            _remove_empty(target, include_top=not existed)
            raise
        for p in files:
            p.unlink()
        if lock:
            lock.move(target)
    _remove_empty(source, include_top=True)
    return len(files), needed


def _remove_empty(folder, include_top):
    folders = sorted((p for p in folder.rglob("*") if p.is_dir()), key=lambda p: -len(p.parts))
    for p in folders + ([folder] if include_top else []):
        try:
            p.rmdir()
        except OSError:
            pass                        # not empty: something else lives there


def main(argv):
    try:
        if argv[:1] == ["move"] and len(argv) == 2:
            count, size = move_data(argv[1])
            print(f"Moved {count} files, {size / GB:.2f} GB, to {data_dir()}")
        elif not argv:
            data = data_dir()
            r = Budget(data).report()
            print(f"{r['used'] / GB:.2f} GB used, room for {r['left'] / GB:.0f} GB more. Data directory: {data}")
        else:
            print(__doc__)
            return 2
    except StorageRefused as e:
        print(e, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
