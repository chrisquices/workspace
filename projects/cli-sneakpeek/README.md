<h1 align="center">SneakPeek</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="SneakPeek" height="100">
</div>

<br />

<p align="center">
    Create one local preview from one file, offline.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/FFmpeg-007808?style=for-the-badge&amp;logo=ffmpeg&amp;logoColor=white" alt="FFmpeg" />
    <img height="32" src="https://img.shields.io/badge/WebP-013743?style=for-the-badge&amp;logo=google&amp;logoColor=white" alt="WebP" />
    <img height="32" src="https://img.shields.io/badge/Apple_Silicon-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="Apple silicon" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-sneakpeek">What is SneakPeek?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is SneakPeek?

Choose a single frame, skim a video on a contact sheet or watch a short loop. SneakPeek also renders document pages, extracts cover art and turns recordings into waveforms or audio clips. All processing stays on your Mac.

| Single frame | Contact sheet | Animated preview |
| :---: | :---: | :---: |
| ![Sun rising over a mountain lake](.github/previews/lake.webp) | ![Four timestamped frames spanning day and night](.github/previews/sheet.webp) | ![Six seconds of the sun and moon crossing the lake](.github/previews/day-night.webp) |

---

## 2. Requirements

### 2.1 Running SneakPeek

- Apple silicon Mac running macOS 26 or later.
- About 430 MB for the executable, plus space for temporary files and previews.

### 2.2 Building from source

- Xcode Command Line Tools.
- Python 3.9 or later with pip.
- Internet access for the first build. Build dependencies are cached in `~/Library/Caches/cli-sneakpeek/`.

---

## 3. Installation

Place the standalone executable in the project’s `dist` folder and give it execute permission. If you have the source, follow the build instructions below.

```bash
chmod +x ./dist/sneakpeek
./dist/sneakpeek --help
```

---

## 4. Usage

### 4.1 Commands

Build SneakPeek from the project folder.

```bash
./build.sh
```

Generate a preview.

**Warm worker**

Use `--worker true --idle-timeout-seconds 5` to process one task at a time in the same process. Wait for `ready`, then send one JSON object per line on stdin. The first request has 10 seconds to arrive. After each task, the worker waits the specified number of idle seconds. Set `0` to exit after the first task. Closing stdin ends the worker after pending input.

```json
{"id":"42","options":{"operation":"static-from-image","input":"photo.jpg","output":"thumbnail.webp","overwrite-output":false,"width":640,"height":"auto","fit":"contain","quality":85}}
```

Use a nonempty string `id` (up to 512 bytes) and put all task flags in `options`, without the leading dashes. Keys can be sent in any order. Each line is limited to 64 KiB. Worker tasks cannot read another stdin stream.

Read JSON Lines on stdout. Each `result.event` is `ready`, `progress` (percent), `output` (the original result in `data`) or `completed` (exit code in `exit_code`). Errors carry `error.event` set to `error`. Use `task_id` to associate events with the request and wait for `completed` before sending the next one.

```bash
./dist/sneakpeek
```

Show available options.

```bash
./dist/sneakpeek --help
```

Export the machine-readable contract.

```bash
./dist/sneakpeek --describe
```

Start the SneakPeek MCP tools over stdio.

Choose one tool per preview, such as `sneakpeek_static_from_image` or `sneakpeek_animated_from_video`. Pass the corresponding options as JSON, including `input`, `output` and `overwrite-output`. The tool selects the operation.

The worker starts on demand. Set the idle timeout to `0` to release it after every call. The MCP connection stays open.

Each request fits on one line of up to 64 KiB. Each instance handles one call at a time and returns `busy` for overlapping calls. Cancel a running call through your MCP client.

```bash
./dist/sneakpeek --mcp --idle-timeout-seconds 5
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--operation` (string) — Select the preview operation.
- `--input` (file-path) — Path to the source file.
- `--output` (file-path) — Destination path including the filename.
- `--overwrite-output` (boolean) — Allow replacing an existing output file.
- `--worker` (boolean) — Start a persistent JSON Lines worker.
- `--idle-timeout-seconds` (integer) — Seconds to keep the worker alive between tasks. Set to 0 to release it after each task.

</details>

<details>
<summary><strong>--operation static-from-image → webp</strong></summary>

- `--width` (integer) — Width in pixels. Use "auto" to keep the aspect ratio without upscaling.
- `--height` (integer) — Height in pixels or "auto". With both dimensions set to "auto", the longest edge is capped.
- `--fit` (string) — How to fit the image when both dimensions are numeric.
- `--quality` (integer) — WebP encoding quality.

</details>

<details>
<summary><strong>--operation static-from-video → webp</strong></summary>

- `--width` (integer) — Width in pixels. Use "auto" to keep the aspect ratio without upscaling.
- `--height` (integer) — Height in pixels or "auto". With both dimensions set to "auto", the longest edge is capped.
- `--fit` (string) — How to fit the video frame when both dimensions are numeric.
- `--quality` (integer) — WebP encoding quality.
- `--timestamp` (number) — Time of the frame to capture in seconds from the start of the video.

</details>

<details>
<summary><strong>--operation static-from-document → webp</strong></summary>

- `--width` (integer) — Target width in pixels.
- `--height` (integer) — Target height in pixels.
- `--fit` (string) — How to fit the document page within the requested dimensions.
- `--quality` (integer) — WebP encoding quality.
- `--page-number` (integer) — Printable page to render, starting at page 1.

</details>

<details>
<summary><strong>--operation animated-from-video → webp</strong></summary>

- `--width` (integer) — Width in pixels. Use "auto" to keep the aspect ratio without upscaling.
- `--height` (integer) — Height in pixels or "auto". With both dimensions set to "auto", the longest edge is capped.
- `--fit` (string) — How to fit each video frame when both dimensions are numeric.
- `--quality` (integer) — WebP encoding quality.
- `--start-time` (number) — Start time in seconds. Frames before this point are skipped.
- `--end-time` (number) — End time in seconds. Frames at or after this point are skipped.
- `--cut-count` (integer) — Number of excerpts to distribute evenly across the selected range.
- `--cut-duration` (number) — Duration of each excerpt in seconds.
- `--frames-per-second` (integer) — Playback frame rate of the animated preview.

</details>

<details>
<summary><strong>--operation animated-from-document → webp</strong></summary>

- `--width` (integer) — Target width in pixels.
- `--height` (integer) — Target height in pixels.
- `--fit` (string) — How to fit each document page within the requested dimensions.
- `--quality` (integer) — WebP encoding quality.
- `--page-number` (integer) — First printable page to include. Page numbers start at 1.
- `--page-count` (integer) — Number of consecutive printable pages to include.
- `--page-duration` (number) — How long to display each page in seconds.

</details>

<details>
<summary><strong>--operation contact-sheet-from-video → webp</strong></summary>

- `--tile-width` (integer) — Tile width in pixels. Use "auto" to keep the aspect ratio without upscaling.
- `--tile-height` (integer) — Tile height in pixels or "auto". With both dimensions set to "auto", the longest edge of each tile is capped.
- `--fit` (string) — How to fit each video frame when both dimensions are numeric.
- `--quality` (integer) — WebP encoding quality.
- `--tile-rows` (integer) — Number of rows. Rows times columns sets the maximum number of frames sampled evenly across the full video.
- `--tile-columns` (integer) — Number of tiles in each row.
- `--include-timestamps` (boolean) — Show the time of each frame on its tile.

</details>

<details>
<summary><strong>--operation sprite-sheet-from-video → webp</strong></summary>

- `--tile-width` (integer) — Tile width in pixels. Use "auto" to keep the aspect ratio without upscaling.
- `--tile-height` (integer) — Tile height in pixels or "auto". With both dimensions set to "auto", the longest edge of each tile is capped.
- `--fit` (string) — How to fit each video frame when both dimensions are numeric.
- `--quality` (integer) — WebP encoding quality.
- `--tile-rows` (integer) — Maximum number of rows per sheet. When a sheet fills up, the next thumbnail starts a new sheet.
- `--tile-columns` (integer) — Number of tiles in each row.
- `--sampling-interval` (number) — Time in seconds between thumbnails, starting at the beginning of the video.

</details>

<details>
<summary><strong>--operation waveform-image-from-audio → webp</strong></summary>

- `--width` (integer) — Width of the waveform image in pixels.
- `--height` (integer) — Height of the waveform image in pixels.
- `--quality` (integer) — WebP encoding quality.
- `--start-time` (number) — Start time in seconds. Audio before this point is skipped.
- `--end-time` (number) — End time in seconds. Audio at or after this point is skipped.
- `--waveform-color` (hex-color) — Waveform color in #RRGGBB or #RRGGBBAA format.
- `--background-color` (hex-color) — Background color in #RRGGBB or #RRGGBBAA format.

</details>

<details>
<summary><strong>--operation waveform-data-from-audio → json</strong></summary>

- `--start-time` (number) — Start time in seconds. Audio before this point is skipped.
- `--end-time` (number) — End time in seconds. Audio at or after this point is skipped.
- `--waveform-points` (integer) — Number of equal time intervals. Each point records the minimum and maximum amplitude in one interval.

</details>

<details>
<summary><strong>--operation sample-from-audio → mp3</strong></summary>

- `--start-time` (number) — Start time in seconds. Audio before this point is skipped.
- `--end-time` (number) — End time in seconds. Audio at or after this point is skipped.
- `--bitrate` (integer) — Constant MP3 bitrate in kilobits per second.
- `--cut-count` (integer) — Number of evenly spaced audio excerpts to join. Use 1 for a continuous clip.
- `--cut-duration` (number) — Duration of each audio excerpt in seconds.

</details>

<details>
<summary><strong>--operation artwork-from-audio → webp</strong></summary>

- `--width` (integer) — Target width in pixels.
- `--height` (integer) — Target height in pixels.
- `--fit` (string) — How to fit the embedded artwork within the requested dimensions.
- `--quality` (integer) — WebP encoding quality.

</details>

### 4.3 Examples

<details>
<summary><strong>Create a thumbnail up to 640 pixels wide</strong></summary>

```bash
./dist/sneakpeek \
    --operation static-from-image \
    --input photo.jpg \
    --output thumbnail.webp \
    --overwrite-output false \
    --width 640 \
    --height auto \
    --fit contain \
    --quality 85
```

</details>

<details>
<summary><strong>Draw a waveform for the first ten seconds</strong></summary>

![Draw a waveform for the first ten seconds](.github/previews/waveform.webp)

```bash
./dist/sneakpeek \
    --operation waveform-image-from-audio \
    --input music.wav \
    --output waveform.webp \
    --overwrite-output false \
    --width 1200 \
    --height 120 \
    --quality 95 \
    --start-time 0 \
    --end-time 10 \
    --waveform-color '#89FAC6' \
    --background-color '#013743'
```

</details>

<details>
<summary><strong>Capture a frame at 0.6 seconds</strong></summary>

```bash
./dist/sneakpeek \
    --operation static-from-video \
    --input lake.mp4 \
    --output lake.webp \
    --overwrite-output false \
    --width 640 \
    --height auto \
    --fit contain \
    --quality 90 \
    --timestamp 0.6
```

</details>

<details>
<summary><strong>Make a timestamped contact sheet</strong></summary>

```bash
./dist/sneakpeek \
    --operation contact-sheet-from-video \
    --input lake.mp4 \
    --output sheet.webp \
    --overwrite-output false \
    --tile-width 320 \
    --tile-height 180 \
    --fit contain \
    --quality 88 \
    --tile-rows 2 \
    --tile-columns 2 \
    --include-timestamps true
```

</details>

<details>
<summary><strong>Animate the first six seconds</strong></summary>

```bash
./dist/sneakpeek \
    --operation animated-from-video \
    --input lake.mp4 \
    --output day-night.webp \
    --overwrite-output false \
    --width 480 \
    --height auto \
    --fit contain \
    --quality 80 \
    --start-time 0 \
    --end-time 6 \
    --cut-count 1 \
    --cut-duration 6 \
    --frames-per-second 12
```

</details>

<details>
<summary><strong>Preview the first page of a PDF</strong></summary>

```bash
./dist/sneakpeek \
    --operation static-from-document \
    --input report.pdf \
    --output cover.webp \
    --overwrite-output false \
    --width 600 \
    --height 800 \
    --fit contain \
    --quality 85 \
    --page-number 1
```

</details>

<details>
<summary><strong>Save a ten-second MP3 sample</strong></summary>

```bash
./dist/sneakpeek \
    --operation sample-from-audio \
    --input recording.mp3 \
    --output sample.mp3 \
    --overwrite-output false \
    --start-time 0 \
    --end-time 10 \
    --bitrate 192 \
    --cut-count 1 \
    --cut-duration 10
```

</details>

<details>
<summary><strong>Start a worker with a five-second idle timeout</strong></summary>

```bash
./dist/sneakpeek \
    --worker true \
    --idle-timeout-seconds 5
```

</details>

---

## 5. Building the Binary

Build SneakPeek from the project folder.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-sneakpeek)
