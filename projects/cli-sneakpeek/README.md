<br />
<div align="center">
    <img src="./src/img/logo.svg" alt="SneakPeek" height="100">
</div>

<h1 align="center">SneakPeek</h1>

<p align="center">
    Create thumbnails, animated previews, contact sheets and audio samples offline on your Mac.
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

---

## Overview

SneakPeek turns one local file into a preview. You choose the part worth showing, from a single page of a report to a sequence of clips spread across a recording. The executable includes the media and document tools it needs, so files stay on your Mac.

### Supported formats

| Input | Preview | Output |
| --- | --- | --- |
| Image | Resized thumbnail | WebP |
| Video | Single frame, animated excerpts, contact sheet or sprite sheets | WebP |
| Document | One page or an animation of consecutive pages | WebP |
| Audio | Embedded artwork or waveform image | WebP |
| Audio | Minimum and maximum amplitude per time interval | JSON |
| Audio | Continuous clip or several excerpts joined together | MP3 |

---

## Requirements

### Running SneakPeek

- A Mac with Apple silicon running macOS 26 or later.
- A readable local file and a writable destination folder.
- About 430 MB for the executable, plus space for temporary files and previews.

### Building from source

Use the full workspace with Xcode Command Line Tools, Homebrew, Node.js 26, npm 11 and Python 3.9 or later with pip. The first build needs internet access to download media libraries and document renderers.

---

## Download

If you already have the standalone executable, you can use it without the source tree. If you have the workspace source, follow [Building the Binary](#building-the-binary) to create `dist/sneakpeek`.

### Installation

Run the executable directly from the project folder. To use the examples below with a downloaded binary, place it at `dist/sneakpeek` and give it execute permission.

```bash
chmod +x ./dist/sneakpeek
./dist/sneakpeek --help
```

---

## Usage

Run these examples from the SneakPeek project folder. Replace the sample filenames with paths to your own files. Supply the flags in the order shown, including every flag for the selected operation.

### Examples

**Create an image thumbnail.** Keep the original proportions and limit the width to 640 pixels without enlarging smaller images.

```bash
./dist/sneakpeek --input "photo.jpg" --output "thumbnail.webp" \
    --overwrite-output false --type static-from-image \
    --width 640 --height auto --fit contain --quality 85
```

**Review a video at a glance.** Sample up to 12 frames across the full video and label each tile with its timestamp.

```bash
./dist/sneakpeek --input "recording.mp4" --output "contact-sheet.webp" \
    --overwrite-output false --type contact-sheet-from-video \
    --tile-width 320 --tile-height 180 --fit contain --quality 85 \
    --tile-rows 3 --tile-columns 4 --include-timestamps true
```

**Preview a document cover.** Render the first page inside a 600 × 800 pixel box. Page numbering starts at 1.

```bash
./dist/sneakpeek --input "report.pdf" --output "cover.webp" \
    --overwrite-output false --type static-from-document \
    --width 600 --height 800 --fit contain --quality 85 --page-number 1
```

**Extract an audio sample.** Save the first ten seconds of a recording as a 192 kbps MP3. Choose a source at least ten seconds long.

```bash
./dist/sneakpeek --input "recording.mp3" --output "sample.mp3" \
    --overwrite-output false --type sample-from-audio \
    --start-time 0 --end-time 10 --bitrate 192 --cut-count 1 --cut-duration 10
```

### Parameters

Every preview starts with the same four flags. The value of `--type` determines which flags follow.

| Flag | Value |
| --- | --- |
| `--input` | Path to one local source file. |
| `--output` | Destination path with the extension required by the operation. |
| `--overwrite-output` | `false` preserves an existing output. Use `true` to replace it. |
| `--type` | One of the operation names below. |

### Commands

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

Use `--help` for the ordered flags for each operation. Use `--describe` to read the full [contract](contract.yaml) as JSON, including allowed values and limits.

```bash
./dist/sneakpeek --help
./dist/sneakpeek --describe
```

### Output

Open the file at the path supplied to `--output`. A contact sheet fits the selected frames into one image. A sprite sheet keeps the sampling interval fixed and starts another sheet when the grid fills up.

| Exit code | Meaning |
| --- | --- |
| `0` | The command succeeded. |
| `1` | An internal error occurred. |
| `2` | An option is unknown, missing, out of order or invalid. |
| `3` | The input is unreadable, unsupported or outside the requested range. |
| `4` | The destination already exists or the output could not be written. |
| `5` | A required helper was unavailable or preview generation failed. |
| `130` | The operation was cancelled. |

---

## Updating

Replace the executable with the newer build. If you build from source, update the workspace dependencies and rerun `./build.sh`. Review `--describe` before updating scripts that rely on specific flags or limits.

---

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
