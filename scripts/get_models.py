"""Download the pinned embedding models and WebOrganizer annotations into the data directory.

    python -m scripts.get_models [name ...]
"""

import sys
from concurrent.futures import ThreadPoolExecutor

import requests

from commonlibrary.net import USER_AGENT
from commonlibrary.storage import Budget, data_dir

HUB = "https://huggingface.co/"
GRANITE = ("ibm-granite/granite-embedding-97m-multilingual-r2", "d0638e6c9b1f")
E5 = ("intfloat/multilingual-e5-small", "614241f622f5")
TOPICS = ("datasets/WebOrganizer/TopicAnnotations-Llama-3.1-405B-FP8", "2960eda94982")
FORMATS = ("datasets/WebOrganizer/FormatAnnotations-Llama-3.1-405B-FP8", "9f9faf2196c2")
SETS = {
    "granite": (GRANITE, ["config.json", "tokenizer.json", "onnx/model.onnx"]),
    "e5": (E5, ["config.json", "onnx/tokenizer.json", "onnx/model_O4.onnx"]),
    "topics": (TOPICS, ["README.md", "data/test-00000-of-00001.parquet", "data/validation-00000-of-00001.parquet"]),
    "formats": (FORMATS, ["README.md", "data/test-00000-of-00001.parquet", "data/validation-00000-of-00001.parquet"]),
}


def get(folder, budget, name, source, path):
    repo, revision = source
    target = folder / "models" / name / path
    if target.exists():
        return f"{name}/{path}: already here"
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_name(target.name + ".part")
    with requests.get(f"{HUB}{repo}/resolve/{revision}/{path}", stream=True, timeout=(10, 60),
                      headers={"User-Agent": USER_AGENT}) as r:
        r.raise_for_status()
        size = int(r.headers.get("Content-Length", 0))
        budget.require(size)
        with open(part, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)
    if size and part.stat().st_size != size and not r.headers.get("Content-Encoding"):
        raise IOError(f"{path}: incomplete download")
    budget.added(part.stat().st_size)
    part.replace(target)
    return f"{name}/{path}: {target.stat().st_size / 1e6:.1f} MB"


def main(names):
    folder = data_dir()
    budget = Budget(folder)
    jobs = [(folder, budget, n, SETS[n][0], p) for n in names or ("granite", "topics", "formats") for p in SETS[n][1]]
    with ThreadPoolExecutor(3) as pool:
        for line in pool.map(lambda j: get(*j), jobs):
            print(line, flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
