> Historical development notes. Commands, paths and measurements refer to the original build. See the [current README](../../README.md) for installation and usage.

# BGone performance handoff

[Evidence](#evidence-and-goals) · [Source files](#where-the-work-lives) · [Commands](#reproduce-the-control) · [Experiments](#experiments-in-priority-order) · [Quality checks](#quality-and-regression-checks) · [Delivery](#verification-and-delivery)

**Start with the [FBA measurements](VERIFICATION.md#fba-refinement)**, [adaptive Max results](VERIFICATION.md#adaptive-max-tiling), [memory measurements](VERIFICATION.md#peak-memory), [native Core ML results](VERIFICATION.md#native-birefnet) and [ONNX Runtime comparison](VERIFICATION.md#isolating-the-birefnet-provider). Keep the signed release as the end-to-end reference. For stage timings, use a matching development build. All builds use native Core ML for BiRefNet and reserve ONNX Runtime for FBA. A faster segmentation prediction benefits every mode, including images where no native tile can safely be skipped.

This plan belongs to [cli-bgone](https://github.com/chrisquices/cli-bgone). Work from its repository root. The reference is [3adbe4b](https://github.com/chrisquices/cli-bgone/commit/3adbe4b2f48d8f151163b9be18ef42b77f784847). Record the actual starting commit and any local changes. If the checkout has advanced, compare against its unmodified behavior too. Preserve other work, the sibling experiments `cli-bgone-tmp` and `cli-bgone-tiled-tmp`, and saved playground results.

Read [the runtime and packaging contract](SPEC.md#10-native-runtime-and-resource-management), [the current CLI](README.md#quality-modes) and [the measured results](VERIFICATION.md). **Multi-tile Max runs a whole-image guide before all native tiles.** The [guide and receipt rules](VERIFICATION.md#whole-image-guidance-in-max) supersede the original call counts in sections 2, 4 and 7 of the specification. Keep the guide in the control. For FBA, the [manifest](../../src/models/matting/manifest.json) records both the original export and the graph now embedded in the release.

## Evidence and goals

These historical measurements come from an Apple M3 Pro with 18 GiB unified memory. Each time is one observation. The [first two workloads](VERIFICATION.md#historical-release-checks) used the signed executable in an offline sandbox at nice 12. The [third](VERIFICATION.md#signed-cutouts-through-the-local-viewer) used the same build through the local viewer. All three used normal provider selection. See the [current signed release](VERIFICATION.md#current-signed-release) for updated timings.

| Workload | BiRefNet calls | Observed wall time | What it establishes |
|---|---:|---:|---|
| 416 × 368 cup, Fast / Balanced / Max | 1 each | 30.528 / 39.853 / 33.549 s | Isolated launches with no network or model sidecars |
| 1025 × 720 cup, Max | 3 | 231.400 s | One guide and two heavily overlapping crops |
| 4096 × 4096 cup, Max | 26 | 2417.691 s | Real signed result through the viewer, alpha MAE 0.000704 |
| Same square, guided CPU timing build | 26 | 2196.213 s | Background scheduling, nice 15, peak footprint 7,654,300,560 bytes |
| Earlier square, CPU with operator tracing | 25 | 491.551 s | Missing guide and 39.73% solid foreground loss at half opacity |

The [guided CPU run](VERIFICATION.md#cost-of-guidance) spent 1896.767 s (86.4%) in BiRefNet predictions, 275.753 s (12.6%) in FBA predictions and 23.693 s (1.1%) elsewhere. Even eliminating segmentation would leave about five minutes **on that run**. The [491.551 s result](VERIFICATION.md#additional-workloads) used a different algorithm, tracing and scheduling. It cannot establish a backend speedup.

An [earlier portrait trace](VERIFICATION.md#provider-placement) recorded 139 Core ML partitions and 7,262 CPU kernel events per BiRefNet prediction. CPU events totaled 27.35 s and Core ML events 5.61 s. Investigate conversions, transfers and memory pressure. The trace alone cannot tell which device ran each Core ML operation or how much time a conversion would save.

### Proposed targets on the M3 Pro

Measure launch through process exit. Use the same named inputs per mode and report dimensions for every result. Keep the 4096-square stress case separate from 3840 × 2160 UHD.

| Measure | Initial goal | Stretch goal |
|---|---:|---:|
| Fast | < 15 s | < 5 s |
| Balanced | < 30 s | < 15 s |
| Max, 1920 × 1080 | < 90 s | < 30 s |
| Max, 3840 × 2160 | < 10 min | < 2 min |
| Peak process footprint | < 10 GB | < 6 GB |

These are engineering goals. Keep useful, reproducible improvements even if the targets remain out of reach. Never trade away output fidelity to hit a time.

## Where the work lives

| Responsibility | Files and entry points |
|---|---|
| Modes, receipts, cancellation and exclusive publication | [`command` and `Job::receipt`](../../src/main.mm), [destination writer](../../src/core/png.cpp), [pixel composition](../../src/core/core.hpp) |
| Oriented, straight sRGB pixels and whole-frame resize | [`decode`, CPU and Metal paths](../../src/core/image.mm) |
| Provider, model integrity, session lifetime and tensor checks | [`Network::Runtime` and `Network::run`](../../src/core/models.mm), [network boundary](../../src/core/network.hpp) |
| ONNX Runtime host buffers | [Allocator registration](../../src/core/models.mm) and [aligned heap and mapping lifetimes](../../src/core/tensor_memory.hpp) |
| Whole-image guide, normalization, sigmoid and source-grid restoration | [`predictMasks`, `segment` and `tiles::restore`](../../src/core/birefnet.cpp) |
| Native origins, edge replication, weighted overlap and coverage | [`tiles::count`, `origins` and `merge`](../../src/core/tiles.hpp) |
| Development-only Max inspection, exact input comparison and reuse | [`adaptive::plan`](../../src/core/adaptive.hpp), [profile execution](../../src/core/birefnet.cpp) and audit replay |
| Guide fusion, trimap, shared distances and FBA ownership | [`applyGuide`, `guidance`, `Refiner` and `finish`](../../src/core/matting.cpp), [`Patch::owned`](../../src/core/matting.hpp) |
| Model provenance, transformations and single-file packaging | [manifest](../../src/models/matting/manifest.json), [graph checks](../../src/tools/prepare_models.py), [BiRefNet conversion](../../src/tools/convert_coreml.py), [build variants](../../src/tools/build.py), [Mach-O packager](../../src/tools/package_macos.py) |
| Measurements and fixtures | [markers](../../src/core/profile.hpp), benchmark runner, synthetic fixtures, matte diagnostics |

## Reproduce the control

### Protect the machine and existing output

- Use an idle Apple silicon Mac. Run one inference job at a time, including other viewers and tools. The [earlier ONNX portrait run](VERIFICATION.md#portrait-baseline) reached a 19.76 GB process footprint. See [the new release](VERIFICATION.md#current-signed-release) for current measurements. macOS may use substantial disk space for swap.
- Before a long run, check available space once and account for the build, outputs, traces and swap headroom. Record the fixture, expected call count and likely resource use. Start small. If resources are constrained, defer the larger case and keep the smaller results.
- Use a private directory under `.build/` per series. Each profile executable is about 1.15 GB. Allow several GB for temporary model compilation and caches. Allow for the runner's signed copy unless you pass `--in-place`. Detailed ONNX Runtime traces grow with predictions. Keep them to small placement checks. Collect the input hashes, receipts, metrics and logs before clearing only disposable files created for that experiment. Preserve user images, previous results, caches needed offline and unrelated files.
- `make build`, `make offline-build` and `make verify` replace `dist/bgone`. Use an isolated checkout if the installed executable is in use. The playground checks binary identity. Never replace the executable beneath a running job. Profile builds write separate files under `.build/`.

### Existing commands

For a fresh checkout, use Xcode Command Line Tools and native arm64 Python 3.12. Review [model terms](../../src/tools/NOTICE.txt) before fetching weights. Skip installation and conversion if the pinned environment and verified models are already present.

```sh
python3.12 -m venv .build/venv
.build/venv/bin/python -m pip install --only-binary=:all: --require-hashes -r tools/requirements.txt
python3.12 -m venv .build/convert-env
.build/convert-env/bin/python -m pip install --only-binary=:all: --require-hashes -r tools/requirements-coreml.txt
make models
make build
```

With prepared graphs and the pinned runtime archives in `.build/downloads/`, `make offline-build` can rebuild the release offline. For measurements, keep the following shell variables in one session. Use a new `runs` directory for each series. The harness creates each leaf directory itself and refuses to reuse one.

```sh
py=.build/venv/bin/python
"$py" tools/prepare_models.py --check
runs=$(mktemp -d .build/performance.XXXXXX)
printf '%s\n' "$runs"
git rev-parse HEAD
sw_vers
xcrun --show-sdk-version
clang++ --version
"$py" tests/benchmark.py "$runs/small" --size 416 368 --modes fast balanced max
"$py" tests/benchmark.py "$runs/near" --size 1025 720 --modes max
"$py" tests/metrics.py "$runs/near/max-0.png"
```

For phase timings use `device-timing`. Use `device` separately to check FBA operator placement. CPU builds use the same native ML Program with CPU-only execution, CPU decoding and the ONNX Runtime CPU provider for FBA. Omit `--profile` to measure `dist/bgone`.

```sh
"$py" tools/build.py --offline --profile device-timing
"$py" tests/benchmark.py "$runs/device" "$runs/near/cup.png" --profile device-timing --modes max --in-place
make profile
"$py" tests/benchmark.py "$runs/trace" "$runs/small/cup.png" --profile device --modes balanced --in-place
```

Each folder has `results.json` and per-run files such as `max-0.png` and `max-0.log`. With `--size` the runner generates `cup.png`. With a positional source it reads that original in place. Record its digest and keep it available. Use `--repeat 3` on short cases to see the range and median. Each repeat launches a fresh process.

The runner reports pixel differences between repeats in the same folder. To compare two builds, confirm matching input digests and modes in their reports, then use the same helper on the output files. This example compares the signed release and the device profile.

```sh
PYTHONPATH=tests "$py" -c 'import sys; from benchmark import compare; print(compare(*sys.argv[1:]))' \
  "$runs/near/max-0.png" "$runs/device/max-0.png"
```

For a profile log, lines beginning with `@` contain elapsed seconds, resident bytes, footprint bytes, call or patch number and event. A tab separates the event from the cumulative peaks for resident bytes and footprint. Pair `BiRefNet input` with `BiRefNet prediction` and `FBA input` with `FBA prediction` for the same number. Separate initialization, first call, subsequent calls, activation, merge, guidance, refinement and publication. Count `tile merged` and `FBA skipped` separately. The guide is prediction 1 when present. Receipt `birefnet_tiles` counts predictions, including that guide. A command without profiling exposes total time externally, with no stage timings.

## Experiments in priority order

Change one variable at a time. Keep experimental switches in development builds. The public interface stays `bgone [--mode fast|balanced|max] INPUT OUTPUT.png`, with Balanced as default.

### 1. Isolate the BiRefNet backend

The [original provider trial](VERIFICATION.md#isolating-the-birefnet-provider) is historical. The [signed release](VERIFICATION.md#current-signed-release) and profiles have a single segmentation implementation. `Native` in the profile means Core ML with CPU and GPU allowed. `NativeCPU` means the same program on CPU. Those labels describe configuration. They cannot establish which device executed each operation.

Compare `requested` with the actual decoder and sessions. Exclude unexpected fallbacks from timed results. Keep the fixture, scheduling, mode and build type fixed, alternate launch order, and report cold and repeat observations separately. Use `prediction_s.BiRefNet` for each call and `segmentation_s` for the complete stage.

### 2. Evaluate native Core ML

The [converter](../../src/tools/convert_coreml.py) loads the [V1 checkpoint](https://huggingface.co/ZhengPeng7/BiRefNet/tree/99ec97615c3b4c61302d6e798bab9e991c564cde). [Weight verification](../../src/tools/coreml_weights.py) checks all 593 exported tensors directly against the pinned upstream FP16 ONNX file. The converter traces the [fixed-shape PyTorch model](../../src/tools/birefnet_v1.py). Both model payloads are checked by digest before embedding. Earlier measurements and fine-edge differences are in [Native BiRefNet](VERIFICATION.md#native-birefnet).

#### Reproduce the native comparison

After [model preparation](#existing-commands), use the same input in two checkouts or replay a capture through PyTorch. Replace `control` below with a separate reference capture for a two-build comparison. Both captures must have the same source digest, mode, prediction count and bit-identical normalized inputs.

```sh
"$py" tests/benchmark.py "$runs/candidate" "$runs/near/cup.png" --profile device-timing --in-place --modes max --capture
.build/convert-env/bin/python tools/parity.py --pytorch "$runs/candidate"
# With a matching control capture and make test complete
"$py" tools/parity.py --captures "$runs/control" "$runs/candidate"
.build/numerics --compare-max 1025 720 "$runs/control" "$runs/candidate"
```

Use `--capture` only on authorized inputs. Each prediction writes 16 MiB of normalized RGB and raw logits. These files can reveal image content. Leave capture off for timing. The runner uses a disposable home even if a child crashes. BGone also isolates its framework cache for direct runs.

#### Requirements for future conversions

- Establish a reviewed architecture and matching V1 weights with source revision, license, byte count and SHA-256. Map weights by layer and verify shapes, ordering and values against the pinned tensors after the documented precision conversion. Do not substitute a similarly named checkpoint. If the mapping cannot be established, retain the verified program and weights.
- In an isolated build environment, pin compatible PyTorch and `coremltools` versions. Load weights safely on CPU, use evaluation mode, disable gradients and export a fixed-shape ML Program for macOS 14. Preserve the final **raw logits**. Never add a second sigmoid, color conversion or normalization. Keep the host boundary at float32 NCHW, `input_image [1,3,1024,1024]` to `output_image [1,1,1024,1024]`.
- Validate decoder patch order, deformable convolution offsets, padding, sampling and the row-strip memory optimization against [the conversion notes](SPEC.md#16-recreating-the-model-artifacts). If an operator cannot be represented faithfully, record the failing operation and retain ONNX Runtime. Do not silently simplify the network.
- Compare the same normalized tensors at the graph boundary, including a whole frame, a replicated short side, a full native crop and fine detail. Use [`tools/parity.py`](../../src/tools/parity.py) with `--captures` for CLI comparisons and `--pytorch` to replay one capture with the converter's CPU model. The original positional image command uses Pillow resizing and Python ONNX Runtime. Use that command only for the original versus prepared ONNX comparison. Apply the [quality checks](#quality-and-regression-checks) to every candidate.
- Prototype behind `Network::run` for segmentation only. Include load, compilation, copies, synchronization, teardown and cancellation in the comparison. Retain an offline CPU path. For a shipping change, account for all model bytes, notices and any duplicate fallback payload. An external `.mlpackage` or `.mlmodelc` directory is insufficient. Demonstrate integrity checks, a clean offline first launch, bounded private temporary storage if needed, cleanup, and a single signed file within 4,000,000,000 bytes. Keep converter tooling out of the runtime.
- The package test checks the four ordered Mach-O `LC_NOTE` records `mlprogram`, `mlweights`, `fba` and `notices` in the release. If payloads change, update the manifest, [graph inventory](../../src/tools/dependencies.py), build-time `payloads.inc` generation, packager, `Executable::model` lookup and package tests together. Retain the check that a corrupted model in a re-signed binary fails before inference.

### 3. Lower peak memory

**Implemented and [measured](VERIFICATION.md#peak-memory) against `bea786b`.** The current runtime keeps four intra-op threads, disables the CPU arena and memory-pattern planning, and maps ONNX Runtime host allocations of at least 4 MiB anonymously. It releases each mapping when the runtime frees that buffer. These ONNX Runtime settings now apply only to refinement. BiRefNet releases its mapped file after compilation.

Use the [timing build and two-tile fixture](#reproduce-the-control) from each checkout. Keep the same source file and alternate launch order. For CPU measurements, build and select `cpu-timing`. For the short comparison, use `"$runs/small/cup.png"` and `--modes fast` for three pairs per policy. Keep the order control first, candidate first, control first.

```sh
"$py" tests/benchmark.py "$runs/memory-max" "$runs/near/cup.png" \
  --profile device-timing --in-place --modes max
"$py" - "$runs/memory-max/results.json" <<'PY'
import json, sys
with open(sys.argv[1]) as source:
    mode, = json.load(source)["modes"].values()
sample = mode["samples"][0]
print("Process peaks and disposable cache bytes", sample["rss"], sample["footprint"], sample.get("cache_bytes"))
for row in sample.get("memory", []):
    print(row["event"], row["index"], row["elapsed_s"], row["rss"], row["footprint"],
          row.get("peak_rss"), row.get("peak_footprint"))
PY
```

Use a timing profile for this report. Older reports have only the process peaks and log samples. The new `memory` array records stage boundaries, each completed prediction and each merged tile. Peak counters cover the process up to that point. A peak inside a prediction can be much higher than the sample at its end. `cache_bytes` counts logical file bytes remaining in the child's private `Library/Caches` at exit, before the runner discards that home. For a separate short operator trace, inspect `providers.FBA.tensors` in a `device` report. Each entry includes event count, aggregate output bytes, largest output size, node and shapes. Summing tensor sizes double-counts reused storage and cannot measure physical transfers.

- Compare memory at mapping, session readiness, prediction, tile merge, segmentation release, FBA readiness and exit. Record peak resident size and physical footprint separately. `vm.swapusage` is machine-wide. Measure retained growth across tiles without operator tracing.
- Inspect Gemm, transpose, cast and partition transfers first. Test one change per build, such as removing a proven redundant layout conversion, changing allocator policy, or shortening the lifetime of an intermediate. Verify the same pixels and provider placement after each change. Preserve the immutable source and release merge weights before refinement.
- Measure model compilation cost separately from repeated calls. If evaluating compilation caches, scope them to model digest, runtime, device and OS compatibility. An empty or stale cache must still permit offline use. Never cache user images or require a resident inference worker. Paragon can reuse completed PNGs keyed by source content, mode and processing version.

### 4. Evaluate adaptive Max tiling

**Evaluated in [development profiles](VERIFICATION.md#adaptive-max-tiling).** Substituting the aligned guide for a flat crop changed final pixels on both foreground and background tests. The prototype now reuses an earlier prediction only for an exact model input match. The normal CLI and the separate playground still use the full grid.

#### Reproduce a Max audit

Start from the [prepared build](#reproduce-the-control) with `make test` complete. For a small repeatable example, use a wide synthetic cup. The blank left and right crops match each other. The center contains the subject. Use the same binary, input and provider throughout.

```sh
py=.build/venv/bin/python
runs=$(mktemp -d .build/tiling.XXXXXX)
"$py" tools/build.py --offline --profile device-timing
"$py" tests/benchmark.py "$runs/audit" --size 2688 540 --modes max \
  --profile device-timing --tiling audit --capture --in-place
"$py" - "$runs/audit" <<'PY'
import json, pathlib, subprocess, sys
folder = pathlib.Path(sys.argv[1])
report = json.loads((folder / "results.json").read_text())
sample, = report["modes"]["max"]["samples"]
assert report["capture"] and not sample["status"] and not sample["fallback"]
receipt, plan = sample["receipt"], sample["tiling"]
assert plan["policy"] == "audit" and receipt["birefnet_tiles"] == 1 + plan["grid"]
reuse = []
for d in plan["decisions"]:
    print(d)
    if d["action"] == "reuse":
        assert d["audit"]["reuse_differences"] == 0
        reuse.append(f"{d['index']}={d['from']}")
subprocess.run([".build/numerics", "--replay-skips", str(receipt["width"]),
                str(receipt["height"]), folder, *reuse], check=True)
PY
```

Each grid index starts at 1 in row-major order. Source 0 means the guide's **unscaled model output**. For example, `3=1` reuses the first native prediction at the third grid position. The replay checks the normalized tensors byte for byte, including padding, and compares the resulting masks, crossings, trimaps and patch counts. A bare index such as `3` deliberately replays the rejected source-aligned guide substitution for diagnosis. The audit ran the entire grid, so prediction file 1 is the guide and file 2 is grid position 1. Use only authorized images for captures. Budget 16 MiB per prediction and discard the tensors after verification.

Only proceed if reuse has zero probability differences and the replay matches. Use separate untraced, uncaptured timing runs. Try `--size 4537 829` in the audit for a wider panorama. Use [matched pairs](#1-isolate-the-birefnet-backend) for repeat comparisons.

```sh
for policy in full adaptive; do
  "$py" tests/benchmark.py "$runs/$policy" "$runs/audit/cup.png" --modes max \
    --profile device-timing --tiling "$policy" --in-place
done
PYTHONPATH=tests "$py" -c 'import sys; from benchmark import compare; print(compare(*sys.argv[1:]))' \
  "$runs/full/max-0.png" "$runs/adaptive/max-0.png"
"$py" tests/metrics.py "$runs/full/max-0.png" "$runs/adaptive/max-0.png"
```

`tiling.grid` gives the native upper bound. `candidates` lists exact matches. `skipped` lists calls actually avoided, empty in the audit. `evaluated` counts native predictions. The receipt also counts the guide on a multi-tile grid. The benchmark checks that plan, prediction markers, reuse, merge order and receipt agree. The public CLI has no tiling option.

To reproduce the two counterexamples and the repeated foreground test, generate these synthetic PNGs. Run the audit above for each new image with a fresh folder and a positional source path in place of `--size`. The [recorded trials](VERIFICATION.md#adaptive-max-tiling) used the native profile. On `orange.png`, compare bare indices `1 3` with the actual plan `3=1`. On `single.png`, try bare index `5`. The native result for `paired.png` allows `7=6`.

```sh
PYTHONPATH=tests "$py" - "$runs" <<'PY'
from pathlib import Path
import sys
from PIL import Image, ImageDraw
from fixtures import cup
out = Path(sys.argv[1])
image = cup((2688, 540))[0]
for left in (0, 1598):
    image.paste("#c95822", (left, 0, left + 1090, 540))
with (out / "orange.png").open("xb") as f:
    image.save(f, "PNG")
for name, width, rim in [("single", 2688, (770, 384, 1918, 635)),
                         ("paired", 3520, (990, 384, 2530, 635))]:
    image = Image.new("RGB", (width, 2688), "#d3eddc")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((332, 300, width - 332, 2388), 280, fill="#c95822")
    draw.ellipse(rim, fill="#824212")
    draw.rounded_rectangle((468, 710, 614, 1930), 64, fill="#f59234")
    with (out / f"{name}.png").open("xb") as f:
        image.save(f, "PNG")
PY
```

#### Checks for further experiments

1. First record proposed decisions while still evaluating every tile. The guide currently returns to source resolution **after** the merge. For planning, sample its probabilities at source pixel centers with the same bilinear mapping as `tiles::restore`. Avoid allocating a second full guide unnecessarily. Do not modify RGB or feed a mask channel into BiRefNet.
2. Consider only uniformly confident foreground or background over the valid tile and overlapping context. Any uncertainty, class transition, source transparency boundary, fine edge or suspicious texture keeps the native call. Start with the existing 0.04 and 0.96 confidence boundaries, treating equality as uncertain. Inspect native RGB gradients at multiple scales so a one-pixel gap missed by the guide can still veto a skip. Log each reason and measure the cost of that inspection.
3. For each tentative skip, compare the native prediction with the guide in the valid region. Replay the proposed merge against the full-grid control. Measure changed trimap states, missed openings, patch counts and final pixels. Tune on development fixtures only. Keep uncertain cases on the full path.
4. Keep the [failed guide substitution](VERIFICATION.md#what-failed-with-guide-substitution) in diagnostic replay only. Reuse the matching prediction in local tile coordinates with the ordinary taper and normalization. Check for double weighting near overlaps and seams at intersections. Retain deterministic order, never accumulate padding and reject nonfinite values. Compare against the exact full grid, including cases with no safe skips, adjacent skips and every crop matching the guide input.
5. Count **actual** BiRefNet evaluations, including the guide. A 4096-square job with 10 of 25 native tiles evaluated would report 11 calls. Audit `Job::receipt`, `tests/benchmark.py`, `tests/inference.py` and `tests/test_cli.py`. Keep full-grid Max in production if caller compatibility or quality cannot be preserved.
6. The separate local `../bgone-playground/server.py` checks the exact full-grid receipt in `validate`. Its `app.js` derives both the plan and completed count from dimensions. For an approved adaptive launch, keep the grid as the pre-run upper bound, validate the measured count against that bound and report the actual count from the receipt for completed and cached results. Preserve validation of all other fields. The viewer stays outside this repository.

Do not paste an eroded 90% mask over the result. The [overlay experiment](VERIFICATION.md#would-a-final-overlay-help) would have closed real gaps above the bicycle wheel. Preserve independent small subjects, holes and semitransparent regions.

### 5. Revisit FBA after segmentation

The [FBA export](../../src/tools/export_fba.py) now keeps each normalization group's spatial dimensions within the Core ML provider's limits. It also preserves the channel axis when selecting alpha. The [measurements and quality checks](VERIFICATION.md#fba-refinement) compare both changes against [9a7ec4e](https://github.com/chrisquices/cli-bgone/commit/9a7ec4eb9109019ef2ec120a3e60b38d4bf2aeb3). Run `make models` again when updating a checkout with the earlier FBA file. With all downloads cached, `"$py" tools/prepare_models.py --offline` works without network access.

#### Reproduce the FBA comparison

For a current trace, use the [profile commands](#existing-commands) and inspect `providers.FBA.calls`. The expected result on the measured M3 Pro is one Core ML event per evaluated patch. Fast and fully known trimaps produce an empty provider table. The [original comparison procedure](https://github.com/chrisquices/cli-bgone/blob/516ccd33a7928adad447ed591a5cb6b2fb39ad17/PERFORMANCE.md#reproduce-the-fba-comparison) belongs to the earlier checkout.

For a multi-patch test, use the [1025 × 720 input](#existing-commands) and `--modes max` in fresh output folders. For operator counts, repeat a short pair with `--profile device` for both build and benchmark. Compare `providers.FBA.calls` and `providers.FBA.output_bytes` separately from the timing series. System scheduling, the first launch of each binary and Core ML compilation can all affect wall time.

Each profiled sample in `results.json` includes `refinement`. Fast has a null entry. The total spans segmentation release through composition, including guidance and teardown. With any uncertain pixels, the report separates the two global distance fields, buffer and environment setup, mapping and digest, and session initialization. Each numbered center has check and write times. Evaluated centers also have `prepare_s` for all input features, `bind_s` for host tensor wrappers, `run_s` for synchronous ONNX Runtime execution and `validate_s` for shape, finiteness and return overhead. Provider-internal copies are included in `run_s`. Neither the markers nor the tensor volumes isolate hardware transfer time. Compare first and subsequent patches separately.

Keep a single immutable full-resolution trimap. `applyGuide` uses a 40-pixel distance to isolate broad conflicts. The subsequent trimap uses `clamp(0.009 × max(W,H), 8, 40)`. Maintain the 576 × 576 input, 64-pixel context on each side, 448 × 448 owned centers, channel order and single write per output pixel. Preserve the FBA foreground-color estimate at partially covered edges. Fast must never initialize FBA. A required FBA failure must fail the job.

## Quality and regression checks

### Cases to run

Use the small and two-tile commands above for every candidate. Run the larger cases only for promising candidates. The following commands target the signed release currently in `dist/`. For a candidate profile, pass its matching `--profile` and a fresh output directory. Use the same saved inputs for the control and candidate.

```sh
"$py" tests/fixtures.py "$runs/brush.png" --brush
"$py" tests/benchmark.py "$runs/brush" "$runs/brush.png" --modes balanced max
"$py" tests/metrics.py --brush "$runs/brush/balanced-0.png" "$runs/brush/max-0.png"
"$py" tests/benchmark.py "$runs/hd" --size 1920 1080 --modes max
"$py" tests/metrics.py "$runs/hd/max-0.png"
"$py" tests/benchmark.py "$runs/uhd" --size 3840 2160 --modes max
"$py" tests/metrics.py "$runs/uhd/max-0.png"
"$py" tests/benchmark.py "$runs/square" --size 4096 4096 --modes max
"$py" tests/metrics.py "$runs/square/max-0.png"
```

`tests/metrics.py` regenerates the synthetic cup or brush reference. Never score an unrelated photograph with it. For real images, pass a rights-cleared source path after the benchmark folder, keep its input hash and compare the full image and crops over checkerboard, black, gray and white at 1:1 and zoom. The local playground’s `Examples` folder may contain `courier.png` and `group.png`. They are optional, untracked and unnecessary for building BGone. If unavailable, select independent authorized examples of the same challenges and record their provenance. Reserve separate images for the final review.

| Control fixture | Full-grid Max calls | Required inspection |
|---|---:|---|
| 416 × 368 cup and brush | 1 each | Unchanged single-tile path, handle, fine translucent tips and spaces between them |
| 1025 × 720 and 1025 × 1025 cups | 3 and 5 | Near-duplicate overlap, odd sizes, guide count and edge replication |
| 1254 × 1254 cyclist and group | 5 each | Flowers, wheel spokes, gap between basket and fender, both people, dog, curls, lace and fingers |
| 1520 × 2688 portrait and 1920 × 1080 landscape | 7 each | Hair, frame edges, joins and orientation |
| UHD and 4096-square cups | 16 and 26 | Solid center, decoration, handle hole, base haze and seams |
| Transparent PNG, ambiguous pattern and plain scene | Depends on size | Never increase source alpha. Compare against the [observed control](VERIFICATION.md#visual-observations), which retained most of the pattern and removed the plain gray image |

### Decide whether to keep a change

- **Numerical parity.** For graph rewrites, compare every output shape and dtype, reject nonfinite tensors and report both mean and maximum absolute differences for logits and probabilities. Use the existing parity script’s probability limits as an initial guard on identical inputs, mean at most `1e-4` and maximum at most `1/255` after one sigmoid. Investigate outliers at the source pixels and threshold crossings. Passing this check alone does not establish cutout quality.
- **Reference mattes.** For both large cups, require zero solid pixels below half opacity and zero sampled handle pixels at or above half opacity. `tests/metrics.py` rounds rates to six decimals, which can hide a lost pixel. In `errors`, count `actual[expected == 1] < .5` and `actual[hole] >= .5` with `np.count_nonzero` before rounding. On the 4096-square cup the control retained 7,125,708 solid pixels above that threshold and all 93,849 handle samples were fully transparent. Check the centered 81 × 81 square for alpha 255. Compare [alpha, boundary, gradient, connectivity, composites and brush strand loss](VERIFICATION.md#reference-matte-errors) per fixture against the matched control. Investigate any worsening outside repeat variation.
- **Pixel and visual checks.** Reject new holes, missing subjects, closed openings, visible joins or worse spill even if average error improves. For the original cyclist, inspect the gap at (311, 700) and the flower basket. Verify upright dimensions, unchanged RGB for fully retained pixels, unchanged RGB wherever Fast retains opacity, zero RGB at zero alpha and output alpha no greater than source alpha. Report file and decoded hashes separately. Compare differing alpha count, maximum difference and changed RGB triplets with `compare` in `tests/benchmark.py`. Cross-device results need not be byte-identical.
- **Process contract.** Keep the exact three modes, JSON framing, input validation, embedded model digest checks, cancellation and atomic no-replace publication. Retry on CPU only for an unavailable device or supported provider initialization failure. Never retry bad digests, invalid tensors, allocation failures, cancellation or a failed prediction as a cheaper mode. Confirm SIGINT and SIGTERM leave no partially published PNG.
- **Promotion.** Demonstrate a repeatable timing or memory benefit against the matched control and disclose any tradeoff. If quality, resource use or packaging regresses, isolate the cause and keep the last verified path. A failed conversion or unsafe skip heuristic is a useful result to record. Continue independent experiments.

## Verification and delivery

1. Add focused regressions in numerical and ownership tests, mock network, CLI tests or package tests as appropriate. Cover mixed-provider selection and failures, ignored padding, opposing overlaps, exact confidence boundaries, thin gaps and strands, skipped versus evaluated call accounting, patch ownership and source retention. Keep test-only controls out of the release.
2. In the implementation checkout, stage only intended BGone changes before tracked-file linting. Review `git diff --cached` and `git diff --cached --check`. Keep model files, binaries, inputs, traces, screenshots, private paths, local caches and the playground out of Git. Preserve [the model and redistribution terms](../../src/tools/NOTICE.txt).
3. On Apple silicon, use a fresh disposable checkout of the current CLI Lint rules. The clone below assumes the destination is absent. If it exists, refresh a clean tooling checkout safely or use an isolated verification checkout. Leave the rules unchanged.

```sh
git clone --depth 1 --branch main https://github.com/chrisquices/cli-lint.git .build/cli-lint
git -C .build/cli-lint rev-parse HEAD
make verify
codesign --verify --strict dist/bgone
file dist/bgone
otool -L dist/bgone
stat -f %z dist/bgone
shasum -a 256 dist/bgone
.build/venv/bin/python tests/inference.py --all
```

4. `make verify` covers structure, source, build, signing, binary, behavior and the test suite. The separate offline test copies the executable outside the checkout, denies networking and checkout reads, exercises all modes, repeats Balanced and runs a guided two-tile Max case. Keep routine CI on the small `make smoke` job. Report OS versions actually exercised. The deployment target is macOS 14 on arm64.
5. Update [VERIFICATION.md](VERIFICATION.md) with the winning and rejected configurations, reproducible commands, hardware, OS and SDK, compiler, runtime, hashes, scheduling, provider evidence, sample count, median and range, first versus subsequent calls, wall and phase times, actual tile and patch counts, peak memory, swap context, quality deltas and remaining failures. Update [README.md](README.md) if user-visible behavior, size or measured costs change. Recheck the final staged files after documentation edits.
6. For an authorized release, commit the reviewed changes, push to the intended BGone branch without rewriting history and verify that GitHub Actions passes on that exact commit. Fix failures and rerun affected checks. Publish source only unless model redistribution is cleared. If the playground uses the updated build, preserve saved downloads, restart it between jobs, then verify drop, mode switch, cancellation, exact PNG download and saved reuse without another inference. Leave unrelated repositories and experiments untouched.
