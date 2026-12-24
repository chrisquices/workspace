"""Prepare BiRefNet for Core ML and FBA for ONNX Runtime, or verify the installed files."""
import argparse
import hashlib
from pathlib import Path
import subprocess
import tempfile

import onnx
from onnx import TensorProto as T

from dependencies import BUILD, COREML, MANIFEST, MODELS, check


def validate(path):
    entry = MANIFEST[path.name]
    check(path)
    onnx.checker.check_model(str(path), full_check=True)
    model = onnx.load(path)
    if model.ir_version != 8 or [(op.domain, op.version) for op in model.opset_import] != [("", 17)]:
        raise ValueError("Unexpected ONNX format")
    for key, tensors in (("inputs", model.graph.input), ("outputs", model.graph.output)):
        actual = []
        for t in tensors:
            spec = t.type.tensor_type
            if spec.elem_type != T.FLOAT:
                raise ValueError(f"{t.name} must be float32")
            actual.append((t.name, [d.dim_value for d in spec.shape.dim]))
        if actual != list(entry[key].items()):
            raise ValueError(f"Unexpected {key}: {actual}")

    dtype = T.FLOAT16 if path.name == "model_fp16.onnx" else T.FLOAT
    parameters = [hashlib.sha256(t.SerializeToString()).digest()
                  for t in model.graph.initializer if t.data_type == dtype]
    digest = hashlib.sha256(b"".join(parameters)).hexdigest()
    if len(parameters) != entry["parameters"] or digest != entry["parameter_sha256"]:
        raise ValueError("Unexpected learned parameters")
    print(f"{path.name} verified: {len(parameters)} parameters, {entry['sha256']}", flush=True)
    return model.graph


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--check", action="store_true", help="Inspect prepared files only")
    args = parser.parse_args()
    BUILD.mkdir(exist_ok=True)
    target = MODELS / "fba.onnx"
    if args.check:
        for path in COREML.values():
            print(f"{check(path).name} verified", flush=True)
        validate(target)
        return

    # The two exporters require different pinned versions of PyTorch and NumPy.
    converter = BUILD / "convert-env/bin/python"
    if not converter.is_file():
        raise SystemExit("Run ./build.sh to install the Core ML conversion environment.")
    subprocess.run([converter, Path(__file__).with_name("convert_coreml.py"),
                    *(["--offline"] if args.offline else [])], check=True)
    from export_fba import export
    with tempfile.TemporaryDirectory(dir=BUILD) as temp:
        path = Path(temp) / target.name
        export(path, args.offline)
        validate(path)
        path.replace(target)


if __name__ == "__main__":
    main()
