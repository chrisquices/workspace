<h1 align="center">BGone</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="BGone" height="100">
</div>

<br />

<p align="center">
    Remove the background from one still image.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/Core_ML-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="Core ML" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-bgone">What is BGone?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is BGone?

BGone keeps the prominent foreground in a photo, drawing or illustration. Give it one image and a new filename. It saves the cutout on the full canvas, with the original framing and the correct orientation. Your source stays untouched.

Start with **Balanced** for hair, fur and other soft edges. Use **Fast** for a preview or **Max** to inspect small openings such as the gap inside a handle. Review the whole group in a group photo. A close crop can lose sight of a person, and a scene without a clear subject can come back nearly empty or unchanged.

**Supported formats**

| File type | Support |
| --- | --- |
| JPEG, PNG | RGB or grayscale stills, including transparent PNGs |
| HEIC, HEIF, WebP | One still image supported by the macOS decoder |
| TIFF, GIF | One page or a single ordinary frame |
| Output | Upright 8-bit sRGB PNG with straight alpha |

BGone checks the file contents. It rejects animations, multi-page images, video, documents and unsupported color models such as CMYK. The limit is 40,000,000 decoded pixels and 65,535 pixels per side.

---

## 2. Requirements

### 2.1 Running BGone

- Apple silicon Mac running macOS 14 or later
- About 1.15 GB for the executable and several GB of temporary storage
- A writable destination folder with room for the PNG

### 2.2 Building from source

- Xcode Command Line Tools and native arm64 Python 3.12 with pip and venv
- Internet access for the initial downloads and several GB of free space

---

## 3. Installation

Review the [model terms](src/tools/NOTICE.txt) before building. The Adobe-trained FBA weights are limited to noncommercial use and distribution. The executable embeds both models, even when you use Fast. This repository distributes source only.

Run `./build.sh` from the project folder to create `dist/bgone`. The build prepares two Python environments, verifies the [pinned model inputs](src/models/matting/manifest.json), and signs the executable. It caches downloads and Core ML weights in `~/Library/Caches/cli-bgone`. Only the executable is needed at runtime.

```bash
chmod +x ./dist/bgone
./dist/bgone --help
```

---

## 4. Usage

### 4.1 Commands

Build BGone.

```bash
./build.sh
```

Supply one local image, a new PNG path in a writable directory and an explicit `--mode`. BGone never overwrites an existing file. Prefix filenames starting with a dash with `./`.

| Mode | How it works | When to try it |
| --- | --- | --- |
| `fast` | BiRefNet sees the entire image once at 1024 × 1024. BGone resizes the mask back to the canvas and keeps the original colors. | Preview a subject or check a simple outline. |
| `balanced` | The same first pass guides FBA Matting on the original pixels. FBA refines transparency and estimates foreground color at uncertain edges. | Separate hair, fur and translucent edges from the old background. |
| `max` | When an image needs several crops, BiRefNet first sees the whole image. That mask guides the combined predictions from overlapping 1024 × 1024 crops at 1:1. FBA refines the result. | Inspect thin gaps or details that disappeared in the whole-image view. |

Max can take minutes. If both sides fit within 1024 pixels, one native tile sees the entire subject. Larger images need one whole-image pass plus the native tiles. That means five segmentation calls at 1025 × 1025, seven at 1520 × 2688, sixteen at 3840 × 2160 and twenty-six at 4096 × 4096.

**Output**

BGone writes one JSON line to standard output. On success, `result` describes the verified PNG and `error` is null.

```json
{"result":{"input":"photo.heic","output":"preview.png","mode":"fast","width":640,"height":360,"format":"png","alpha":true,"birefnet_tiles":1,"fba":false},"error":null}
```

`width` and `height` describe the upright output. `alpha` means the PNG has a transparency channel. `birefnet_tiles` counts every segmentation call, including the whole-image guide when Max uses multiple tiles. `fba` reports whether refinement was enabled. Patches with no uncertain pixels need no refinement call.

BGone converts input colors to 8-bit sRGB. Fully retained pixels keep their decoded colors. Fast keeps those colors wherever any opacity survives. Balanced and Max can correct partially covered edges to reduce color spill. Existing transparency can only increase. Fully transparent pixels have zero RGB, and the file carries no source metadata.

On failure, `result` is null and `error` contains an `id` and a `message`. Diagnostics go to standard error. A failure before publication leaves no new PNG. If the output pipe closes after publication, the completed PNG stays in place.

**Exit codes** — 0 for success, 1 for processing or output failure, 2 for invalid arguments, 130 for SIGINT and 143 for SIGTERM.

**Executable path**

```bash
./dist/bgone
```

Show usage and exit.

```bash
./dist/bgone --help
```

Print the CLI contract as JSON.

```bash
./dist/bgone --describe
```

Start the `bgone` MCP tool over stdio.

Pass `input`, `output` and `mode` as JSON. Choose a new PNG path. BGone never overwrites a file.

Each request fits on one line of up to 64 KiB. Each instance handles one call at a time and returns `busy` for overlapping calls. Cancel a running call through your MCP client.

```bash
./dist/bgone --mcp
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--input` (file-path) — Path to one local still image.
- `--output` (file-path) — Path for the new PNG cutout.
- `--mode` (string) — Choose fast for a preview, balanced for refined edges or max for native detail.

</details>

### 4.3 Examples

<details>
<summary><strong>Create a fast preview</strong></summary>

```bash
./dist/bgone \
    --input photo.heic \
    --output preview.png \
    --mode fast
```

</details>

<details>
<summary><strong>Refine the edges of a portrait</strong></summary>

```bash
./dist/bgone \
    --input portrait.jpg \
    --output cutout.png \
    --mode balanced
```

</details>

<details>
<summary><strong>Preserve fine detail at native resolution</strong></summary>

```bash
./dist/bgone \
    --input 'fine hair.png' \
    --output 'fine hair-cutout.png' \
    --mode max
```

</details>

---

## 5. Building the Binary

Build BGone.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-bgone)
