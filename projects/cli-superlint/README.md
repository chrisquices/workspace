<h1 align="center">Superlint</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="Superlint" height="100">
</div>

<br />

<p align="center">
    Check the workspace root, one registered project or one skill and apply available fixes.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/macOS-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="macOS" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-superlint">What is Superlint?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is Superlint?

Superlint accepts the workspace root or a single folder directly under workspace/projects or workspace/skills. Root checks cover workspace structure, documentation, manifests and workflows without running project or skill checks. Rebuild after adding or renaming targets. Supported project prefixes are app-, cli-, lib- and site-.

Project checks run first, followed by project type and then target-specific checks. Each group sees the previous group's fixes. Skill checks run only on the selected skill. Only run on trusted targets. Checks may execute project binaries and boot Laravel.

Redirect output for JSON. Exit codes are 0 for success, 1 for violations or incomplete checks, 2 for unsupported targets or arguments and 3 for unreadable paths.

---

## 2. Requirements

### 2.1 Running Superlint

- Apple silicon Mac.

### 2.2 Building from source

- Apple silicon, macOS 26 or later, Xcode Command Line Tools and Python 3.9+ with pip.
- Internet access to download pinned build dependencies.

---

## 3. Installation

Build Superlint in `workspace/projects/cli-superlint`. The build registers the folders directly inside `workspace/projects` and `workspace/skills`. Both directories must exist, even if `skills` is empty.

```bash
mkdir -p workspace/projects workspace/skills
git clone https://github.com/chrisquices/cli-superlint.git workspace/projects/cli-superlint
cd workspace/projects/cli-superlint
./build.sh
```

You can copy `dist/superlint` to a directory on your PATH. Rebuild after adding or renaming a project or skill.

```bash
chmod +x ./dist/superlint
./dist/superlint --help
```

---

## 4. Usage

### 4.1 Commands

Build Superlint from the project folder.

```bash
./build.sh
```

Run Superlint.

```bash
./dist/superlint
```

Show available options.

```bash
./dist/superlint --help
```

Export the machine-readable contract.

```bash
./dist/superlint --describe
```

Start the `superlint` MCP tool over stdio.

Pass one supported folder as `path`. Superlint applies available fixes and returns its report, including any remaining violations. Run it only on trusted projects.

Each request fits on one line of up to 64 KiB. Each instance handles one call at a time and returns `busy` for overlapping calls. Cancel a running call through your MCP client.

```bash
./dist/superlint --mcp
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--path` (directory-path) — Path to the workspace root, one registered project or one skill.

</details>

### 4.3 Examples

<details>
<summary><strong>Check the workspace root from the Superlint project folder</strong></summary>

```bash
./dist/superlint \
    --path ../..
```

</details>

<details>
<summary><strong>Check a CLI project</strong></summary>

```bash
./dist/superlint \
    --path /path/to/workspace/projects/cli-sneakpeek
```

</details>

<details>
<summary><strong>Check a library</strong></summary>

```bash
./dist/superlint \
    --path /path/to/workspace/projects/lib-strata
```

</details>

---

## 5. Building the Binary

Build Superlint from the project folder.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-superlint)
