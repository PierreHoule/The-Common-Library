"""Provisional topics and formats: a light classifier on the embeddings.

Trained on WebOrganizer's published annotations (English pages labelled by Llama 3.1 405B), so it
needs neither their teacher models nor any remote code.

    python -m commonlibrary.classify        train both classifiers and report held-out accuracy
"""

import numpy as np

from .embed import DEFAULT, Embedder
from .shape import shape
from .storage import data_dir

AXES = ("topics", "formats")


def short_name(description):
    return description.split("\n")[0].strip().replace("Hardare", "Hardware")      # their typo


def annotations(folder, axis):
    import pyarrow.parquet as pq
    parts = {}
    for split in ("validation", "test"):
        t = pq.read_table(folder / "models" / axis / "data" / f"{split}-00000-of-00001.parquet",
                          columns=["text", "url", "top_choice_index", "top_choice", "top_choice_prob"])
        parts[split] = t.to_pydict()
    return parts


def vectors_for(folder, texts, split):
    """Embeddings of the annotated pages, kept so that retraining is instant."""
    path = folder / "models" / f"annotations-{DEFAULT}-{split}.npy"
    if path.exists():
        return np.load(path).astype(np.float32)
    model = Embedder(folder)
    out = np.concatenate([model.passages(texts[i:i + 1000]) for i in range(0, len(texts), 1000)])
    np.save(path, out.astype(np.float16))
    return out


def features(axis, vectors, texts, urls):
    """Topics follow from meaning alone; formats also from layout and address."""
    if axis == "topics":
        return vectors
    return np.hstack([vectors, 0.3 * np.stack([shape(t, u) for t, u in zip(texts, urls)])])


def train(folder):
    from sklearn.linear_model import LogisticRegression
    report = {}
    for axis in AXES:
        parts = annotations(folder, axis)
        x = {s: features(axis, vectors_for(folder, p["text"], s), p["text"], p["url"]) for s, p in parts.items()}
        y = {s: np.array(p["top_choice_index"]) for s, p in parts.items()}
        names = [""] * 24
        for p in parts.values():
            for i, name in zip(p["top_choice_index"], p["top_choice"]):
                names[i] = short_name(name)
        weight = np.array(parts["validation"]["top_choice_prob"])
        fitted = LogisticRegression(C=10, max_iter=1000).fit(x["validation"], y["validation"], sample_weight=weight)
        right = fitted.predict(x["test"]) == y["test"]
        sure = fitted.predict_proba(x["test"]).max(1) >= 0.6
        report[axis] = {"accuracy": right.mean(), "sure_share": sure.mean(), "sure_accuracy": right[sure].mean()}
        # The shipped classifier learns from both halves; the accuracy above is from unseen pages.
        fitted = LogisticRegression(C=10, max_iter=1000).fit(
            np.concatenate(list(x.values())), np.concatenate(list(y.values())),
            sample_weight=np.concatenate([p["top_choice_prob"] for p in parts.values()]))
        np.savez(folder / "models" / f"{axis}.npz", weights=fitted.coef_.astype(np.float32),
                 bias=fitted.intercept_.astype(np.float32), names=np.array([names[c] for c in fitted.classes_]))
    return report


class Classifier:
    def __init__(self, folder):
        self.axes = {axis: np.load(folder / "models" / f"{axis}.npz") for axis in AXES}
        self.axes = {a: (z["weights"], z["bias"], [short_name(str(n)) for n in z["names"]]) for a, z in self.axes.items()}

    def __call__(self, vectors, texts, urls):
        """For each axis, a list of (name, probability), one per vector."""
        out = {}
        for axis, (weights, bias, names) in self.axes.items():
            score = features(axis, np.asarray(vectors, np.float32), texts, urls) @ weights.T + bias
            score = np.exp(score - score.max(1, keepdims=True))
            score /= score.sum(1, keepdims=True)
            best = score.argmax(1)
            out[axis] = [(names[b], float(score[i, b])) for i, b in enumerate(best)]
        return out


if __name__ == "__main__":
    for axis, r in train(data_dir()).items():
        print(f"{axis}: accuracy {r['accuracy']:.3f}; when sure ({r['sure_share']:.0%} of pages) {r['sure_accuracy']:.3f}")
