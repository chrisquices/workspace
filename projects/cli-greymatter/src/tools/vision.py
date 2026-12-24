"""Specialize the repeated PE transformer stack while retaining the original CPU graph."""
import onnx
from onnx import helper, numpy_helper


def metal_graph(folder):
    model = onnx.load(folder / "picture")
    g = model.graph
    nodes = list(g.node)
    weights = {w.name: w for w in g.initializer}
    first, end = 22, 2086
    block = nodes[first:end]
    if len(block) != 24 * 86 or block[-1].output[0] != "/visual/transformer/resblocks.23/Add_1_output_0":
        raise ValueError("Unexpected PE block layout")
    with (folder / "constants").open("wb") as f:
        def append(name, size):
            v = numpy_helper.to_array(weights[name])
            if v.dtype.name != "float16" or v.size != size:
                raise ValueError(f"Invalid PE constant {name}")
            f.write(v.tobytes())
        for number in [27, 36]:
            append(f"/visual/transformer/resblocks.0/attn/Constant_{number}_output_0", 577*64)
        for i in range(24):
            linears = [n for n in block[i*86:(i+1)*86] if n.op_type == "Matrix16"]
            actual = [tuple({a.name: a.i for a in n.attribute}[k] for k in ("offset","rows","columns"))
                      for n in linears]
            offsets = [(0, 1024, 3072), (3, 1024, 1024), (4, 1024, 4096), (8, 4096, 1024)]
            if actual != [((12*i+j)*2097152, k, n) for j, k, n in offsets]:
                raise ValueError("Unexpected PE projection layout")
            for name, k in [("ln_1.weight",1),("ln_1.bias",1),("attn.in_proj_bias",3),
                            ("attn.out_proj.bias",1),("ln_2.weight",1),("ln_2.bias",1),
                            ("mlp.c_fc.bias",4),("mlp.c_proj.bias",1)]:
                append(f"model.visual.transformer.resblocks.{i}.{name}", k*1024)

    op = helper.make_node("VisionBlocks", [block[0].input[0]], [block[-1].output[0]], domain="greymatter")
    del g.node[:]
    g.node.extend(nodes[:first] + [op] + nodes[end:])
    used = {k for n in g.node for k in n.input} | {k for n in g.node for k in n.output}
    for field in [g.initializer, g.value_info]:
        keep = [v for v in field if v.name in used]
        del field[:]
        field.extend(keep)
    onnx.checker.check_model(model)
    onnx.save(model, folder/"accelerated")
    return {"accelerated":folder/"accelerated", "constants":folder/"constants"}
