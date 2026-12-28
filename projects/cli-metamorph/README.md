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

The same field names work across formats. For example, `music.artist` reads the artist from an MP3, FLAC or M4A file. Run `--operation capabilities` on a file to see which fields you can change and which resources you can extract.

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

Start with `--operation`. Supply flags in the order shown by `--help`. Use `--schema true` or `--version true` alone.

| Operation | Behavior |
| --- | --- |
| `read` | Read one file or folder with `--input`. |
| `get` | Read one value or resource description with `--field`. |
| `capabilities` | List available operations, restrictions and the current revision. |
| `extract` | Save a resource, UTF-8 text or structured JSON to a new file. |
| `delete` | Remove a field, group or indexed entry. |
| `copy` | Transfer one field or all editable metadata from `--input` to an existing `--destination`. Use `--output` to save a new copy of the destination. |
| `set` | Create or replace a supported field. |
| `add` | Append a value and return its assigned path. Duplicates are allowed. |
| `update` | Change an existing field or provide a sparse JSON object with `--from`. |
| `normalize` | Use `--input` to read a JSON Lines file of saved `--raw true` results without reopening the originals. |

For set, add and update, choose `--value-source text`, `json` or `file`. Supply the field and its matching `--value`, `--json` or `--file` and `--type` after the edit flags. Use `--type auto` for non-artwork files. Update also accepts `--value-source from` with `--from` for a sparse JSON file. Copy requires `--copy-all true` for all metadata or `--copy-all false` followed by `--field` after the edit flags.

Every edit requires `--in-place true` or `false`, `--if-revision TOKEN` and `--dry-run true` or `false`. With `--in-place false`, supply `--output PATH` last. Preview changes with `--dry-run true`. Use a revision from a prior read to guard against stale edits. The explicit value `any` skips that check. Existing output files are never overwritten. Keep backups before editing in place.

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

Show build and bundled component versions.

```bash
./dist/metamorph --version true
```

<details>
<summary><strong>version parameters</strong></summary>

- `--version` (boolean) — Show build and bundled component versions.

</details>

Print machine-readable schemas, coverage and limits.

```bash
./dist/metamorph --schema true
```

<details>
<summary><strong>schema parameters</strong></summary>

- `--schema` (boolean) — Print machine-readable schemas, coverage and limits.

</details>

Start the MetaMorph MCP tools over stdio.

Choose one tool per operation. Pass the same options as JSON, including `in-place`, `if-revision` and `dry-run` for edits. Supply `output` only when `in-place` is false. For `metamorph_normalize`, pass the path to saved raw JSON Lines as `input`. Results appear in `result.records`. The `metamorph_schema` and `metamorph_version` tools take no arguments. Folder reads return `result.files`. For the next 25 entries, repeat the call with `result.next_cursor` as `cursor` until it is null.

Each request fits on one line of up to 64 KiB. Each instance handles one call at a time and returns `busy` for overlapping calls. Cancel a running call through your MCP client.

```bash
./dist/metamorph --mcp
```

### 4.2 Parameters

<details>
<summary><strong>Shared parameters</strong></summary>

- `--operation` (string) — Choose a metadata operation.

</details>

<details>
<summary><strong>--operation read</strong></summary>

- `--input` (string) — Path to one file or directory.
- `--parallel` (integer) — Process 1 to 8 reads concurrently, returning results in order.
- `--raw` (boolean) — Return unmerged extraction evidence.
- `--recursive` (boolean) — Descend into subdirectories.

</details>

<details>
<summary><strong>--operation get</strong></summary>

- `--input` (file-path) — Path to the source file.
- `--field` (string) — Metadata field path relative to the data object.

</details>

<details>
<summary><strong>--operation capabilities</strong></summary>

- `--input` (file-path) — Path to the source file.

</details>

<details>
<summary><strong>--operation extract</strong></summary>

- `--input` (file-path) — Path to the source file.
- `--field` (string) — Metadata field path relative to the data object.
- `--output` (file-path) — Path for a new file. Existing files are never overwritten.

</details>

<details>
<summary><strong>--operation delete</strong></summary>

- `--input` (file-path) — Path to the source file.
- `--field` (string) — Metadata field path relative to the data object.
- `--in-place` (boolean) — Replace the target file when true. Supply output last when false.
- `--if-revision` (string) — Supply the expected target revision or any to skip the revision check.
- `--dry-run` (boolean) — Validate and preview an edit without writing media.
- When `--in-place false`, also supply
  - `--output` (file-path) — Path for a new file. Existing files are never overwritten.

</details>

<details>
<summary><strong>--operation copy</strong></summary>

- `--input` (file-path) — Path to the source file.
- `--destination` (file-path) — Existing file that receives the metadata.
- `--copy-all` (boolean) — Copy all editable metadata when true. Supply field when false.
- `--in-place` (boolean) — Replace the target file when true. Supply output last when false.
- `--if-revision` (string) — Supply the expected target revision or any to skip the revision check.
- `--dry-run` (boolean) — Validate and preview an edit without writing media.
- When `--copy-all false`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
- When `--in-place false`, also supply
  - `--output` (file-path) — Path for a new file. Existing files are never overwritten.

</details>

<details>
<summary><strong>--operation set</strong></summary>

- `--input` (file-path) — Path to the source file.
- `--value-source` (string) — Choose the type of field value to supply.
- `--in-place` (boolean) — Replace the target file when true. Supply output last when false.
- `--if-revision` (string) — Supply the expected target revision or any to skip the revision check.
- `--dry-run` (boolean) — Validate and preview an edit without writing media.
- When `--value-source text`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--value` (string) — Plain text value for the field.
- When `--value-source json`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--json` (string) — A typed JSON value for the field.
- When `--value-source file`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--file` (file-path) — Supply local artwork or workflow bytes.
  - `--type` (string) — Supply an artwork role or auto to use the embedded role or format behavior.
- When `--in-place false`, also supply
  - `--output` (file-path) — Path for a new file. Existing files are never overwritten.

</details>

<details>
<summary><strong>--operation add</strong></summary>

- `--input` (file-path) — Path to the source file.
- `--value-source` (string) — Choose the type of field value to supply.
- `--in-place` (boolean) — Replace the target file when true. Supply output last when false.
- `--if-revision` (string) — Supply the expected target revision or any to skip the revision check.
- `--dry-run` (boolean) — Validate and preview an edit without writing media.
- When `--value-source text`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--value` (string) — Plain text value for the field.
- When `--value-source json`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--json` (string) — A typed JSON value for the field.
- When `--value-source file`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--file` (file-path) — Supply local artwork or workflow bytes.
  - `--type` (string) — Supply an artwork role or auto to use the embedded role or format behavior.
- When `--in-place false`, also supply
  - `--output` (file-path) — Path for a new file. Existing files are never overwritten.

</details>

<details>
<summary><strong>--operation update</strong></summary>

- `--input` (file-path) — Path to the source file.
- `--value-source` (string) — Choose a field value or a sparse JSON file.
- `--in-place` (boolean) — Replace the target file when true. Supply output last when false.
- `--if-revision` (string) — Supply the expected target revision or any to skip the revision check.
- `--dry-run` (boolean) — Validate and preview an edit without writing media.
- When `--value-source text`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--value` (string) — Plain text value for the field.
- When `--value-source json`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--json` (string) — A typed JSON value for the field.
- When `--value-source file`, also supply
  - `--field` (string) — Metadata field path relative to the data object.
  - `--file` (file-path) — Supply local artwork or workflow bytes.
  - `--type` (string) — Supply an artwork role or auto to use the embedded role or format behavior.
- When `--value-source from`, also supply
  - `--from` (file-path) — Path to a sparse JSON object containing existing fields to update.
- When `--in-place false`, also supply
  - `--output` (file-path) — Path for a new file. Existing files are never overwritten.

</details>

<details>
<summary><strong>--operation normalize</strong></summary>

- `--input` (file-path) — JSON Lines file containing saved raw read results.

</details>

### 4.3 Examples

<details>
<summary><strong>Inspect a local image</strong></summary>

```bash
./dist/metamorph \
    --operation read \
    --input photo.jpg \
    --parallel 1 \
    --raw false \
    --recursive false
```

</details>

<details>
<summary><strong>Read the artist tag</strong></summary>

```bash
./dist/metamorph \
    --operation get \
    --input song.mp3 \
    --field music.artist
```

</details>

<details>
<summary><strong>List editable fields and available operations</strong></summary>

```bash
./dist/metamorph \
    --operation capabilities \
    --input photo.jpg
```

</details>

<details>
<summary><strong>Preview an artist change without writing to disk</strong></summary>

```bash
./dist/metamorph \
    --operation set \
    --input song.mp3 \
    --value-source text \
    --in-place false \
    --if-revision any \
    --dry-run true \
    --field music.artist \
    --value 'Example Artist' \
    --output edited.mp3
```

</details>

<details>
<summary><strong>Preview copying metadata between two existing files</strong></summary>

```bash
./dist/metamorph \
    --operation copy \
    --input source.jpg \
    --destination target.jpg \
    --copy-all true \
    --in-place false \
    --if-revision any \
    --dry-run true \
    --output edited.jpg
```

</details>

<details>
<summary><strong>Read raw metadata from a folder and its subfolders</strong></summary>

```bash
./dist/metamorph \
    --operation read \
    --input ./photos \
    --parallel 1 \
    --raw true \
    --recursive true
```

</details>

<details>
<summary><strong>Normalize saved raw JSON Lines</strong></summary>

```bash
./dist/metamorph \
    --operation normalize \
    --input ./raw.jsonl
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
