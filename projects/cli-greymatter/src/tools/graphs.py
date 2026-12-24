"""Split immutable model data from the small ONNX graphs at build time."""
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import struct
import numpy as np
import onnx
from onnx import TensorProto as T, helper, numpy_helper

PAGE = 16384
NETWORKS = {"pequery": "pe-text", "picture": "pe-vision", "language": "e5",
            "soundquery": "clap-text", "sound": "clap-audio"}


def prepare(path, graph, weights):
    stamp = graph.with_suffix(".stamp")
    key = hashlib.sha256(Path(__file__).read_bytes() + str(path.stat().st_mtime_ns).encode()).hexdigest()
    if graph.is_file() and weights.is_file() and stamp.exists() and stamp.read_text() == key:
        return
    stamp.unlink(missing_ok=True)
    model = onnx.load(path)
    nodes = model.graph.node
    const = {t.name: t for t in model.graph.initializer}
    uses = Counter(x for op in nodes for x in op.input)
    removed = set()
    model.opset_import.add(domain="greymatter", version=1)
    ops = []
    with weights.open("wb") as stream:
        for op in nodes:
            # The ONNX graph retains attention, normalization and all non-linear operations.
            # Constant projections and token tables refer to signed, page-aligned slices.
            lookup = op.op_type == "Gather"
            k = 0 if lookup else 1
            w = const.get(op.input[k]) if len(op.input) > k else None
            if (op.op_type not in ("MatMul", "Gemm", "Gather") or w is None or
                    uses[w.name] != 1 or len(w.dims) != 2 or w.data_type not in (T.FLOAT, T.FLOAT16)
                    or len(w.raw_data) < (8 << 20 if lookup else 64 << 10)):
                ops.append(op)
                continue
            a = {v.name: helper.get_attribute_value(v) for v in op.attribute}
            matrix = numpy_helper.to_array(w)
            if op.op_type == "Gemm":
                if a != {"alpha": 1., "beta": 1., "transB": 1} or len(op.input) != 3:
                    raise ValueError("Unexpected fused projection")
                matrix = matrix.T
            if lookup and a.get("axis", 0) != 0:
                raise ValueError("Unexpected token lookup")
            offset = stream.tell()
            stream.write(matrix.tobytes())
            stream.write(bytes((-stream.tell()) % PAGE))
            rows, columns = matrix.shape
            name = ("Tokens" if lookup else "Matrix") + str(matrix.itemsize * 8)
            out = op.output[0]
            tmp = out + ".product" if op.op_type == "Gemm" else out
            ops.append(helper.make_node(name, [op.input[1-k]], [tmp], domain="greymatter",
                                        offset=offset, rows=rows, columns=columns))
            if tmp != out:
                ops.append(helper.make_node("Add", [tmp, op.input[2]], [out]))
            removed.add(w.name)
    if not removed:
        raise ValueError(f"Unrecognized graph {path}")
    keep = [v for v in model.graph.initializer if v.name not in removed]
    del model.graph.initializer[:]
    model.graph.initializer.extend(keep)
    del nodes[:]
    nodes.extend(ops)
    onnx.checker.check_model(model)
    onnx.save(model, graph)
    stamp.write_text(key)
    print(path.name, len(removed), "mapped tensors", flush=True)


def bpe_files(inputs, dest):
    # Only the ordered merge pairs and byte-to-ID mapping are needed at runtime.
    order = list(range(33, 127)) + list(range(161, 173)) + list(range(174, 256))
    extra = [x for x in range(256) if x not in order]
    chars = list(map(chr, order + list(range(256, 256 + len(extra)))))
    by_byte = {b: c for b, c in zip(order+extra, chars)}
    merges = gzip.decompress((inputs / "bpe_simple_vocab_16e6.txt.gz").read_bytes()).decode().splitlines()[1:48895]
    clap = json.loads((inputs / "clap.json").read_bytes())["model"]
    for visual, pairs, filename in [(True, merges, "pebpe"), (False, clap["merges"], "audiobpe")]:
        vocab = {s: i for i, s in enumerate(chars + [x + "</w>" for x in chars])} if visual else clap["vocab"].copy()
        with (dest / filename).open("wb") as f:
            for i in range(256):
                s = by_byte[i]
                f.write(struct.pack("<HH", vocab[s], vocab[s + "</w>"] if visual else vocab[s]))
            for pair in pairs:
                x, y = pair.split() if isinstance(pair, str) else pair
                if visual:
                    vocab[x + y] = len(vocab)
                f.write(struct.pack("<HHH", vocab[x], vocab[y], vocab[x + y]))
        if visual and len(vocab) != 49406:
            raise ValueError("Incorrect PE vocabulary")


def graphs(inputs, dest):
    dest.mkdir(parents=True, exist_ok=True)
    outputs = {}
    for name, source in NETWORKS.items():
        graph, weights = dest / name, dest / (name + ".data")
        prepare(inputs / (source + ".onnx"), graph, weights)
        outputs[name] = graph
        outputs[name + ".data"] = weights
    bpe_files(inputs, dest)
    outputs.update(pebpe=dest/"pebpe", audiobpe=dest/"audiobpe", wordpiece=inputs/"e5.txt")
    return outputs
