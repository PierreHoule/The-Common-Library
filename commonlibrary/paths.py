"""Paths for the camera, which the library can fly by itself: see `web/src/player.ts`. Each is a small text file in the folder `paths`,
and says where the eye is and what it looks at, moment by moment. They are read afresh every time, so a new one is there at once.
Visitors can record some of their own: see `web/src/recorder.ts`."""

import json
import math
import re

from .search import fold
from .storage import ROOT

PATHS = ROOT / "paths"
LARGEST = 1 << 20
HOURS = ("morning", "overcast", "dusk", "night")
LINES = {"eye": 4, "look": 4, "turn": 3, "fly": 4, "fov": 2, "gain": 2, "lantern": 2}         # what moves, and how many numbers each moment of it has


def _files():
    return sorted((p for p in PATHS.glob("*.json") if p.is_file()), key=lambda p: p.stem.casefold()) if PATHS.is_dir() else []


def _line(what, keys, wide):
    """Moments with their places: each a time in seconds and so many numbers, one after the other."""
    if keys is None:
        return
    number = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)  # noqa: E731
    if not isinstance(keys, list) or not keys or not all(isinstance(k, list) and len(k) == wide and all(map(number, k)) for k in keys):
        raise ValueError(f'Each place in "{what}" has to be a list of {wide} numbers, the time first.')
    for before, after in zip(keys, keys[1:]):
        if after[0] <= before[0]:
            raise ValueError(f'In "{what}" the time {after[0]:g} comes after {before[0]:g}.')


def _checked(path):
    """What a file says, if it can be played."""
    try:
        if path.stat().st_size > LARGEST:
            raise ValueError("The file is too large for a path.")
        said = json.loads(path.read_text("utf-8"))
    except json.JSONDecodeError as e:
        raise ValueError(f"Line {e.lineno} cannot be read: {e.msg}.") from None
    except (OSError, UnicodeDecodeError, RecursionError):
        raise ValueError("The file cannot be read.") from None
    return check(said)


def check(said):
    """A path that can be played, or ValueError with what is wrong in plain words."""
    if not isinstance(said, dict):
        raise ValueError("This is not a path.")
    seconds = said.get("seconds")
    if isinstance(seconds, bool) or not isinstance(seconds, (int, float)) or not 0 < seconds <= 3600:
        raise ValueError("It does not say how many seconds it takes.")
    if said.get("hour") not in HOURS:
        raise ValueError(f"Its hour has to be one of {', '.join(HOURS)}.")
    for what, wide in LINES.items():
        _line(what, said.get(what), wide)
    if not (said.get("eye") or said.get("fly") or said.get("drone")):
        raise ValueError("It does not say where the camera is.")
    if not (said.get("look") or said.get("eye") and said.get("turn")):
        raise ValueError("It does not say what the camera looks at.")
    return said


def listed():
    """Every path there is, and for those that cannot be played why not."""
    out = []
    for path in _files():
        try:
            said = _checked(path)
            out.append({"file": path.stem, "about": str(said.get("about") or "")[:300], "hour": said["hour"], "seconds": said["seconds"]})
        except ValueError as e:
            out.append({"file": path.stem, "wrong": str(e)})
    return out


def path(name):
    """One of them, as its file has it. None if there is no such file: only names from the list are looked at, never a place on the disk."""
    return next((_checked(p) for p in _files() if p.stem == name), None)


def keep(name, said):
    """Write a path that a visitor has recorded to a file of its own, and say which. Nothing is ever overwritten."""
    check(said)
    # One line for each thing it says, so that it can be read and changed by hand.
    text = "{\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in said.items()) + "\n}\n"
    if len(text.encode("utf-8")) > LARGEST:
        raise ValueError("This path is too long to keep.")
    stem = " ".join(re.sub(r"[^\w\-.,()' ]", " ", name).split())[:80].strip(" .") or "Path"
    if re.fullmatch(r"(?i)(?:con|prn|aux|nul|com\d|lpt\d)(?:\..*)?", stem):      # Windows keeps these names for itself
        stem = f"Path {stem}"
    PATHS.mkdir(exist_ok=True)
    for n in range(1, 1000):
        path = PATHS / (f"{stem}.json" if n == 1 else f"{stem} ({n}).json")
        try:
            with path.open("x", encoding="utf-8", newline="\n") as f:
                f.write(text)
            return path.stem
        except FileExistsError:
            continue
    raise OSError("There are too many paths of that name.")


PLAY = re.compile(r"(?:play|fly|run|start|watch|show me|show|replay|joue[rz]?|lance[rz]?|rejoue[rz]?|montre[rz]?(?:[- ]moi)?)\s+(?:the |le |la |l')?(?:path |trajet |flight |vol )?(.+?)(?: (?:again|path|flight|encore))*")


def meant(text, files):
    """The path that "play the long way round" stands for, if there is one of that name."""
    plain = lambda s: " ".join(re.findall(r"[a-z0-9]+", fold(s)))  # noqa: E731
    wanted = PLAY.fullmatch(fold(text).strip(" ,.!?"))
    return next((f for f in files if plain(f) == plain(wanted[1])), None) if wanted else None
