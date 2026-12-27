"""Pack the Human-Art detector, pose transformer and DWPose as offline ONNX resources."""
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np
import onnx
from onnx import TensorProto as T, helper as h, numpy_helper as nh

from graphs import PAGE


def person_detector(model):
    """Keep the detector and its suppression settings, without the export's top-100 list."""
    producer = {key: node for node in model.graph.node for key in node.output}
    params = {value.name: value for value in model.graph.initializer}
    nms, = (node for node in model.graph.node if node.op_type == "NonMaxSuppression")
    # Both Gather nodes select the same pre-ranked subset of all proposals.
    boxes = producer[nms.input[0]].input[0]
    scores = producer[producer[nms.input[1]].input[0]].input[0]
    detector = onnx.utils.Extractor(model).extract_model(["input"], [boxes, scores])
    graph = detector.graph
    box_shape, score_shape = ([d.dim_value for d in v.type.tensor_type.shape.dim] for v in graph.output)
    count = box_shape[1]
    if not count or box_shape != [1, count, 4] or score_shape != [1, count, 80]:
        raise ValueError("Unexpected YOLOX proposal layout")
    # COCO class zero is person. NMS can return every proposal in the image.
    graph.initializer.extend([
        nh.from_array(np.array([0], dtype=np.int64), "person"),
        nh.from_array(np.int64(2), "box_column"),
        nh.from_array(np.array([count], dtype=np.int64), "capacity"),
        params[nms.input[3]], params[nms.input[4]],
    ])
    graph.node.extend([
        h.make_node("Gather", [scores, "person"], ["confidence"], axis=2),
        h.make_node("Transpose", ["confidence"], ["scores"], perm=[0, 2, 1]),
        h.make_node("NonMaxSuppression", [boxes, "scores", "capacity", *nms.input[3:]], ["selected"]),
        h.make_node("Gather", ["selected", "box_column"], ["indices"], axis=1),
        h.make_node("Concat", [boxes, "confidence"], ["candidates"], axis=2),
        h.make_node("Gather", ["candidates", "indices"], ["dets"], axis=1),
    ])
    del graph.output[:]
    graph.output.append(h.make_tensor_value_info("dets", T.FLOAT, [1, "people", 5]))
    return detector


def compact(model, target):
    # Keep the original numerical graph (especially NMS and SimCC). Store the
    # learned parameters as FP16 and let ORT fold casts on CPU-only hardware.
    casts = []
    for tensor in model.graph.initializer:
        if tensor.data_type != T.FLOAT or len(tensor.raw_data) < 256:
            continue
        value = nh.to_array(tensor)
        if np.max(np.abs(value)) > np.finfo(np.float16).max:
            continue
        name = tensor.name
        tensor.CopyFrom(nh.from_array(value.astype(np.float16), name + ".fp16"))
        casts.append(h.make_node("Cast", [tensor.name], [name], to=T.FLOAT))
    nodes = model.graph.node
    ordered = casts + list(nodes)
    del nodes[:]
    nodes.extend(ordered)
    onnx.checker.check_model(model)
    onnx.save(model, target)


def pose_weights(source):
    import torch
    # The pinned checkpoint also has numpy arrays in its dataset metadata.
    with torch.serialization.safe_globals([
        (np._core.multiarray._reconstruct, "numpy.core.multiarray._reconstruct"),
        np.ndarray, np.dtype, np.dtypes.Float32DType,
        np.dtypes.Float64DType, np.dtypes.Int64DType, np.dtypes.Int32DType, np.dtypes.UInt8DType,
    ]):
        state = torch.load(source, map_location="cpu", weights_only=True)["state_dict"]
    return {k: v.numpy() for k, v in state.items()}


def vitpose(source, graph, data):
    """V3's 256x192 ViTPose-H, with the original crop and its mirror in one batch."""
    weights = pose_weights(source)
    nodes, constants = [], []

    def const(value):
        name = f"c{len(constants)}"
        constants.append(nh.from_array(np.asarray(value), name))
        return name

    def op(kind, *args, **attrs):
        out = f"v{len(nodes)}"
        nodes.append(h.make_node(kind, list(args), [out], **attrs))
        return out

    def parameter(name):
        return op("Cast", const(weights[name].astype(np.float16)), to=T.FLOAT)

    def params(name):
        return parameter(name + ".weight"), parameter(name + ".bias")

    def norm(x, name):
        return op("LayerNormalization", x, *params(name), epsilon=1e-6)

    def reshape(x, *shape):
        return op("Reshape", x, const(np.asarray(shape, dtype=np.int64)))

    # Use the same page-aligned, memory-mapped Accelerate projections as PE.
    # This avoids expanding 1.26 GB of transformer matrices to resident floats.
    def linear(x, name):
        matrix = weights[name + ".weight"].T
        offset = stream.tell()
        stream.write(np.ascontiguousarray(matrix, dtype=np.float16).tobytes())
        stream.write(bytes(-stream.tell() % PAGE))
        y = op("Matrix16", op("Cast", x, to=T.FLOAT16), domain="greymatter",
               offset=offset, rows=matrix.shape[0], columns=matrix.shape[1])
        return op("Add", op("Cast", y, to=T.FLOAT), parameter(name + ".bias"))

    x = op("Conv", "input", *params("backbone.patch_embed.projection"),
           strides=[16, 16], pads=[2]*4)
    x = op("Transpose", reshape(x, 2, 1280, 192), perm=[0, 2, 1])
    x = op("Add", x, const(weights["backbone.pos_embed"][:, -192:].astype(np.float32)))
    scale = const(np.float32(80 ** -.5))
    indices = [const(np.int64(i)) for i in range(3)]
    with data.open("wb") as stream:
        for i in range(32):
            k = f"backbone.layers.{i}."
            qkv = linear(norm(x, k+"ln1"), k+"attn.qkv")
            qkv = reshape(qkv, 2, 192, 3, 16, 80)
            q, key, v = (op("Gather", qkv, index, axis=2) for index in indices)
            q = op("Transpose", q, perm=[0, 2, 1, 3])
            key = op("Transpose", key, perm=[0, 2, 3, 1])
            v = op("Transpose", v, perm=[0, 2, 1, 3])
            scores = op("Softmax", op("Mul", op("MatMul", q, key), scale), axis=-1)
            attention = op("Transpose", op("MatMul", scores, v), perm=[0, 2, 1, 3])
            x = op("Add", x, linear(reshape(attention, 2, 192, 1280), k+"attn.proj"))
            z = op("Gelu", linear(norm(x, k+"ln2"), k+"ffn.layers.0.0"))
            x = op("Add", x, linear(z, k+"ffn.layers.1"))
    x = reshape(op("Transpose", norm(x, "backbone.ln1"), perm=[0, 2, 1]), 2, 1280, 16, 12)
    for i in (0, 3):
        x = op("ConvTranspose", x, parameter(f"head.deconv_layers.{i}.weight"),
               strides=[2, 2], pads=[1]*4)
        k = f"head.deconv_layers.{i+1}"
        x = op("Relu", op("BatchNormalization", x, *params(k), parameter(k+".running_mean"),
                          parameter(k+".running_var"), epsilon=1e-5))
    nodes.append(h.make_node("Conv", [x, *params("head.final_layer")], ["heat"]))
    model = h.make_model(h.make_graph(nodes, "ViTPose-H",
        [h.make_tensor_value_info("input", T.FLOAT, [2, 3, 256, 192])],
        [h.make_tensor_value_info("heat", T.FLOAT, [2, 17, 64, 48])], constants),
        opset_imports=[h.make_opsetid("", 20), h.make_opsetid("greymatter", 1)], ir_version=10)
    onnx.checker.check_model(model)
    onnx.save(model, graph)


def body_graphs(inputs, folder):
    outputs = {key: folder/key for key in ("yolox", "dwpose", "vitpose", "vitpose.data")}
    stamp = folder/"body.stamp"
    key = sha256(Path(__file__).read_bytes())
    for name in ("yolox-x.zip", "vitpose-h.pth", "dwpose.onnx"):
        key.update(str((inputs/name).stat().st_mtime_ns).encode())
    if (stamp.is_file() and stamp.read_text() == key.hexdigest()
            and all(p.is_file() for p in outputs.values())):
        return outputs
    print("Converting pose models to FP16", flush=True)
    with TemporaryDirectory(dir=folder) as temp:
        work = Path(temp)
        with ZipFile(inputs/"yolox-x.zip") as z:
            name, = (f for f in z.namelist() if f.endswith("/end2end.onnx"))
            compact(person_detector(onnx.load_model_from_string(z.read(name))), work/"yolox")
        compact(onnx.load(inputs/"dwpose.onnx"), work/"dwpose")
        vitpose(inputs/"vitpose-h.pth", work/"vitpose", work/"vitpose.data")
        for name, path in outputs.items():
            (work/name).replace(path)
        stamp.write_text(key.hexdigest())
    return outputs
