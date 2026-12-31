"""Multilingual embeddings with ONNX Runtime: the GPU through DirectML, or the CPU.

One vector per volume, from its title and the opening of its text (512 tokens).
"""

import threading

import numpy as np

MODELS = {
    # name: (tokenizer, model, pooling, query prefix, passage prefix, pad id)
    # The same file serves GPU and CPU, so their vectors are interchangeable.
    "granite": ("tokenizer.json", "onnx/model.onnx", "first", "", "", 179935),
    "e5": ("onnx/tokenizer.json", "onnx/model_O4.onnx", "mean", "query: ", "passage: ", 1),
}
DEFAULT = "granite"
TOKENS = 512
SHAPES = (32, 64, 128, 256, 512)        # few distinct shapes: DirectML recompiles for each new one


class Embedder:
    dimension = 384

    def __init__(self, folder, name=DEFAULT, gpu=True, threads=8):
        import onnxruntime as ort
        from tokenizers import Tokenizer
        tokenizer, model, self.pooling, self.query_prefix, self.passage_prefix, self.pad = MODELS[name]
        base = folder / "models" / name
        self.name = name
        self.tokenizer = Tokenizer.from_file(str(base / tokenizer))
        self.tokenizer.enable_truncation(TOKENS)
        self.tokenizer.no_padding()
        options = ort.SessionOptions()
        options.log_severity_level = 3
        if gpu and "DmlExecutionProvider" in ort.get_available_providers():
            options.enable_mem_pattern = False          # required by DirectML
            providers = ["DmlExecutionProvider", "CPUExecutionProvider"]
        else:
            options.intra_op_num_threads = threads
            providers = ["CPUExecutionProvider"]
        self.session = ort.InferenceSession(str(base / model), options, providers=providers)
        self.device = self.session.get_providers()[0].removesuffix("ExecutionProvider")
        self.inputs = {i.name for i in self.session.get_inputs()}
        self.lock = threading.Lock()                    # one inference at a time

    def _run(self, batch):
        longest = max(len(ids) for ids in batch)
        width = next(s for s in SHAPES if s >= longest)
        ids = np.full((len(batch), width), self.pad, np.int64)
        mask = np.zeros_like(ids)
        for row, tokens in enumerate(batch):
            ids[row, :len(tokens)] = tokens
            mask[row, :len(tokens)] = 1
        feed = {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)}
        with self.lock:
            hidden = self.session.run(None, {k: v for k, v in feed.items() if k in self.inputs})[0]
        hidden = hidden.astype(np.float32)
        if hidden.ndim == 3:
            hidden = hidden[:, 0] if self.pooling == "first" else \
                (hidden * mask[..., None]).sum(1) / mask.sum(1, keepdims=True)
        return hidden / np.linalg.norm(hidden, axis=1, keepdims=True)

    def passages(self, texts, batch=16):
        """Unit vectors, in the order given. Similar lengths are batched together."""
        tokens = [e.ids for e in self.tokenizer.encode_batch([self.passage_prefix + t[:6000] for t in texts])]
        out = np.empty((len(texts), self.dimension), np.float32)
        order = sorted(range(len(texts)), key=lambda i: len(tokens[i]))
        for start in range(0, len(order), batch):
            rows = order[start:start + batch]
            out[rows] = self._run([tokens[i] for i in rows])
        return out

    def query(self, text):
        return self._run([self.tokenizer.encode(self.query_prefix + text).ids])[0]
