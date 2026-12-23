<br />
<div align="center">
    <img src="./src/img/logo.svg" alt="SneakPeek" height="100">
</div>

<h1 align="center">SneakPeek</h1>

<p align="center">
    Turn local files into previews on your Mac, entirely offline.
    <br />
    <br />
    <br />
    <a href="https://isocpp.org/">
        <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&logo=cplusplus&logoColor=white" alt="C++" />
    </a>
    <a href="https://ffmpeg.org/">
        <img height="32" src="https://img.shields.io/badge/FFmpeg-007808?style=for-the-badge&logo=ffmpeg&logoColor=white" alt="FFmpeg" />
    </a>
    <a href="https://developers.google.com/speed/webp">
        <img height="32" src="https://img.shields.io/badge/WebP-013743?style=for-the-badge&logo=google&logoColor=white" alt="WebP" />
    </a>
    <a href="https://developer.apple.com/documentation/apple-silicon">
        <img height="32" src="https://img.shields.io/badge/Apple_Silicon-111111?style=for-the-badge&logo=apple&logoColor=white" alt="Apple silicon" />
    </a>
</p>

<p align="center">
    <a href="#quick-start">Quick start</a> ·
    <a href="#requirements">Requirements</a> ·
    <a href="#download">Installation</a> ·
    <a href="#examples">Examples</a> ·
    <a href="#commands">Commands</a> ·
    <a href="#building-the-binary">Build</a>
</p>

---

<br>
<br>
<br>
<br>
<br>

## Overview

Choose one frame, skim a whole video or watch a few seconds on a loop. SneakPeek made all three previews below from the same six-second clip.

| Single frame | Contact sheet | Animated preview |
| :---: | :---: | :---: |
| ![Sun rising over a mountain lake](.github/previews/lake.webp) | ![Four timestamped frames spanning day and night](.github/previews/sheet.webp) | ![A six-second loop of the sun and moon crossing the lake](.github/previews/day-night.webp) |

### Quick start

From the project folder, replace `photo.jpg` with a local image and run the following command. If you need the executable, start with [installation](#download).

```bash
./dist/sneakpeek --input "photo.jpg" --output "thumbnail.webp" \
    --overwrite-output false --type static-from-image \
    --width 640 --height auto --fit contain --quality 85
```

Open `thumbnail.webp` beside the original. The preview keeps the image proportions and caps the width at 640 pixels. Smaller images keep their original size.

### Supported formats

- **Images** → WebP thumbnails.
- **Videos** → WebP stills, animations, contact sheets or sprite sheets.
- **Documents** → a single page or an animated sequence of pages in WebP.
- **Audio** → cover art or a waveform in WebP, amplitude data in JSON, or a sample in MP3.

---

<br>
<br>
<br>
<br>
<br>

## Requirements

### Running SneakPeek

> [!IMPORTANT]
> SneakPeek requires an Apple silicon Mac running macOS 26 or later.

Allow about 430 MB for the executable, plus space for temporary files and previews. The binary includes its media and document tools. Once installed, it works offline.

### Building from source

The first build needs the full workspace, Xcode Command Line Tools, Homebrew, Node.js 26, npm 11, Python 3.9 or later with pip, and internet access. [Jump to the build commands](#building-the-binary).

---

<br>
<br>
<br>
<br>
<br>

## Download

### Installation

If you have the standalone `sneakpeek` file, put it in a folder named `dist` inside the project. If you have the source code, [build the binary](#building-the-binary) to create that file.

Run these commands from the project folder to make the file executable and list the available operations.

```bash
chmod +x ./dist/sneakpeek
./dist/sneakpeek --help
```

---

<br>
<br>
<br>
<br>
<br>

## Usage

### Examples

Replace the sample filenames with your own paths. Each example writes a new file in the current folder.

> [!TIP]
> Keep `--overwrite-output false` to protect existing previews. Set it to `true` when you want to replace a file.

**Draw a waveform** for the first ten seconds of audio. The peaks show where the recording is loudest.

![Mint waveform on a deep teal background showing a repeating audio pulse](.github/previews/waveform.webp)

```bash
./dist/sneakpeek --input "music.wav" --output "waveform.webp" \
    --overwrite-output false --type waveform-image-from-audio \
    --width 1200 --height 120 --quality 95 --start-time 0 --end-time 10 \
    --waveform-color "#89FAC6" --background-color "#013743"
```

<details>
<summary><strong>Video · Capture a single frame</strong></summary>

Capture the frame at 0.6 seconds. The timestamp accepts fractions of a second.

```bash
./dist/sneakpeek --input "lake.mp4" --output "lake.webp" \
    --overwrite-output false --type static-from-video \
    --width 640 --height auto --fit contain --quality 90 --timestamp 0.6
```

</details>

<details>
<summary><strong>Video · Make a timestamped contact sheet</strong></summary>

Sample four frames across the entire video. Increase the row or column count for a denser grid.

```bash
./dist/sneakpeek --input "lake.mp4" --output "sheet.webp" \
    --overwrite-output false --type contact-sheet-from-video \
    --tile-width 320 --tile-height 180 --fit contain --quality 88 \
    --tile-rows 2 --tile-columns 2 --include-timestamps true
```

</details>

<details>
<summary><strong>Video · Animate the first six seconds</strong></summary>

Use a clip at least six seconds long. A single cut keeps the motion continuous.

```bash
./dist/sneakpeek --input "lake.mp4" --output "day-night.webp" \
    --overwrite-output false --type animated-from-video \
    --width 480 --height auto --fit contain --quality 80 \
    --start-time 0 --end-time 6 --cut-count 1 --cut-duration 6 --frames-per-second 12
```

</details>

<details>
<summary><strong>Document · Preview a PDF cover</strong></summary>

Render the first page inside a 600 × 800 pixel box. Page numbering starts at 1.

```bash
./dist/sneakpeek --input "report.pdf" --output "cover.webp" \
    --overwrite-output false --type static-from-document \
    --width 600 --height 800 --fit contain --quality 85 --page-number 1
```

</details>

<details>
<summary><strong>Audio · Save a ten-second MP3 sample</strong></summary>

Choose a recording at least ten seconds long. The output bitrate is 192 kbps.

```bash
./dist/sneakpeek --input "recording.mp3" --output "sample.mp3" \
    --overwrite-output false --type sample-from-audio \
    --start-time 0 --end-time 10 --bitrate 192 --cut-count 1 --cut-duration 10
```

</details>

### Parameters

Supply all four shared flags in order, followed by the flags for your operation.

<details>
<summary><strong>Shared flags in command order</strong></summary>

1. `--input` selects one local file.
2. `--output` sets the destination, including the required file extension.
3. `--overwrite-output` accepts `true` or `false`.
4. `--type` selects the operation and determines which flags follow.

</details>

### Commands

Use `--help` to see the flags in order. Use `--describe` to read the [contract](contract.yaml) as JSON, including allowed values and limits.

```bash
./dist/sneakpeek --help
./dist/sneakpeek --describe
```

<details>
<summary><strong>All 11 operations</strong></summary>

| Operation | What to choose |
| --- | --- |
| `static-from-image` | Thumbnail size, fit and quality. |
| `static-from-video` | A frame timestamp in seconds. |
| `static-from-document` | A page number. |
| `animated-from-video` | A time range, number of excerpts, excerpt duration and frame rate. |
| `animated-from-document` | The first page, page count and time per page. |
| `contact-sheet-from-video` | A grid size and whether to show timestamps. |
| `sprite-sheet-from-video` | A grid size and the interval between frames. |
| `waveform-image-from-audio` | A time range, image size and colors. |
| `waveform-data-from-audio` | A time range and number of amplitude measurements. |
| `sample-from-audio` | A time range, bitrate, excerpt count and duration. |
| `artwork-from-audio` | The size, fit and quality of the embedded cover image. |

</details>

### Output

SneakPeek saves the preview at the requested path and prints a JSON response. For scripts, read `result.outputs` to find the generated files. A sprite sheet can span several files when the grid fills up.

<details>
<summary><strong>Exit codes</strong></summary>

| Exit code | Meaning |
| --- | --- |
| `0` | The command succeeded. |
| `1` | An internal error occurred. |
| `2` | An option is unknown, missing, out of order or invalid. |
| `3` | The input is unreadable, unsupported or outside the requested range. |
| `4` | The destination already exists or the output could not be written. |
| `5` | A required helper was unavailable or preview generation failed. |
| `130` | The operation was cancelled. |

</details>

---

<br>
<br>
<br>
<br>
<br>

## Updating

Replace the executable with the newer build. If you build from source, refresh the workspace dependencies and rerun `./build.sh`. Check `--describe` for changes to the flags your scripts use.

---

<br>
<br>
<br>
<br>
<br>

## Building the Binary

From the workspace root, install the build dependencies and run the project build script.

```bash
npm ci --ignore-scripts
python3 -m pip install --upgrade --target vendor/native-cli nlohmann_json==3.12.0
python3 -m pip install --upgrade --target vendor/sneakpeek-build PyYAML==6.0.3
brew install libarchive meson ninja pkgconf cmake
cd projects/cli-sneakpeek
./build.sh
```

The build verifies downloaded archives, compiles the native code and signs the executable before replacing `dist/sneakpeek`. It caches dependencies in `~/Library/Caches/cli-sneakpeek/` for later builds.

---

<br>
<br>
<br>
<br>
<br>

[Back to overview ↑](#overview)
