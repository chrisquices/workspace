<h1 align="center">GreyMatter</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="GreyMatter" height="100">
</div>

<br />

<p align="center">
    Offline visual, text, speech and sound embeddings for Apple silicon.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-greymatter">What is GreyMatter?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is GreyMatter?

GreyMatter turns local files and English search phrases into embeddings. Your application stores the file embeddings once. When someone searches for “a train at night,” GreyMatter converts the phrase into a vector so the application can rank matching images and video frames without reopening the files.

PE-Core L/14 336 handles visuals, E5 Base v2 handles text, and CLAP HTSAT unfused handles sounds and music. Apple Vision reads text in images and scanned pages. Whisper Large v3 Turbo (8-bit) transcribes English speech. GreyMatter embeds both kinds of text with E5.

**Supported formats**

| Input or output | Format |
|

---

## 2. Requirements

### 2.1 Running GreyMatter

- Apple silicon Mac running macOS 14 or later
- About 3.33 GB of disk space for the executable

### 2.2 Building from source

- Xcode Command Line Tools, Python 3.12 with pip and venv
- Internet access for initial downloads and at least 15 GB free for a clean build

---

## 3. Installation

Run `./build.sh` from the project folder to create `dist/greymatter`. The executable runs offline. Build inputs are listed in [the manifest](src/models/checksums/inputs.json) and cached under `~/Library/Caches/cli-greymatter`. See [third-party notices](src/tools/NOTICE.txt).

```bash
chmod +x ./dist/greymatter
./dist/greymatter --help
```

---

## 4. Usage

### 4.1 Commands

Build GreyMatter.

```bash
./build.sh
```

Use `--operation extract` with one local file or a stream of requests. Set `--include-text true` to return the original text alongside text embeddings. OCR and speech transcription can still produce embeddings with `--include-text false`.

Use `--operation query` with an English phrase. Enable any combination of visual, text and sound search. To search for words in documents, images or transcripts, set `--text true`. Supply every switch for the selected operation in the order shown in [Examples](#43-examples).

**Batch input**

Use `--stdin true` in place of `--input`. Send one UTF-8 JSON object per line, for example `{"id":"82","path":"./lecture.mp4"}`. Each line must contain exactly two strings. The ID must be nonempty and at most 512 bytes. The line limit is 64 KiB. Close stdin after the last record. Direct file paths serve as their own IDs.

**Output**

Read one JSON object per line. Success puts the record in `result` with `error` set to null. Failure sets `result` to null and supplies `error.id` and `error.message`. File errors also include `file_id` and `stage`. A malformed batch request stops the process. File processing errors allow the batch to continue.

- `query` returns a vector for each selected space and its token count.
- `embedding` includes the file ID, zero-based index, source and location when available.
- `complete` ends a file with counts, accuracy and status (`ok`, `empty`, `partial` or `error`).

Decode `embedding` from Base64 as little-endian 16-bit floats. Compare normalized vectors only when their `space` identifiers match. Rank by cosine similarity within each space.

| Kind | Dimensions | Space |
| --- | ---: | --- |
| Visual | 1024 | `pe-l14-336-40c36ae8-rgb1` |
| Text | 768 | `e5-base-v2-f52bf8ec-mean1` |
| Sound | 512 | `clap-unfused-c28f2883-slaney1` |

**Exit codes** — 0 for success, 1 for runtime failure, 2 for invalid input or usage, 3 for incomplete files.

**Warm worker**

Use `--worker true --idle-timeout-seconds 5` to process one task at a time in the same process. Wait for `ready`, then send one JSON object per line on stdin. The first request has 10 seconds to arrive. After each task, the worker waits the specified number of idle seconds. Set `0` to exit after the first task. Closing stdin ends the worker after pending input.

```json
{"id":"42","options":{"operation":"query","phrase":"a train at night","visual":true,"text":false,"sound":false}}
```

Use a nonempty string `id` (up to 512 bytes) and put all task flags in `options`, without the leading dashes. Keys can be sent in any order. Each line is limited to 64 KiB. Worker tasks cannot read another stdin stream.

Read JSON Lines on stdout. Each `result.event` is `ready`, `progress` (percent), `output` (the original result in `data`) or `completed` (exit code in `exit_code`). Errors carry `error.event` set to `error`. Use `task_id` to associate events with the request and wait for `completed` before sending the next one.

**Executable path**

```bash
./dist/greymatter
```

Show usage and exit.

```bash
./dist/greymatter --help
```

Print the CLI contract as JSON.

```bash
./dist/greymatter --describe
```

Start the `greymatter_extract` and `greymatter_query` MCP tools over stdio.

Pass the options for one file or search phrase as JSON. The tool selects the operation. Multiple results appear in `result.records`. For the next 25 entries, repeat the call with `result.next_cursor` as `cursor` until it is null.

The worker starts on demand. Set the idle timeout to `0` to release it after every call. The MCP connection stays open.

Each request fits on one line of up to 64 KiB. Each instance handles one call at a time and returns `busy` for overlapping calls. Cancel a running call through your MCP client.

```bash
./dist/greymatter --mcp --idle-timeout-seconds 5
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--operation` (string) — Select extract for files or query for a search phrase.
- `--worker` (boolean) — Start a persistent JSON Lines worker.
- `--idle-timeout-seconds` (integer) — Seconds to keep the worker alive between tasks. Set to 0 to release it after each task.

</details>

<details>
<summary><strong>--operation extract</strong></summary>

- `--input` (file-path) — Path to one local file.
- `--stdin` (boolean) — Read one JSON object per line with string id and path.
- `--accuracy` (string) — Select the media sampling level.
- `--include-text` (boolean) — Return passage text, recognized text and transcripts alongside their embeddings.
- `--ocr` (boolean) — Recognize and embed text in visual content.
- `--visual` (boolean) — Generate embeddings for images and video frames.
- `--speech` (boolean) — Transcribe English speech and embed the transcript.
- `--sound` (boolean) — Generate embeddings for sounds and music.

</details>

<details>
<summary><strong>--operation query</strong></summary>

- `--phrase` (string) — English phrase to search for.
- `--visual` (boolean) — Generate a query vector for images and video frames.
- `--text` (boolean) — Generate a query vector for text, including OCR and speech transcripts.
- `--sound` (boolean) — Generate a query vector for sounds and music.

</details>

### 4.3 Examples

<details>
<summary><strong>Create a visual query vector</strong></summary>

```bash
./dist/greymatter \
    --operation query \
    --phrase 'a train at night' \
    --visual true \
    --text false \
    --sound false
```

</details>

<details>
<summary><strong>Extract embeddings and text from a video</strong></summary>

```bash
./dist/greymatter \
    --operation extract \
    --input lecture.mp4 \
    --accuracy high \
    --include-text true \
    --ocr true \
    --visual true \
    --speech true \
    --sound true
```

</details>

<details>
<summary><strong>Read a batch from standard input</strong></summary>

```bash
./dist/greymatter \
    --operation extract \
    --stdin true \
    --accuracy medium \
    --include-text false \
    --ocr true \
    --visual true \
    --speech true \
    --sound true
```

</details>

<details>
<summary><strong>Start a worker with a five-second idle timeout</strong></summary>

```bash
./dist/greymatter \
    --worker true \
    --idle-timeout-seconds 5
```

</details>

---

## 5. Building the Binary

Build GreyMatter.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-greymatter)
