> Historical development notes. Commands, paths and measurements refer to the original build. See the [current README](../../README.md) for installation and usage.

# BGone | Offline background removal for Apple silicon

**Implementation specification · `cli-bgone` → `dist/bgone` · design and handoff**

BGone takes one still image, automatically keeps the foreground, and writes a transparent PNG at the original displayed pixel dimensions. A person, a desktop application or a headless agent can run the same command offline. The caller owns the source, the destination and the decision to keep the result.

```sh
bgone portrait.jpg portrait.png
bgone --mode fast product.heic product-preview.png
bgone --mode balanced group.jpg group-cutout.png
bgone --mode max 'fine hair.png' 'fine hair-cutout.png'
```

**Default to Balanced.** Ship all three modes in one executable. Fast shares Balanced’s first pass. Max changes how the first pass sees the source. Balanced and Max use the same full-resolution refinement pass. Preserve the two experiments for comparison.

## Contents

1. [Decisions and boundaries](#1-decisions-and-boundaries)
2. [Command line and process contract](#2-command-line-and-process-contract)
3. [Image and file contract](#3-image-and-file-contract)
4. [Pipeline and ownership](#4-pipeline-and-ownership)
5. [Model inventory and provenance](#5-model-inventory-and-provenance)
6. [BiRefNet inference](#6-birefnet-inference)
7. [Max mode geometry and stitching](#7-max-mode-geometry-and-stitching)
8. [Trimap and FBA Matting](#8-trimap-and-fba-matting)
9. [Color, alpha and PNG publication](#9-color-alpha-and-png-publication)
10. [Native runtime and resource management](#10-native-runtime-and-resource-management)
11. [Build, packaging and distribution](#11-build-packaging-and-distribution)
12. [Integration and comparison tools](#12-integration-and-comparison-tools)
13. [Evidence and performance](#13-evidence-and-performance)
14. [Verification and acceptance](#14-verification-and-acceptance)
15. [Implementation sequence](#15-implementation-sequence)
16. [Recreating the model artifacts](#16-recreating-the-model-artifacts)

## 1. Decisions and boundaries

### Product decisions

| Area | Required behavior |
| --- | --- |
| Identity | Brand **BGone**, project `cli-bgone`, command `bgone`. Use the brand consistently in the README and help. |
| Purpose | Remove the background automatically. Export the surviving image with transparency. No prompts, manual tracing or interactive confirmation. |
| Subject | Keep the prominent foreground, including the whole foreground group in a group photo. Allow multiple disconnected subjects and genuine openings between them. |
| Material | People, animals, products, objects, drawings, anime, illustrations and generated artwork are valid still images. Judge visible properties. Creation method and metadata do not select a mode. |
| Fidelity | Preserve the oriented canvas, framing, aspect ratio, position and scale of every retained detail. No cropping, centering, new content, sharpening or background synthesis. Max runs both stages on the source pixel grid. |
| Delivery | One signed, offline, self-contained Apple silicon Mach-O executable of at most **4,000,000,000 bytes** after signing. Include both networks and all non-system runtime components. |
| Execution | Native inference with a real Core ML path and Metal-backed image processing. One bounded job at a time. Release its resources and exit. |
| Independence | No dependency on Paragon, a provider, a user account, a server, a shell environment, another checkout or a preinstalled model store. |
| Resource policy | Peak memory and elapsed time are measurements to optimize. The executable size is the fixed limit. No universal RAM cap or background daemon. |

### Quality modes

| Value | What the caller wants | BiRefNet V1 general FP16 | FBA Matting |
| --- | --- | --- | --- |
| `fast` | Quick preview or a clean, simple outline | One whole-image pass at 1024 × 1024 | Skip entirely, including session creation |
| `balanced` | Everyday cutouts, including hair and fur | The same whole-image pass | Refine the mask and foreground colors using the original pixels |
| `max` | Inspect small openings and fine details at native resolution | Overlapping 1024 × 1024 crops, each at 1:1, merged into one probability map | Refine that merged map at native resolution |

These are the three public levels. Expose the choice as `--mode`. Keep tile sizes, padding, thresholds, model names and device options internal. Fast is the least work. Max spends extra time on spatial detail. Neither the ordering nor the name promises a better cutout for every scene.

### What belongs elsewhere

- Video, animation, frame extraction, temporal tracking and multi-page jobs are outside this release.
- No replacement background, color fill, blur, relighting, compositing UI, person picker, points, boxes, user masks, prompts, object lists or mask-only export. A checkerboard belongs to a viewer. Never bake it into the PNG.
- No always-on classifier, LLM, remote inference, OCR, storage service, embedding, similarity search or automatic library scan.
- Do not isolate the largest connected region, remove small islands by area, fill every enclosed hole or force a portrait prior. Those operations can delete a second person, fingers, a handle or strands of hair.
- A scene without a clear foreground can produce an empty or nearly unchanged result. Preserve a valid model prediction. Do not invent a subject. Distinguish an ambiguous scene from an invalid tensor.

### Earlier classifier experiment

DeepGHS MobileNetV3 was tested as an anime versus non-anime router. The reviewed threshold was **anime score ≥ 0.90** on the unrounded score. An image below that threshold followed the general path. This was a user-selected routing threshold, unrelated to alpha, foreground confidence or the 0.04 and 0.96 cutoffs in section 8.

Both native prototypes use the general V1 model. There is no selected, validated anime-specific cutout checkpoint. Keep the routing decision recorded for a future specialist. For this implementation, use the same two approved networks across visual styles. Do not bundle or run a classifier that cannot alter the result. Revisit only with paired examples demonstrating a gain from the alternate model, including borderline illustrations and false positives.

### Handoff conventions

The mode names, order, default, automatic still-image scope, offline operation, native-resolution Max geometry and single-file delivery are product decisions. The numerical procedures below define the first release. The small CLI surface, machine-readable receipt, error vocabulary, format baseline, file safeguards and acceptance plan are engineering defaults for the implementation agent. They have not all been implemented or separately approved. Keep this document distinct from a report claiming the finished product passes.

## 2. Command line and process contract

Use two positional paths, input followed by output. The following is the complete proposed V1 help surface.

```text
BGone — Remove the background from one still image.

Usage:
  bgone [--mode fast|balanced|max] INPUT OUTPUT.png
  bgone -h
  bgone --help

Options:
  -h, --help   Show this help and exit.
  --mode MODE  fast for a preview, balanced for refined edges (default),
               max for fine detail at native resolution. Max can take minutes.

Examples:
  bgone portrait.jpg cutout.png
  bgone --mode fast photo.heic preview.png
  bgone --mode balanced group.jpg group.png
  bgone --mode max "fine hair.png" "fine hair-cutout.png"
  bgone --mode fast -- -source.jpg result.png
```

### Parsing

1. Accept `--mode VALUE` and `--mode=VALUE` anywhere before `--`. Treat everything after `--` as a literal operand. Support spaces, Unicode and paths that begin with a dash. Require exactly two nonempty local file paths for a job. A bare `-` has no stream meaning.
2. Default an absent mode to `balanced`. Accept only the three lowercase strings. Reject empty, missing, repeated or conflicting values. No aliases such as `high`, `quality`, `tiles` or `auto`. Do not silently pick a cheaper mode.
3. A standalone `-h` or `--help` prints identical UTF-8 help with one final LF to stdout, returns 0 and leaves stderr empty. Mixed help and job arguments are a usage error. No image decode, model mapping, runtime initialization, GPU work, file writes, network or interactive prompt for help and parse errors.
4. Reject extra inputs, directories, URLs, implicit output naming, glob expansion inside the program, stdin image data and stdout PNG destinations. A caller can iterate jobs and supply its own destination policy. No internal directory traversal or concurrency flags.
5. Treat arguments as data. Never invoke a shell on a path. Use direct system calls, Unicode-safe file APIs and a real JSON serializer or a tested string escaper. Reject invalid UTF-8 arguments before writing anything.

### Standard output

On job success, write exactly one compact JSON object and LF, only after the verified PNG is committed. Keep stdout clean for scripts. A receipt for the approved test image would look like this.

```json
{"input":"original.png","output":"cutout.png","mode":"max","width":1520,"height":2688,"format":"png","alpha":true,"birefnet_tiles":6,"fba":true}
```

| Field | Meaning |
| --- | --- |
| `input`, `output` | Exact path arguments after parsing, JSON escaped. Never replace them with internal temporary paths. |
| `mode` | Effective requested mode, including the explicit result of defaulting. |
| `width`, `height` | Positive integers from the final, orientation-correct PNG. |
| `format`, `alpha` | Always `"png"` and `true`. Alpha indicates the channel exists. It says nothing about how many pixels are transparent. |
| `birefnet_tiles` | Number of BiRefNet inputs evaluated. One for Fast and Balanced. Max uses the calculated grid count even if that count is one. |
| `fba` | Whether the FBA refinement policy was enabled. True for Balanced and Max. An empty uncertain region may require zero FBA evaluations. |

Keep the same field order in fixtures. Exclude volatile timings, hardware identifiers, timestamps, source metadata and raw model output. Tests and development tools may collect phase measurements separately. Help is human-readable. The binary never prints progress to stdout.

### Exit and failure contract

| Exit | Case | Representative diagnostic category |
| --- | --- | --- |
| 0 | Help or a fully published result | None |
| 2 | Argument, mode or command syntax error | Usage |
| 1 | Read, decode, resource, model, inference, encode, validation or publish failure | Name the failing stage and the useful underlying reason |
| 130 | Gracefully handled interrupt from SIGINT | Cancelled |
| 143 | Gracefully handled termination from SIGTERM | Cancelled |

For every unknown option the exact diagnostic on stderr is the following line, with the real flag substituted and a final LF. Leave stdout empty and return 2.

```text
Error: Unknown option '--bogus'. Run --help for usage.
```

A known option with a bad value can say `Error: Invalid mode 'high'. Expected fast, balanced or max.` Use clear, stable primary errors, for example `Error: Output already exists.`, `Error: Animated images are unsupported.` and `Error: FBA inference failed on tile 3 of 8.` Include the complete relevant runtime cause in stderr, preserving the final lines of nested errors. No 240-character truncation. Escape user-controlled line breaks in a path and avoid leaking source bytes, metadata or environment secrets. Do not emit a success receipt for a failed job.

No user-facing debug command, internal model probe, web server or launch script is part of `dist/bgone`. Keep diagnostics in build or verification tools. If a pipe closes after a successful atomic publication, report the I/O problem if possible and leave the completed output in place.

## 3. Image and file contract

### Admission and decoding

- Start with macOS 14 or later on arm64, in line with the local CLI family. Use ImageIO for format inspection and a platform decoder for color-managed, full-resolution pixels. Let bytes determine the type. A valid PNG with a custom suffix is eligible. A video renamed to `.png` fails.
- Baseline single-image fixtures are JPEG, PNG, still HEIC/HEIF, still WebP and single-page TIFF. Include a single-frame GIF if the decoder exposes a single ordinary still. Test each on the oldest supported OS. Report unsupported codecs explicitly. Document actual OS-dependent coverage before release.
- Reject animated GIF, APNG, animated WebP, HEIF sequences, multi-page TIFF, video, PDF and other documents. Inspect the container and frame metadata as well as decoded image count. Distinguish a primary still with a thumbnail, depth map or other auxiliary representation from multiple display frames. Never silently take frame zero of an animation.
- Open the input as a readable regular file. Disallow devices, named pipes, sockets and directories. If a symlink is resolved, check the actual opened file identity. Use that same file for inspection and decoding. Avoid a second path lookup that might refer to different content.
- Inspect dimensions, orientation, supported color model and frame structure before requesting a full decode. Reject missing, zero, nonsensical or overflowing dimensions. Use checked 64-bit arithmetic for pixels, row stride, channel counts, allocation sizes, tile counts, offsets and PNG bounds.
- Retain the prototype’s **40,000,000 decoded pixels** guard as an initial safety limit subject to measured revision. It admits 3840 × 2160, portrait UHD and 4096 × 4096. Reject oversize inputs before allocating their full raster. Avoid assuming every aspect ratio is supported by a single Metal texture. Use a bounded CPU decode path where necessary or fail explicitly without downscaling.
- The experimental servers impose an upload byte limit. That transport detail does not define the CLI’s image dimensions, output resolution or machine-wide RAM budget.

### Canonical pixel grid

Decode orientation once, including mirrored EXIF transforms. The canonical width `W` and height `H` are the source’s displayed dimensions at 1:1. A 4032 × 3024 stored image rotated 90 degrees has a 3024 × 4032 upright output. The PNG is upright without a second orientation tag. An already upright 1520 × 2688 source stays 1520 × 2688.

Use a top-left origin, x to the right and y down. Pixel centers are indexed by integer pairs. A crop uses half-open bounds. Convert Core Image’s coordinate convention exactly once at the boundary. Confirm with asymmetric corner markers. Do not use a preview, thumbnail, device scale, camera crop, screen resolution or viewer zoom as the pixel grid.

Make a canonical, unpremultiplied, sRGB RGBA8 source buffer. Honor embedded profiles through color management and assume sRGB for untagged ordinary RGB. Expand grayscale, convert supported wider-gamut inputs, and document the conversion to eight-bit output. Never reinterpret CMYK as four-channel RGBA. Preserve original source alpha separately or keep it immutable in the source buffer. Core Image bitmap render paths may return premultiplied RGB. Convert once to straight values before using the pixels as source colors. Do not divide by zero. For fully transparent pixels use a defined neutral value for inference so arbitrary hidden RGB cannot become visible. Keep originally transparent pixels transparent.

The fidelity guarantee is spatial. For opaque sRGB8 inputs, fully retained output pixels must have identical RGB bytes to their corresponding canonical input. Re-encoding a JPEG, orientation correction, gamut conversion, partial-alpha foreground reconstruction and metadata removal preclude a promise of identical source file bytes.

### Destination rules

Require an explicit new PNG path ending in `.png` case-insensitively. Its parent directory must already exist and be writable. Never mutate the input, replace an existing destination, follow an output symlink or write through a hard-link alias. Detect aliases using filesystem identity when possible, including case-insensitive volumes. Reject a dangling output symlink as occupied. Fail early before loading weights on obvious input or output errors. Recheck atomically at commit time. See section 9.

## 4. Pipeline and ownership

Use the same decode, preprocessing, inference adapters, output writer and failure handling across modes. A job owns an immutable source, a source-sized float alpha array, and an output buffer. Only the per-mode mask producer and the presence of refinement vary.

```text
parse → preflight → decode upright source
  fast        → one BiRefNet pass → restore alpha grid ────────────────────────────┐
  balanced    → one BiRefNet pass → restore alpha grid → trimap → FBA patches ───┤
  max         → BiRefNet crops → merge probabilities → trimap → FBA patches ─────┘
  → combine with input alpha → verify temporary RGBA PNG → publish → receipt → exit
```

```text
job = parse_and_preflight(argv)
source = decode_upright_srgb(job.input)
with load_birefnet() as segmentation:
    if job.mode == max:
        alpha = native_tile_probabilities(source, segmentation)
    else:
        alpha = whole_image_probabilities(source, segmentation)
release first-pass scratch and session
result = copy_of_source_for_output(source)
if job.mode != fast:
    guidance = build_trimap_once(alpha)
    if guidance.has_unknown:
        with load_fba() as matting:
            refine_unknown_pixels(source, guidance, matting, result)
    write_known_regions(result, guidance)
else:
    use_source_colors_and_mask(result, alpha)
combine_with_original_alpha_once(result, source)
verify_and_commit_png(result, job.output)
emit_receipt(job, result)
```

The combined probability map is the interface between stages. Keep it in memory as floats. Avoid an intermediate PNG, eight-bit thresholded mask, per-crop foreground composite or second full-image segmentation in Max. Finish every BiRefNet prediction and combine it before calculating distances for FBA. Tile predictions vary with context. Computing the trimap once prevents two neighboring FBA patches from getting conflicting hard foreground/background labels from independent segmentations.

## 5. Model inventory and provenance

### Exact starting artifacts

Both temporary projects contain the following matching graphs under `src/models/`. Verify size, SHA-256 and tensor descriptions before using them. Record provenance in the permanent project. Keep private test images and runtime products out of the source history.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `birefnet.onnx` | 489,482,208 | `b1e4dd500e65b4a083f70da9957d54af3b32199764acae64a3c1c10e079cf6fa` |
| `fba.onnx` | 138,918,374 | `769727885d9445b276a199b779fe792149b617b9ace5f23e750d0ae93660aa6b` |

Both graphs use ONNX IR 8 and opset 17. All public tensors below are contiguous NCHW float32. Batch is exactly one. Use input names, validate rank, extents, dtype and element count before dereferencing memory, and keep backing storage alive for the complete call.

| Stage | Direction and name | Shape | Values |
| --- | --- | --- | --- |
| BiRefNet | in `input_image` | [1,3,1024,1024] | Normalized RGB |
| BiRefNet | out `output_image` | [1,1,1024,1024] | Raw logits |
| FBA | in `rgb` | [1,3,576,576] | Original RGB in [0,1] |
| FBA | in `trimap` | [1,2,576,576] | Known background, known foreground |
| FBA | in `norm` | [1,3,576,576] | Normalized RGB |
| FBA | in `dist` | [1,6,576,576] | Six distance features in section 8 |
| FBA | out `result` | [1,7,576,576] | Alpha, foreground RGB, background RGB |

V1 general-use weights drive both segmentation paths. The patched graph contains 593 FP16 initializers. FP16 refers to model weights. Do not pass binary16 pixels to a float32 input. The working FBA export contains 193 float32 initializers. Keep its precision for the first release. Actual intermediate device precision depends on the execution provider. Do not claim both networks run entirely in FP16.

### Choice of model

The earlier V2 DIS5K experiment targeted detailed segmentation. The user observed missing subject regions and edge tint. The V1 general model is the reference for this product. Do not substitute V2, V1 Lite, a portrait-only checkpoint, a matting-only variant, an anime specialist or a similarly named background-removal model without a new evaluation. A flexible-resolution V2 export says nothing about this V1 graph’s supported shapes.

FBA predicts foreground RGB as well as transparency. That is why it can reduce a colored outline that survives a good mask. It needs guidance, and cannot rescue pixels that the caller freezes as definite foreground. See the [BiRefNet project](https://github.com/ZhengPeng7/BiRefNet), [V1 general model](https://huggingface.co/ZhengPeng7/BiRefNet), [FBA paper](https://arxiv.org/abs/2003.07711) and [reference implementation](https://github.com/MarcoForte/FBA_Matting/tree/8dd100d760186150710510ee8d78ed916cdb17a4).

## 6. BiRefNet inference

### Shared model input

For each channel use the sRGB code value divided by 255. Do not linearize the training input or reorder to BGR. Normalize with the following constants in RGB order.

```text
mean  = [0.485, 0.456, 0.406]
std   = [0.229, 0.224, 0.225]
plane[c, y, x] = (rgb[y, x, c] / 255.0 - mean[c]) / std[c]
index = c * 1024 * 1024 + y * 1024 + x
```

Request only `output_image`. Reject nonfinite logits before activation. Apply sigmoid exactly once to produce a soft foreground probability for every spatial position. For stability use `1 / (1 + exp(-z))` when z is nonnegative and `exp(z) / (1 + exp(z))` otherwise. A zero logit means 0.5. Avoid per-image min/max scaling, thresholding at 0.5, arbitrary contrast curves and inversion. The FBA output already includes its own fusion and clamping. Never apply this sigmoid to it.

### Whole-image path for Fast and Balanced

1. Retain the original full-resolution source. Resize a working copy of the entire oriented canvas to exactly 1024 × 1024 using a consistent, documented bilinear sampler. The tested native path uses a Core Image scale transform. Match its pixel-center mapping. Validate portrait, landscape and square images. There is no center crop, aspect-fit border or letterbox in this path.
2. Normalize the copy, evaluate the graph once and get float probabilities. Keep a direct path for an already square 1024 input. Ignore any embedded thumbnail.
3. Map the probabilities to `W × H` using bilinear interpolation. For output pixel `(x,y)` use `u = clamp((x+0.5)×1024/W−0.5, 0, 1023)` and equivalent `v` with y and H. Interpolate between floor and the next clamped index on both axes. Use probabilities rather than interpolating the logits.
4. Fast goes directly to the output writer with original colors. Balanced creates one full-resolution trimap from these floats. Before FBA, Fast and Balanced must have the same continuous mask for a fixed set of logits.
5. The resized copy affects inference detail. Retained source RGB comes from the canonical source. A 4K PNG exported through this path has a full-size canvas and a lower-resolution first-pass mask. Do not describe that as 4K segmentation.

## 7. Max mode geometry and stitching

### Tile layout

Process one 1024-square input at a time. Use at least 192 pixels of overlap where adjacent tiles exist. The largest step is 832. This is the geometry of the reviewed native tiled prototype. Layout depends solely on the oriented dimensions. Plan x and y independently.

```text
origins(L):
    require L > 0
    if L <= 1024:
        return [-floor((1024 - L) / 2)]
    span = L - 1024
    gaps = ceil(span / 832)
    return [floor((span * i + floor(gaps / 2)) / gaps) for i in 0..gaps inclusive]
```

Do the products in wide integers. Use integer ceiling division for positive operands. Zero is the first origin on a long axis and `L−1024` is the last. This avoids a thin extra crop at the edge. On a short axis pad symmetrically, with the odd extra pixel on the trailing side. Read outside the image using nearest edge replication. Only valid original coordinates ever contribute to output. Do not stretch a short side. Use the Cartesian product of the two origin arrays in y-major, then x-major order.

| Oriented W × H | x origins | y origins | Calls |
| --- | --- | --- | ---: |
| 700 × 1300 | −162 | 0, 276 | 2 |
| 1024 × 1024 | 0 | 0 | 1 |
| 1025 × 1025 | 0, 1 | 0, 1 | 4 |
| 1520 × 2688 | 0, 496 | 0, 832, 1664 | 6 |
| 3840 × 2160 | 0, 704, 1408, 2112, 2816 | 0, 568, 1136 | 15 |
| 4096 × 4096 | 0, 768, 1536, 2304, 3072 | same as x | 25 |

This first implementation favors coverage. It can perform redundant work for images just above 1024 pixels. Any future shortcut must retain the 1:1 input grid and be measured against the baseline. A 1024-square input contains 1,048,576 spatial samples. An equal-area rectangle cannot be fed directly to this fixed graph.

### Exact source mapping

For each tile origin `(ox,oy)` and local integer position `(u,v)` in `[0,1024)²`, the global position is `(ox+u, oy+v)`. Read pixel `clamp(oy+v,0,H−1)×W + clamp(ox+u,0,W−1)`. Never round-trip through a normalized coordinate, browser canvas, scaled image, JPEG or image generator.

When writing probabilities, skip padding before computing the output index. Valid local x is `[max(0,−ox), min(1024,W−ox))`. Use the analogous range for y. Write to `(oy+v)×W + ox+u`. Read a tile from the same immutable source each time. Avoid storing every tile and every logit plane.

### Probability merge

Keep two zeroed source-sized float arrays for weighted probability and accumulated weight. Do not feather the source pixels. Taper a boundary only when another tile extends beyond that boundary.

```text
weight(local, origin, length):
    d = 192
    if origin > 0:             d = min(d, local + 1)
    if origin + 1024 < length: d = min(d, 1024 - local)
    f = d / 192.0
    return f * f * (3 - 2 * f)

for every valid prediction:
    w = weight(u, ox, W) * weight(v, oy, H)
    index = (oy + v) * W + ox + u
    sum[index] += w * foreground_probability[v,u]
    coverage[index] += w

for every source index:
    require finite(sum[index]) and finite(coverage[index]) and coverage[index] > 0
    alpha[index] = clamp(sum[index] / coverage[index], 0, 1)
```

Reuse the sum array for the normalized result and release coverage before matting. Real image borders keep full weight. The positive taper avoids uncovered corners. Normalize by the actual total even when more than two tiles cover a pixel. Keep accumulation order stable. Never take the brightest prediction, paste the last tile over earlier tiles, or blend already composited foregrounds.

### Expected limitations

A close crop can resolve a narrow gap missed by whole-image inference. A crop containing only a sleeve or a piece of wall can also lose subject context. Blending spatially aligned predictions reduces discontinuities. It cannot correct every mistaken classification. A seamless identity reconstruction is a geometry requirement. Perfect semantic segmentation is a separate quality evaluation. If an entire limb, group member or product disappears in Max, record the failure and investigate context before changing the global path. No silent fallback, extra global pass, per-image manual adjustment or hidden change in resolution.

## 8. Trimap and FBA Matting

### Global guidance

FBA runs after BiRefNet for Balanced and Max. The inputs are the original RGB image and a three-state map that tells FBA where it may change transparency. The two known states are hard constraints. Do not allow a patch-local threshold to overrule the shared guidance.

Use the prototype thresholds and radius as the initial baseline. All distances use original image pixels. Let `p` be the continuous, source-sized BiRefNet map. Let `distance(S)` be the per-pixel distance to the nearest member of S, with zero inside S and a large positive distance for an empty seed set.

```text
radius = clamp(0.009 * max(W,H), 8, 40)
toPossibleForeground = distance(p >= 0.04)
toPossibleBackground = distance(p <= 0.96)

if toPossibleForeground > radius: known background
else if toPossibleBackground > radius: known foreground
else: unknown
```

Equivalently, a region must be sufficiently far from contrary evidence before being frozen. The inequalities at the thresholds are inclusive. At exactly the radius the pixel remains unknown. Radius can be fractional. Avoid rounding it to a percentage of a model patch. Release the first two distance maps when the three states have been assigned.

The native reference approximates Euclidean distance with forward and backward raster scans, horizontal and vertical cost 1 and diagonal cost √2. Seed pixels begin at zero and all others at 100000. In the forward scan consider left, upper-left, up and upper-right, respecting bounds. Reverse these neighbors for the backward scan. The upstream Python code uses an exact Euclidean distance transform. Record the approximation when comparing reference accuracy. Do not silently change distance algorithms mid-comparison.

### Channels and order

Compute full-frame distance maps `dBG` and `dFG` from the two final known regions. Freeze these maps and the trimap before processing patches. All model input patches sample those same maps, including context supplied outside each patch’s owned area.

| Pixel state | Trimap channel 0 | Trimap channel 1 | Final rule |
| --- | ---: | ---: | --- |
| Known background | 1 | 0 | Set predicted alpha to 0 |
| Unknown | 0 | 0 | Let FBA decide alpha and estimate foreground RGB |
| Known foreground | 0 | 1 | Predicted alpha 1, retain source RGB |
| Invalid | 1 | 1 | Fail the job, do not guess |

For each distance field and each scale σ in `[6.4, 25.6, 51.2]`, compute `exp(-0.5 × (distance / σ)²)`. Lay out the three background channels first, then the three foreground channels. A zero distance produces 1 for all three scales. With no seed of one type, that side’s distance features are zero. Generate features on demand for the current patch to avoid six extra full-frame planes. Reuse the same normalization as section 6 for `norm`. Pass unnormalized RGB values in [0,1] separately as `rgb`.

### Patch layout

1. The exported FBA model accepts 576 × 576. Give it a 64-pixel border of context on all four sides. Each call owns at most a 448 × 448 central region. Its neighboring input patches overlap by 128 pixels. This grid is deliberately independent of the BiRefNet grid.
2. Enumerate central origins `(x,y)` at multiples of 448, beginning at zero. The owned rectangle is `[x,min(x+448,W)) × [y,min(y+448,H))`. Cover the last partial row and column. Never change their dimensions to fit the network.
3. If no unknown pixel lies inside that rectangle, apply the known-region rules without inference. The model need not load at all when no patch needs refinement. An all-unknown map still goes through FBA with both known channels clear.
4. For model coordinate `(u,v)`, read the source and guidance at `(clamp(x+u−64,0,W−1), clamp(y+v−64,0,H−1))`. This preserves 1:1 scale. The source includes original color, never an already-masked cutout or a previously refined neighbor.
5. Run the four named inputs together. Check all seven output planes and confirm the dimensions. The graph already computes the FBA fusion described by the paper. Use channel 0 as straight alpha, channels 1–3 as straight foreground RGB. Channels 4–6 estimate background RGB and are not part of the output image. Do not reapply fusion or an activation.
6. For a global pixel `(i,j)` in the owned area, the patch offset is `(j−y+64)×576 + (i−x+64)`. Read only the owned center. Never write the context border. Each global pixel has exactly one FBA owner. Do not average old and new foreground colors across patches.
7. Hold the trimap immutable for the whole traversal. If storage is reused, keep the input channels derived from frozen guidance. Avoid using a previously predicted alpha as a known label for the next patch. Keep an immutable source buffer for sampling until the last patch completes.
8. Handle nonfinite values as inference failure and clamp valid values to [0,1]. Skip work on definitely known regions without relaxing constraints on unknown ones. If a required patch fails, discard the entire pending output.

This order keeps the two model sessions sequential, sees surrounding evidence on both sides of each boundary and avoids generating independent trimaps in Max. It also makes the FBA implementation common to both higher-quality modes. A different margin, blending policy or global context pass requires a measured comparison, including patch boundaries and cost.

## 9. Color, alpha and PNG publication

### Pixel rules

Use straight color in the final PNG. Let `Ain` be the source alpha byte, `m` the predicted foreground coverage, and `F` FBA’s foreground color. Keep straight output color and coverage separate up to encoding.

```text
alpha8 = round(Ain × clamp(m,0,1))
if alpha8 == 0:
    output = (0,0,0,0)
else if fast or known foreground or m == 1 or alpha8 == Ain:
    output = (source straight RGB, alpha8)
else:
    output = (round(255 × clamp(F,0,1)), alpha8)
```

Use round-to-nearest with positive half ties upward. This defines one rounding boundary. Preserve source RGB when quantization makes a near-opaque result fully opaque. The `alpha8 == Ain` guard is a proposed hardening of the prototype. Do not square incoming transparency by applying it twice. Never increase source opacity. Fast preserves source RGB wherever alpha survives. Balanced and Max may correct partially covered foreground RGB to remove the former background contribution. A correctly refined translucent edge can differ from the source RGB. Restrict corrections to uncertain pixels. Do not globally desaturate, replace a particular hue, shrink the entire contour or erase small disconnected details to hide fringing.

Encode one nonanimated, upright, truecolor RGBA8 PNG with an appropriate sRGB declaration. Preserve the entire transparent canvas. Include no checkerboard, composited matte, source thumbnail, GPS, generation prompt, source orientation, path, clock, host identity or private source chunks. Choose a straight-alpha encoder or adapt explicitly if an API requires premultiplication. Round-trip semitransparent fixtures to catch double multiplication and dark halos.

### Safe file publication

1. Keep the source read-only. Validate the destination before expensive work. Use a unique, exclusively created regular file in the destination directory with restrictive permissions. Keep the eventual name unoccupied until completion.
2. Finish encoding and check every write, encoder status, flush and close. For a large output prefer a file-backed encoder to an additional full in-memory encoded copy. Inspect the completed file with ImageIO or a PNG reader. Verify signature, one image, dimensions, four channels with alpha, valid decode and orientation. Verify the pixel invariants in fixtures independently of the encoder.
3. Publish with an atomic no-replace operation on the same filesystem, such as `renameatx_np` with `RENAME_EXCL` on macOS. If the filesystem lacks that guarantee, fail safely or use an equivalently exclusive publication method. An existence check followed by ordinary rename is racy.
4. A concurrent writer winning the destination name is a normal conflict. Never replace its output. Clean up only the temporary entry owned by this job. On a handled cancellation or pre-publication failure remove it and return nonzero. A forced kill can leave an orphaned temporary file. Never delete arbitrary similarly named files on startup.
5. Keep paths relative to opened directory handles where practical. Use structured lifetimes for Core Foundation references, file descriptors, memory mappings, tensors and previews. Signal handlers set a cancellation flag. Observe the flag between tiles and before commit. Do cleanup in normal execution, outside the signal handler.
6. Release image and inference buffers after publication and exit. A successful job emits one receipt. Never leave a partially written final path, silently switch formats or report success after a failed encode.

## 10. Native runtime and resource management

### Reference stack

- Compile an arm64 C++20 CLI with Objective-C++ for Apple APIs. Start at macOS 14. Use Foundation, ImageIO, Core Graphics, Core Image, Core ML, Metal and the system dependencies needed by the static runtime. Avoid a GUI application bundle.
- Reuse the pattern from FrameTag’s signing and packaging tools. The experiments linked ONNX Runtime 1.22 headers and a static arm64 library. Register the CoreML execution provider with `ModelFormat=MLProgram`, `MLComputeUnits=CPUAndGPU` and `RequireStaticInputShapes=1`. The prototype used four intra-op CPU threads, disabled memory-pattern planning and disabled the CPU arena. Use those as a starting point and measure changes.
- Metal-backed Core Image handles input rasterization and the whole-image resize. Core ML may schedule supported model partitions on CPU and GPU. ONNX Runtime can execute unsupported partitions on CPU. Successful registration alone does not establish that the model ran wholly on the GPU. Profile operator placement and CPU/device transfers on a development build. Do not report an all-GPU run on the basis of a Metal decode log.
- Keep a CPU path for an unavailable device or unsupported provider initialization if the same graph can run correctly within available resources. A CPU decode must obey the same orientation, color and grid rules. Report a provider fallback in diagnostics. Keep the algorithm and mode unchanged. Do not swallow invalid model hashes, shape mismatches, allocation failures or numerical errors as a provider retry. Never return a Fast result on FBA failure.
- Reuse one session across all tile calls in a stage. Load the next stage after the first session and large scratch buffers are released. Use scoped autorelease pools in loops. Keep each Ort environment alive until every dependent session and tensor has gone out of scope. Initialize runtime objects lazily. Check help, parse errors and normal process teardown for destructor crashes.

### Working set

Let `P = W × H`. Each RGBA8 image and each single-channel float32 plane costs `4P` bytes. At 3840 × 2160 each is about 31.6 MiB. Two full-resolution merge planes use about 63.3 MiB. The normalized BiRefNet input alone uses 12 MiB. The four FBA input tensors contain 14 float32 channels, about 17.7 MiB per patch. Model activations, weights, compiler allocations and device buffers are extra and can dominate.

- Use a single tile’s input, result and scratch at any time. Do not run the six or fifteen evaluations in parallel. Store only axes, the source, current outputs and necessary reduction planes. Iterate FBA jobs from the trimap without retaining an array of RGB patches.
- Avoid retaining a segmentation session plus FBA weights plus the entire compiled graph cache unnecessarily. Measure actual peak memory on the target Mac. Record wall time, machine memory, pressure and system swap separately. Total OS swap use is not a per-process memory figure.
- No fixed RAM rule belongs in CLI Lint. Coordinate memory-intensive work at the caller. On resource exhaustion fail cleanly with stage information. Do not count on swapping to save device allocations. Do not downscale Max or skip FBA to finish.
- No idle model server, repeated runtime download, hidden setup step, Python environment, browser, external dylib tree, helper install or persistent image cache for ordinary use. OS-managed Core ML caches may exist. They are disposable, must not contain user images and must never be needed for first launch.
- Make repeatability measurable. Use a fixed crop order, input normalization, output rounding and graph choice. Pin the model artifacts. Floating-point kernels and provider placement can vary. Never promise byte-identical PNGs on every machine without evidence. Check both decoded pixels and encoded bytes independently.

## 11. Build, packaging and distribution

### Repository layout

Create the implementation in `cli-bgone`. Keep the project self-contained. The following tree describes ownership. Combine small implementation files when that makes the code easier to follow.

```text
cli-bgone/
  SPEC.md
  README.md
  NOTICE.txt
  Makefile
  .gitignore
  .github/workflows/verify.yml
  src/
    main.cpp                 argument parsing, orchestration, diagnostics and receipts
    image.mm                 ImageIO, Core Image, Metal, color and orientation
    models.cpp               mapped payloads, Ort sessions, tensor checks
    birefnet.cpp             normalization, whole-image pass and tiled inference
    tiles.h                  integer geometry and accumulation
    matting.cpp              trimap, distances, FBA patch guidance and output
    png.mm                   PNG verification and exclusive publication
    img/logo.svg
    models/                  locally prepared ONNX files and tracked provenance manifest
  tools/
    build.py                 build entry point
    package_macos.py         self-contained Mach-O packager
    dependencies.py          checksummed dependency preparation
    export_fba.py            build-time export when necessary
    prepare_birefnet.py      build-time graph transformations when necessary
  tests/                     unit, fixture, integration and packaged CLI checks
  .build/                    ignored toolchains, downloads, objects and optional CI tooling
  dist/bgone                 ignored final signed executable
```

Use `src/img` for the logo. There is no need for an external helper binary or `src/binaries` in this design. Place downloadable build dependencies under `.build`. Keep manifests, hashes, licenses and preparation scripts in source control. Do not use a sibling-project import, symlink to a prototype, shared runtime installer or absolute developer path.

### Build procedure

1. Read current [FrameTag](https://github.com/chrisquices/cli-frametag), [GreyMatter](https://github.com/chrisquices/cli-greymatter) and [MetaMorph](https://github.com/chrisquices/cli-metamorph) build and documentation patterns. Copy only relevant techniques and adapt locally. Identify the package format, resource lookup and signing order before implementing a new one.
2. Provide a reproducible build command such as `python3 tools/build.py` or `make build` from the project root. Support a clean Apple silicon checkout with documented Xcode Command Line Tools and build-time Python prerequisites. Separate optional weight conversion dependencies from ordinary compilation. Prepare inputs in staging, verify digests before extracting or loading, and reject HTML error pages, partial assets and Git LFS pointer text.
3. Fetch dependencies only during explicit build preparation, with TLS verification and pinned SHA-256. Reject unsafe archive paths. Record the upstream URL, revision, artifact name, transformation, byte count, digest, license and required notices for every embedded payload. A documented offline build using already verified assets must not reach for another checkout.
4. Use matching arm64 ONNX Runtime headers and static library. The prototype uses the [1.22 arm64 archive](https://cdn.pyke.io/0/pyke:ort-rs/ms@1.22.0/aarch64-apple-darwin.tgz) with SHA-256 `00fbfd6f08bac2a4e28c66723af900d58d1b4b1c73efba6290637cd3019883d5` and [1.22 header package](https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/1.22.0/microsoft.ml.onnxruntime.1.22.0.nupkg) with SHA-256 `d571e63a2329baacb713f441e65ad75284de354db6e1ac435fe4bebbb417986a` per FrameTag’s build recipe. The local static archive hashes to `e5c83560aa9e88afa39d9dca9fb5f5a767e28adb5458d1c36fe0357131b6af8b`. Verify Core ML symbols are present. Include the appropriate third-party notices.
5. Build the C++20 host with arm64, the agreed minimum macOS target, ARC for Objective-C++ and optimized release flags. Link system frameworks and static non-system code. Reserve load-command space before packing. Ensure the pre-pack link leaves signing until after payload insertion. Retain a debuggable build separately.
6. Reuse the proven local `package_macos.py` technique. The reference packs named `LC_NOTE` payloads `birefnet` and `fba` outside mapped application segments, aligns data to 16 KiB, moves link-edit data and fixes file offsets before signing. Reject unsupported load commands or malformed layouts instead of guessing offsets. Enforce the stricter decimal product size limit in addition to format limits. No runtime downloading, separate model directory, concatenated unsigned tail or model extraction into the current directory.
7. Resolve the running executable independent of working directory, map it read-only and validate note names, uniqueness, file bounds, sizes, checked offsets, overlap, integrity and graph descriptors. Keep mapped storage alive while ORT might refer to it. Avoid eagerly copying both graphs. Fast must not initialize FBA. Loading a corrupt payload must fail clearly.
8. Build to a temporary path, sign the fully assembled executable and verify before atomic placement into `dist/bgone`. A local ad hoc signature is a suitable development baseline. Describe actual signing and distribution status accurately. Ad hoc signing does not establish Developer ID signing or notarization.
9. Run `codesign --verify --strict dist/bgone`, `file dist/bgone`, `otool -L dist/bgone` and `stat -f %z dist/bgone`. Verify the binary is a regular standalone executable, is arm64 macOS PIE and uses only allowed system libraries and load paths. Test a copy launched outside the checkout from a directory with spaces and no network. Test a real image as well as help.
10. Keep the two model artifacts out of ordinary Git blobs. Prefer a pinned build-time source and reproducible transformations or a verified access-controlled artifact source where distribution rights require one. A checkout containing only instructions to obtain files from a private temporary folder does not constitute a completed build.

### Rights and publication

The V1 ONNX repository lists MIT. Check the source model, conversion and dependencies independently. The FBA source is MIT, while the [authors’ model notice](https://github.com/MarcoForte/FBA_Matting#models) limits use and distribution of the Adobe-trained weights to noncommercial purposes. A mirror’s code-license label does not remove model terms. BGone is intended here for personal use.

Keep code licensing, model licensing and licenses on bundled components distinct in `NOTICE.txt` and the README. Preserve upstream notices for copied source. Check the applicable terms before distributing model data or a binary containing it. Publish the source and build instructions without bundling third-party weight files in Git. A public repository and profile card do not require a hosted binary. If redistribution of a built artifact has not been cleared, use a source download and state which local model preparation is needed. Never claim unrestricted commercial use or upload private photos to demonstrate the build.

## 12. Integration and comparison tools

### Caller responsibilities

BGone is a finite job. A human, Paragon or any agent can invoke it directly with an argument array, without a shell, SDK, API token or GUI. The caller specifies a unique destination, checks process completion and reads the receipt. The executable does not modify a library, take over the user’s original, perform an automatic upload or assume that an application is present.

For repeated application requests, a caller can store the output and associate it with source content identity, requested mode, model digests, processing recipe and actual result path. Renaming a source need not invalidate the work. A change to pixels, settings or recipe can. Reuse the saved PNG for subsequent previews. Do not rerun inference on every zoom, hover, page refresh or search. Schedule expensive jobs serially and release memory between them. An app can regenerate a missing derivative on demand. The application owns retention, invalidation, search and deletion.

### Separate disposable playground

**Build this after the packaged CLI is ready.** The user wants a polished local tool for exercising the real command. Put it outside the BGone repository, in a separate throwaway directory such as `bgone-playground`. Keep it out of the CLI’s source, package, initial commit, release artifact and GitHub profile assets. Preserve both experimental projects, ports and saved runs. Pick a free loopback port, for example 17875 if available. Provide the actual clickable address and an easy local start/stop method.

**Architecture.** A small Node or Python loopback server and local HTML, CSS and JS are sufficient. Serve everything locally. Point the service at the built `dist/bgone` by resolved path. Use the exact same binary for all three modes. Never run model inference in the browser, load the ONNX files from the demo, branch on a developer directory or use a hosted image service. Build the UI as a real application someone can use for hours of comparisons.

1. **Intake.** Use one centered, image-led workspace with a large drop target, a keyboard-operable file chooser and a short hint. Allow a drop anywhere. Take the first item only. Reject a folder, animation or unsupported file clearly. Begin automatically on a valid drop. No separate process button. Permit the same file to be selected twice.
2. **Mode selection.** Use a compact three-way Fast, Balanced, Max selector. Start in Balanced. Give each a brief plain-language explanation. Explain Max’s extra time and show estimated tile count from oriented dimensions. Never switch automatically. A mode change with an active image requests that result immediately, reusing a completed result where available.
3. **Layout.** Use all available vertical space. No tall top bar. Let the image determine the fitted aspect ratio. Keep a compact controls and timing strip at the bottom. Preserve generous space for the content, clear labels, restrained typography, accessible contrast and consistent loading, error and idle states. Fit portrait, landscape, wide, small and high-density displays.
4. **Comparison.** Render original and result at the same computed geometry with the exact same transform. A thin, fixed-size divider and small before/after labels sit above the image. Track pointer x immediately on entry or movement inside the comparison area. No click required. Freeze the last position on exit. Include a focusable range control with keyboard support and touch dragging.
5. **Inspection.** Wheel zoom anchors to the pixel under the cursor. Prevent browser scrolling over the viewer. Middle-button press and drag pans both image layers together, with pointer capture and release on cancel or blur. Suspend hover motion during pan. Keep the divider, text and handle at constant display size. Clamp pan to valid bounds and provide a fit/reset action. Preserve zoom, pan and split across mode changes for the same input. Reset them on a new file. Changes to view state must cause zero CLI launches.
6. **Transparency.** Show a neutral checkerboard by default. Allow light, dark or solid preview surfaces for checking edges. These are viewer-only choices. Never change the PNG or add a CLI background replacement feature. Show the full canvas. Offer the exact PNG as a download without canvas recompression.
7. **Replacement and cancellation.** Show the replacement preview immediately. Use a monotonically increasing job identifier. Cancel stale queued work. Abort or terminate an obsolete child cleanly, await exit and release its files before starting the next expensive process. If cancellation is still pending, show that explicitly. An aborted fetch alone does not stop a native child. A stale success, exception or delayed decode may never overwrite a newer image. Enforce one active child across tabs.
8. **Local service.** Bind only to loopback. Restrict host, origin, methods and content types, use an unguessable session token or same-origin request header without cross-origin grants, and cap streamed uploads. Validate mode against the three allowed strings. Create private job directories and server-generated paths. Never accept an arbitrary executable, shell command, output path or unrestricted filesystem read from the client. Spawn with a literal argument list. Remove temporary artifacts on cancellation, expiry and shutdown. Keep user-saved downloads intact.
9. **Results.** Validate child exit, receipt, file type and dimensions. Render the returned artifact. Distinguish elapsed wait, startup, BiRefNet, FBA and total time where the actual executable exposes measurements. If it only provides end-to-end time, show that and leave unmeasured phases unavailable. Do not fabricate progress percentages. Display a running timer and clear status during a long Max run. Give the user a way to cancel. Display the entire diagnostic in a selectable, scrollable area without exposing unrelated environment details.
10. **Practical comparison.** Keep completed results by input content, mode and binary identity for the local review session. Support revisiting a saved result without another inference. Reopening a viewer should not silently start an expensive job. Do not mix results from different test files. No third-party analytics, remote scripts or external fonts.

Verify intake, replacement during an active run, rapid changes, cancel, failure recovery, the last pixel at maximum zoom, keyboard operation, identical overlay geometry, mode reuse, download identity and cleanup. Exercise actual file drag/drop in a real browser when testing the playground. Use local test assets and authorized machine time. Keep long GPU runs deliberate. Demonstrate that the production binary is the process doing the work.

## 13. Evidence and performance

### Local technical references

Two private development projects provide working examples if they are still present on the development Mac. Read them in place. Treat their code, logs and locally prepared models as reference materials. Neither server, script collection nor folder is a dependency of the shipped product. Keep the projects intact. The product contract in this document is authoritative.

| Project | Useful evidence |
| --- | --- |
| `cli-bgone-tmp` | Whole-frame BiRefNet, FBA stage, image decoding, static runtime link, exported artifacts and original run log |
| `cli-bgone-tiled-tmp` | `src/tiles.h`, `src/main.mm`, `tests/tiles.cpp`, native mask merge, FBA export, run log and working saved-result viewer |
| `cli-frametag` | Build-time dependency verification, native packaging, repository structure and a README reference |
| `cli-metamorph` | Source-first download documentation, verification workflow, test organization and GitHub profile card |

### What was measured

Reference input was an upright 1520 × 2688 still. The Mac had 18 GB of unified memory. Timings are derived from the marked cumulative clocks in the two logs. They are individual observations, not speed targets or estimates for other machines.

| Phase | Whole-frame first pass + FBA | Max with six BiRefNet tiles |
| --- | ---: | ---: |
| Decode and preparation up to first marker | 0.427 s | 0.167 s |
| BiRefNet load | 10.509 s | 7.687 s |
| BiRefNet stage after load | 60.233 s | 617.371 s |
| Transition and FBA load | 8.141 s | 4.973 s |
| FBA stage after load | 20.711 s | 7.915 s |
| Encode and save | 0.149 s | 0.171 s |
| **Total** | **100.170 s** | **638.284 s** |

The first run encountered a Core ML pooling conversion error and FBA ran on CPU. The corrected FBA graph later initialized under Core ML. The tiled log did not report the same fallback. These are not controlled same-backend performance comparisons. Stage times include host work. Do not attribute the difference in FBA timing to tiling or guarantee a particular speedup. A corrected whole-frame benchmark and Fast timing remain to be measured.

Max performed six segmentation calls and spent most of its time there. The tiled prototype binary measured 651,290,720 bytes after signing. The two network files total 628,400,582 bytes. These numbers describe different quantities from peak resident memory. The reported system swap during the run included other applications. No isolated peak working set was established.

The prototype’s source-size checks found all fully opaque output pixels matched the corresponding source colors for that test PNG. The user observed an improvement in narrow openings with Max. This supports offering an opt-in high-detail path. Validate against a varied corpus before making general quality claims.

### Performance work in order

1. Establish the same-build baseline for all modes on the same inputs with the same active provider policy. Record Mac model, chip, RAM, OS, toolchain, runtime, model hashes, signed size and machine pressure. Separate first launch from subsequent runs. Report sample count, median and range. A single observation is a single observation.
2. Break out decode, asset mapping, session initialization, preprocessing, individual BiRefNet calls, transfer and merge, guidance, FBA initialization, total and per-patch refinement, encode, verification and wall clock. Count BiRefNet calls, candidate FBA patches, unknown patches and skipped patches. Keep timings out of the stable result payload.
3. Profile slow segmentation first. Inspect Core ML partition boundaries, unsupported operations, host-device copies, repeated allocation, hidden casts, compiler startup and per-tile memory release. Compare on equivalent workloads. A small fast FBA stage is a poor target for optimizing a long Max job.
4. Optimize reuse of existing buffers, mapped data and sessions before graph changes. Verify memory does not grow with each completed tile. If evaluating a different graph export, check logits, final alpha and edge color on the same crops first. Do not silently reduce resolution, exchange weights, omit difficult regions or introduce multiple concurrent copies.
5. Include small, near-boundary, portrait, landscape, UHD and 4096-square fixtures. Report actual dimension, tile count, failure or success and measured cost. Reduce routine CI inference to small smoke fixtures. Reserve long benchmarks for a deliberate performance run. A nominal 600-second deadline would have cut off the observed Max job.

## 14. Verification and acceptance

Add a real automated suite at the end of the implementation. Keep deterministic CPU checks quick and separate from signed-package integration, device-specific inference and human visual review. Provide one documented test entry point and report anything that did not run. Neither successful compilation nor a passing help probe establishes model correctness.

### A. Parser, contract and storage

- Exercise both help spellings, output sections, example parsing, exact unknown-option punctuation and newline, no args, missing operands, duplicate flags, mixed help, empty values, extra paths, `--`, Unicode, whitespace, Unicode normalization, a literal dash-prefixed name and shell metacharacters.
- Verify that omitted mode and explicit Balanced resolve to the same plan. Instrument model creation to prove Fast does not create any FBA session. Confirm no numerical or GPU work for CLI usage errors.
- Parse the exact JSON receipt with a separate parser. Check paths with quotes and backslashes, dimensions, field types, one-line framing, effective mode, tile count and clean stdout on errors.
- Exercise valid formats and malformed files, misleading extensions, truncated data, all eight EXIF orientations including mirrors, transparent and partially transparent PNGs, grayscale, ICC profiles, unsupported color models, animations, multi-page containers, folders and oversized headers.
- Ensure no data loss when source and destination coincide, differ only by case, alias through links, or compete in a race. Test missing parents, read-only output directories, existing empty files, failed encoder, short writes, insufficient space, invalid graph, cancelled work and no final file on failure. Compare source and pre-existing destination checksums before and after.

### B. Geometry and arithmetic without model inference

| Check | Pass condition |
| --- | --- |
| RGB input | Constant black, white and primary-color pixels produce the expected planar float values, with no BGR swap or double normalization. |
| Activation | Logits of zero give 0.5. Large signed logits approach the correct extrema. Reject infinities and NaNs. |
| Resampling | Hand-computed corners, center pixels, stripes, 1-pixel axes and odd dimensions match the section 6 mapping. Input RGB remains immutable. |
| Tile origins | Match every row in section 7. Include 1 × 1, 1023, 1024, 1025, exact step boundaries and a narrow last strip. Check both orientations. |
| Coverage | Every output index has positive finite weight. No padded prediction contributes. Real outer edges remain covered. No off-by-one on the final row or column. |
| Identity | Use coordinate-coded synthetic input with a fake predictor returning its input at every local position. Check source index equality and reconstruction at every pixel. Use an independent checkerboard and single-pixel impulses straddling every join. Require exact binary reconstruction and bounded float rounding in continuous planes. |
| Disagreement | Give adjacent mock tiles opposite predictions. Verify the expected weighted ratio at selected coordinates, including four-tile intersections. No horizontal or vertical mirroring. |
| Guidance | Verify exact 0.04 and 0.96 boundary cases, distance zero, diagonal cost, radius equality, empty classes, all-known, all-unknown, trimap channel order and all six scale values. |
| Patch ownership | Count writes. Each pixel belongs to exactly one FBA center. Validate 447, 448, 449, 575, 576 and 577 pixel sides. The outer context is read-only. All-known centers skip inference. |
| Composition | Known background is transparent. Known foreground preserves original opacity. Alpha never increases. A source alpha of 128 and matte 0.5 yields 64. Verify corrected RGB is used only where permitted. |
| Repeatability | Reversing independent FBA traversal must not alter guidance or yield a different result from mutable source reads. Fixed traversal must be stable in CPU-only fixtures. |

Use the working geometry test as an example. Its coordinate method and checkerboard checks covered 1 × 1, 700 × 1300, 1024 × 1024, 1025 × 1025, 1520 × 2688, landscape and portrait UHD, 4096 × 4096 and 3713 × 1079. Add explicit tests for ownership and pad exclusion. A test that merely asserts output dimensions misses shifted rows and duplicated columns.

### C. End-to-end and visual acceptance

- Verify the graph checker, input metadata, output shapes and initializer digests before running real inference. Test each shipped execution path with an authorized fixture. Detect silent provider fallback. Confirm actual network outputs contain finite values and useful nonconstant alpha on a known foreground fixture.
- Compare runs on a clean copy of the signed executable in an empty directory, offline with no model sidecars. Repeat selected cases on the same device. Count differing alpha values, maximum absolute error, foreground RGB differences, encoded PNG hashes and decoded pixel hashes separately. Document variation honestly. No CI lint rule for floating-point determinism.
- Build a small, rights-cleared, diverse review set. Include one person, groups, animals with fur, product handles, thin gaps, separated fingers, wispy hair, lace, patterned clothing, illustrations, anime, photo-like generated images, clutter, similar subject/background colors, transparent inputs and subjects touching the frame. Include a uniform scene and an unclear subject. Do not tune a rule to a particular person, photograph or backdrop.
- Inspect on transparent checkerboards and light and dark preview surfaces at 1:1 and at zoom. Review retained details, missing foreground, residual background, color spill, partial transparency, accidental cut-throughs and model or patch boundaries. Check the entire image as well as crops. Keep each foreground group intact as the intended target.
- Where reference mattes exist, report alpha MAE or SAD, boundary error, gradient and connectivity measures with normalization stated. Compare composites against multiple neutral backgrounds. For small openings record how much of the true background remains opaque. For semitransparent strands record foreground loss too. Evaluate changes on held-out images. Do not present an invented universal score or a single photo as proof.
- Compare all modes on identical source pixels. Balanced should address edges where a raw mask alone leaves mixed colors. Max should be evaluated for recovered fine openings, any loss of global context, and visible joins. Keep visual approval with the user. Log difficult scenes and performance separately. Preserve honest failures and do not modify the source to make the demonstration look better.

### D. CLI Lint and packaging

Inspect the live [CLI Lint rules](https://github.com/chrisquices/cli-lint/tree/main/rules) before building. Run all applicable rules on the final project, repair every violation in BGone and rerun until clean. Never alter the linter to pass, omit a failing category, check only the source tree or report an unexecuted check as passing.

- Structure checks require real `src`, `src/img`, `src/img/logo.svg`, `tools` and `tests`. Ignore `.build/` and `dist/`, keep generated outputs untracked and remove broken or external symlinks and unresolved LFS pointers.
- Source checks forbid developer-specific paths, hardcoded Homebrew locations, sibling dependencies, credentials and private keys, insecure downloads, TLS bypass, remote command piping, runtime installation, runtime dependency fetching and privilege escalation.
- Check the actual signed `dist/bgone` for single-executable layout, size, platform, arm64, PIE, valid signature, system-only dependencies, safe rpaths, no injected loader environment, no writable executable segments and no executable stack.
- Check behavior after packaging. Help must work standalone. Verify clean matching help, proper Usage, Options and Examples sections, distinct options, documented examples and both aliases. Check the standard invalid-flag result in section 2.
- Stage intended source files in Git before tracked-file checks. Review the index for private images, local paths, model data, archives, compiled outputs, logs and secrets. Use CLI Lint from a disposable tooling checkout during verification and in CI. It must never be necessary for a user to install it to run BGone.

A direct verification pattern for the implementation agent, run from the actual `cli-bgone` root after implementation and staging, follows. Inspect current rules for additional requirements first. The checkout is disposable. CI should obtain the current main branch afresh.

```sh
set -eu
mkdir -p .build
git clone --depth 1 --branch main https://github.com/chrisquices/cli-lint.git .build/cli-lint
run_bgone_rules() {
  for group in "$@"
  do
    for rule in ".build/cli-lint/rules/$group/"*.py
    do
      case "${rule##*/}" in _*) continue ;; esac
      python3 "$rule" .
    done
  done
}
run_bgone_rules structure source
make build
run_bgone_rules binary behavior
make test
```

If an isolated lint checkout already exists, refresh it safely or use a clean verification workspace. No sibling checkout prerequisite. Run on a real Apple silicon macOS runner. Record the rule revision, signed size, architecture, tests and command outcomes. If a command fails early, repair the cause and repeat the complete sequence.

## 15. Implementation sequence

This is the delivery handoff for the agent building BGone. The present deliverable is this specification. Work from the first-release contract above. The temporary experiments are evidence and source material only.

1. **Inspect.** Read this document, applicable repository instructions and current CLI Lint rules. Check the target directory and existing work before creating files. Preserve this specification. Review the CLI family’s native packaging, documentation, logos and CI. Keep the task focused on BGone.
2. **Establish the build.** Create the repository layout, ignore generated files, pin dependencies, verify weight provenance and hashes, implement standalone packaging and confirm the signed executable can find both payloads outside the checkout. Include notices and a clear build recipe.
3. **Implement the native workflow.** Make the help and error contract work without loading models. Implement orientation-aware decode and safe PNG publication. Build Fast first to establish the common BiRefNet path. Add the full-resolution trimap and FBA for Balanced. Add the native tile producer for Max, reusing the same refinement and writer. Verify the default and the counts, including skipped FBA patches. Keep the binary independent of any viewer.
4. **Create the README.** Start from the actual [MetaMorph README](https://github.com/chrisquices/cli-metamorph/blob/main/README.md) in the user’s GitHub account. Compare [FrameTag](https://github.com/chrisquices/cli-frametag/blob/main/README.md) for model-specific examples. Copy the structure, heading hierarchy, centered 100-pixel logo, title, one-line description, badge style, spacing, horizontal rules and section order. Rewrite the content completely for BGone. Preserve Overview, Supported formats, Requirements, Running BGone, Building from source, Download, Usage, Parameters, Output, Updating, Building the Binary and Tests. Adapt product-specific subsections to quality modes, examples and transparency. Include actual file size, requirements, supported formats, what Max costs, noncommercial model terms, examples that work, error behavior and measured limitations. Use only working links. No badges for unused components or unsupported claims.
5. **Make a replaceable logo.** Inspect the current SVGs from FrameTag, HearSay, GreyMatter, MetaMorph and SuperMotion before drawing. The family uses simple silhouettes, restrained palettes, clean geometric shapes and intentional negative space. Make an original temporary SVG mark for BGone at `src/img/logo.svg`. One direction is a rounded image frame whose corner dissolves into a few transparency squares around a clean cutout. Keep it recognizable at small size, transparent outside the mark, self-contained, accessible and usable on both themes. No embedded scripts, remote assets, screenshots or empty placeholder. Use the same mark for the README, playground and profile card. Make replacement straightforward.
6. **Finish verification.** Add the section 14 tests to the finished implementation. Run the entire suite and current CLI Lint, patch every violation, rebuild and sign, then rerun the complete checks. Add GitHub Actions verification with the current CLI Lint checkout. Document results and known limitations. Separate local hardware facts from unmeasured claims.
7. **Initial commit and GitHub.** Inspect staged changes and exclude weights that cannot be published, private inputs, results, secret material, local caches, tooling checkouts, binaries and the playground. Make a descriptive initial commit, for example `Build BGone for offline background removal on Apple silicon`. Create or use the intended `chrisquices/cli-bgone` repository, check remote ownership and history, push the initial branch and verify the remote commit, displayed README, logo, links and CI. Never overwrite unrelated remote history. Repair failures and push the fixes. Source publication and distribution of a signed binary are separate actions. Follow section 11 on redistribution.
8. **Profile card.** Update [chrisquices/chrisquices](https://github.com/chrisquices/chrisquices) in a separate commit after the project URL works. Inspect the live README’s CLI Tools section and `cards/metamorph.svg`. Add `cards/bgone.svg` in the same 276 × 162 layout, matching automatic light/dark colors, margins, rounded frame, centered logo, text sizes and accessible title and description. Suggested summary is “Offline image background removal”. Add one centered linked card in the existing order, retain every other card, and link to `https://github.com/chrisquices/cli-bgone`. Follow the live raw SVG URL pattern, check both themes, push and verify the card and destination on GitHub. Do not modify the other tool repositories.
9. **Disposable web app.** Once the binary is complete, build and exercise the separate local application from section 12 with that exact signed binary. Keep it outside both GitHub repositories. Provide the local URL, launcher, stop instructions and output download. Demonstrate a real drop, mode change, cancellation and reuse of a saved result. No production deployment.
10. **Close out.** Continue through verification and delivery, including waiting for CI and correcting failures within scope. Report the executable and project paths, signed bytes, example commands, test and lint outcomes, actual hardware timings, GitHub repository and profile links, both commits, local playground URL and unresolved limitations. Identify any genuinely blocked publication step separately. Do not mark unrun work successful.

## 16. Recreating the model artifacts

Use the exact checked artifacts from section 5 as the initial reproducibility target. This appendix describes how to prepare equivalent files from original sources without a runtime dependency on development folders. Store the conversion tools and a dependency lock in the implementation project. Model conversion is a build operation.

### BiRefNet V1 general

- Source [onnx-community/BiRefNet-ONNX at the measured revision](https://huggingface.co/onnx-community/BiRefNet-ONNX/tree/534d3c82d3bb8b2f0867db6dfbc3a525b8e42f67/onnx). Use `onnx/model_fp16.onnx`, 489,666,272 bytes, SHA-256 `3654c741eb80bd926ada8fed1713b506ccf8d30eb1f6487e87eb9f234f33df09`. Keep the original immutable. The file in section 5 includes two graph transformations.
- **Patch packing.** Four decoder concatenations originally join 1024, 256, 64 and 16 patches. Validate the source tensor is [3,1024,1024]. For grid counts G of 32, 16, 8 and 4, let S = 1024/G. Check every input corresponds to the original width split followed by height split and axis-zero unsqueeze. The source order is column, row, channel. Replace each equivalent chain with reshape [3,G,S,G,S], transpose permutation [3,1,0,2,4], reshape [1,3×G×G,S,S]. Preserve each original result name. Prune only disconnected nodes and stale shape annotations. This removes excessive bindings in the browser graph used as the starting point. Intermediate SHA-256 was `74b9991e350fd2e07f4f39ca98e1fe7fa43ba4f5b35d9113c76f45ad806d0c13`.
- **Decoder working memory.** In the three large deformable convolutions, split independent output rows. Use 16 strips at decoder block 1 branch 2 (256, kernel 7), four at block 2 branch 2 (128, kernel 7), and four at block 1 branch 1 (256, kernel 3). Keep full spatial context for the offset convolution, modulation, padding and sampled features. Slice corresponding offsets, modulation and absolute sampling coordinates by output rows. Update reshape heights and flattened plane lengths. Preserve all sample coordinates, bilinear weights and channel order. Retain the original nonoverlapping final convolution where kernel equals stride. Join in row order along height in groups of at most four. This is internal tensor scheduling, independent of the public quality modes.
- The largest identified FP16 GatherND intermediate fell from 392 MiB to 24.5 MiB by shape calculation. This is not a measurement of peak process memory. Validate input/output names and shapes, all 593 FP16 parameter tensors byte for byte, ONNX checker with full validation, shape inference and representative numerical parity before adopting a regenerated graph. Stop if the upstream graph pattern differs. Never apply a blind node-name substitution.

### FBA Matting

- Reference [MarcoForte/FBA_Matting](https://github.com/MarcoForte/FBA_Matting/tree/8dd100d760186150710510ee8d78ed916cdb17a4) and the [FBA.pth mirror at the measured revision](https://huggingface.co/leonelhs/FBA-Matting/tree/82bfd5dc10a8a9efca89c184fd3d598f9c86d06a). The local checkpoint contains 138,813,960 bytes with SHA-256 `f3f8a2b6cefd7200368b6008a712468ed1debc6658693db31b0f719f658a2967`. Retain the authors’ terms. Never execute downloaded checkpoint code.
- Review the source before building. Use the reference `networks.models.build_model('default')`, then strict state loading with CPU mapping and `weights_only=True`. Set evaluation mode before export so the reference weight-standardized convolution layers are prepared. Exclude the GPU-only Python preprocessing helper. Implement the guidance in the native program.
- Export with gradients disabled and four float32 NCHW inputs of 3, 2, 3 and 6 channels in the exact order in section 5. Set the spatial side to 576 and batch to one. Use the tested PyTorch ONNX exporter with `dynamo=False`, opset 17 and the explicit names. Keep the in-graph fusion. The side length allows the pooled feature dimensions to divide by the reference scales.
- For each ONNX `AveragePool` that omits padding and uses ordinary zero-padding defaults, explicitly set `pads=[0,0,0,0]`. Leave nondefault padding unchanged. The earlier omission caused the Core ML compiler to reject the model. Validate the exported graph, verify provider initialization and confirm a real FBA call. A CPU fallback is not proof of Core ML coverage.
- Record the exporter and package versions alongside final checksums. If serialization differs, compare graph semantics, weights, actual outputs and resource use before updating the manifest. Never bless an unexamined download by replacing its checksum.

### Ready for implementation

A new agent should begin at section 15, use sections 2–10 as the behavioral and numerical contract, section 11 for the deliverable, section 12 for the separate playground and sections 13–14 for measurement and verification. The temporary apps can remain available for the owner’s comparisons throughout development.

