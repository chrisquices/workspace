<h1 align="center">FrameTag</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="FrameTag" height="100">
</div>

<br />

<p align="center">
    Tag local images, animations and videos.
</p>

<br />

<p align="center">
    <a href="#1-what-is-frametag">What is FrameTag?</a> ·
    <a href="#2-usage">Usage</a> ·
    <a href="#3-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is FrameTag?

---

## 2. Usage

### 2.1 Commands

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

### 2.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--parallel` (integer) — Maximum workers (1–5, default 1). Reduced if memory is low.
- `--threshold` (integer) — Minimum confidence in percent (integer, 0–100, default 50).
- `--categories` (string) — Comma-separated categories. Default: all.
- `--recursive` (boolean) — Include subdirectories. Default: top level only.
- `--grouped` (boolean) — Group tags by category. Default: flat.

</details>

---

## 3. Building the Binary

Build FrameTag.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-frametag)
