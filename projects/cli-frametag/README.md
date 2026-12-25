<h1 align="center">FrameTag</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="FrameTag" height="100">
</div>

<br />

<p align="center">
    Tag local images, animations and videos.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/ONNX_Runtime-222222?style=for-the-badge&amp;logo=onnx&amp;logoColor=white" alt="ONNX Runtime" />
    <img height="32" src="https://img.shields.io/badge/FFmpeg-007808?style=for-the-badge&amp;logo=ffmpeg&amp;logoColor=white" alt="FFmpeg" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-frametag">What is FrameTag?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is FrameTag?

FrameTag identifies subjects, characters and visual styles in local media. PixAI processes still images. For video and animation, FrameTag samples frames and combines predictions from PixAI and WD. Both models run offline.

Each file produces one JSON line. Success returns `result.tags` and a null `error`. For directory inputs, `result.file` identifies the path. Failure returns a null `result` and an `error` with `id`, `message` and the file path when available. Progress and diagnostics go to standard error. Use `--categories` to select general, character, copyright, style, meta or rating tags. Set `FRAMETAG_DEVICE=cpu` to disable Metal.

---

## 2. Requirements

### 2.1 Running FrameTag

- Apple silicon Mac running macOS 14 or later.
- About 1.66 GB of disk space for the executable, including both models.

### 2.2 Building from source

- Xcode Command Line Tools and Python 3.12 with pip and venv.
- Internet access for the initial download of model weights and build dependencies.

---

## 3. Installation

Run `./build.sh` from the project folder. Copy `dist/frametag` to a directory on your PATH to use it from anywhere.

```bash
chmod +x ./dist/frametag
./dist/frametag --help
```

---

## 4. Usage

### 4.1 Commands

Build FrameTag.

```bash
./build.sh
```

Supply one file or directory with explicit tagging options.

```bash
./dist/frametag
```

Show usage and exit.

```bash
./dist/frametag --help
```

Print the CLI contract as JSON.

```bash
./dist/frametag --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--input` (string) — Path to one media file or directory.
- `--threshold` (integer) — Minimum confidence in percent (integer, 0–100).
- `--categories` (string) — Comma-separated categories or all.
- `--recursive` (boolean) — Include subdirectories when scanning folders.
- `--grouped` (boolean) — Group tags by category instead of returning a flat list.

</details>

### 4.3 Examples

<details>
<summary><strong>Tag a single image</strong></summary>

```bash
./dist/frametag \
    --input image.jpg \
    --threshold 50 \
    --categories all \
    --recursive false \
    --grouped false
```

</details>

<details>
<summary><strong>Group character and rating tags for a video</strong></summary>

```bash
./dist/frametag \
    --input 'my video.mp4' \
    --threshold 50 \
    --categories character,rating \
    --recursive false \
    --grouped true
```

</details>

<details>
<summary><strong>Scan a folder and its subfolders</strong></summary>

```bash
./dist/frametag \
    --input ./photos \
    --threshold 70 \
    --categories all \
    --recursive true \
    --grouped false
```

</details>

---

## 5. Building the Binary

Build FrameTag.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-frametag)
