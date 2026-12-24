> Historical development notes. Commands, paths and measurements refer to the original build. See the [current README](../../README.md) for installation and usage.

# BGone verification

This report separates local measurements from the [original implementation specification](SPEC.md). The [whole-image guide](#whole-image-guidance-in-max) is a subsequent change to multi-tile Max and its call count. BiRefNet now runs exclusively in native Core ML. The [manifest](../../src/models/matting/manifest.json) pins its program and weights and the FBA ONNX graph. Earlier measurements below retain the backend and packaging details of their original revisions. Private photographs, model data, generated images, outputs and runtime traces stay outside Git.

## Machine and package

| Item | Local observation |
| --- | --- |
| Mac | Mac15,7, Apple M3 Pro, 18 GiB unified memory |
| Software | macOS 26.5.2, Apple clang 17.0.0, macOS 26.1 SDK, arm64 deployment target 14.0 |
| FBA runtime | ONNX Runtime 1.22.0, four intra-op threads, sequential jobs, CPU arena and memory patterns disabled |
| Image path | Metal-backed Core Image, with vImage CPU decoding and a CPU sampler when necessary |
| BiRefNet | Core ML ML Program with CPU and GPU allowed, static input shapes, CPU-only execution when Metal is unavailable |
| Release rebuild | 1,145,002,752 bytes after ad hoc signing, arm64 Mach-O PIE |
| Earlier comparison executable | 1,635,475,472 bytes with both BiRefNet implementations |
| Distribution | Local build only. No Developer ID, notarization, model download at runtime or public binary. See [model terms](../../src/tools/NOTICE.txt). |

The macOS 14 deployment target is a compatibility goal. A macOS 14 machine was unavailable for these tests. GitHub’s current standard arm64 hosted runners start at macOS 15. Run the same tests on 14 before claiming coverage there.

## Reproduction

Follow the [source build](README.md#building-the-binary) and install a fresh copy of the [lint rules](https://github.com/chrisquices/cli-lint). From a Git checkout with the intended source files tracked, run the following.

```bash
make verify
codesign --verify --strict dist/bgone
file dist/bgone
otool -L dist/bgone
stat -f %z dist/bgone
make smoke
.build/venv/bin/python tests/inference.py --all
```

The smoke test copies the signed executable to an empty temporary directory with spaces in its name. It clears the command search path, redirects home and temporary storage, denies network and checkout reads with the macOS sandbox, then runs help and a real cutout. The longer test adds the other modes, repeats Balanced and checks a guided two-tile Max cutout. It checks output dimensions, transparency, foreground colors and the receipt before reporting separate PNG and decoded hashes. Add `--save .build/offline-results` to the last command to retain those PNGs for comparison. Choose a new directory each time.

### Results

The full `make verify` sequence passed with CLI Lint [5e85814876b14a75ea6d2bda99aeccfcb0db412c](https://github.com/chrisquices/cli-lint/commit/5e85814876b14a75ea6d2bda99aeccfcb0db412c). It ran 12 structure, 12 source, 11 binary and 15 behavior checks, the signed build, graph checks, two native test programs and 51 Python tests covering the process, packaging, conversion math, provider selection, memory accounting, cache cleanup, adaptive planning, replay, FBA export, patch timings and matte measurements. The separate strict signature, architecture, dependency and size commands passed. `dist/` contained only the executable. All dependencies were under the operating system’s library paths.

#### Current signed release

The release is an ad hoc signed arm64 executable with SHA-256 `f810092b10f1689d259c986aca6fabd1c722ebf56960b17ce0481604f2648c34`. It contains four ordered Mach-O notes, `mlprogram`, `mlweights`, `fba` and `notices`. Removing the ONNX segmentation payload and the profiling controls saves 490,472,720 bytes against the last two-engine playground build. The new executable is 493,288,032 bytes larger than the old ONNX-only release. The packaging tests verify each model digest and reject damage to either Core ML payload even after re-signing.

These five signed jobs ran outside the checkout without network access. Each process used a fresh private home. Timings include process startup and teardown. Each row is one measurement on the M3 Pro. The last two columns show 14 hexadecimal digits of SHA-256.

| Mode | Image | Calls | Previous release | Native release | PNG | Decoded RGBA |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Balanced, default | 416 × 368 | 1 | 42.526 s | 7.940 s | `009747cfcc8b93` | `dbbd2205e6b707` |
| Fast | 416 × 368 | 1 | 32.490 s | 5.198 s | `408df2083fb401` | `17fda891630666` |
| Max | 416 × 368 | 1 | 33.619 s | 6.644 s | `e54d3511b59901` | `8eaadc2555cb6b` |
| Balanced, explicit | 416 × 368 | 1 | 32.312 s | 6.024 s | `009747cfcc8b93` | `dbbd2205e6b707` |
| Max with guide | 1025 × 720 | 3 | 238.573 s | 8.386 s | `88100f6355d830` | `c23d126f86182f` |

All outputs matched the saved native comparison PNGs byte for byte. Both Balanced calls agreed. Guided Max kept the sampled cup center opaque and the handle opening clear. No job reported a fallback. A device profile of the small cup recorded a native session in both Fast and Balanced. Fast had no FBA trace. Balanced recorded a single Core ML event for its one evaluated FBA patch. Peak process footprints were 3.384 GB and 3.363 GB respectively. These are separate instrumented jobs.

A separate in-place Max run on the **4096 × 4096 cup** finished in **38.537 s** with one guide and 25 native predictions. Peak RSS was 2.343 GB and peak process footprint was 3.590 GB. System swap stayed at 12,917 MiB and memory pressure read 1 before and after. The output matched the [native FBA comparison](#complete-development-runs) byte for byte (PNG `9de9304d76a53e`, RGBA `459b087fa0d7f1`). All fully retained pixels preserved their source colors. The runner found zero cache bytes at exit. This was a single observation.

The CLI stages its model in a private directory, reuses a single native session and isolates Core ML's executable cache under a temporary home. The offline tests found no remaining BGone directory, compiled model or cache file on normal exit or after SIGTERM during staging and SIGINT after compilation. Those signals returned 143 and 130 without a receipt or PNG. A forced kill can still leave temporary files. On different volumes Core ML's temporary compilation output stays on the system volume until teardown to avoid copying the weights.

#### Previous ONNX release

The [previous release](https://github.com/chrisquices/cli-bgone/commit/516ccd33a7928adad447ed591a5cb6b2fb39ad17) measured 651,714,720 bytes with SHA-256 `72deec2d720202151e041cc2f67958352f63f49a97842f913dda35eb8df6dde3`. It embedded separate ONNX graphs for both stages.

All five offline jobs ran serially at ordinary priority using the [updated FBA graph](#fba-refinement) and the normal ONNX Runtime path for both networks. Each process had a private home and temporary directory. The checks verified the PNGs, decoded pixels and receipts. Neither stage reported a fallback. Hashes show the first 14 hex digits of SHA-256. The last two columns compare each output to the same job at [9a7ec4e](https://github.com/chrisquices/cli-bgone/commit/9a7ec4eb9109019ef2ec120a3e60b38d4bf2aeb3).

| Mode | Image | BiRefNet calls | Wall time | PNG | Decoded RGBA | Changed alpha | Changed RGB triplets |
| --- | --- | ---: | ---: | --- | --- | ---: | ---: |
| Balanced, default | 416 × 368 | 1 | 42.526 s | `009747cfcc8b93` | `dbbd2205e6b707` | 1 | 5 |
| Fast | 416 × 368 | 1 | 32.490 s | `2094232f90f6ac` | `f821f3cc4a8283` | 0 | 0 |
| Max | 416 × 368 | 1 | 33.619 s | `874b2db7feb302` | `091e1e5429c3af` | 0 | 2 |
| Balanced, explicit | 416 × 368 | 1 | 32.312 s | `009747cfcc8b93` | `dbbd2205e6b707` | 1 | 5 |
| Max with guide | 1025 × 720 | 3 | 238.573 s | `44dd6910d5d263` | `89ff3a365fa3b3` | 1 | 6 |

Both Balanced launches produced identical files. Fast matched its earlier file exactly. No changed channel differed by more than one byte level. No pixel changed between transparent, partially covered and fully opaque, or crossed half opacity. All [reference matte metrics](#reference-matte-errors) matched at six decimals. The larger cup retained an opaque center and clear handle opening. That run took 238.573 s against 239.461 s previously. A single observation at each revision cannot establish an end-to-end speedup. The [paired refinement measurements](#matched-refinement-timings) isolate the improvement.

#### Historical release checks

The earlier signed executable's isolated `--all` test ran the following jobs in sequence with a nice value of 12. Each result matched the source dimensions, expected receipt, transparent-pixel rules and retained colors. Neither provider reported a fallback. Hashes show the first 14 hex digits of SHA-256.

| Mode | Image | BiRefNet calls | Wall time | PNG | Decoded RGBA |
| --- | --- | ---: | ---: | --- | --- |
| Balanced, default | 416 × 368 | 1 | 39.853 s | `11ca1ebb14428e` | `7b24ba193d68ff` |
| Fast | 416 × 368 | 1 | 30.528 s | `2094232f90f6ac` | `f821f3cc4a8283` |
| Max | 416 × 368 | 1 | 33.549 s | `57fc5c43384b9f` | `3015bfc61c232a` |
| Balanced, explicit | 416 × 368 | 1 | 36.872 s | `11ca1ebb14428e` | `7b24ba193d68ff` |
| Max with guide | 1025 × 720 | 3 | 231.400 s | `7efd40fd0da38d` | `9c2758d0f472a8` |

The Balanced repeat had zero changed alpha values, zero maximum byte error and zero RGB differences. All four small outputs matched the preceding release. In the larger image both native tiles see almost the entire cup. The center stayed opaque, the handle sample stayed transparent, and both hashes matched the [previous two-tile measurement](#two-tile-breakdown). The large grids below show where the guide made a difference.

After adding the native development profile, the separate 651,714,096-byte release rebuild (SHA-256 `73cbf0ecf61912e745763e8387d75736e5a145ba4a2e537d5b35673fb04ee060`) repeated all five offline checks at ordinary priority with a private home and temporary directory. Times in the same order were 54.745, 40.697, 45.425, 45.284 and 239.851 s. All five PNG and decoded RGBA hashes matched the table. No provider fallback was reported.

After the [memory changes](#peak-memory), the signed release (SHA-256 `1a0f5064c1db5ae99973667d2f1f4cefbad7a9721be6930ef3e17dc552eade64`) ran all five cases again with a fresh home and temporary directory for each process. The same sequence took 42.393, 36.431, 41.928, 43.172 and 237.394 s. All five complete PNG and decoded RGBA hashes matched the preceding release. Both Balanced outputs were identical, and there was no fallback diagnostic. These offline checks and the instrumented comparisons below used separate executables and launches.

After adding the [adaptive Max experiment](#adaptive-max-tiling), the 651,714,512-byte release (SHA-256 `d0d4466ec6a960ed8c00261999ded7e712894a665d51d60da8812db7c90cbe9b`) repeated the offline sequence in 39.379, 35.089, 37.676, 43.064 and 239.461 s. All five PNGs and decoded images matched the memory checkpoint byte for byte. The two-tile Max receipt still reported three calls. The release contained no tiling switch. All five separate package tests also passed on the native development file, including the damaged-model checks.

The first macOS 15 CI build identified a dependency on a newer SDK's RGBX constant. The resize now uses RGBA8 and sets coverage to one on the Core Image working copy, keeping the source alpha for final composition. The sampling test covers bright color at low alpha and neutralized hidden RGB. Before the Max update, a second build on the same Mac using the macOS 15.4 SDK compiled, signed, passed strict signature verification and launched help with a 14.0 deployment target. It measured 651,714,272 bytes.

In the original release tests the signed command exited 130 after SIGINT during initialization and 143 after SIGTERM during prediction. Both left no result or temporary PNG. The latter stopped in 0.68 s on that run. A signal arriving before the program installs its handlers can terminate it directly, as observed on a first launch. Termination during a provider call can take longer. The program polls for cancellation between native operations and requests termination of an active ONNX Runtime call.

### Graph preparation

The [two pinned environments](README.md#building-the-binary) use native arm64 CPython 3.12. Offline conversion verified all 593 FP16 tensors against the original ONNX reference. The mapped names, types, shapes and tensor bytes matched those obtained with the former repacked graph. Conversion reproduced both Core ML files byte for byte. The FBA export still uses PyTorch 2.14.1 with the legacy exporter, evaluation mode, restricted CPU weight loading, strict state matching, opset 17 and explicit ordinary pooling pads. Run `.build/venv/bin/python tools/prepare_models.py --check` to audit the files used by the executable.

| Artifact | Role | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| V1 upstream FP16 export | Build-time weight verification | 489,666,272 | `3654c741eb80bd926ada8fed1713b506ccf8d30eb1f6487e87eb9f234f33df09` |
| BiRefNet ML Program | Embedded | 1,075,744 | `4c55ae5eb81ba0d59fac69a7fb06f9552ac7703f44117c7f8b2316d68851348a` |
| BiRefNet weights | Embedded | 980,726,400 | `58e4a1b0e9b001fa3efc97a6631358d3d63c886cc259d0bd8c0af862500f32c8` |
| FBA Matting reference | Checked before regrouping | 138,918,374 | `769727885d9445b276a199b779fe792149b617b9ace5f23e750d0ae93660aa6b` |
| [FBA Matting](#fba-refinement) | Embedded | 138,918,623 | `03796dfdb539e649da3ec15e372c9e7497e858c76617672994ff82201fd628df` |

### Formats, geometry and storage

On the local Mac, ImageIO accepted still JPEG, PNG, WebP, GIF, single-page TIFF and HEIC produced by the system encoder, including misleading extensions. HEIF depends on the codec and container. These tests do not cover every HEIF variant or camera auxiliary image. They exercise rejection of APNG, animated WebP and GIF, multiple TIFF pages, HEIF sequence brands, PDF, video headers, CMYK, bad PNG CRCs, truncated files and oversized headers.

The CPU and Metal fixture paths check eight EXIF transforms with asymmetric markers, Display P3 conversion, grayscale expansion, straight-alpha color pairs and bilinear sample centers. Whole-image inference uses edge-clamped bilinear sampling in sRGB code values. Probability restoration also uses pixel centers. Max takes source pixels at unit scale. Distance guidance uses the specified two-pass approximation with axial cost 1 and diagonal cost √2.

The numerical suite uses coordinates, impulses, alternating pixels, disagreeing predictions and poisoned padding. It checks every reconstructed pixel through UHD and 4096 × 4096, global trimap thresholds, all six distance features, empty seed sets, single patch ownership, reversed traversal and final rounding. Link-time stand-ins isolate the real parser, codecs, stage selection and publication. Production has no test flags.

Fault cases include an occupied target, hard and symbolic links, dangling links, case aliases on case-insensitive volumes, competing writers, a swapped temporary entry, forced short and zero writes, simulated ENOSPC, failed verification, a closed output pipe and handled cancellation. A corrupted graph in a re-signed copy fails the embedded digest check before prediction.

## Whole-image guidance in Max

Multi-tile Max adds a whole-image BiRefNet prediction before the native crops. This updates the original plan in sections 2, 4 and 7 of the specification. The JSON field `birefnet_tiles` continues to count evaluated inputs. A two-tile job now reports three calls. A single native tile already contains the entire subject and still needs only one call. Fast and Balanced use their original paths.

The new pass uses the same oriented RGB sampling and sigmoid as Fast. BiRefNet still takes only RGB. The same session processes every native crop in order, then releases its weights and working buffers. The program restores the 1024-square guide to the source grid with the same pixel-center mapping as Balanced. Applying the guide after overlap normalization gives one decision per source pixel, including pixels seen in several crops. Padding never contributes.

### Which prediction to trust

1. Mark points where both predictions confidently agree on foreground (both above 0.96) or background (both below 0.04).
2. Find points farther than 40 source pixels from that agreement. These mark the interiors of broad conflicts. Expand those interiors back by 40 pixels using the same two-pass distance transform as the trimap. This morphological opening acts on disagreement between masks. It does not remove components from the subject.
3. Within that region, use a confident whole-image prediction. Keep the native value elsewhere, including when the guide is uncertain. The shared trimap and FBA still control the final transparency.

Forty pixels is the existing maximum trimap radius. An isolated narrow gap can still reach FBA even if the whole image missed it. A wide, confidently wrong prediction in the whole-image pass can still win. Small details inside a larger conflict can also be lost. Inspect the full cutout as well as the edges.

The numerical regression covers two opposing predictions, both directions of confident disagreement, the exact confidence and distance boundaries, a one-pixel gap, a one-pixel strand and a missing center across an overlap. The CLI test checks an oriented input against the same decoder's Fast samples and verifies unchanged native pixels. Failing the guide or final crop must leave the source intact and publish no PNG.

The numerical suite also passed with undefined behavior and bounds checks, libc++ debug hardening and macOS allocator diagnostics. AddressSanitizer stalled at startup on this host, including for a minimal program. It gave no test result.

### Repeating the failed cutouts

The CPU timing build processed the exact PNGs used for the [original cup measurements](#large-cup-failures). I checked input hashes, the per-pixel reference matte and both the encoded and decoded output hashes. Each job used one BiRefNet session followed by one FBA session. The first prediction saw the entire image. The native passes used the original grid. All fully opaque output pixels retained the input RGB values.

| Image | Solid pixels below half opacity, before → after | Handle samples at least half opaque, before → after | Alpha MAE, before → after |
| --- | ---: | ---: | ---: |
| 3840 × 2160 | 610,930 → 0 of 1,983,814 | 0 → 0 of 25,972 | 0.070197 → 0.000433 |
| 4096 × 4096 | 2,831,346 → 0 of 7,125,708 | 93,849 → 0 of 93,849 | 0.199376 → 0.000700 |

At both sizes all 6,561 pixels in the central 81 × 81 square changed from fully transparent to fully opaque. Every sampled pixel inside the handle was fully transparent in both new cutouts. The rectangular gap through the cup disappeared. No pixel in the new cutouts disagreed with the reference at half opacity, including along the 448-pixel patch boundaries. This test does not measure all errors. At native size a faint reddish haze remained below the 4096-square cup, most visible on a dark surface. Balanced also showed some haze there.

| Guided Max | Boundary MAE | Gradient | Connectivity | Black / gray / white |
| --- | ---: | ---: | ---: | --- |
| 3840 × 2160 | 0.024926 | 0.000186 | 0.000126 | 0.000265 / 0.000100 / 0.000168 |
| 4096 × 4096 | 0.024295 | 0.000191 | 0.000305 | 0.000413 / 0.000147 / 0.000287 |

See [reference matte errors](#reference-matte-errors) for the metric definitions. The synthetic cup has a hard edge at these sizes. This comparison does not establish accuracy on hair or translucent objects.

### Would a final overlay help?

I also measured the effect of putting original pixels back inside a smaller copy of the whole-image mask. These were offline calculations on saved predictions. BGone does not perform this replacement. I took the part of the guide above 0.96, computed the distance to everything else and excluded the nearest 10% by distance, including ties. This kept about 90% of the confident area without rescaling or shifting the image.

On the 4096-square cup, an inset of 52 pixels would restore 4,183 partly transparent foreground pixels, including a faint line near the yellow decoration. It would improve alpha MAE by 0.0000071. None of those pixels had fallen below half opacity. The lowest alpha was 157 out of 255.

The illustrated cyclist shows the risk. Its corresponding inset was only 2.83 pixels. The overlay would turn 1,795 fully transparent pixels opaque, including real background between the basket and front wheel. This comparison used the original CPU Max output, with the same FBA guidance verified by replaying both masks. All 1,572,516 trimap states were identical before and after whole-image guidance on this illustration.

For comparison, I tested requiring each restored pixel to be farther than the trimap radius from both uncertain or background guide pixels and any final alpha below half opacity. That rule would restore the same 4,183 cup pixels and change just two cyclist pixels, both already at least 244 out of 255. It would still need testing on genuine translucent interiors.

### Cost of guidance

These single runs used the 651,722,288-byte CPU timing build with macOS background scheduling and a nice value of 15. The earlier runs had ordinary scheduling and operator tracing. Subtracting wall times would conflate scheduling, tracing and changes to the number of refinement patches. The guide column measures just the additional network prediction. It excludes sampling, model startup, activation, restoration and combining the masks.

| Image | BiRefNet calls | Guide prediction | FBA run / skipped | Wall time | Peak RSS (bytes) | Peak footprint (bytes) | Machine swap before → after (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3840 × 2160 | 16 | 76.233 s | 19 / 26 | 1297.264 s | 5,726,519,296 | 7,481,498,392 | 12,253 → 11,773 |
| 4096 × 4096 | 26 | 76.763 s | 39 / 61 | 2196.213 s | 5,989,990,400 | 7,654,300,560 | 13,415 → 12,253 |

Both runs reported normal memory pressure at the start and end. The 4096-square run spent 1896.767 s on segmentation predictions and 275.753 s on FBA predictions. The process footprint stayed between 4,586 and 5,132 MiB at tile boundaries, then fell to 329 MiB after segmentation. Refinement needed 39 patches instead of the previous 54. These CPU measurements do not predict normal Core ML wall times.

### Signed cutouts through the local viewer

The separate loopback viewer ran the same signed executable as the offline test with the normal provider policy. Browser checks verified the command, the original bytes in the child’s private working directory, the displayed plan and the resulting download. A real replacement drop and rapid mode changes across two tabs never left two children running at once. Cancellation removed the temporary files. All three small cup PNGs and the Fast and Balanced group PNGs matched the preceding release. Reopening a saved result, changing the preview surface, zooming and panning launched no additional jobs.

The 1254 × 1254 illustrated cyclist took 512.753 s in Max with one guide and four native tiles. The PNG contained 428,772 fully opaque pixels, each matching the original RGB bytes. The basket flowers remained visible and the narrow opening above the front wheel stayed transparent. At pixel (311, 700) in this opening, the earlier CPU Balanced prediction was fully opaque and both the earlier CPU Max and this signed Max output were fully transparent. Light petals and thin spokes still lost some opacity. No reference matte exists for this image.

The signed executable also repeated the 4096 × 4096 cup in 2417.691 s with 26 BiRefNet calls and FBA enabled. There was no fallback diagnostic. All 7,125,708 solid reference pixels stayed above half opacity and all 9,651,508 background pixels stayed below it. The center was fully opaque and every sampled handle pixel fully transparent. All 7,100,895 fully opaque output pixels retained their input colors. The PNG hash started with `3f618a2a5829ff` and the decoded RGBA hash with `2affdf7424d754`.

Alpha MAE was 0.000704, boundary MAE 0.024309, gradient error 0.000191 and connectivity error 0.000308. Composite errors against black, gray and white were 0.000417, 0.000148 and 0.000288. Compared with the CPU timing build, 34,301 alpha bytes differed by up to 14 levels and 56,214 RGB triplets differed. The device path can produce slightly different pixels. Reloading the saved result returned identical bytes without a new run.

## Performance

Use a new private folder for each benchmark. The harness keeps generated inputs, PNGs, timing logs and JSON reports locally. It launches a checked copy of the executable and runs jobs serially. Pass `--in-place` to reuse the same signed file. Profile builds add phase markers. The `device` and `cpu` profiles also collect operator traces. The `-timing` variants leave out those traces. All profiles leave the release executable untouched.

```bash
.build/venv/bin/python tests/benchmark.py .build/cup-runs --repeat 2
.build/venv/bin/python tests/benchmark.py .build/photo-runs input.png
make profile
.build/venv/bin/python tests/benchmark.py .build/near --profile device --size 1025 720 --modes max
.build/venv/bin/python tools/build.py --offline --profile cpu
.build/venv/bin/python tests/benchmark.py .build/large --profile cpu --size 3840 2160
.build/venv/bin/python tests/benchmark.py .build/square --profile cpu --size 4096 4096
.build/venv/bin/python tools/build.py --offline --profile cpu-timing
.build/venv/bin/python tests/benchmark.py .build/timing --profile cpu-timing --size 3840 2160 --modes max
```

The profile fields after `@` are elapsed seconds, resident bytes, physical footprint bytes, call or patch number and event. Current profiles append a tab and the running peaks for resident bytes and footprint. Host timestamps bracket preparation, mapping, session creation, inference, activation, restoration or merging, guidance, patch writes, encoding and verification. A prediction interval includes any synchronization and transfers required by ONNX Runtime. Provider event sizes show tensor traffic at the partition boundaries. They cannot establish the number of physical copies or which silicon unit executed each Core ML operation.

### Isolating the BiRefNet provider

The provider experiments below used the former ONNX implementation. The [historical benchmark commands](https://github.com/chrisquices/cli-bgone/blob/516ccd33a7928adad447ed591a5cb6b2fb39ad17/VERIFICATION.md#isolating-the-birefnet-provider) require that revision. Current [profiling commands](PERFORMANCE.md#reproduce-the-control) always run native BiRefNet. Operator tracing applies only to FBA. The benchmark separates the requested and actual session policies and excludes unexpected CPU fallbacks from its timing summary.

### Matched Fast timings

On the [M3 Pro above](#machine-and-package), the 416 × 368 cup took **22.004 s with CPU segmentation versus 42.796 s with the usual Core ML policy** at the median. This reduced median wall time by 48.6% and median peak footprint by 69.9%. These are same-machine measurements for a single fixture. Both paths still used Metal for the raster and whole-frame resize.

The signed timing executable was 651,725,040 bytes, SHA-256 `77582ddb421d3ad88338252f31a2c05b34ef4e6d5fe8e8d344c02c705b49afb7`. The input SHA-256 was `34b614f03639c568e450dd3fe7420682515f75732a8592a2ff4a9505f956af0d`. Each row launched a fresh process from the same executable. Jobs ran serially with the same inherited scheduling and existing system caches. The table gives launch order after the diagnostic fix. RSS and footprint are process peaks in decimal GB. Swap is machine-wide usage in MiB before and after each launch.

| BiRefNet policy | Prediction (s) | Segmentation (s) | Wall (s) | RSS (GB) | Footprint (GB) | System swap (MiB) |
|---|---:|---:|---:|---:|---:|---:|
| ALL, compiler error | 27.652 | 37.354 | 41.458 | 7.504 | 17.032 | 13,661 → 20,664 |
| CPU | 15.449 | 17.117 | 21.325 | 5.805 | 5.250 | 15,400 → 14,294 |
| CPUAndGPU | 29.108 | 37.221 | 41.481 | 8.005 | 17.371 | 14,254 → 21,641 |
| CPUAndGPU | 31.191 | 38.754 | 42.796 | 9.202 | 18.488 | 15,786 → 20,052 |
| CPU | 16.338 | 18.033 | 22.245 | 5.806 | 5.251 | 14,557 → 14,364 |
| CPU | 16.243 | 17.889 | 22.004 | 5.807 | 5.252 | 14,364 → 14,036 |
| CPUAndGPU | 34.166 | 42.266 | 46.420 | 7.514 | 17.450 | 14,036 → 22,202 |

Within each of the two successful policies, all three PNGs and decoded RGBA buffers were identical. Between policies, 101 alpha bytes differed by one level out of 255. All RGB bytes matched. Alpha MAE was 0.001379 for CPU and 0.001380 for CPUAndGPU. Both kept the solid body and open handle at half opacity.

**Neural Engine limitation.** With `ALL`, Apple's runtime printed `MILCompilerForANE error` and `ANECCompile() FAILED` even though Core ML returned a cutout and the process exited successfully. Two initial runs also exposed extra compiler text after the JSON receipt. Profile builds now send runtime diagnostics to stderr and keep the original stdout for the receipt. The runner flags `ane_compile_failed` and excludes that sample. Instruments was unavailable on this Mac, so the physical device that executed each Core ML partition remains unknown.

### Matched provider traces

The same small cup in Balanced exercised one BiRefNet and one FBA prediction per run. The tracing binary had SHA-256 `d038fab82971d64dcf315cfb0381d1aab02bd9b38cd4894cca2e95191a6e05cd`. All three runs used Metal decoding and produced identical PNG and RGBA hashes beginning with `11ca1ebb14428e` and `7b24ba193d68ff`. The table summarizes operator events separately from the timing series.

| BiRefNet policy | BiRefNet CPU events (s) | BiRefNet Core ML events (s) | FBA CPU / Core ML events |
|---|---:|---:|---:|
| CPU | 6,678 (16.577) | 0 (0) | 115 / 55 |
| CPUAndGPU | 7,262 (26.576) | 139 (4.427) | 115 / 55 |
| ALL, compiler error | 7,262 (27.476) | 139 (5.007) | 115 / 55 |

Changing only BiRefNet eliminated its Core ML partitions while keeping the FBA split intact. The combined provider path spent more time in ONNX Runtime CPU kernels alone than the CPU-only segmentation path spent on all its kernels. The traces do not isolate which graph rewrites, conversions or transfers account for that difference.

### Matched guided Max timings

The 1025 × 720 cup took **61.502 s with CPU segmentation versus 238.478 s with CPUAndGPU**. That is 74.2% less wall time and 62.5% less peak footprint in one run per policy. The timing executable matched the Fast test. The source SHA-256 was `687beec9c1a05af9e053f82279b12cb54ec22a62f91afa202ccc8869df22afb1`. Each run used one BiRefNet session for the guide and both tiles, then one CPUAndGPU FBA session that evaluated four centers and skipped two. The guide and two tile columns are included in segmentation time.

| BiRefNet policy | Guide (s) | Tile 1 (s) | Tile 2 (s) | Segmentation (s) | Wall (s) | RSS / footprint (GB) | System swap (MiB) |
|---|---:|---:|---:|---:|---:|---:|---:|
| CPUAndGPU | 27.577 | 86.782 | 102.471 | 226.612 | 238.478 | 6.502 / 19.903 | 13,806 → 15,079 |
| CPU | 16.092 | 16.873 | 16.945 | 51.645 | 61.502 | 6.350 / 7.464 | 15,047 → 13,863 |
| ALL, compiler error | 25.538 | 79.061 | 87.473 | 202.194 | 212.687 | 6.839 / 18.417 | 13,863 → 19,613 |

The CPUAndGPU output matched the [signed offline result](#results). Switching BiRefNet to CPU changed three alpha bytes and four RGB triplets across 738,000 pixels. Each change was one level in one channel. No pixel crossed half opacity. Both policies had alpha MAE 0.000257 and boundary MAE 0.006372, with zero solid loss and zero opaque handle samples. The CPU PNG and RGBA hashes began with `513b3d98644355` and `f7255a54525b57`. The `ALL` sample again reported an ANE compiler failure.

### Balanced brush and provider decision

The earlier timing build processed the 416 × 368 brush once per viable ONNX policy in Balanced.

| BiRefNet policy | Prediction (s) | Segmentation (s) | Wall (s) | RSS / footprint (GB) | System swap (MiB) | Alpha MAE | Strand loss |
|---|---:|---:|---:|---:|---:|---:|---:|
| CPU | 16.192 | 17.814 | 26.695 | 5.798 / 5.242 | 19,373 → 19,181 | 0.007729 | 0.2248% |
| CPUAndGPU | 29.284 | 37.998 | 48.070 | 7.841 / 17.288 | 19,173 → 14,431 | 0.007728 | 0.2247% |

Each run evaluated one FBA patch. The outputs differed at 47 alpha bytes and 88 RGB triplets by at most one level per channel. No pixel crossed half opacity. Missing strand coverage increased from 2,967 to 2,968 out of 1,320,172 reference alpha levels with CPU segmentation. That small difference matters when checking pixel equality.

The CPU configuration was the faster and less memory-intensive ONNX option on these fixtures. It served as a reference for the native comparison.

### Native BiRefNet

**Native Core ML is now the only BiRefNet implementation.** The historical comparison below found improvements in speed and memory on the M3 Pro. The maximum probability deltas in two detailed scenes exceeded the [numerical thresholds](PERFORMANCE.md#decide-whether-to-keep-a-change). That limitation remains relevant when comparing to earlier ONNX cutouts. See the [current signed release](#current-signed-release) for migration checks.

#### Model identity and execution

Starting from the provider comparison in `3239e9f`, the [converter](../../src/tools/convert_coreml.py) uses Python 3.12, PyTorch 2.7.0, NumPy 1.26.4, safetensors 0.6.2 and coremltools 9.0. The MIT [V1 checkpoint](https://huggingface.co/ZhengPeng7/BiRefNet/tree/99ec97615c3b4c61302d6e798bab9e991c564cde) is 884,878,856 bytes. Every one of the 593 FP16 initializers matched the reference ONNX weights bit for bit after [layer mapping](../../src/tools/coreml_weights.py), including matrix transposes, attention bias lookup, BatchNorm folding, clamping nonzero magnitudes below 1e-7 and FP16 rounding. The converter reads tensors only. It loads no downloaded model code.

The [evaluation network](../../src/tools/birefnet_v1.py) uses the resulting weights in FP32. It preserves the column, row, channel patch order, two backbone scales, shifted attention windows and pixel-centered deformable sampling from the full feature plane with zero padding. The three large decoder branches compute 16, 4 and 4 strips, joining up to four at once. Disabling the exact GELU fusion preserves the exported divisor 1.4140625 in all 48 blocks. Default fusion substituted a different activation. The ML Program has 41 resampling operations. It takes normalized float32 NCHW `[1,3,1024,1024]` and returns raw float32 logits `[1,1,1024,1024]`. The host applies one sigmoid.

Two conversions reproduced the [pinned hashes](../../src/models/matting/manifest.json) of the 1,075,744-byte program and 980,726,400-byte weights. The signed comparison file measured 1,635,474,928 bytes with SHA-256 `c9fbe2662328db2d547476b7a356bffc70d8ec42daf4aa3d401cfefc371bec1a`. That earlier development build included the three original notes plus `mlprogram` and `mlweights` for side-by-side testing. Strict signing, arm64, system library paths and all five package tests passed. Flipping a byte in either extra record and re-signing failed with a digest mismatch before inference or publication.

For segmentation, [the native host](../../src/core/models.mm) verifies both payloads, stages the source privately, compiles once, releases the source and reuses a single `MLModel` for the guide and crops. Each prediction copies 12 MiB to Core ML's input array and 4 MiB back after layout checks. Native requests CPU and GPU, NativeCPU requests CPU only. The native path removes ONNX Runtime partition dispatch from BiRefNet. Core ML's internal device placement and physical transfers were not measured. FBA still runs through the same ONNX Runtime provider. The guide, grid, normalization, blend, trimap and output writer are unchanged.

An ad hoc signed copy ran outside the checkout under `sandbox-exec` with networking and checkout reads denied. The 416 × 368 cup took 12.038 s in default Balanced, 6.220 s in Fast, 12.357 s in Max and 10.227 s in explicit Balanced. Both Balanced PNGs and decoded pixels matched exactly. Guided 1025 × 720 Max took 14.834 s and reported three calls. SIGTERM after staging and SIGINT at prediction returned 143 and 130 in 0.413 and 1.754 s respectively. Neither left a receipt, PNG or temporary model. The synchronous native API observes cancellation when the current call returns.

#### Matched native timings

The following Fast jobs used the same 416 × 368 cup (SHA-256 prefix `34b614f03639`), signed comparison file and Metal decoder. Processes ran serially at ordinary priority with `--in-place`, fresh private homes, no capture and no operator tracing. The first pair ran ONNX then native, the second in reverse order and the third ONNX then native. These are launch-to-exit times. System caches outside the home could be warm. The three PNGs within each policy matched byte for byte.

| BiRefNet | Wall time per run (s) | Median wall (s) | Median segmentation (s) | Median prediction (s) | Median RSS / footprint (GB) | PNG / decoded SHA-256 prefixes |
|---|---|---:|---:|---:|---:|---|
| ONNX CPU | 31.210, 20.281, 20.497 | 20.497 | 20.380 | 18.560 | 4.523 / 5.268 | `397452b03bc4` / `2ec159a304ef` |
| Native | 5.772, 5.653, 5.912 | 5.772 | 5.674 | 1.784 | 3.276 / 3.327 | `408df2083fb4` / `17fda8916306` |

Median Fast wall time fell 72% and median peak footprint fell 37% against the faster ONNX policy from the [provider trial](#matched-fast-timings). The first ONNX launch included 8.837 s outside the instrumented interval through publication. That interval was under 0.05 s in the other five jobs. Native setup from verified mapping to ready took 3.156–3.546 s, compared with 1.202–1.471 s for ONNX. System swap went from 12,394 to 12,354 MiB across the series. These are system-wide readings.

One guided Max job per policy used the same 1025 × 720 cup (`687beec9c1a0`) with tensor capture enabled. Each job ran the guide first and evaluated four of six FBA patches. The wall and segmentation columns include capture writes. The prediction columns exclude them.

| Policy | Guide (s) | Crop 1 / 2 (s) | Segmentation (s) | FBA predictions (s) | Wall (s) | Peak RSS / footprint (GB) | System swap (MiB) |
|---|---:|---:|---:|---:|---:|---:|---:|
| ONNX CPU | 17.510 | 17.683 / 18.917 | 55.892 | 2.204 | 62.051 | 5.106 / 7.230 | 12,306 → 12,298 |
| NativeCPU | 4.640 | 4.560 / 4.218 | 17.206 | 2.022 | 22.633 | 4.212 / 3.857 | 12,314 → 12,306 |
| Native | 1.584 | 0.972 / 0.967 | 7.340 | 2.066 | 12.906 | 4.289 / 4.135 | 12,314 → 12,314 |

Both native policies produced the same PNG and RGBA hashes (`fa583ad9eb08` / `637494dcfb58`). Against ONNX CPU (`513b3d986443` / `f7255a54525b`), seven alpha bytes and six RGB triplets changed by one level. No pixel crossed half opacity. The Max replay measured a peak guided mask change of 0.002112 for Native and 0.002117 for NativeCPU. Both changed two trimap states without any direct foreground-to-background flips.

#### Numerical and visual comparison

For each capture we compared bit-identical normalized tensors, finite raw logits and probabilities after a single sigmoid. The [parity tool](../../src/tools/parity.py) requires mean absolute probability difference ≤ 0.0001 and maximum ≤ 1/255 for **each** prediction. The reference used the prepared FP16-weight graph with the C++ ONNX Runtime CPU provider. The 416 × 368 cup and brush and the single native 1024-square cup used archived CPU captures from the same graph. Comparisons of the two generated scenes used CPU captures from the earlier dual-engine build (`a094ccf10bb4`). Their input tensors matched the final build. Only the paired timings above used a single file for both policies.

| Fixture and mode | Calls | Logits mean / peak absolute difference | Probability mean / peak absolute difference | Calls within limits |
|---|---:|---:|---:|---:|
| Cup, Fast | 1 | 0.005702 / 3.74235 | 0.00000257 / 0.001883 | 1 |
| Brush, Balanced | 1 | 0.001538 / 1.20677 | 0.00001456 / 0.003155 | 1 |
| 1024-square cup, Max | 1 | 0.005846 / 2.13891 | 0.00000084 / 0.002794 | 1 |
| 1025 × 720 cup, Max | 3 | 0.001606 / 1.13790 | 0.00000087 / 0.002834 | 3 |
| Cyclist, Max | 5 | 0.003161 / 0.67048 | 0.00002362 / 0.113861 | 0 |
| Group, Max | 5 | 0.002005 / 0.93626 | 0.00001121 / 0.019541 | 0 |

The two 1254 × 1254 scenes include a whole-frame guide and four crops each. All ten means passed. All ten maxima failed. The largest cyclist change was at (240, 484) in the upper-left crop, near the flowers, from 0.50308 to 0.61695. The largest group change was at guide coordinate (594, 765), from 0.56564 to 0.54610. These differences precede tile fusion and FBA.

Replaying the captured input tensors in the converter's FP32 PyTorch network with `--pytorch` separated the conversion step from the comparison with ONNX. **All 13 native versus PyTorch predictions passed.** Peak probability differences were 0.000096 on the two-tile cup, 0.000431 on the cyclist and 0.000112 on the group. The largest per-prediction mean probability difference was 0.00000076. The largest mean and peak logit differences were 0.000051 and 0.003075. This makes the PyTorch-to-Core-ML conversion an unlikely source of the larger discrepancies. An ONNX CPU trace included 387 casts to FP16 and 112 FP16 layer normalizations. Differences in intermediate rounding remain a possible explanation. The exact contribution of individual operators is unresolved.

| Measure | Cyclist | Group |
|---|---:|---:|
| Guided mask mean / peak difference | 0.00001336 / 0.056396 | 0.00000789 / 0.007606 |
| Guided mask crossings at 0.5 | 27 | 10 |
| Changed trimap / opposing definite states | 34 / 0 | 18 / 0 |
| Final alpha bytes changed / largest change | 2,506 / 9 | 730 / 3 |
| Final crossings at half opacity | 8 | 4 |
| Changed RGB triplets | 3,208 | 1,026 |
| ONNX CPU PNG / RGBA hash prefixes | `4f47fd3adadd` / `7b7b874b61f3` | `e4187aeceae8` / `cbcff416c615` |
| Native PNG / RGBA hash prefixes | `8407ccd33201` / `19bfb3d41865` | `5e41316c2eec` / `b80292b4be50` |

The largest cyclist alpha change was 107 to 116 at (242, 478). The largest group change was 3 to 0 at (547, 198). Transparent pixels have RGB zero, so even a one-level alpha change can change all three stored color channels. Comparing over checkerboard, black, gray and white at full frame, 1:1 and enlarged crops showed the basket flowers, spokes, curls, fingers, lace and dog intact without a visible new join. The basket gap at (311, 700) stayed transparent. The detailed scenes have no reference matte, so these results establish disagreement without identifying which prediction is more accurate.

The Fast cup, Balanced brush and 1024-square Max cup changed 83, 47 and 1 alpha bytes respectively by at most one level. None crossed half opacity. Balanced brush strand loss measured 0.2247% versus 0.2248% for the CPU reference. Native Max on the same brush measured 0.0128% strand loss but a higher overall alpha MAE of 0.022545 versus 0.007728 for Native Balanced.

#### Full-resolution checks

Each row below represents one separate Native Max process. The cyclist and group jobs saved tensors. The rest ran without capture. Times are seconds, memory columns are decimal GB, and swap is system-wide MiB. The first call sees the whole image, and the crop column sums the remaining calls. The FBA column reports the sum of predictions and the counts of evaluated and skipped centers.

| Image | Calls | First / crops | Segmentation | FBA (used / skipped) | Wall | RSS / footprint | Swap before → after |
|---|---:|---:|---:|---:|---:|---:|---:|
| Cup 1025 × 1025 | 5 | 1.659 / 4.984 | 10.483 | 3.219 (6 / 3) | 17.420 | 4.319 / 4.132 | 12,258 → 12,258 |
| Cyclist 1254 × 1254 | 5 | 1.652 / 4.659 | 11.321 | 4.066 (9 / 0) | 19.154 | 4.442 / 4.144 | 12,290 → 12,274 |
| Group 1254 × 1254 | 5 | 1.615 / 4.545 | 10.050 | 3.940 (9 / 0) | 17.962 | 4.453 / 4.148 | 12,274 → 12,266 |
| Portrait 1520 × 2688 | 7 | 1.359 / 7.213 | 12.493 | 6.706 (16 / 8) | 23.348 | 4.491 / 4.194 | 12,266 → 12,266 |
| Cup 1920 × 1080 | 7 | 1.748 / 7.169 | 13.163 | 4.158 (8 / 7) | 21.578 | 4.294 / 4.085 | 12,242 → 12,234 |
| Cup 3840 × 2160 | 16 | 1.502 / 14.781 | 21.619 | 7.344 (19 / 26) | 33.219 | 4.635 / 4.265 | 12,234 → 12,234 |
| Same UHD repeat | 16 | 1.390 / 14.593 | 20.247 | 7.340 (19 / 26) | 31.801 | 4.505 / 4.267 | 12,234 → 12,234 |
| Cup 4096 × 4096 | 26 | 1.205 / 24.492 | 30.170 | 16.019 (39 / 61) | 51.115 | 4.642 / 4.431 | 12,234 → 12,210 |

On the square, payload verification took 0.404 s, staging 0.170 s, compilation 0.357 s and loading through readiness 2.722 s. Footprint at predictions 1, 2 and 26 measured 3.393, 3.534 and 3.534 GB. The full process peaked during refinement. The [earlier signed job](#signed-cutouts-through-the-local-viewer) and these measurements used different launch and scheduling conditions. Use the matched runs for relative speed.

| Reference matte metric | Native UHD | Guided CPU UHD | Native 4096 | Guided CPU 4096 |
|---|---:|---:|---:|---:|
| Alpha MAE | 0.000433 | 0.000433 | 0.000699 | 0.000700 |
| Boundary MAE | 0.024937 | 0.024926 | 0.024284 | 0.024295 |
| Gradient | 0.000186 | 0.000186 | 0.000191 | 0.000191 |
| Connectivity | 0.000126 | 0.000126 | 0.000302 | 0.000305 |
| Composite on black | 0.000265 | 0.000265 | 0.000412 | 0.000413 |
| Composite on gray | 0.000100 | 0.000100 | 0.000147 | 0.000147 |
| Composite on white | 0.000168 | 0.000168 | 0.000287 | 0.000287 |

Both UHD runs produced identical PNG and RGBA hashes (`10ce34764b06` / `d4ebf68f703c`). Native UHD changed 736 alpha bytes by one level and 3,003 RGB triplets versus the archived guided CPU output. The boundary error increased by 0.000011. Native 4096 (`a0f69545f04f` / `f93becc45441`) changed 25,673 alpha bytes by at most six and 51,784 RGB triplets versus guided CPU. Against the saved signed release it changed 25,634 alpha bytes by at most eleven and 46,305 RGB triplets. None of these comparisons had a half-opacity crossing.

At UHD and 4096 respectively, all 1,983,814 and 7,125,708 solid reference pixels remained above half opacity. All 25,972 and 93,849 handle samples were fully transparent. Both centered 81 × 81 squares had constant alpha 255. The decoration and handle were intact. A faint haze remains under the base in both implementations. Balanced preserved the input alpha ceiling on the translucent PNG, removed the plain gray image completely and retained the repeating pattern with mean alpha 251.31.

Across 24 final benchmark jobs the pressure-level reading was 1 before and after each process. All used the requested policies, with no reported compiler or device failures. The isolated runs left no persistent files in the candidate's per-user Core ML cache. These native measurements cover one M3 Pro on macOS 26.5.2. The deployment target remains macOS 14.

#### Rejected variants and disk use

An in-memory asset experiment reached about 12.8 GB of process footprint on Fast and 13.5 GB on the two-tile Max cup. The native CPU variant reached 16.55 GB. The file-backed approach kept the model pageable. Its uncompiled and compiled copies each occupy about 982 MB and briefly coexist. Early tests also left about 1 GB per launch in macOS's separate Core ML cache. The benchmark runner now isolates the home, system cache and temporary directories per child and removes them on exit, including after a child failure. Captures and results live separately. The current release also uses a private temporary home to isolate this cache.

In one early UHD job, Apple's MPSGraph aborted during the first prediction with `shape.count = 0 != strides.count = 4`. There was no output PNG. The host now copies input into a Core ML-owned contiguous array and uses a unique source basename. An intermediate group run also logged an MPSGraph cache load warning at exit. Neither diagnostic recurred in the final isolated series. The cause of the assertion remains unconfirmed. A failed prediction never triggers an automatic retry.

Rounding experiments used saved normalized tensors. In the cyclist's upper-left crop, emulating ONNX input rounding reduced the largest probability difference from 0.114 to 0.050. It increased the lower-right crop's maximum from 0.110 to 0.120. A separate traced variant inserted 844 casts around intermediate operations. The corresponding maxima were 0.116 and 0.116. Neither approach passed the limit of 1/255. The selected graph preserves the V1 weights and activation constants without these additional casts.

### Peak memory

This comparison starts at [the native evaluation](https://github.com/chrisquices/cli-bgone/commit/bea786ba891814bbb1b313ea3e6e412a9f284588). It keeps the release graphs, providers, four CPU threads, full Max grid and FBA patch policy fixed. All measurements below used the [M3 Pro](#machine-and-package), ordinary scheduling and one process at a time. The [reproduction steps](PERFORMANCE.md#3-lower-peak-memory) cover the timing builds and the separate operator traces.

Use the physical footprint to assess memory pressure. Resident set size (RSS) also includes resident file pages and can fall when macOS compresses or swaps memory. Both process peaks come from `/usr/bin/time -l` in decimal GB. Profile markers also sample current and peak bytes with `task_info`. Peak counters are cumulative, so a peak seen at exit may have occurred much earlier. Swap readings are machine-wide MiB.

#### Where the memory went

On the 416 × 368 Balanced cup, a diagnostic allocator forwarded requests to ONNX Runtime's default CPU allocator and tracked outstanding bytes by pointer. With BiRefNet on the CPU, live requests peaked at 4.037 GB. With the release policy they peaked at 4.402 GB. Both fell to about 485 MB when the prediction returned and to zero at session teardown. The corresponding process peaks were 5.261 and 17.897 GB. A separate mixed-provider Fast sample after prediction measured 6.99 GB of live heap and 7.67 GB of IOSurface mappings. A request for heap pressure relief released zero bytes. These measurements cover different kinds of storage and cannot simply be added.

The final traced build had SHA-256 `d73d2b9785f6d635a0829c235f682f02fee10e2a648a6406d7a19306d0121181`. One Balanced run per policy matched the [previous provider counts](#matched-provider-traces). FBA still ran 115 CPU and 55 Core ML events in each. The saved normalized inputs and raw logits matched the corresponding diagnostic build byte for byte. Both PNGs matched the [offline Balanced result](#results).

| BiRefNet policy | CPU / Core ML events | FP16 → FP32 calls / output MiB | FP32 → FP16 calls / output MiB | Process peak footprint (GB) |
|---|---:|---:|---:|---:|
| CPU | 6,678 / 0 | 1,170 / 13,328.27 | 387 / 3,488.32 | 4.488 |
| CPUAndGPU | 7,262 / 139 | 1,648 / 20,840.78 | 856 / 6,836.08 | 16.820 |

The largest decoder cast expanded a `[1,240,1024,1024]` tensor from 480 MiB in FP16 to 960 MiB in FP32. Each trace also contained 469 transposes and 192 Gemm calls with aggregate outputs of 5,309 and 4,555 MiB respectively. A single storage region can appear in many events. Removing conversions could change the graph's rounding, so this change preserves them.

#### Allocation and lifetime choices

- The [ONNX Runtime allocator](../../src/core/tensor_memory.hpp) returns 64-byte-aligned buffers. Below 4 MiB it uses the heap. At or above 4 MiB it uses private anonymous mappings and unmaps them on release. The allocator, memory descriptor and read-only model mapping outlive the session. Both stages read from the same open executable even if its path is replaced.
- In single CPU-segmentation Balanced trials, 4, 16 and 32 MiB cutoffs peaked at 4.481, 4.592 and 4.597 GB. All three preserved the logits. A 1 MiB prototype reached 4.621 GB on guided Max. The selected 4 MiB cutoff keeps smaller scratch on the heap. An exact-size CPU arena reached 8.651 GB on Balanced. Memory-pattern planning reached 8.889 GB on guided Max. Both remain disabled. Requesting CPU-only execution *inside Core ML* reached 20.826 GB on Balanced. The `FastPrediction` specialization hint left substantial pressure.
- [Segmentation](../../src/core/birefnet.cpp) writes raw logits directly into the 4 MiB probability plane and applies the sigmoid once in place. [Trimap construction](../../src/core/matting.cpp) classifies both thresholds, then reuses the probability grid for each distance sweep. The output canvas is allocated afterwards. The immutable source, two Max merge arrays, final trimap and both final FBA distance fields keep their original roles.
- A host-only 4096 × 4096 Max test passed an all-background plane to `finish`, rejected any network creation and checked every input and output pixel. Over three launches per build, median footprint fell from 353.58 MB to 152.13 MB. The 192 MiB saving equals two float planes plus one RGBA canvas during guidance. This isolates one phase of the job.

The numerical tests cover aligned allocations on both sides of the cutoff, overflow, out-of-order release and exact equality against two independent seed fields at a fractional radius. They passed with Apple Clang's undefined-behavior and bounds sanitizers, libc++ debug hardening, allocator scribbling and guard edges. AddressSanitizer stalled before `main` in its own shadow-memory initialization. An empty program also stalled with LLVM 21.1.8. There is no AddressSanitizer result.

#### Matched ONNX runs

Two signed `device-timing` builds used the same model bytes. The control from `bea786b` had SHA-256 `23abf4312d73c02424f2e25378b72c3758cae377a6315019c5b5a59f952e44cc`. The updated executable had SHA-256 `4aba45191a334d2b924ad6805af585e7ffe81e7cca55c3c568079276872768d8`. Each launch reused its signed file with a fresh private home, Metal decoding and the original FBA policy. There was no operator tracing or provider fallback. System caches were left intact.

Three pairs per policy used the same [416 × 368 Fast input](#matched-fast-timings). Each round tested CPU first, then CPUAndGPU. The control launched first in rounds 1 and 3 and second in round 2. Each process made one BiRefNet prediction and no FBA calls. The first launch of each file included about four seconds outside its phase markers. Values are medians with the observed range in parentheses.

| BiRefNet / build | Prediction (s) | Segmentation (s) | Wall (s) | Peak RSS (GB) | Peak footprint (GB) |
|---|---:|---:|---:|---:|---:|
| CPU, control | 15.551 | 17.105 | 17.821 (17.170–20.716) | 5.806 | 5.251 (5.241–5.254) |
| CPU, updated | 16.299 | 17.912 | 18.470 (17.663–21.597) | 5.030 | 4.474 (4.470–4.474) |
| CPUAndGPU, control | 32.734 | 44.825 | 44.949 (40.809–45.577) | 6.728 | 17.968 (17.372–18.862) |
| CPUAndGPU, updated | 31.602 | 42.084 | 42.215 (33.522–43.643) | 7.269 | 16.813 (16.763–16.839) |

Peak footprint fell in all six pairs. The median reduction was 14.8% on CPU and 6.4% with the release policy. Median CPU wall time increased by 0.649 s. The mixed policy's median RSS increased even as its footprint fell. Timing ranges overlap. All pressure readings at entry and exit were 1. Across the three mixed runs system swap grew by 4,059–6,127 MiB on the control and 219–2,133 MiB on the update. Other processes also use swap.

All six files within each policy matched exactly. PNG and decoded RGBA hashes began with `397452b03bc48f` and `2ec159a304ef7a` for CPU, `2094232f90f6ac` and `f821f3cc4a8283` for CPUAndGPU.

For guided Max the input was the 1025 × 720 cup, SHA-256 `687beec9c1a05af9e053f82279b12cb54ec22a62f91afa202ccc8869df22afb1`. Each row is one whole job with a guide, two crops, four FBA calls and two skipped centers. The CPU pair captured the three normalized inputs and raw outputs. The release-policy comparison ran without captures.

| BiRefNet / build | Guide (s) | Crops (s) | Segmentation (s) | FBA predictions (s) | Wall (s) | Peak RSS / footprint (GB) | Swap (MiB) |
|---|---:|---:|---:|---:|---:|---:|---:|
| CPU, control | 15.373 | 15.573 / 15.688 | 48.326 | 2.069 | 53.966 | 7.691 / 7.465 | 16532 → 15128 |
| CPU, updated | 16.907 | 15.965 / 17.645 | 52.279 | 2.520 | 58.151 | 4.810 / 4.507 | 15128 → 13831 |
| CPUAndGPU, control | 27.566 | 91.527 / 97.184 | 226.974 | 2.771 | 234.180 | 7.554 / 19.790 | 16249 → 17627 |
| CPUAndGPU, updated | 31.261 | 108.836 / 102.494 | 253.207 | 2.675 | 261.466 | 6.211 / 19.066 | 13831 → 16385 |

With CPU segmentation, physical footprint immediately after each prediction fell from 5.181, 5.169 and 5.174 GB to 1.098, 1.109 and 1.118 GB. The updated run reached its 4.507 GB peak inside a prediction, dropped to 0.076 GB on session release and measured 0.443 GB at FBA readiness. Peak footprint fell by 39.6% and the job took 4.18 s longer. All three normalized inputs and logit arrays matched exactly. The Max replay found zero changed probabilities, threshold crossings or trimap states.

With CPUAndGPU, the updated build measured 7.823 GB at session readiness, 15.305, 15.321 and 15.360 GB after the predictions, 1.034 GB after release and 1.109 GB at FBA readiness. The session still retained substantial storage across crops. Its peak of 19.066 GB (17.76 GiB) leaves very little headroom on this Mac. Keep jobs sequential. The proposed 10 GB target remains unmet with the release policy.

The CPU control ran first, followed by the CPU update, the CPUAndGPU update and the CPUAndGPU control. In that last pair the updated build saved 724 MB (3.7%) at peak and took 27.29 s longer. These are single observations under varying system load. All four jobs matched the [earlier PNG and decoded RGBA hashes](#matched-guided-max-timings) for their respective policy. The change addresses peak memory. Budget for substantial swap and variability in wall time.

#### CPU fallback and cancellation

A signed `cpu-timing` copy ran Balanced with CPU decoding and both networks on CPU. The sandbox denied network and checkout access. Once BiRefNet was ready, the test moved the running copy and put an unrelated file at its former path. FBA still loaded from the original file. The PNG and RGBA hashes matched the unmodified control (`570bf0052cce` and `21bb63e4e3b3`). Two more processes received SIGINT during BiRefNet and SIGTERM during FBA. They returned 130 and 143 after 0.093 and 0.067 s, respectively, leaving no receipt, output or temporary PNG.

#### Direct Core ML and large images

The development host now releases the mapped payload after compilation and refills a single Core ML-owned input array between synchronous calls. The signed `native-timing` build measured 1,635,456,512 bytes, SHA-256 `fd3f7a22e2c957e6b3efeb56346a8319d273ba901317e51064e0b30f1a8ea70f`. Sixteen jobs across the [native fixtures](#full-resolution-checks) matched the previous build's PNG and decoded RGBA hashes. All 16 captured input and logit pairs from six cases matched bit for bit. Replaying the cyclist and group produced zero changed mask or trimap pixels. The [earlier disagreement with ONNX](#numerical-and-visual-comparison) remains.

The five native package tests and all five offline cutouts passed. Both Balanced results matched exactly. SIGTERM after staging and SIGINT at prediction returned 143 and 130 in 0.401 s and 1.586 s, respectively. Neither left a receipt, published PNG or staged model.

| Native Max cup | First / remaining predictions (s) | FBA seconds (used / skipped) | Wall (s) | Previous RSS / footprint (GB) | New RSS / footprint (GB) | System swap (MiB) |
|---|---:|---:|---:|---:|---:|---:|
| 3840 × 2160, 16 calls | 1.307 / 16.376 | 7.838 (19 / 26) | 33.714 | 4.635 / 4.265 | 3.826 / 4.170 | 14263 → 14263 |
| 3840 × 2160, repeat | 1.319 / 16.731 | 7.868 (19 / 26) | 34.346 | 4.505 / 4.267 | 3.585 / 4.181 | 14263 → 14215 |
| 4096 × 4096, 26 calls | 1.401 / 27.776 | 15.788 (39 / 61) | 54.675 | 4.642 / 4.431 | 3.631 / 4.413 | 14215 → 14207 |

Most of the square's reduction was in mapped file pages. Footprint at predictions 1, 2 and 26 was 3.383, 3.523 and 3.525 GB. It fell to 1.051 GB by FBA readiness and peaked during refinement. The square previously took 51.115 s. These separate series do not establish a speedup. The pressure reading was 1 at both endpoints of all 16 jobs. Neither large cup lost a solid pixel at half opacity. Both centered 81 × 81 squares were fully opaque and all 25,972 UHD and 93,849 square handle samples were fully transparent.

#### Compilation and cache reuse

A separate offline prototype compared four Fast launches in one disposable home. It keyed the compiled directory by executable and model digests, OS build, machine and compute policy. The runner verified the cached files before reuse. With an empty cache, staging took 0.208 s, compilation 0.337 s and loading through readiness 2.826 s. Total wall time was 13.574 s, including about 7.98 s outside the instrumented interval. Two warm launches loaded in 0.255 and 0.248 s and finished in 2.041 and 2.036 s. Moving the old entry to a different key forced a successful offline rebuild in 5.227 s. All four PNGs were identical.

The compiled directory held 981,999,480 bytes and the framework's Library held another 1,040,472,148 bytes. Leaving both versions in place grew the total to 4.04 GB. The experiment removed its entire private home. BGone keeps no persistent compiled-model cache. The native development build compiles once per job and reuses the model across crops. The benchmark and offline tests discard each child's temporary home, including roughly 1.04 GB of cache for native Fast or 1.18 GB with FBA. Callers can reuse completed cutouts without keeping an inference process alive.

### Adaptive Max tiling

This experiment starts at [the memory checkpoint](https://github.com/chrisquices/cli-bgone/commit/70a19aa981b2b08e158d694e25becdec54130d3e). **Keep full-grid Max in the release.** Reusing predictions for identical inputs saved work on repeated flat regions. A confident guide by itself proved unsafe. The [reproduction guide](PERFORMANCE.md#reproduce-a-max-audit) includes the benchmark commands, replay format and synthetic counterexamples.

#### What failed with guide substitution

The first profile evaluated every crop, sampled the whole-image guide at each valid source pixel and compared the two probability planes. A separate replay replaced proposed crops with the aligned guide before the ordinary overlap merge, guide fusion and trimap. Two synthetic cases then ran the complete proposed path, including FBA. The 1,635,474,656-byte native prototype had SHA-256 `38bd4fd8c0f38d7c4e023ea4d81e4ea3a41dcd025bf7ee6f373010d8ba23946e`.

| Replaced area | Raw crop pixels crossing 0.5 | Peak guided mask change | Changed trimap pixels | FBA calls | Changed alpha bytes / max difference | Changed RGB triplets |
|---|---:|---:|---:|---:|---:|---:|
| Solid foreground, center of 2688 × 2688 block | 762,252 | 0.070186 | 30,250 | 29 → 31 | 17,412 / 11 | 14,532 |
| Solid orange background, both ends of 2688 × 540 cup | 90,308 per crop | 0.187414 | 23,544 | 8 → 4 | 11,156 / 12 | 11,417 |

Neither case crossed half opacity **after** guide fusion. Both changed where FBA refined the image. In the orange background example, the leftmost 1024 columns went from 8,209 faint nonzero alpha samples (at most 12/255) to none. In the solid subject, 13,018 of the affected pixels had been fully opaque and only 3,425 finished fully opaque. An average error or a check for missing holes alone would have missed this difference. Background substitutions on the UHD and square cups had zero trimap changes. That success did not generalize across colors.

#### What the prototype reuses

The [planner](../../src/core/adaptive.hpp) runs only on explicit multi-tile Max profiles. It samples the existing guide at upright source pixel centers, including all overlap and up to 64 additional pixels of context on each side. It requires one class strictly below 0.04 or strictly above 0.96 and an opaque source throughout. It vetoes any RGB channel step above one code, a reversal even by one code across a plateau, or a change of four or more codes across 16 pixels. It checks both axes. A smooth ramp can pass inspection.

Before skipping a call, it compares **every model input pixel**, including replicated edges, against the resized frame or the most recent eligible native crop. Equality is checked directly on the decoded pixels before the same per-channel normalization. A match reuses the earlier 1024 × 1024 probabilities in local crop coordinates. This includes the guide only when the resized input itself matches. Otherwise the native prediction runs. At most one extra 4 MiB plane is kept, only for a later match. The [row-major merge](../../src/core/tiles.hpp) applies the usual weights once to every valid sample. The original guide fusion and FBA still run.

The audit mode keeps all calls. It records the local comparison against the aligned guide and counts differences against the proposed reuse source. Across eight full-grid native audits, all 12 proposed matches had byte-identical normalized input and raw logit tensors. The replay found zero differences in merged, guided probabilities, crossings in either direction, trimap states or required patch counts. This included three matches on the panorama, two on UHD, one on the square, both crops of a flat gray frame, a tall cup, a wide cup, the orange background and a second solid foreground crop. On that last crop, 762,252 local pixels disagreed with the guide at half opacity, while every probability matched the first solid crop.

#### Matched Max timings

All runs used the [M3 Pro](#machine-and-package) at ordinary priority, one job at a time, Metal decoding, the normal FBA policy and a fresh temporary home per process. Each timing series reused its signed executable with no operator traces, tensor captures or reported fallback. The separate audit launches preceded the timings. The native development file measured 1,635,475,600 bytes with SHA-256 `9281e9e8cd60d454f7bd297d585638a7e7cb860ad51182a26b55d7672763fa87`. It retains the [known differences from ONNX](#numerical-and-visual-comparison).

The 4537 × 829 cup panorama ran in three pairs, full grid first, adaptive first, then full grid first. The wall-time ranges were 18.110–19.187 s and 13.392–16.694 s respectively. Every adaptive run was faster. Median wall time fell by 19.7%. Median inspection took 83 ms. The machine-wide pressure reading went from 1 to 2 in the first run and stayed at 2 through the pairs. Endpoint swap ranged from 13,629 to 13,685 MiB. Variations in session startup also contributed to the difference.

The table uses per-column medians for the panorama and one pair each for UHD and the 4096 square. Time columns are seconds. Guide, crops and FBA measure just the network calls. Segmentation includes loading, preprocessing, inspection, prediction, merge, fusion and teardown. BiRefNet calls include the guide.

| Native Max | Calls | Guide / crops | Segmentation | FBA (used / skipped) | Wall | Peak RSS / footprint (GB) |
|---|---:|---:|---:|---:|---:|---:|
| Panorama full | 7 | 1.324 / 5.726 | 12.775 | 2.199 (4 / 18) | 18.448 | 3.354 / 3.727 |
| Panorama adaptive | 4 | 1.346 / 2.832 | 9.108 | 2.187 (4 / 18) | 14.809 | 3.444 / 3.749 |
| 3840 × 2160 full | 16 | 1.463 / 15.941 | 23.716 | 9.707 (19 / 26) | 37.740 | 3.496 / 3.974 |
| 3840 × 2160 adaptive | 14 | 1.483 / 12.667 | 19.880 | 9.312 (19 / 26) | 33.676 | 3.503 / 4.019 |
| 4096 × 4096 full | 26 | 1.459 / 23.902 | 30.988 | 18.230 (39 / 61) | 54.023 | 3.515 / 4.152 |
| 4096 × 4096 adaptive | 25 | 1.487 / 22.395 | 30.509 | 16.501 (39 / 61) | 51.592 | 3.499 / 4.180 |

The UHD pair ran full first. Tiles 6 and 11 reused tile 1 after 82 ms of inspection. System swap went from 13,650 to 14,171 MiB and from 14,163 to 14,131 MiB. The square ran adaptive first, with 211 ms of inspection and tile 25 reusing tile 5. Swap went from 14,131 to 14,051 MiB and from 14,051 to 13,971 MiB. The square's segmentation phase saved only 0.479 s. FBA time varied by 1.729 s with exactly the same patches. These single pairs establish the number of calls saved. The timing differences include system load and normal run-to-run variation. No memory saving was observed.

| Cup | Input SHA-256 prefix | PNG / decoded RGBA prefixes, both paths | Alpha / boundary MAE | Gradient / connectivity | Black / gray / white |
|---|---|---|---:|---:|---:|
| Panorama | `5617d30de7fe` | `5147d00b4a6e` / `0974d1983c11` | 0.000446 / 0.020840 | 0.000150 / 0.000050 | 0.000234 / 0.000105 / 0.000213 |
| UHD | `65e656994536` | `10ce34764b06` / `d4ebf68f703c` | 0.000433 / 0.024937 | 0.000186 / 0.000126 | 0.000265 / 0.000100 / 0.000168 |
| Square | `5e8b5c38b6c0` | `a0f69545f04f` / `f93becc45441` | 0.000699 / 0.024284 | 0.000191 / 0.000302 | 0.000412 / 0.000147 / 0.000287 |

None of the three lost a solid pixel or closed a handle sample at half opacity. Both large cups preserved every central 81 × 81 pixel at alpha 255 and every sampled handle pixel at alpha 0 (25,972 UHD and 93,849 square). Every pair in the timing table matched at both file and decoded pixel level.

#### ONNX CPU cross-check

The 651,742,800-byte `device-timing` file (SHA-256 `5098022089e193413f2823ff64de731b302e14a4c893ded2fd0e360ed646c9f7`) used ONNX Runtime CPU for segmentation with the same Metal decoder and CPUAndGPU FBA policy. The 2688 × 540 cup input had SHA-256 `fa42e73dba0178a272887a691cb8b7fa00217d059a3c01782bde4778ad5a51ee`. Grid positions 1 and 3 matched across the entire normalized input and raw output. Replaying the audit with `3=1` changed no guided probability, trimap state or patch.

| One job per setting | Calls | Guide / crops (s) | Segmentation (s) | FBA (s) | Wall (s) | Peak RSS / footprint (GB) | Swap (MiB) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Audit with capture | 4 | 16.103 / 47.694 | 65.437 | 2.122 | 74.850 | 4.349 / 4.542 | 13963 → 13931 |
| Full | 4 | 17.632 / 50.414 | 69.409 | 2.593 | 75.427 | 5.037 / 4.506 | 13931 → 13811 |
| Adaptive | 3 | 18.328 / 33.807 | 53.630 | 2.656 | 59.975 | 4.254 / 4.503 | 13811 → 14304 |

All three runs evaluated four FBA patches and skipped eight. PNG SHA-256 began with `aaeca9e0fe3d` and decoded RGBA with `76d12b2094f2` in each. Inspection took 20 ms in the adaptive run. The timed pair saved 15.452 s with one fewer call. This is a separate comparison from the release's Core ML provider in ONNX Runtime. The command's [full-grid receipt](README.md#output) remains unchanged in the release.

#### Detail and failure checks

Across 22 distinct native-profile images, eight had reusable inputs. Counting the panorama once, the experiment saved 12 of 148 BiRefNet calls including guides. The set deliberately includes repeated solids and a blank image. It cannot predict a typical speedup on photographs. All 22 files matched the controls, with zero changed alpha bytes, zero maximum alpha error and zero changed RGB triplets. The separate ONNX CPU pair also matched.

The [memory checkpoint](#direct-core-ml-and-large-images) provided full-grid controls for the 1025 × 720 and 1025 × 1025 cups, 1080p cup, cyclist, group, portrait, 1024-square cup and brush. These retained 3, 5, 7, 5, 5, 7, 1 and 1 calls respectively. The cyclist's flowers and spokes remained visible and (311, 700) stayed fully transparent. Both people, the dog, curls, fingers and lace matched the group control. Single-tile Max bypassed planning. The brush strand loss remained 0.000128.

The 1025 × 449 solid gray image used one call after reuse, down from three. The two native inputs matched the guide input, including every replicated row. The 489 × 2750 cup went from five calls to four, the two wide cups from four to three each, and the 3520 × 2688 paired foreground from thirteen to twelve. In each case the full audit and adaptive output matched at both PNG and decoded RGBA level. All FBA patch indices were identical.

The planner kept all crops in the original single-block case, on two distinct gentle ramps, on one-code stripes and on separate tests with single-pixel lines and nonopaque source pixels. All matched the corresponding complete grids. For the one-code lines, full and adaptive wall times were 13.066 and 14.711 s. Inspection took 17 ms and FBA predictions took 1.958 and 2.992 s. Inspection has a cost even when there is no reuse.

There is a remaining image-quality limitation. On the single block, I drew two intersecting one-pixel lines in the background color, vertically from (1343, 900) through (1343, 1754) and horizontally from (942, 1342) through (1620, 1342). The guide was confident in the center tile. Native RGB inspection detected the edge and kept that prediction. Both versions used ten calls and thirty FBA patches. **Both left all 1,533 pixels fully opaque.** Matching the control does not guarantee that the control recovers a fine opening.

With the native profile copied outside the checkout and network and checkout reads denied, SIGINT at plan start and SIGTERM at the first reused panorama tile returned 130 and 143 in 0.059 and 0.051 s. Neither left a receipt, output, partial PNG or staged model. A mock failure on the last required call after two skips reported call 3 of 3. Numerical tests passed with Apple's undefined-behavior and bounds sanitizers, libc++ debug hardening, allocator scribbling and guard edges.

The benchmark discarded each private home, including 1,179,657,442 cache bytes on native timing runs with FBA and 139,185,352 bytes on the ONNX CPU cross-check. The temporary normalized inputs and logits were removed after verification. The standalone tests still launch with a clean environment and check full-grid receipts. The separate viewer requires exactly that count and derives its displayed total from image dimensions. Enabling adaptive Max for users would require updating both validation and displayed counts and confirming reuse across more hardware and providers.

### FBA refinement

**The release uses the revised FBA export.** On this M3 Pro, each evaluated patch went from 55 Core ML partitions and 115 ONNX CPU events to one Core ML partition with no ONNX CPU events. The [comparison procedure](PERFORMANCE.md#reproduce-the-fba-comparison) uses the [preceding checkpoint](https://github.com/chrisquices/cli-bgone/commit/9a7ec4eb9109019ef2ec120a3e60b38d4bf2aeb3) as the control. The BiRefNet graph, provider policy, whole-image guidance, trimap and patch grid are unchanged. Fast bypasses FBA.

#### Why the graph split

On the first 1025 × 720 cup, the original refinement took 4.657 s. Session creation took 2.615 s and four synchronous calls took 1.765 s. Preparing all four patches took 53.5 ms and binding their host tensors took 0.1 ms. The existing lazy session already reused the two distance fields and five tensor buffers. Most of the time went into setting up and running the graph.

ONNX Runtime 1.22.0's Core ML provider [limits a tensor dimension to 16,384](https://github.com/microsoft/onnxruntime/blob/v1.22.0/onnxruntime/core/providers/coreml/builders/helper.cc). The reference export flattened groups to lengths up to 331,776. The [exporter](../../src/tools/export_fba.py) verifies the entire reference file before changing 57 spatial reshapes from `[0,32,-1]` to `[0,32,-1,72]`. Instance normalization reduces all axes after the batch and group dimensions. This preserves group membership, ordering and the following reshape. The four small pooled branches keep their original shapes.

That change left two partitions and one CPU operation per patch. The provider also [excludes scalar Gather indices](https://github.com/microsoft/onnxruntime/blob/v1.22.0/onnxruntime/core/providers/coreml/builders/impl/gather_op_builder.cc). Selecting alpha with the one-element index `[0]` retains its channel dimension and removes the following Unsqueeze. All seven raw planes matched the reshape-only version byte for byte across 57 patches. Graph tests cover both transformations and unexpected input layouts. The [manifest](../../src/models/matting/manifest.json) pins the before and after digests and the same 193 learned tensors.

| Four evaluated patches, separate operator traces | Reference | Revised |
| --- | ---: | ---: |
| Core ML events | 220 | 4 |
| CPU execution provider events | 460 | 0 |
| Core ML output bytes summed across events | 4,613,013,504 | 37,158,912 |
| CPU output bytes summed across events | 5,759,631,360 | 0 |

The last Core ML output is exactly seven 576 × 576 float32 planes per patch. These sums count tensor sizes, including reused storage. Physical transfer traffic and the split between CPU and GPU inside Core ML remain unknown. Instruments was unavailable on this Mac.

#### Matched refinement timings

Three pairs ran serially at ordinary priority with fresh private homes. They used the same signed test executable (SHA-256 `7b07c622edbc9a9aa610b66a07630f4a243ace51b2d381d5a28c6053765441ff`) and the same saved 1920 × 1080 cup probabilities, with eight centers evaluated and seven skipped. The middle pair ran in reverse order. Both configurations used CPUAndGPU and the same runtime settings. The total starts after segmentation and ends after composition. Each row is a separate median in seconds.

| Phase | Reference | Revised |
| --- | ---: | ---: |
| Trimap | 0.043 | 0.040 |
| Two full-image distance fields | 0.046 | 0.039 |
| Scratch and environment setup | 0.010 | 0.008 |
| Model mapping and digest | 0.200 | 0.069 |
| Session initialization | 3.713 | 0.925 |
| Input preparation, all patches | 0.135 | 0.127 |
| Host tensor binding, all patches | 0.00033 | 0.00037 |
| First synchronous call | 1.162 | 0.288 |
| Later calls, median within each job | 0.551 | 0.239 |
| All eight synchronous calls | 5.362 | 1.915 |
| Output checks | 0.006 | 0.006 |
| Teardown | 0.267 | 0.079 |
| **Total refinement** | **9.768** | **3.168** |
| Total range | 9.615–10.618 | 3.133–3.398 |

Median peak RSS fell from 3.357 to 0.747 GB and physical footprint from 3.534 to 0.857 GB for these isolated processes. Machine-wide swap was 12,612–13,758 MiB and pressure readings varied between 1 and 2. Private caches held about 139 MB each and were discarded after each launch. These figures exclude BiRefNet. The previous ONNX release could still reach the [segmentation peaks](#peak-memory).

Keeping the CPU arena improved some later calls but raised memory use. One arena and memory-pattern run reached 4.131 GB against 3.783 GB for its control. Disabling thread spinning, requesting FastPrediction and using six threads showed no consistent advantage. Two Gaussian shortcuts reproduced the same input bytes but took 14.724 and 14.369 ms per patch against 14.161 ms for the original median. The runtime keeps the existing Gaussian calculation, buffer reuse, thread count and allocator policy.

#### Complete development runs

These Max runs used the [native BiRefNet](#native-birefnet) to keep memory use down while exercising the full grid, guide, refinement and PNG writer. See the [offline results](#current-signed-release) for the current executable. The development control SHA-256 was `3129e0c03c33de712ebf294a9900c9b50d44244e5e511572b1bc4bf898084950`. The updated native timing build was `c757be5d168615e99933bccf52f3fcc675104ea836ad7bdc8ccf9ccc04bf9004`. Each pair below lists the reference first. Memory is in decimal GB.

| Cup | BiRefNet calls | FBA used / skipped | Refinement (s) | Wall (s) | Peak RSS | Peak footprint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1025 × 720, median of three pairs | 3 | 4 / 2 | 5.373 → 2.095 | 15.326 → 11.615 | 3.427 → 2.288 | 4.007 → 3.454 |
| 3840 × 2160, once | 16 | 19 / 26 | 12.216 → 5.520 | 36.229 → 28.060 | 3.545 → 2.215 | 3.972 → 3.457 |
| 4096 × 4096, once | 26 | 39 / 61 | 20.883 → 10.240 | 54.464 → 43.691 | 3.641 → 2.215 | 4.112 → 3.703 |

Refinement improved in all three small pairs, from 5.200–5.396 to 1.995–2.241 s. Wall times ranged from 12.229–15.710 to 10.264–12.791 s. The last pair was slower overall because segmentation rose from 6.925 to 10.428 s. The two large controls each saved a private probability mask before refinement. That write affects wall time. Independent replays matched both complete outputs for each case. System swap ranged from 13,270 to 13,558 MiB.

| Input SHA-256 prefix | PNG, reference → revised | Decoded RGBA, reference → revised |
| --- | --- | --- |
| `687beec9c1a05a` | `fa583ad9eb08` → `88100f6355d8` | `637494dcfb58` → `c23d126f8618` |
| `65e65699453691` | `10ce34764b06` → `1e49ffde26ec` | `d4ebf68f703c` → `b6cf5212a59a` |
| `5e8b5c38b6c03d` | `a0f69545f04f` → `9de9304d76a5` | `f93becc45441` → `459b087fa0d7` |

#### FBA quality and failure checks

The paired test used identical masks and checked all four FBA input hashes for each of 115 evaluated patches in 13 cases. Both graphs returned seven finite float32 planes per patch. The fused alpha is already a probability. Applying another sigmoid would hide differences. Mean absolute alpha error against the reference was 0.000000135. The maximum was 0.000297 on UHD patch 39, from 0.081213 to 0.080916 at local (575, 69), in the discarded right context. Maximum absolute errors for foreground and background color were 0.000540 and 0.000134. The highest mean error of any single plane in any patch was 0.0000943 or less. No raw alpha or saved pixel crossed half opacity.

| Input | Patches used / skipped | Changed alpha bytes | Changed RGB triplets |
| --- | ---: | ---: | ---: |
| Small cup, Balanced | 1 / 0 | 1 | 5 |
| 1025 × 720 cup, Max | 4 / 2 | 3 | 5 |
| Brush, Balanced | 1 / 0 | 19 | 41 |
| 1920 × 1080 cup, Max | 8 / 7 | 3 | 16 |
| Cyclist, Max | 9 / 0 | 20 | 37 |
| Group, Max | 9 / 0 | 3 | 16 |
| Portrait, Max | 16 / 8 | 10 | 30 |
| Brush, Max | 1 / 0 | 8 | 19 |
| Transparent input, Balanced | 1 / 0 | 0 | 1 |
| Ambiguous pattern, Balanced | 1 / 0 | 31 | 8 |
| 1025 × 1025 cup, Max | 6 / 3 | 2 | 5 |
| UHD cup, Max | 19 / 26 | 400 | 2,621 |
| 4096-square cup, Max | 39 / 61 | 286 | 1,840 |
| **Total** | **115 / 107** | **786** | **4,644** |

All saved alpha changes were one level out of 255. RGB changed by at most one level in the first eleven cases. On UHD and the square, six and 26 pixels respectively moved between alpha 0 and 1. Three pixels on each moved between 254 and 255. Clearing RGB at zero alpha explains the largest straight RGB differences of 203 and 243. On black, gray and white backgrounds the largest composited channel difference on either large image was one level.

The cup reference checks found zero missing solid pixels and zero handle samples at or above half opacity. Both 81 × 81 centers stayed fully opaque. Every handle sample stayed fully transparent, including all 25,972 on UHD and 93,849 on the square. All 7,125,708 solid square pixels stayed above half opacity. Small and HD cup errors were unchanged to six decimals. Boundary MAE moved from 0.006371 to 0.006372 on the two-tile cup and from 0.024937 to 0.024933 on UHD. Square alpha, boundary, gradient and connectivity errors stayed at 0.000699, 0.024284, 0.000191 and 0.000302. Brush strand loss stayed at 0.002247 in Balanced and 0.000128 in Max.

Side-by-side full images and enlarged crops showed no new seam, hole or missing feature. The cyclist's basket opening at (311, 700) stayed transparent. The flowers, wheel spokes, group curls, dog, lace, portrait hair, brush tips and large cup edges retained the same visible detail. Pale petals, thin spokes and haze at the cup base remain difficult. Each complete development run matched the corresponding revised replay. CPU-only FBA produced **identical** raw planes and PNGs for all six tested patches across the small cup, two-tile cup and brush.

Fast created no FBA session. A fully known center in the plain image also skipped initialization. Ownership tests cover a single uncertain corner seen by four patches and owned by only one. Process tests check that failure on the last required patch discards earlier centers. The numerical checks also passed with sanitizers and libc++ hardening. All five native development package checks passed. With a signed copy, SIGINT at FBA binding and SIGTERM after the first center returned 130 and 143 in 0.314 and 0.056 s. Both left the input intact with no receipt, result or temporary file. A re-signed file with damaged FBA bytes failed digest validation without retry or publication.

### Portrait baseline

The same signed development snapshot (651,695,888 bytes) processed the same upright 1520 × 2688 input with the same provider policy. This baseline predates whole-image guidance in Max, the additional PNG checksum and in-flight cancellation checks. The sequence was Fast, Balanced, Max, once each, in separate processes. These are single observations with previously used system caches. No cold-cache speed claim follows from them.

| Mode | Calls | Wall time | Peak RSS (bytes) | Peak footprint (bytes) | Machine swap used before → after (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fast | 1 | 47.049 s | 8,059,650,048 | 17,783,355,720 | 18,905 → 25,375 |
| Balanced | 1 | 53.348 s | 9,696,477,184 | 17,924,667,816 | 23,435 → 18,917 |
| Max | 6 | 654.188 s | 10,007,511,040 | 19,760,348,952 | 18,917 → 17,559 |

All receipts and dimensions matched. Every fully retained RGB triplet matched the input, including all surviving pixels in Fast. The pressure indicator was 1 at each endpoint and reached 2 during the Max run. The swap columns are system totals across applications. The footprint and RSS come from the individual process via `/usr/bin/time -l`. The machine had other applications open. Keep jobs serial and allow time for startup and memory reclamation.

An earlier test that replaced the executable during a long Max job exposed a second path lookup between stages. It failed safely before publication. Both stages now share one immutable file mapping, with payload verification on use.

### Provider placement

An instrumented Balanced run on the portrait took 64.23 s. Metal decoded the input. BiRefNet executed 139 Core ML partitions (5.61 s of kernel events) and 7,262 CPU events (27.35 s). CPU Gemm, Transpose and Cast accounted for about 10.27, 4.84 and 4.34 s. Core ML partition inputs and outputs totaled 1.62 and 2.02 GB, respectively, counting repeated tensor references. A trial with basic graph optimization retained all 139 partitions and identical decoded Fast pixels. Its 17.93 GB peak footprint gave no reason to change the default.

FBA evaluated 16 of 24 candidate centers and skipped eight. Each prediction exercised 55 Core ML partitions. Across the 16 predictions the trace contained 880 Core ML events (5.13 s) and 1,840 CPU events (0.84 s). Both stages had real Core ML execution. The trace also shows why describing them as entirely GPU-based would be inaccurate. An independent CPU-only Balanced run on this input completed in 47.30 s.

### Two-tile breakdown

The original two-tile Max run on a 1025 × 720 input used the normal provider policy before the addition of the guide. It executed 278 Core ML and 14,524 CPU kernel events for BiRefNet. Four of six centers needed FBA, with 220 Core ML and 460 CPU events. The launch-to-exit measurement includes loader and teardown costs outside the program’s markers.

| Phase | Time in seconds |
| --- | ---: |
| Decode and orientation | 0.065 |
| BiRefNet map and digest | 0.371 |
| BiRefNet session | 6.499 |
| Normalize tiles 1 and 2 | 0.002, 0.023 |
| Predict tiles 1 and 2 | 32.088, 155.633 |
| Activation and accumulation, both tiles including normalization | 0.042 |
| Release segmentation | 1.245 |
| Trimap and distance feature preparation before FBA mapping | 0.193 |
| FBA mapping, digest and session | 7.559 |
| FBA predictions for centers 1, 2, 4 and 5 | 1.699, 0.398, 0.342, 0.338 |
| Refinement, including preparation and release after FBA was ready | 3.031 |
| Encode and flush | 0.004 |
| Verify | 0.008 |
| **Total process wall time** | **210.908** |

The prediction rows are part of the refinement total. The process footprint after each BiRefNet tile was 17.40 and 17.34 GB, dropping to 0.82 GB after release. The peak was 19.84 GB, with peak RSS 8.50 GB. The second tile was far slower even though retained memory did not increase. Core ML kernel intervals totaled 130.82 s and CPU intervals 55.89 s across both tiles. The profiler does not establish a single cause.

### Repeatability

The signed [initial build](https://github.com/chrisquices/cli-bgone/commit/16ba8db29c8602d335bccdf7743efeac2812cf50) processed the identical 416 × 368 cup twice per mode in fresh processes. Each run used the normal provider policy, with one BiRefNet call. All six receipts matched the file headers. Each pair had zero changed alpha values, zero maximum byte error, zero changed RGB triplets and equal hashes for both PNG and RGBA data. The table shows the first 14 hex digits of each SHA-256. The first observation in each row is first in that series, with system caches left intact.

| Mode | First / second (s) | Median (s) | Range (s) | PNG | Decoded RGBA |
| --- | ---: | ---: | ---: | --- | --- |
| Fast | 58.587 / 38.145 | 48.366 | 38.145–58.587 | `2094232f90f6ac` | `f821f3cc4a8283` |
| Balanced | 45.712 / 59.091 | 52.401 | 45.712–59.091 | `11ca1ebb14428e` | `7b24ba193d68ff` |
| Max | 55.589 / 52.485 | 54.037 | 52.485–55.589 | `57fc5c43384b9f` | `3015bfc61c232a` |

The initial standalone run with networking and checkout reads blocked completed in order with default Balanced (46.698 s), Fast (58.250 s), Max (57.807 s) and explicit Balanced (46.993 s). All four matched both hashes for their mode in the table. The two Balanced outputs had zero alpha changes, zero maximum byte error and zero RGB differences. An offline run of the earlier baseline build also matched these hashes. This sample does not establish universal determinism or a fixed ordering of wall times across machines or providers.

### Additional workloads

The runs below predate whole-image guidance. The initial brush, partly transparent cup, plain gray and pattern runs used the signed release. The larger grids used a separately signed profiling build with the CPU path selected at compile time to limit system swap. It uses the same graphs, geometry and refinement. Provider-event checks confirmed CPU placement. These development measurements do not predict Core ML speed. Each cell is a single successful wall time in seconds. A dash means the case was not run. Only Max uses the listed grid. Fast and Balanced always make one segmentation call.

| Fixture | Displayed size | Max grid | Fast | Balanced | Max |
| --- | --- | ---: | ---: | ---: | ---: |
| Fan brush | 416 × 368 | 1 | 54.244 | 52.892 | 49.878 |
| Partly transparent cup | 416 × 368 | 1 | – | 49.921 | – |
| Plain gray | 256 × 256 | 1 | – | 38.616 | – |
| Repeated pattern | 348 × 230 | 1 | – | 39.551 | – |
| Two adults and a dog | 1254 × 1254 | 4 | 21.528 | 28.971 | 81.077 |
| Illustrated courier | 1254 × 1254 | 4 | 21.942 | 29.187 | 79.340 |
| Just over both boundaries | 1025 × 1025 | 4 | – | – | 78.603 |
| Landscape cup | 3840 × 2160 | 15 | 21.053 | 41.676 | 277.676 |
| Square cup | 4096 × 4096 | 25 | 22.521 | 71.683 | 491.551 |

### Large Max grids

All three CPU grids produced upright RGBA PNGs at the requested resolution and returned the expected call counts. No fully retained pixel changed RGB. The large cups had substantial foreground loss, described below. These times include the overhead of collecting operator traces.

| Size | BiRefNet seconds per call, median (range) | FBA called / skipped | FBA seconds per call, median (range) | Peak RSS (bytes) | Peak footprint (bytes) | Machine swap before → after (MiB) |
| --- | --- | ---: | --- | ---: | ---: | ---: |
| 1025 × 1025 | 16.314 (15.515–16.406) | 6 / 3 | 1.292 (1.277–1.317) | 7,368,228,864 | 7,401,265,944 | 13,439 → 13,319 |
| 3840 × 2160 | 16.050 (15.832–16.659) | 22 / 23 | 1.295 (1.270–1.401) | 7,471,431,680 | 7,616,420,752 | 13,319 → 12,999 |
| 4096 × 4096 | 16.313 (15.960–18.883) | 54 / 46 | 1.277 (1.226–1.514) | 7,437,844,480 | 7,792,974,904 | 12,999 → 12,639 |

The system pressure indicator was 1 before and after each run. The 25-tile case spent 412.66 s in segmentation predictions and 70.20 s in FBA predictions. The process footprint after each tile ranged from 5,125 to 5,253 MiB, then fell to 182 MiB when segmentation was released.

ONNX Runtime keeps operator events until it writes the trace. In the UHD trace the post-merge footprint grew from 4,984 MiB at tile four to 5,082 MiB at tile fifteen. Repeating the identical input with only timing markers took 296.718 s. The footprint ranged from 4,605 to 4,974 MiB across the tiles and stayed within 4,942.6–4,944.0 MiB over the final five. It dropped to 111 MiB after segmentation. Peak footprint was 7,483,693,776 bytes and peak RSS was 7,349,944,320 bytes. The PNG and decoded pixels were identical between the two runs. This check found no sustained per-tile growth without operator tracing.

## Visual checks

The synthetic cup and brush have known foreground colors and coverage. The cup tests a genuine handle opening. The brush reserves a separate set of fine translucent strands for evaluation. The measurements describe these images alone. Other images have no ground-truth mattes and require visual judgment.

```bash
.build/venv/bin/python tests/fixtures.py .build/brush.png --brush
.build/venv/bin/python tests/benchmark.py .build/brush-runs .build/brush.png
.build/venv/bin/python tests/metrics.py .build/cup-runs/*-0.png
.build/venv/bin/python tests/metrics.py --brush .build/brush-runs/*-0.png
.build/venv/bin/python tests/metrics.py .build/large/*-0.png .build/square/*-0.png
```

### Reference matte errors

All channels are divided by 255. Alpha MAE is the mean absolute error over the entire canvas. Boundary MAE restricts it to pixels where a 7 × 7 window contains differing reference alpha values. Gradient error averages the absolute difference in finite-difference gradient magnitudes. Connectivity error uses the largest four-connected intersection at thresholds 0.1 through 1.0 in steps of 0.1, a response cutoff of 0.15 and mean absolute response difference per pixel. The diagnostic component analysis is separate from inference. Composite errors are mean absolute differences over all RGB samples after straight-alpha blending in sRGB code values against black, 50% gray and white. Lower values are better for these tests.

| Image | Mode | Alpha MAE | Boundary MAE | Gradient | Connectivity | Black / gray / white |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Cup | Fast | 0.001380 | 0.014163 | 0.001405 | 0.001058 | 0.001740 / 0.001105 / 0.000666 |
| Cup | Balanced | 0.000708 | 0.007265 | 0.000622 | 0.000060 | 0.000639 / 0.000456 / 0.000532 |
| Cup | Max | 0.000708 | 0.007262 | 0.000622 | 0.000060 | 0.000637 / 0.000455 / 0.000532 |
| Brush | Fast | 0.021167 | 0.142077 | 0.007186 | 0.024320 | 0.020002 / 0.009646 / 0.005846 |
| Brush | Balanced | 0.007728 | 0.051871 | 0.002599 | 0.007504 | 0.005633 / 0.002147 / 0.002458 |
| Brush | Max | 0.022542 | 0.151308 | 0.005891 | 0.025835 | 0.016890 / 0.005804 / 0.005880 |

On the 416 × 368 cup, no sample in the measured interior of the handle opening was at least half opaque in any mode. For brush tips above row 109 with reference coverage between 0.05 and 0.95, summed missing coverage divided by reference coverage was 0.529% in Fast, 0.225% in Balanced and 0.013% in Max. Max also retained excess background between the bristles. Balanced had the smallest overall error on this fixture.

### Large cup failures

These results are from [the original Max implementation](https://github.com/chrisquices/cli-bgone/commit/251b05c7b7cd69026ef5322dd7ea06993f8d67cd). The same cup design was drawn directly at the target sizes. At 1025 × 1025 the four overlapping views each saw nearly the entire cup. At UHD and 4096 × 4096, Max removed large sections of the red body and left rectangular transitions. At 4096 × 4096 it also retained pale background through the handle and below the base. These are failed cutouts despite correct receipts, dimensions and pixel alignment.

Fast and Balanced kept the cup intact at both large sizes. Fast left a pale fringe around the handle. Balanced reduced it, evaluating 18 of 45 centers at UHD and 30 of 100 at 4096 × 4096. The same CPU build processed byte-identical inputs across the modes. The large Max runs came first, followed by the whole-image comparisons.

| Cup size | Mode | Alpha MAE | Boundary MAE | Gradient | Connectivity | Black / gray / white |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 1025 × 1025 | Max | 0.000107 | 0.004717 | 0.000139 | 0.000023 | 0.000067 / 0.000034 / 0.000040 |
| 3840 × 2160 | Fast | 0.001072 | 0.171369 | 0.000995 | 0.000976 | 0.000773 / 0.000357 / 0.000299 |
| 3840 × 2160 | Balanced | 0.000538 | 0.028005 | 0.000203 | 0.000231 | 0.000336 / 0.000123 / 0.000203 |
| 3840 × 2160 | Max | 0.070197 | 0.078318 | 0.000880 | 0.071317 | 0.026212 / 0.020442 / 0.043989 |
| 4096 × 4096 | Fast | 0.001477 | 0.235745 | 0.001129 | 0.001347 | 0.001074 / 0.000492 / 0.000402 |
| 4096 × 4096 | Balanced | 0.000763 | 0.027671 | 0.000204 | 0.000308 | 0.000441 / 0.000170 / 0.000323 |
| 4096 × 4096 | Max | 0.199376 | 0.160743 | 0.001165 | 0.201536 | 0.091111 / 0.061390 / 0.108270 |

Of the fully opaque reference pixels, 30.80% at UHD and 39.73% at 4096 × 4096 fell below half opacity in Max. The corresponding rates were 0.005% and 0.026% in Fast and zero in Balanced. The handle sample is a rectangle strictly inside the true opening. At 4096 × 4096, all of that sample remained at least half opaque in Max. All other rows had zero such samples.

The center of the 4096-square cup illustrates the loss of context. The tile starting at (1536, 1536) contains exactly two colors, a yellow disk and the red body. It contains no outside edge of the cup. No other tile contributes to the central 81 × 81 pixels. Running the same CPU graph on just that 1024-square input with Fast bypasses resizing and exposes the first prediction rounded to bytes. The disk survives. Every alpha byte in the central red square is zero, well below the 0.04 guidance threshold. This covers the entire 36.864-pixel radius around the center, so the shared trimap locked that pixel to background before FBA. The original Max had no whole-image prediction. See [whole-image guidance in Max](#whole-image-guidance-in-max) for the change and the repeat measurements.

### Visual observations

Review used full frames, native-size crops and enlarged details over checkerboard, dark and light surfaces. The two additional scenes are original generated review images. No model settings were fitted to them.

- The group retained both adults and the dog, including the people touching the bottom edge, their patterned clothing, lace sleeves and separated fingers. On dark backgrounds Fast left a pale outline around curls. Both refined modes reduced this, with occasional soft edges near fingers and lace. No obvious rectangular join crossed the group.
- The courier and bicycle survived all modes. Max kept flowers in the basket that Fast and Balanced omitted. Fast retained light background tint along spokes. Refinement reduced that tint, though thin spokes were harder to see on dark surfaces and there were stray marks near the hub.
- The partially transparent cup retained its opacity gradient without increasing any alpha value. The plain input became completely transparent. The ambiguous repeated pattern remained almost intact, with mean output alpha 251.38 out of 255. Both predictions are valid.

These examples show why the modes need individual inspection. The final visual decision stays with the person keeping the PNG.
