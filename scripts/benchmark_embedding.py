"""Speed and classification quality of each embedding model on 1,000 annotated English pages."""

import sys
import time

import numpy as np
import pyarrow.parquet as pq
from sklearn.linear_model import LogisticRegression

from commonlibrary.embed import Embedder
from commonlibrary.storage import data_dir

folder = data_dir()
name, device, count = sys.argv[1], sys.argv[2], int(sys.argv[3])
table = pq.read_table(folder / "models/topics/data/test-00000-of-00001.parquet",
                      columns=["text", "top_choice_index"]).slice(0, count)
texts, labels = table["text"].to_pylist(), np.array(table["top_choice_index"])
t = time.perf_counter()
model = Embedder(folder, name, gpu=device == "gpu")
model.passages(texts[:32])
load = time.perf_counter() - t
t = time.perf_counter()
vectors = model.passages(texts)
spent = time.perf_counter() - t
t = time.perf_counter()
for _ in range(20):
    model.query("histoire de la philosophie médiévale")
query = (time.perf_counter() - t) / 20
print(f"{name:8}{model.device:5} load {load:5.1f}s  {count / spent:6.1f} pages/s  query {1000 * query:5.1f} ms", end="")
if count >= 1000:
    half = count // 2
    fit = LogisticRegression(C=10, max_iter=500).fit(vectors[:half], labels[:half])
    print(f"  topic accuracy, {half} training pages: {fit.score(vectors[half:], labels[half:]):.3f}", end="")
print(flush=True)
