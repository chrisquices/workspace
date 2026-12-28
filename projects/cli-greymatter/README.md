<h1 align="center">GreyMatter</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="GreyMatter" height="100">
</div>

<br />

<p align="center">
    Search local files by meaning and arrange photos by body pose.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&amp;logo=sqlite&amp;logoColor=white" alt="SQLite" />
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

Index each file once, then search for a phrase like “a train at night” without reopening the originals. GreyMatter keeps the numerical data in a local SQLite database. Your app supplies file IDs and receives matching IDs, scores or positions.

PE-Core L/14 336 handles pictures, E5 Base v2 handles text and CLAP HTSAT unfused handles sound. Apple Vision reads text in images and Whisper Small English Q8 transcribes speech. YOLOX-X locates people. ViTPose-H and DWPose estimate 17 body landmarks per person. All seven models are embedded in one offline executable.

**Supported formats**

| Input | Content |
| --- | --- |
| Upsert | Local static images, audio, video and documents, one regular file per call |
| Body | Single static image only. Non-image inputs are rejected. |
| Candidate IDs | A JSON array of unique strings, or the literal `all` |
| Database | A GreyMatter SQLite file managed by this executable |

---

## 2. Requirements

### 2.1 Running GreyMatter

- Apple silicon Mac running macOS 14 or later
- About 4.26 GB for the executable, plus space for the index

### 2.2 Building from source

- Xcode Command Line Tools, Python 3.12 with pip and venv
- Internet access for the first build and at least 20 GB of free space

---

## 3. Installation

Run `./build.sh` to create `dist/greymatter`. Move that executable anywhere. The build caches [verified inputs](src/models/checksums/inputs.json) in `~/Library/Caches/cli-greymatter`. See [third-party notices](src/tools/NOTICE.txt).

```bash
chmod +x ./dist/greymatter
./dist/greymatter --help
```

---

## 4. Usage

### 4.1 Commands

Build and sign GreyMatter.

```bash
./build.sh
```

Pass every flag for your operation in the order shown below. Use a stable, nonempty string ID of at most 512 bytes for each file. The database remains independent of the original paths.

- `upsert` creates the database if missing. It replaces the file's entire record only after successful processing. Disabled features are removed. Document text is embedded automatically. No passage text, transcripts or source files are stored. Animated images are rejected even when body indexing is off. An image with no people is a valid result.
- `delete` deletes the indexed data for one ID and leaves the original file alone.
- `read` returns database size, file count and counts by feature.
- `list` returns one record per indexed ID.
- `search` selects the best cosine similarity per file in each requested space. It applies the threshold before merging rankings. A single space returns cosine similarity. Multiple spaces use reciprocal rank fusion. Higher scores appear first.
- `sort` orders reliable poses by person count, then by body geometry. People are compared from left to right. Descending order reverses the reliable sequence. Missing or unreliable poses always come last.

For `search` and `sort`, pass `--ids all` or a path to a JSON file containing IDs such as `["123","456"]`. Missing IDs produce an error before any results. Neither operation opens the original media.

**Output**

Each JSON line contains `result` and `error`. Upsert reports the ID, status and counts. Delete confirms the ID. List returns IDs, search returns IDs and scores, and sort returns IDs and one-based positions. Empty result sets produce no rows.

**Warm worker**

Start with `--worker true --idle-timeout-seconds 5`. After `ready`, send one request per line. The task ID is separate from the indexed file ID. Wait for `completed` before sending another request. The first request has ten seconds to arrive. Set the idle timeout to zero for a single task.

```json
{"id":"task-1","options":{"operation":"read","database":"./library.sqlite"}}
```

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

Start a persistent JSON Lines worker with an explicit idle timeout.

```bash
./dist/greymatter --worker true --idle-timeout-seconds 5
```

<details>
<summary><strong>worker parameters</strong></summary>

- `--worker` (boolean) — Start a persistent JSON Lines worker.
- `--idle-timeout-seconds` (integer) — Seconds to keep the worker alive between tasks. Zero releases it after one task.

</details>

Expose upsert, delete, read, list, search and sort over MCP. Only upsert and delete modify the database.
The worker starts on demand. Each server handles one call at a time and accepts cancellation.
For more than 25 rows, repeat the call with the returned `next_cursor` as `cursor`.

```bash
./dist/greymatter --mcp --idle-timeout-seconds 5
```

<details>
<summary><strong>mcp parameters</strong></summary>

- `--idle-timeout-seconds` (integer) — Seconds to keep the worker alive between tasks. Zero releases it after one task.

</details>

### 4.2 Parameters

<details>
<summary><strong>Shared parameters</strong></summary>

- `--operation` (string) — Select upsert, delete, read, list, search or sort.
- `--database` (file-path) — Path to the persistent GreyMatter SQLite database.

</details>

<details>
<summary><strong>--operation upsert</strong></summary>

- `--id` (string) — Unique file ID supplied by your application (1 to 512 bytes).
- `--input` (file-path) — One local regular file.
- `--accuracy` (string) — Media sampling level.
- `--ocr` (boolean) — Index recognized text.
- `--visual` (boolean) — Index pictures and video frames.
- `--speech` (boolean) — Index transcribed English speech.
- `--sound` (boolean) — Index sound and music.
- `--body` (boolean) — Detect body landmarks in a static image.

</details>

<details>
<summary><strong>--operation delete</strong></summary>

- `--id` (string) — Unique file ID supplied by your application (1 to 512 bytes).

</details>

`--operation read` takes no additional parameters.

`--operation list` takes no additional parameters.

<details>
<summary><strong>--operation search</strong></summary>

- `--ids` (string) — All indexed IDs using all or a path to a JSON array of unique string IDs.
- `--phrase` (string) — English search phrase.
- `--visual` (boolean) — Search pictures and video frames.
- `--text` (boolean) — Search documents and recognized or transcribed text.
- `--sound` (boolean) — Search sound and music.
- `--threshold` (number) — Minimum cosine similarity before combining search results.

</details>

<details>
<summary><strong>--operation sort</strong></summary>

- `--ids` (string) — All indexed IDs using all or a path to a JSON array of unique string IDs.
- `--sort-by` (string) — Arrange images by body pose.
- `--sort-direction` (string) — Use the original or reversed pose sequence.

</details>

### 4.3 Examples

<details>
<summary><strong>Index a photo including body landmarks</strong></summary>

```bash
./dist/greymatter \
    --operation upsert \
    --database ./library.sqlite \
    --id 123 \
    --input ./photo.jpg \
    --accuracy high \
    --ocr false \
    --visual true \
    --speech false \
    --sound false \
    --body true
```

</details>

<details>
<summary><strong>Search all indexed pictures</strong></summary>

```bash
./dist/greymatter \
    --operation search \
    --database ./library.sqlite \
    --ids all \
    --phrase 'a train at night' \
    --visual true \
    --text false \
    --sound false \
    --threshold 0.25
```

</details>

<details>
<summary><strong>Order selected photos by pose</strong></summary>

```bash
./dist/greymatter \
    --operation sort \
    --database ./library.sqlite \
    --ids ./ids.json \
    --sort-by pose \
    --sort-direction asc
```

</details>

<details>
<summary><strong>Read library statistics</strong></summary>

```bash
./dist/greymatter \
    --operation read \
    --database ./library.sqlite
```

</details>

<details>
<summary><strong>List indexed IDs</strong></summary>

```bash
./dist/greymatter \
    --operation list \
    --database ./library.sqlite
```

</details>

<details>
<summary><strong>Remove the index entry for one ID</strong></summary>

```bash
./dist/greymatter \
    --operation delete \
    --database ./library.sqlite \
    --id 123
```

</details>

<details>
<summary><strong>Start a warm worker</strong></summary>

```bash
./dist/greymatter --worker true --idle-timeout-seconds 5
```

</details>

---

## 5. Building the Binary

Build and sign GreyMatter.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-greymatter)
