# TODO

## Other tasks

- [ ] Standardize macOS CLI implementations on `.mm`. Update Superlint to ban `.cpp`, allow pure C++ in `.mm`, and retire redundant `.cpp` checks. Rename existing CLI `.cpp` files and update build references. Keep `.hpp` for headers and `.metal` for shaders.

- [x] Apply the app linter’s five ESLint rule checks to cli-lint-lib-project at build time. Check dotted filenames, ban- or require- prefixes, numeric priorities, declared message IDs and nonempty descriptions.

- [ ] Paragon Spaces #12 — When no collection is selected, search all collections and folders in the current space, excluding Trash. Show matching items in the grid and restore the existing empty state when the search is cleared.
- [ ] Paragon Spaces #14 — Let users know when active file-type filters hide newly uploaded items or a newly created folder. Keep the filters in place and only notify users when the new items are hidden in the current location.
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
