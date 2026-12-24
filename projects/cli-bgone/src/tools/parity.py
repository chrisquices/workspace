"""Check captured BiRefNet logits against a second run or the V1 PyTorch model."""
import argparse
import json
from pathlib import Path
import numpy as np


def compare(before, after):
    for values in (before, after):
        if (values.shape != (1, 1, 1024, 1024) or values.dtype != np.float32
                or not np.isfinite(values).all()):
            raise ValueError("Invalid output tensor")
    diff = np.abs(after.astype(np.float64) - before)
    print(f"Logit delta mean {diff.mean():g}, max {diff.max():g}")
    p, q = (np.exp(-np.logaddexp(0, -values.astype(np.float64))) for values in (before, after))
    delta = abs(p - q)
    changed = np.count_nonzero(np.floor(255 * p + .5) != np.floor(255 * q + .5))
    print(f"Probability delta mean {delta.mean():g}, max {delta.max():g}, {changed} alpha bytes differ")
    y, x = divmod(int(delta.argmax()), 1024)
    print(f"Max at ({x}, {y}), crossings at .04/.5/.96:",
          np.count_nonzero((p >= .04) != (q >= .04)), np.count_nonzero((p >= .5) != (q >= .5)),
          np.count_nonzero((p <= .96) != (q <= .96)))
    # Repartitioned convolutions can accumulate in different orders. Flag
    # differences larger than one output level or widespread probability drift.
    return delta.max() <= 1 / 255 and delta.mean() <= 1e-4


def capture_info(folder):
    report = json.loads((folder / "results.json").read_text())
    (mode, runs), = report["modes"].items()
    sample, = runs["samples"]
    if not report["capture"] or sample["status"] or sample["fallback"] or sample["receipt"]["birefnet_tiles"] < 1:
        raise ValueError("Expected a successful capture with no fallback")
    return report["input"], mode, sample["receipt"]["birefnet_tiles"]


def tensor(folder, kind, index, channels):
    path = folder / f"{kind}{index}.f32"
    if path.stat().st_size != channels * 1024**2 * 4:
        raise ValueError(f"Wrong tensor size at {path}")
    return np.fromfile(path, np.float32).reshape(1, channels, 1024, 1024)


def captures(reference, candidate=None):
    info = capture_info(reference)
    if candidate is None:
        import torch
        from birefnet_v1 import BiRefNet
        from coreml_weights import checked_weights
        torch.set_num_threads(4)
        model = BiRefNet(checked_weights(offline=True)).eval()
    elif capture_info(candidate) != info:
        raise ValueError("Different image, mode or prediction count")
    passed = True
    for i in range(1, info[2] + 1):
        print(f"Prediction {i}")
        a = tensor(reference, "input", i, 3)
        if not np.isfinite(a).all():
            raise ValueError("Invalid normalized input")
        if candidate is None:
            with torch.no_grad():
                after = model(torch.from_numpy(a)).numpy()
        else:
            b = tensor(candidate, "input", i, 3)
            if not np.array_equal(a.view(np.uint32), b.view(np.uint32)):
                raise ValueError("Different normalized inputs")
            after = tensor(candidate, "logits", i, 1)
        if not compare(tensor(reference, "logits", i, 1), after):
            passed = False
    return passed


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--captures", type=Path, nargs=2, metavar=("REFERENCE", "CANDIDATE"),
                        help="Two benchmark directories created with --capture")
    choice.add_argument("--pytorch", type=Path, metavar="CAPTURE",
                        help="Replay captured tensors in the converter environment")
    args = parser.parse_args()
    passed = captures(args.pytorch) if args.pytorch else captures(*args.captures)
    if not passed:
        raise SystemExit("Investigate numerical drift against the reference")
