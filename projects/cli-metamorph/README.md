<h1 align="center">MetaMorph</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="MetaMorph" height="100">
</div>

<br />

<p align="center">
    Read, edit, copy and extract file metadata offline on your Mac.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/ExifTool-235466?style=for-the-badge" alt="ExifTool" />
    <img height="32" src="https://img.shields.io/badge/FFprobe-00773B?style=for-the-badge&amp;logo=ffmpeg&amp;logoColor=white" alt="FFprobe" />
    <img height="32" src="https://img.shields.io/badge/TagLib-644896?style=for-the-badge" alt="TagLib" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-metamorph">What is MetaMorph?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is MetaMorph?

MetaMorph runs offline as a single executable. Use it from Terminal or a script to inspect local files, edit tags, extract album covers or read the settings saved with a generated image. Each file produces one line of JSON.

The same field names work across formats. For example, `music.artist` reads the artist from an MP3, FLAC or M4A file. Run `capabilities` on a file to see which fields you can change and which resources you can extract.

**Supported formats**

| File type | What you can read | What you can edit |
| --- | --- | --- |
| JPEG, TIFF | EXIF, XMP, IPTC, dates, camera settings, GPS and previews | Supported camera, location and rights fields, keywords, comments, custom properties and generation settings |
| PNG, APNG | Image and animation details, repeated text entries, prompts and workflows | Text, comments, custom properties and supported generation settings |
| WebP, GIF, HEIC, AVIF | Image properties and available animation details | Compatible WebP generation settings only |
| MP3, FLAC | Audio streams, music tags and embedded artwork | Music tags, comments and ordered cover images with roles |
| M4A, MP4 | Tracks, chapters, music tags and artwork | iTunes tags, comments and ordered covers on compatible files |
| WAV, Ogg, MOV, MKV, WebM | Streams, tags, chapters and available attachments | Read-only |
| PDF, DOCX, XLSX, PPTX, archives, fonts and executables | Document properties and file headers | Read-only |

MetaMorph also reads other formats supported by the bundled ExifTool. It checks file contents even when a file has been renamed. If it cannot identify the format, it still returns available filesystem details. Use `--schema true` for the full format list, field mappings and limits.

---

## 2. Requirements

### 2.1 Running MetaMorph

- Apple silicon Mac running macOS 14 or later.
- Free space for a complete copy of the target when editing.

### 2.2 Building from source

- Xcode Command Line Tools and internet access for the first build.

---

## 3. Installation

Build from source, then run the standalone executable from the project folder.

```bash
chmod +x ./dist/metamorph
./dist/metamorph --help
```

---

## 4. Usage

### 4.1 Commands

Build MetaMorph.

```bash
./build.sh
```

Use `--help` for complete command forms. Supply options in the order shown.

| Operation | Behavior |
| --- | --- |
| `PATH ... --parallel N --raw BOOL --recursive BOOL` | Read metadata from files or folders. |
| `get FILE FIELD` | Read one value or resource description. |
| `capabilities FILE` | List available operations, restrictions and the current revision. |
| `set FILE FIELD VALUE` | Create or replace a supported field. |
| `add FILE FIELD VALUE` | Append a value and return its assigned path. Duplicates are allowed. |
| `update FILE FIELD VALUE` | Change an existing value. |
| `delete FILE FIELD` | Remove a field, group or indexed entry. |
| `copy SOURCE DESTINATION [FIELD]` | Transfer a field or the supported editable set between two existing files. With `--output`, save a new copy of the destination. |
| `extract FILE FIELD --output PATH` | Save a resource, UTF-8 text or structured JSON to a new file. |
| `update FILE --from CHANGES.json` | Change existing fields from a sparse JSON object. |
| `--stdin true --parallel N --raw BOOL` | Read one request per line, such as `{"path":"photo.jpg","id":"1"}`. |
| `--normalize true` | Read saved `--raw true` output from standard input without opening the files. |

For example, append `get photo.jpg file.name` to the command below to read the filename. Use `--` before literal filenames that look like options or commands.

For set, add and update, replace VALUE with `--json JSON` or `--file PATH --type ROLE` when appropriate. Use `--type auto` for non-artwork files.

Every edit ends with a destination (`--output PATH` or `--in-place true`), then `--if-revision TOKEN` and `--dry-run true` or `--dry-run false`. Preview changes with `--dry-run true`. Use a revision from a prior read to guard against stale edits. The explicit value `any` skips that check. Existing output files are never overwritten. Keep backups before editing in place.

Each file produces one JSON line. Check `result.status` and `result.warnings` for partial results. Read normalized fields under `result.data`. On failure, `result` is null. Inspect `error.id`, `error.message` and the failed file under `error.record`. If the receipt is missing or reports `commit_uncertain`, reread the file before retrying.

| Exit code | Meaning |
| --- | --- |
| 0 | Success, including an empty batch |
| 1 | Parse failure or fatal processing error |
| 2 | Invalid command or options |
| 3 | File access failure or source changed |
| 4 | Incompatible replay record |
| 5 | Partial result or batch with failures |
| 6 | Resource limit reached |
| 7 | Missing, incompatible, unsupported or ambiguous field |
| 8 | Write conflict, failed verification or uncertain commit |
| 130 | Interrupted |

```bash
./dist/metamorph
```

Show this help and exit.

```bash
./dist/metamorph --help
```

Print the CLI contract as JSON.

```bash
./dist/metamorph --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--parallel` (integer) — Process 1 to 8 reads concurrently, returning results in order.
- `--output` (file-path) — Publish a new file. Required for extraction.
- `--in-place` (boolean) — Explicitly allow the edit to replace the original file.
- `--if-revision` (string) — Supply the expected target revision or any to skip the revision check.
- `--json` (string) — Use one typed JSON value instead of a plain value.
- `--from` (file-path) — Update existing leaves from a sparse JSON object.
- `--file` (file-path) — Supply local artwork or workflow bytes.
- `--type` (string) — Supply an artwork role or auto to use the embedded role or format behavior.
- `--version` (boolean) — Show build and bundled component versions.
- `--schema` (boolean) — Print machine-readable schemas, coverage and limits.
- `--raw` (boolean) — Return unmerged extraction evidence on reads.
- `--recursive` (boolean) — Descend into directories on reads.
- `--stdin` (boolean) — Read one JSON path request per line until EOF.
- `--normalize` (boolean) — Replay saved raw JSON Lines without reading files.
- `--dry-run` (boolean) — Validate and preview an edit without writing media.

</details>

### 4.3 Examples

<details>
<summary><strong>Inspect a local image</strong></summary>

```bash
./dist/metamorph photo.jpg \
    --parallel 1 \
    --raw false \
    --recursive false
```

</details>

<details>
<summary><strong>Read the artist tag</strong></summary>

```bash
./dist/metamorph get song.mp3 music.artist
```

</details>

<details>
<summary><strong>List editable fields and available operations</strong></summary>

```bash
./dist/metamorph capabilities photo.jpg
```

</details>

<details>
<summary><strong>Preview an artist change without writing to disk</strong></summary>

```bash
./dist/metamorph set song.mp3 music.artist 'Example Artist' \
    --output edited.mp3 \
    --if-revision any \
    --dry-run true
```

</details>

<details>
<summary><strong>Read raw metadata from a folder and its subfolders</strong></summary>

```bash
./dist/metamorph ./photos \
    --parallel 1 \
    --raw true \
    --recursive true
```

</details>

---

## 5. Building the Binary

Build MetaMorph.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-metamorph)
