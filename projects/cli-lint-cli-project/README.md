<h1 align="center">Lint CLI Project</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="Lint CLI Project" height="100">
</div>

<br />

<p align="center">
    Check a CLI project, apply available fixes automatically and report remaining violations.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/macOS-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="macOS" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-lint-cli-project">What is Lint CLI Project?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is Lint CLI Project?

**Only check builds you trust.** If the expected executable exists in `dist/`, the linter runs it with your permissions. Without a build, it skips binary and behavior checks.

The linter edits only `cli-*` folders directly inside `projects/`. It creates missing source and image folders, updates ignore rules and repairs contract formatting when the parsed values stay unchanged. The bundled Clang parser checks source syntax without compiling the project. Missing headers and conditional code can affect detection.

The linter prints a readable terminal report. Redirect output to get JSON, which lists repairs under `result.fixed`, unresolved findings under `result.violations` and incomplete checks under `result.errors`. Exit codes are 0 for success, 1 for violations or incomplete checks, 2 for invalid options and 3 for unreadable input.

---

## 2. Requirements

### 2.1 Running Lint CLI Project

- Apple silicon Mac.

### 2.2 Building from source

- Apple silicon, macOS 26 or later, Xcode Command Line Tools and Python 3.9+ with pip.
- Internet access to download pinned build dependencies.

---

## 3. Installation

Run `./build.sh` from the project folder. The executable in `dist/` can then be copied to a directory on your PATH.

```bash
chmod +x ./dist/lint-cli-project
./dist/lint-cli-project --help
```

---

## 4. Usage

### 4.1 Commands

Build Lint CLI Project from the project folder.

```bash
./build.sh
```

Run Lint CLI Project.

```bash
./dist/lint-cli-project
```

Show available options.

```bash
./dist/lint-cli-project --help
```

Export the machine-readable contract.

```bash
./dist/lint-cli-project --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--project` (directory-path) — Path to the CLI project folder directly inside workspace/projects.

</details>

### 4.3 Examples

<details>
<summary><strong>Check a CLI project</strong></summary>

```bash
./dist/lint-cli-project \
    --project /path/to/workspace/projects/cli-example
```

</details>

---

## 5. Building the Binary

Build Lint CLI Project from the project folder.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-lint-cli-project)
