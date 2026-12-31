"""Plan and run the seed collection from the command line. (Inside the library, the Sorting Hall does this.)

    python -m commonlibrary.acquire plan        choose the books in seeds.yaml and quote the cost
    python -m commonlibrary.acquire run [N]     run job N, or every unfinished job; safe to repeat
    python -m commonlibrary.acquire status
    python -m commonlibrary.acquire cancel N
    python -m commonlibrary.acquire shelves     apply the shelves in seeds.yaml to the books already held
    python -m commonlibrary.acquire index [all] embed and classify new volumes, or all of them again
"""

import sys
import time

import yaml

from . import sample
from .catalogue import Catalogue
from .jobs import Jobs
from .library import Library
from .storage import GB, ROOT, Lock, StorageRefused, data_dir

CABINET, SELECTED = "Cabinet of the Ordinary Web", "Selected Collection"


def seeds():
    return yaml.safe_load((ROOT / "seeds.yaml").read_text("utf-8"))


def describe(info):
    e, p = info["estimate"], info["progress"]
    print(f"Job {info['id']}, {info['name']}: {info['state']}. {e['books']:,} books, "
          f"{e['download'] / GB:.2f} GB to download, {e['disk'] / GB:.2f} GB of disk, about {e['seconds'] / 60:.0f} min. "
          f"Progress: {p}" + (f" ({info['error']})" if info["error"] else ""), flush=True)


def plan(library, jobs, catalogue):
    if catalogue.db.execute("SELECT 1 FROM job WHERE state IN ('planned','running','stopped','cancelled')").fetchone():
        print("There are unfinished jobs. Run them first.")
        return
    s = seeds()
    catalogue.shelves(s.get("shelves"))
    chosen, rules = [], []
    for rule in s["sites"]:
        captures, matching = sample.by_rule(sample.site_rows(library.index, rule["site"]), rule, s["seed"])
        chosen += captures
        rules.append(f"{rule['site']}: {len(captures)} of {matching:,} matching pages")
        print("  " + rules[-1], flush=True)
    selected = catalogue.collection(SELECTED, "S", "; ".join(rules), "Selected Collection")
    describe(jobs.get(jobs.plan(SELECTED, selected, chosen)))
    c = s["cabinet"]
    rule = f"{c['books']} random pages, {c['per_block']} per index block, seed {s['seed']}"
    cabinet = catalogue.collection(CABINET, "C", rule, "Cabinet of the Ordinary Web")
    describe(jobs.get(jobs.plan(CABINET, cabinet, sample.cabinet(library.index, c["books"], s["seed"], c["per_block"]))))


def progress():
    started, last = time.monotonic(), [0]

    def report(done, total):
        if done - last[0] >= 100 or done == total:
            last[0] = done
            print(f"  {done:,} of {total:,}, {done / (time.monotonic() - started):.1f} per second", flush=True)
    return report


def index(catalogue, folder, everything=False):
    from .classify import Classifier
    from .embed import Embedder
    return catalogue.index(Embedder(folder), Classifier(folder), everything, progress())


def main(argv):
    if not argv or argv[0] not in ("plan", "run", "status", "cancel", "index", "shelves"):
        print(__doc__)
        return 2
    sys.stdout.reconfigure(encoding="utf-8")
    folder = data_dir()
    library = Library(folder)
    catalogue = library.catalogue
    jobs = Jobs(catalogue, library.client, library.cache, library.budget, library.crawl)
    every = [r[0] for r in catalogue.db.execute("SELECT id FROM job ORDER BY id")]
    if argv[0] == "cancel":                     # allowed while a job runs in another window
        jobs.cancel(int(argv[1]))
        return 0
    if argv[0] == "status":
        for job in every:
            describe(jobs.get(job))
            print("   ", dict(jobs.notes(job)))
        return 0
    try:
        with Lock(folder):
            if argv[0] == "plan":
                plan(library, jobs, catalogue)
            elif argv[0] == "shelves":
                catalogue.shelves(seeds().get("shelves"))
            elif argv[0] == "index":
                print(f"{index(catalogue, folder, argv[1:] == ['all'])} volumes embedded and classified")
            else:
                for job in [int(argv[1])] if argv[1:] else every:
                    if jobs.get(job)["state"] != "done":
                        describe(jobs.get(job))
                        state = jobs.run(job, progress())
                        describe(jobs.get(job))
                        if state != "done":
                            return 1
    except StorageRefused as e:
        print(e, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
