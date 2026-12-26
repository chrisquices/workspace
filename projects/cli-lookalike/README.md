<h1 align="center">LookAlike</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="LookAlike" height="100">
</div>

<br />

<p align="center">
    Find duplicate files offline on Apple silicon.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-lookalike">What is LookAlike?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is LookAlike?

LookAlike groups copies of the same file, even when someone has changed its name, stripped metadata, resized a picture or converted a recording. It only reports matches. Your application decides which files to keep.

BLAKE3 checks every file. LookAlike also compares decoded content, uses [CopyNCE](https://github.com/eddielyc/CopyNCE) for pictures and video frames, [LAION Neural Audio Fingerprint](https://huggingface.co/laion/neural-audio-fingerprint) for sound, and hashed passages for text. Apple Vision reads scanned PDF pages. The executable includes the models and runs offline.

**Supported formats**

| Input or output | Format |
|

---

## 2. Requirements

### 2.1 Running LookAlike

- Apple silicon Mac running macOS 14 or later
- About 540 MB of disk space and readable local files

### 2.2 Building from source

- Xcode Command Line Tools with the macOS 14 SDK or newer, Python 3.12 with pip and venv
- Internet access for initial downloads and 15 GB free for the build

---

## 3. Installation

Run `./build.sh` in the project folder to create the standalone executable `dist/lookalike`. The build verifies [downloaded inputs](src/models/checksums/inputs.json) and caches them in `~/Library/Caches/cli-lookalike`. See [third-party notices](src/tools/NOTICE.txt).

```bash
chmod +x ./dist/lookalike
./dist/lookalike --help
```

---

## 4. Usage

### 4.1 Commands

Build LookAlike.

```bash
./build.sh
```

For a single invocation, start with `--operation`. Supply every option for the selected operation in the order shown in [Examples](#43-examples).

- `--operation extract` produces one fingerprint per file. Redirect standard output to a JSON Lines catalog.
- `--operation compare` compares two files with `--input` and `--against`. For saved fingerprints, supply two single-record catalogs or one two-record catalog with `--input`.
- `--operation scan` groups related files. Each input ID must be unique. Set `--progress true` only for original files.
- `--operation match` compares incoming files or saved fingerprints against the catalog specified by `--against`.

**Input and saved fingerprints**

Use `--input` for one file or folder. Folders are scanned recursively. LookAlike skips `.DS_Store`. To stream original files, replace the input paths with `--stdin true`, send one UTF-8 JSON object per line, such as `{"id":"42","path":"photo.jpg"}`, then close the stream. IDs must be nonempty and at most 8192 bytes. Each line is limited to 32 MB.

For `--fingerprints true` and reference catalogs, keep the complete successful JSON lines from `extract`, including the outer `result` and `error` fields. Resolve failed files before using a catalog. Saved fingerprints never reopen originals. Regenerate incompatible records from their source files.

Each fingerprint includes its file ID, byte count, media type and a list of parts. Compare parts only within the same `space`.

| Kind | Space | Encoding |
| --- | --- | --- |
| Binary | `blake3-256` | Base64 digest |
| Visual | `copynce-vits-224-829fdf4a-rgb1` | 512 little-endian float16 values per timestamp, Base64 |
| Sound | `laion-audio-2fb85d11-16k1` | 128 little-endian float16 values per timestamp, Base64 |
| Text | `byte8-minhash128-r1` | Base64 little-endian uint64 sketch and counts |

**Output**

Each JSON line contains a `result` object and null `error`, or a null `result` and an `error` object with `id` and `message`. Extraction failures identify the input with `file_id`. Result types are `fingerprint`, `progress`, `comparison` and `group`. The threshold controls grouping and matching. Classification boundaries stay fixed.

LookAlike writes JSON Lines to standard output. A scan with no matches produces no group rows. If A matches B and B matches C, all three belong together. The group also includes the A–C comparison even if that score falls below the cutoff.

| Classification | Meaning |
| --- | --- |
| `exact_duplicate` | Same size and BLAKE3 digest. Renaming a copy leaves the score at 100. |
| `content_duplicate` | Same decoded content at 100. Two photos can have identical pixels but different embedded GPS data. |
| `near_duplicate` | A likely edited copy scoring 80 to 99.99, such as a resized picture or the same footage with different audio. |
| `not_duplicate` | Below 80. A shared subject alone does not establish a copy. |

Scores measure similarity. They are not calibrated probabilities. Review the individual `components` and `evidence` before acting. With original files LookAlike can check image candidates with a second model and compare audio waveforms. Saved records omit those checks, so scores can differ. `verified` indicates an identity, passage or secondary check.

Media analysis samples the main video and audio streams and favors whole recordings over excerpts. Documents are compared by extracted text, which can miss layout and graphics. Searches over more than 512 references at thresholds of 80 or above use approximate candidate selection and can miss near matches.

Exit codes are `0` for success, `1` for failure, `2` for usage errors and `3` for incomplete results. Check any record with a `warning` before relying on it.

**Reviewing differences**

Run `--operation scan` once on the originals. Each group contains `members` and a `comparisons` array with every pair in input order. Eight files give you 28 comparisons. Select a pair by its `left` and `right` IDs to switch between files without another call. Large groups take more time and memory because the number of pairs grows quadratically.

Use `--operation compare` to check just two files. Both commands include three arrays alongside each pair’s score. An empty array means there was nothing to report for that part of the comparison.

```json
{
  "left": "a",
  "right": "b",
  "markers": [
    {
      "key": "format",
      "left": {"direction": "different", "value": "PNG"},
      "right": {"direction": "different", "value": "JPEG"}
    },
    {
      "key": "resolution",
      "left": {"direction": "higher", "value": [2400, 1600]},
      "right": {"direction": "lower", "value": [1200, 800]}
    }
  ],
  "regions": [
    {
      "id": "r1",
      "left": {"x": 0.16, "y": 0.56, "width": 0.20, "height": 0.26},
      "right": {"x": 0.10, "y": 0.50, "width": 0.23, "height": 0.30}
    }
  ],
  "timestamps": []
}
```

**Markers** give both sides of one measured difference. Use `key` to line up a row, `direction` for its wording and `value` for the details. Equal values are omitted. A renamed copy can still have a `file_name` marker even when every byte matches.

| Keys | Values and directions |
| --- | --- |
| `file_name`, `format`, `aspect_ratio`, `color_profile`, `audio_codec`, `video_codec` | Both sides say `different`. Formats use uppercase. A missing profile or codec is `null`. |
| `metadata` | Both sides say `different`. Only changed fields from ImageIO or FFmpeg appear, under their original namespaces. Missing fields are `null`. Binary tags use a byte count and BLAKE3 digest. Values can include private data such as GPS coordinates. |
| `file_size` | Bytes, `larger` or `smaller` |
| `file_name_length`, `duration` | Characters including the extension, or milliseconds, `longer` or `shorter`. Duration differences of 40 ms or less are ignored. |
| `resolution` | Width and height in pixels, `higher` or `lower` by total pixel count. Equal counts with different dimensions give `different`. |
| `bit_depth`, `channels`, `sample_rate` | Bits per channel, audio channel count or Hz, `higher` or `lower` |
| `brightness`, `contrast`, `saturation`, `transparency`, `sharpness` | `higher` or `lower` based on image measurements |

LookAlike measures still images in sRGB with the long edge scaled to 512 pixels. It compares average brightness and saturation at a 3-point difference, contrast at 2 points and transparency at 0.1 points on a 0–100 scale. Sharpness measures edge strength relative to contrast. A change must reach both 0.5 units and 15% of the higher reading. Noise can increase this measurement.

**Regions** pair up to 64 selected local changes. OpenCV aligns images at up to 1,600 pixels on the long edge and filters out broad changes in color and blur. Draw both boxes for the same `id` together. Each box uses fractions of the oriented image from its top left. Multiply `x` and `width` by the displayed image width, and `y` and `height` by its height. IDs can repeat across pairs in a group when boxes clearly overlap on a shared image. Boxes can miss edits, especially tiny ones.

**Timestamps** locate audio and video changes on each file’s own timeline. For example, `{"track":"audio","side":"right","start_ms":1000,"end_ms":2000}` covers the second from 1 to 2 seconds, excluding the endpoint. A cut can affect just one side. Sampling starts at 100 ms for audio and 200 ms for video and gets coarser on long recordings.

**Warm worker**

Use `--worker true --idle-timeout-seconds 5` to process one task at a time in the same process. Wait for `ready`, then send one JSON object per line on stdin. The first request has 10 seconds to arrive. After each task, the worker waits the specified number of idle seconds. Set `0` to exit after the first task. Closing stdin ends the worker after pending input.

```json
{"id":"42","options":{"operation":"extract","input":"photo.jpg","parallel":1}}
```

Use a nonempty string `id` (up to 512 bytes) and put all task flags in `options`, without the leading dashes. Keys can be sent in any order. Each line is limited to 64 KiB. Worker tasks cannot read another stdin stream.

Read JSON Lines on stdout. Each `result.event` is `ready`, `progress` (percent), `output` (the original result in `data`) or `completed` (exit code in `exit_code`). Errors carry `error.event` set to `error`. Use `task_id` to associate events with the request and wait for `completed` before sending the next one.

**Executable path**

```bash
./dist/lookalike
```

Show usage and exit.

```bash
./dist/lookalike --help
```

Print the CLI contract as JSON.

```bash
./dist/lookalike --describe
```

Start the `lookalike_extract`, `lookalike_compare`, `lookalike_scan` and `lookalike_match` MCP tools over stdio.

Pass the file or folder options as JSON. The tool selects the operation. Folder extraction returns `result.files`. Scans compare the entire set before paging. Multiple results appear in `result.records`. For the next 25 entries, repeat the call with `result.next_cursor` as `cursor` until it is null.

The worker starts on demand. Set the idle timeout to `0` to release it after every call. The MCP connection stays open.

Each request fits on one line of up to 64 KiB. Each instance handles one call at a time and returns `busy` for overlapping calls. Cancel a running call through your MCP client.

```bash
./dist/lookalike --mcp --idle-timeout-seconds 5
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--operation` (string) — Choose extract, compare, scan or match.
- `--worker` (boolean) — Start a persistent JSON Lines worker.
- `--idle-timeout-seconds` (integer) — Seconds to keep the worker alive between tasks. Set to 0 to release it after each task.

</details>

<details>
<summary><strong>--operation extract</strong></summary>

- `--input` (string) — Path to one file or directory.
- `--stdin` (boolean) — Read JSON Lines from standard input instead of paths.
- `--parallel` (integer) — Process 1 to 8 files at once, subject to available memory.

</details>

<details>
<summary><strong>--operation compare</strong></summary>

- `--input` (file-path) — First file or saved fingerprint catalog.
- `--against` (file-path) — Second file or single-record catalog.
- `--stdin` (boolean) — Read JSON Lines from standard input instead of paths.
- `--fingerprints` (boolean) — Read saved fingerprint records instead of original files.
- `--parallel` (integer) — Process 1 to 8 files at once, subject to available memory.

</details>

<details>
<summary><strong>--operation scan</strong></summary>

- `--input` (string) — Path to one file, directory or saved fingerprint catalog.
- `--stdin` (boolean) — Read JSON Lines from standard input instead of paths.
- `--fingerprints` (boolean) — Read saved fingerprint records instead of original files.
- `--parallel` (integer) — Process 1 to 8 files at once, subject to available memory.
- `--threshold` (number) — Minimum score from 0 to 100 for a group or match.
- `--progress` (boolean) — Include ordered progress rows when scanning original files.

</details>

<details>
<summary><strong>--operation match</strong></summary>

- `--input` (string) — Path to one file, directory or saved fingerprint catalog.
- `--stdin` (boolean) — Read JSON Lines from standard input instead of paths.
- `--fingerprints` (boolean) — Read saved fingerprint records instead of original files.
- `--parallel` (integer) — Process 1 to 8 files at once, subject to available memory.
- `--threshold` (number) — Minimum score from 0 to 100 for a group or match.
- `--against` (file-path) — Path to the reference catalog produced by extract.

</details>

### 4.3 Examples

<details>
<summary><strong>Extract fingerprints from a folder</strong></summary>

```bash
./dist/lookalike \
    --operation extract \
    --input ./photos \
    --parallel 4
```

</details>

<details>
<summary><strong>Compare two files</strong></summary>

```bash
./dist/lookalike \
    --operation compare \
    --input original.jpg \
    --against edited.png \
    --fingerprints false \
    --parallel 1
```

</details>

<details>
<summary><strong>Compare two saved fingerprints from one catalog</strong></summary>

```bash
./dist/lookalike \
    --operation compare \
    --input pair.jsonl \
    --fingerprints true \
    --parallel 1
```

</details>

<details>
<summary><strong>Scan a folder for duplicates</strong></summary>

```bash
./dist/lookalike \
    --operation scan \
    --input ./photos \
    --fingerprints false \
    --parallel 4 \
    --threshold 85 \
    --progress true
```

</details>

<details>
<summary><strong>Match a file against saved fingerprints</strong></summary>

```bash
./dist/lookalike \
    --operation match \
    --input new.jpg \
    --fingerprints false \
    --parallel 1 \
    --threshold 80 \
    --against library.jsonl
```

</details>

<details>
<summary><strong>Scan a saved fingerprint catalog</strong></summary>

```bash
./dist/lookalike \
    --operation scan \
    --input library.jsonl \
    --fingerprints true \
    --parallel 1 \
    --threshold 90 \
    --progress false
```

</details>

<details>
<summary><strong>Extract fingerprints from standard input</strong></summary>

```bash
./dist/lookalike \
    --operation extract \
    --stdin true \
    --parallel 1
```

</details>

<details>
<summary><strong>Start a worker with a five-second idle timeout</strong></summary>

```bash
./dist/lookalike \
    --worker true \
    --idle-timeout-seconds 5
```

</details>

---

## 5. Building the Binary

Build LookAlike.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-lookalike)
