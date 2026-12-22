# TODO

## ESLint review 096: consistent content line breaks

- Proposed rule: `vue-templates-require-consistent-content-line-breaks-P3.js` in `rules/general/`. Specification only; do not implement during the approval review.
- Allow inline content or fully expanded content. Ban mixed content such as `<div>Hello\n    world</div>`; multiline content must start on a new line after the opening tag and end on a new line before the closing tag.
- Determine multiline content from the content between tags, excluding opening-tag attribute newlines. Do not force content onto separate lines merely because attributes span lines.
- Preserve compatibility with `helpers/ui-line-layout.js`: UI `single-liner` chooses inline content, and UI `multi-liner` chooses expanded content. The helper permits multiline `:class` arrays in otherwise single-line layouts. Counting those attribute newlines would make the new fixer expand content while the UI fixer collapses it.
- Preserve whitespace-sensitive content and rendered behavior; autofix only when safe. Resolve remaining native exclusions when finalizing the approved specification.

```vue
<!-- Before: mixed content layout -->
<div>Hello
    world</div>

<!-- Valid inline layout -->
<div>Hello world</div>

<!-- Valid expanded layout -->
<div>
    Hello
    world
</div>

<!-- Valid UI attribute exception -->
<DropdownMenuShortcut :class="[
    'text-muted',
    shortcutClass,
]">⌘K</DropdownMenuShortcut>
```

## ESLint review 111: larger custom attribute-order rule

- Deferred by user: this will become a larger custom rule, not a direct implementation of `vue/attributes-order`. Do not implement during this review or treat the native policy as approved.
- Native reference: `/Users/christopher/Projects/workspace/shared/node_modules/eslint-plugin-vue/dist/rules/attributes-order.js` (eslint-plugin-vue 10.12.0).
- Original candidate: `vue-templates-require-native-attribute-group-order-P2.js`, general. Final name and expanded policy remain to be defined with the user.
- Native groups for reference: is → v-for → conditionals → v-once/v-pre → id → refs/keys/slots → v-model → other directives (including v-memo) → ordinary attributes → events → v-html/v-text. Alphabetical and line-length sorting are disabled by default.
- Reconcile the future policy with `shared/tooling/check-eslint/rules/consumer.vue.attributes.require-approved-order.p2.js` and component-specific attributeOrder declarations. Explicit declarations found during review were under consumer/ui/trash; do not assume archived declarations are active.
- Preserve values, bindings, modifiers, comments, and formatting. Reordering object v-bind, dynamic names, overlapping prop bindings, or v-model-generated props/listeners can change precedence or handler order. Autofix only when behavior is preserved; otherwise report for manual correction.

**Illustration of native ordering, not an approved final policy**

```vue
<!-- Before -->
<Button @click.stop="save" variant="primary" v-if="canSave">
    Save
</Button>

<!-- After -->
<Button v-if="canSave" variant="primary" @click.stop="save">
    Save
</Button>
```

## Other tasks

- [ ] Paragon Spaces #12 — When no collection is selected, search all collections and folders in the current space, excluding Trash. Show matching items in the grid and restore the existing empty state when the search is cleared.
- [ ] Paragon Spaces #14 — Let users know when active file-type filters hide newly uploaded items or a newly created folder. Keep the filters in place and only notify users when the new items are hidden in the current location.
- After finishing all ESLint rules, remove `quality:custom:fix` from `apps/paragon/package.json`.
- After finishing all ESLint rules, remove every mention of `trash` and all temporary implementations, exclusions, bypasses, and workarounds for it throughout the ESLint tooling. Remove this TODO entry as part of that cleanup.
- 7. @stylistic/curly-newline

## SneakPeek

- [ ] Check direct SneakPeek commands in the interactive zsh editor before Enter runs them. Use the shared CLI standard to validate the original typed or pasted text, including quotes, indentation and line continuations. Keep invalid commands editable and show the offending line. Leave other commands alone.

## Planned binaries

Each CLI should work offline with any app or agent, fit within 4 GB including models, and release memory when finished.

- [ ] **Lens** — Search images by description or visual similarity using CLIP.
- [ ] **Echo** — Detect exact and near-duplicate images and videos.
- [ ] **Inspect** — Extract media metadata, including embedded generation settings.
- [ ] **Cutout** — Remove image backgrounds and export masks.
- [ ] **Poser** — Package pose extraction and reuse saved landmarks for matching and sorting.

### Under consideration

- [ ] **Scribe** — Extract text from images and PDFs using OCR.
- [ ] **Segment** — Select objects in images and track them across video frames.
- [ ] **Stem** — Separate vocals and instruments into audio tracks.
- [ ] **Restore** — Repair and upscale images.
- [ ] **Scenes** — Detect scene changes and extract keyframes from videos.

### CLI output normalization

- [ ] Standardize how independent CLIs describe reusable numerical results. Follow GreyMatter’s `space` convention without introducing shared code or dependencies between CLIs.
  - Use `type` for the result (`embedding`, `fingerprint`, `landmarks`), `kind` for what it describes (`visual`, `sound`, `body`), and `model` for the generating model when applicable.
  - Use `space` to identify compatible results. For LookAlike, encode the fingerprint algorithm and its compatibility revision in `space`. Change it when the algorithm, weights, or preprocessing make previous results incompatible.
  - Have Paragon record the CLI it invoked as `provider` alongside the file ID, result metadata, and payload. Keep GreyMatter’s semantic embeddings, LookAlike’s copy fingerprints, and Poser’s landmarks distinct.
  - Compare only results in the same `space`, even when vector lengths match. Regenerate only the affected results when a space changes.

#### Example records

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

### BGone performance

On the 18 GiB M3 Pro, the [signed BGone build](https://github.com/chrisquices/cli-bgone/blob/3adbe4b2f48d8f151163b9be18ef42b77f784847/VERIFICATION.md#signed-cutouts-through-the-local-viewer) took 40 min 18 s to cut out the 4096 × 4096 mug in Max. It ran BiRefNet once for the whole image and 25 times for native tiles. Start by reducing the cost of each prediction.

- [ ] **Benchmark BiRefNet** — Compare CPU-only inference, the current Core ML CPU and GPU configuration, and Core ML with the Neural Engine enabled. Use identical images, weights, scheduling priority and tile plans. Verify which devices actually run the model. Record first and subsequent prediction times, total time, peak process memory and system swap separately.
- [ ] **Try native Core ML** — Convert BiRefNet V1 from PyTorch with `coremltools`. The profiled portrait ran 139 Core ML partitions and 7,262 CPU events per prediction. Measure whether direct conversion reduces transfers and execution time. Compare logits, masks and final cutouts against ONNX Runtime before switching.
- [ ] **Reduce peak memory** — Profile intermediate tensors, FP16/FP32 conversions and buffer reuse. Measure model compilation and cache reuse separately. Keep jobs sequential, release models on exit and reuse saved cutouts in Paragon.
- [ ] **Evaluate adaptive Max tiling** — Use the whole-image guide to identify solid foreground and empty background where a tile might be skipped. Check the original pixels for fine edges and texture even where the guide is confident. Keep native resolution for boundaries, uncertain regions and possible openings. Compare against the full grid and retain it whenever skipping risks losing detail.
- [ ] **Optimize FBA after BiRefNet** — Measure the remaining time per refinement patch and reuse scratch buffers. Preserve the shared trimap, original colors and source transparency.

Check the mug body and handle, basket flowers, bicycle spokes, hair and translucent strands on held-out images. Reject speedups that introduce holes, close real openings, erase detail or leave visible seams.

#### Proposed M3 Pro targets

These are goals for complete CLI runs. Measure 4096 × 4096 separately from UHD.

| Workload | Initial goal | Stretch goal |
|---|---:|---:|
| Fast | < 15 s | < 5 s |
| Balanced | < 30 s | < 15 s |
| Max, 1920 × 1080 | < 90 s | < 30 s |
| Max, 3840 × 2160 | < 10 min | < 2 min |
| Peak process memory | < 10 GB | < 6 GB |
