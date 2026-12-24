"""Export the reviewed FBA network, keeping the original fusion and fixed shapes."""
import shutil
import sys

import numpy as np
import onnx
from onnx import helper, numpy_helper

from dependencies import check, fetch, MANIFEST


def regroup(graph):
    """Keep each normalization group contiguous and below Core ML's per-axis limit."""
    producers = {out: node for node in graph.node for out in node.output}
    # The encoder and upsampling maps are multiples of 72 on each side.
    # InstanceNormalization reduces all axes after N,C. Splitting the last
    # axis changes no group or element order. Leave the four small pools alone.
    for node in graph.node:
        if node.op_type != "InstanceNormalization" or node.name.startswith("/decoder/ppm."):
            continue
        reshape = producers[node.input[0]]
        shape = producers[reshape.input[1]]
        if (reshape.op_type != "Reshape" or shape.op_type != "Constant"
                or numpy_helper.to_array(shape.attribute[0].t).tolist() != [0, 32, -1]):
            raise ValueError("Unexpected FBA normalization group")
        shape.attribute[0].t.CopyFrom(numpy_helper.from_array(np.array([0, 32, -1, 72], dtype=np.int64)))

    # Gather with a scalar index drops the channel axis and forces a CPU
    # partition. Selecting [0] preserves that axis without an Unsqueeze.
    gather, = (node for node in graph.node if node.op_type == "Gather")
    expand, = (node for node in graph.node if node.op_type == "Unsqueeze")
    index = producers[gather.input[1]].attribute[0].t
    axis = producers[expand.input[1]]
    if (expand.input[0] != gather.output[0] or helper.get_attribute_value(gather.attribute[0]) != 1
            or numpy_helper.to_array(index).tolist() != 0
            or numpy_helper.to_array(axis.attribute[0].t).tolist() != [1]):
        raise ValueError("Unexpected FBA alpha selection")
    index.dims.append(1)
    gather.output[0] = expand.output[0]
    graph.node.remove(axis)
    graph.node.remove(expand)


def export(path, offline):
    import torch

    checkpoint = fetch("FBA.pth", offline)
    folder = path.parent / "networks"
    folder.mkdir()
    (folder / "__init__.py").touch()
    for name in ("models.py", "layers_WS.py", "resnet_GN_WS.py"):
        shutil.copyfile(fetch(name, offline), folder / name)
    # Only the three reviewed, hash-checked modules in this fresh directory.
    sys.path.insert(0, str(path.parent))
    try:
        from networks.models import build_model
    finally:
        sys.path.pop(0)

    torch.set_num_threads(3)
    model = build_model("default")
    model.load_state_dict(torch.load(checkpoint, map_location="cpu", weights_only=True), strict=True)
    model.eval()
    inputs = MANIFEST[path.name]["inputs"]
    with torch.no_grad():
        torch.onnx.export(model, tuple(torch.zeros(*shape) for shape in inputs.values()), str(path),
                          input_names=list(inputs), output_names=["result"], opset_version=17,
                          dynamo=False)
    graph = onnx.load(path)
    for node in graph.graph.node:
        if node.op_type == "AveragePool":
            attrs = {a.name: helper.get_attribute_value(a) for a in node.attribute}
            if "pads" not in attrs and attrs.get("auto_pad", b"NOTSET") == b"NOTSET":
                node.attribute.append(helper.make_attribute("pads", [0, 0, 0, 0]))
    onnx.save(graph, path)
    check(path, "fba-reference.onnx")
    regroup(graph.graph)
    onnx.save(graph, path)
