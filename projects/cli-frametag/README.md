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

A single file returns JSON. Multiple files or a directory produce one JSON line per file, including its path. Progress and diagnostics go to standard error. Use `--categories` to select general, character, copyright, style, meta or rating tags. Set `FRAMETAG_DEVICE=cpu` to disable Metal.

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

Supply one or more files or directories.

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

- `--parallel` (integer) — Maximum workers (1–5, default 1). Reduced if memory is low.
- `--threshold` (integer) — Minimum confidence in percent (integer, 0–100, default 50).
- `--categories` (string) — Comma-separated categories. Default: all.
- `--recursive` (flag) — Include subdirectories. Default: top level only.
- `--grouped` (flag) — Group tags by category. Default: flat.

</details>

### 4.3 Examples

<details>
<summary><strong>Tag a single image</strong></summary>

```bash
./dist/frametag image.jpg
```

</details>

<details>
<summary><strong>Group character and rating tags for a video</strong></summary>

```bash
./dist/frametag 'my video.mp4' \
    --categories character,rating \
    --grouped
```

</details>

<details>
<summary><strong>Scan a folder and its subfolders with two workers</strong></summary>

```bash
./dist/frametag ./photos \
    --parallel 2 \
    --threshold 70 \
    --recursive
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
