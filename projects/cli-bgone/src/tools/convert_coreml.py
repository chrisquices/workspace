"""Reproduce the two native BiRefNet payloads in an isolated converter environment."""
import argparse
from pathlib import Path
import tempfile

import coremltools as ct
import numpy as np
import torch

from birefnet_v1 import BiRefNet
from coreml_weights import checked_weights
from dependencies import BUILD, COREML, check


@torch.no_grad()
def convert(stage, offline):
    torch.set_num_threads(4)
    model = BiRefNet(checked_weights(offline)).eval()
    print("Verified V1 checkpoint against the upstream FP16 export", flush=True)
    example = torch.zeros((1, 3, 1024, 1024))
    traced = torch.jit.trace(model, example, check_trace=False)
    del model
    print("Traced the fixed-shape PyTorch model", flush=True)
    # The V1 export divides by 1.4140625. Core ML Tools otherwise treats
    # this as sqrt(2) and substitutes a different activation in all 48 blocks.
    pipeline = ct.PassPipeline.DEFAULT
    pipeline.remove_passes({"common::fuse_gelu_exact"})
    result = ct.convert(
        traced, source="pytorch", convert_to="mlprogram", skip_model_load=True,
        package_dir=str(stage / "BiRefNet.mlpackage"),
        minimum_deployment_target=ct.target.macOS14,
        inputs=[ct.TensorType(name="input_image", shape=example.shape, dtype=np.float32)],
        outputs=[ct.TensorType(name="output_image", dtype=np.float32)],
        compute_precision=ct.precision.FLOAT32, pass_pipeline=pipeline,
    )
    # Package UUIDs and the conversion date vary even for identical graphs.
    # The runtime needs only the specification and its referenced data blob.
    spec = result.get_spec()
    block, = spec.mlProgram.functions["main"].block_specializations.values()
    if sum(op.type == "erf" for op in block.operations) != 48:
        raise ValueError("Unexpected V1 activation conversion")
    del spec.description.metadata.userDefined["com.github.apple.coremltools.conversion_date"]
    (stage / "model.mlmodel").write_bytes(spec.SerializeToString(deterministic=True))
    (Path(result.weights_dir) / "weight.bin").replace(stage / "weight.bin")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    BUILD.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=BUILD) as temp:
        stage = Path(temp)
        convert(stage, args.offline)
        for path in COREML.values():
            check(stage / path.name)
        for path in COREML.values():
            path.parent.mkdir(exist_ok=True)
            (stage / path.name).replace(path)
            print(f"Verified {path.name}", flush=True)
