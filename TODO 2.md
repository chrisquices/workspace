# Planned binaries

Each CLI should work offline with any app or agent, fit within 4 GB including models, and release memory when finished.

- [ ] **Lens** — Search images by description or visual similarity using CLIP.
- [ ] **Echo** — Detect exact and near-duplicate images and videos.
- [ ] **Inspect** — Extract media metadata, including embedded generation settings.
- [ ] **Cutout** — Remove image backgrounds and export masks.
- [ ] **Poser** — Package pose extraction and reuse saved landmarks for matching and sorting.

## Under consideration

- [ ] **Scribe** — Extract text from images and PDFs using OCR.
- [ ] **Segment** — Select objects in images and track them across video frames.
- [ ] **Stem** — Separate vocals and instruments into audio tracks.
- [ ] **Restore** — Repair and upscale images.
- [ ] **Scenes** — Detect scene changes and extract keyframes from videos.

## CLI output normalization

- [ ] Standardize how independent CLIs describe reusable numerical results. Follow GreyMatter’s `space` convention without introducing shared code or dependencies between CLIs.
  - Use `type` for the result (`embedding`, `fingerprint`, `landmarks`), `kind` for what it describes (`visual`, `sound`, `body`), and `model` for the generating model when applicable.
  - Use `space` to identify compatible results. For LookAlike, encode the fingerprint algorithm and its compatibility revision in `space`. Change it when the algorithm, weights, or preprocessing make previous results incompatible.
  - Have Paragon record the CLI it invoked as `provider` alongside the file ID, result metadata, and payload. Keep GreyMatter’s semantic embeddings, LookAlike’s copy fingerprints, and Poser’s landmarks distinct.
  - Compare only results in the same `space`, even when vector lengths match. Regenerate only the affected results when a space changes.

### Example records

GreyMatter already emits the values below. LookAlike and Poser illustrate proposed CLI formats. Paragon adds `provider` when saving each result.

| `provider` | `type` | `kind` | `model` | `space` | Use |
|---|---|---|---|---|---|
| `greymatter` | `embedding` | `visual` | `PE-Core-L14-336` | `pe-l14-336-40c36ae8-rgb1` | Find images and frames by description |
| `greymatter` | `embedding` | `text` | `e5-base-v2` | `e5-base-v2-f52bf8ec-mean1` | Find passages by meaning |
| `greymatter` | `embedding` | `sound` | `clap-htsat-unfused` | `clap-unfused-c28f2883-slaney1` | Find sounds by description |
| `lookalike` | `fingerprint` | `binary` | — | `blake3-256` | Identify byte-for-byte duplicates |
| `lookalike` | `fingerprint` | `visual` | `CopyNCE ViT-S` | `copynce-vits-224-r1` | Identify modified copies of an image or frame |
| `lookalike` | `fingerprint` | `sound` | `LAION Neural Audio Fingerprint` | `laion-audio-fp-16khz-r1` | Identify re-encoded copies of a recording |
| `poser` | `landmarks` | `body` | `ViTPose-H + DWPose` | `vitpose-h-dwpose-body-r1` | Compare poses using joint coordinates and confidence scores per person |

For a photo of two dancers, store GreyMatter’s visual embedding, LookAlike’s file and visual fingerprints, and one Poser landmark record per dancer under the same file ID. Keep the person index on each pose. A second photo of someone in the same pose can match in Poser without being a duplicate in LookAlike.

## BGone performance

On the 18 GiB M3 Pro, the [signed BGone build](https://github.com/chrisquices/cli-bgone/blob/3adbe4b2f48d8f151163b9be18ef42b77f784847/VERIFICATION.md#signed-cutouts-through-the-local-viewer) took 40 min 18 s to cut out the 4096 × 4096 mug in Max. It ran BiRefNet once for the whole image and 25 times for native tiles. Start by reducing the cost of each prediction.

- [ ] **Benchmark BiRefNet** — Compare CPU-only inference, the current Core ML CPU and GPU configuration, and Core ML with the Neural Engine enabled. Use identical images, weights, scheduling priority and tile plans. Verify which devices actually run the model. Record first and subsequent prediction times, total time, peak process memory and system swap separately.
- [ ] **Try native Core ML** — Convert BiRefNet V1 from PyTorch with `coremltools`. The profiled portrait ran 139 Core ML partitions and 7,262 CPU events per prediction. Measure whether direct conversion reduces transfers and execution time. Compare logits, masks and final cutouts against ONNX Runtime before switching.
- [ ] **Reduce peak memory** — Profile intermediate tensors, FP16/FP32 conversions and buffer reuse. Measure model compilation and cache reuse separately. Keep jobs sequential, release models on exit and reuse saved cutouts in Paragon.
- [ ] **Evaluate adaptive Max tiling** — Use the whole-image guide to identify solid foreground and empty background where a tile might be skipped. Check the original pixels for fine edges and texture even where the guide is confident. Keep native resolution for boundaries, uncertain regions and possible openings. Compare against the full grid and retain it whenever skipping risks losing detail.
- [ ] **Optimize FBA after BiRefNet** — Measure the remaining time per refinement patch and reuse scratch buffers. Preserve the shared trimap, original colors and source transparency.

Check the mug body and handle, basket flowers, bicycle spokes, hair and translucent strands on held-out images. Reject speedups that introduce holes, close real openings, erase detail or leave visible seams.

### Proposed M3 Pro targets

These are goals for complete CLI runs. Measure 4096 × 4096 separately from UHD.

| Workload | Initial goal | Stretch goal |
|---|---:|---:|
| Fast | < 15 s | < 5 s |
| Balanced | < 30 s | < 15 s |
| Max, 1920 × 1080 | < 90 s | < 30 s |
| Max, 3840 × 2160 | < 10 min | < 2 min |
| Peak process memory | < 10 GB | < 6 GB |
