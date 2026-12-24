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

PE-Core L/14 336 handles visuals, E5 Base v2 handles text, and CLAP HTSAT unfused handles sounds and music. Apple Vision reads text in images and scanned pages. Whisper Large v3 Turbo (8-bit) transcribes English speech. GreyMatter embeds both kinds of text with E5 and exits after each job.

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

Use `query` with one search phrase and `--only` to select a space. Use `extract` with file paths or `--stdin true`. Supply the sampling level and all five extraction switches explicitly in the order shown in [Examples](#43-examples).

**Batch input**

Send one UTF-8 JSON object per line, for example `{"id":"82","path":"./lecture.mp4"}`. Each line must contain exactly two strings. The ID must be nonempty and at most 512 bytes. The line limit is 64 KiB. Close stdin after the last record. Direct file paths serve as their own IDs.

**Output**

Read one JSON object per line. Success puts the record in `result` with `error` set to null. Failure sets `result` to null and supplies `error.id` and `error.message`. File errors also include `file_id` and `stage`. A malformed batch request stops the process. File processing errors allow the batch to continue.

- `query` returns a vector for each selected space and its token count.
- `embedding` includes the file ID, zero-based index, source and location when available.
- `complete` ends a file with counts, accuracy and status (`ok`, `empty`, `partial` or `error`).
- `notices` contains the third-party notices in `text`.

Decode `embedding` from Base64 as little-endian 16-bit floats. Compare normalized vectors only when their `space` identifiers match. Rank by cosine similarity within each space.

| Kind | Dimensions | Space |
| --- | ---: | --- |
| Visual | 1024 | `pe-l14-336-40c36ae8-rgb1` |
| Text | 768 | `e5-base-v2-f52bf8ec-mean1` |
| Sound | 512 | `clap-unfused-c28f2883-slaney1` |

**Exit codes** — 0 for success, 1 for runtime failure, 2 for invalid input or usage, 3 for incomplete files.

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

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--only` (string) — Select which query vectors to generate.
- `--accuracy` (string) — Select the media sampling level.
- `--stdin` (boolean) — Read one JSON object per line with string id and path.
- `--vectors-only` (boolean) — Omit passage text, recognized text and transcripts.
- `--no-ocr` (boolean) — Skip text recognition on visual content.
- `--no-visual` (boolean) — Skip image embeddings.
- `--no-speech` (boolean) — Skip English speech transcription.
- `--no-sound` (boolean) — Skip sound and music embeddings.
- `--notices` (boolean) — Print third-party notices and exit.

</details>

### 4.3 Examples

<details>
<summary><strong>Create a visual query vector</strong></summary>

```bash
./dist/greymatter query 'a train at night' \
    --only visual
```

</details>

<details>
<summary><strong>Extract embeddings from a video</strong></summary>

```bash
./dist/greymatter extract lecture.mp4 \
    --accuracy high \
    --vectors-only false \
    --no-ocr false \
    --no-visual false \
    --no-speech false \
    --no-sound false
```

</details>

<details>
<summary><strong>Read a batch from standard input</strong></summary>

```bash
./dist/greymatter extract \
    --stdin true \
    --accuracy medium \
    --vectors-only false \
    --no-ocr false \
    --no-visual false \
    --no-speech false \
    --no-sound false
```

</details>

<details>
<summary><strong>Read third-party notices</strong></summary>

```bash
./dist/greymatter \
    --notices true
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
