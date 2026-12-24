"""Match the original V1 PyTorch checkpoint to every tensor in the upstream FP16 export."""
import numpy as np
import onnx
from safetensors import safe_open

from dependencies import MANIFEST, fetch
from prepare_models import validate


def layer_name(node):
    # The exporter repeats the name of a Sequential before its indexed child.
    parts = node.name.strip("/").split("/")[:-1]
    return ".".join(part for i, part in enumerate(parts)
                    if i + 1 == len(parts) or not parts[i + 1].startswith(part + "."))


def fused_conv(state, layer, bias):
    if layer.endswith(("conv_in", "conv_out")):
        bn = layer.replace("conv_", "bn_")
    elif layer.endswith(".conv1"):
        bn = layer[:-5] + "bn1"
    elif layer.endswith(".global_avg_pool.1"):
        bn = layer[:-1] + "2"
    elif ".gdt_convs_" in layer and layer.endswith(".0"):
        bn = layer[:-1] + "1"
    else:
        raise ValueError(f"Unrecognized fused convolution {layer}")
    scale = state[bn + ".weight"] / np.sqrt(state[bn + ".running_var"] + 1e-5)
    if bias:
        offset = state.get(layer + ".bias", 0) - state[bn + ".running_mean"]
        return offset * scale + state[bn + ".bias"]
    return state[layer + ".weight"] * scale[:, None, None, None]


def parameter(state, key, users):
    if key in state:
        return key, state[key]
    node = users[key]
    layer = layer_name(node)
    if node.op_type == "MatMul":
        return layer + ".weight", state[layer + ".weight"].T
    if node.op_type == "Add":
        table = state[layer + ".relative_position_bias_table"]
        index = state[layer + ".relative_position_index"]
        return layer + ".position", table[index].transpose(2, 0, 1)[None]
    if node.op_type == "Conv":
        bias = key == node.input[2]
        return layer + (".bias" if bias else ".weight"), fused_conv(state, layer, bias)
    raise ValueError(f"Unknown parameter {key}")


def checked_weights(offline):
    """Verify the actual exporter transformations before using any checkpoint weights."""
    graph = validate(fetch("model_fp16.onnx", offline))
    # Both input resolutions share the same backbone. Use its first call for names.
    users = {v: n for n in reversed(graph.node) if n.op_type in ("MatMul", "Conv", "Add")
             for v in n.input[1:]}
    result = {}
    with safe_open(fetch("birefnet-v1.safetensors", offline), framework="numpy") as source:
        state = {key: source.get_tensor(key) for key in source.keys()}
        for tensor in graph.initializer:
            if tensor.data_type != onnx.TensorProto.FLOAT16:
                continue
            name, raw = parameter(state, tensor.name, users)
            # The original ONNX FP16 conversion clamps nonzero magnitudes below 1e-7.
            rounded = np.where((raw != 0) & (np.abs(raw) < 1e-7),
                               np.copysign(1e-7, raw), raw).astype(np.float16)
            expected = onnx.numpy_helper.to_array(tensor)
            if name in result or not np.array_equal(rounded.view(np.uint16), expected.view(np.uint16)):
                raise ValueError(f"Checkpoint mismatch at {name} ({tensor.name})")
            result[name] = np.ascontiguousarray(rounded.T if tensor.name.startswith("onnx::MatMul_")
                                                else rounded)
    if len(result) != MANIFEST["model_fp16.onnx"]["parameters"]:
        raise ValueError("Incomplete BiRefNet parameter mapping")
    return result
