<h1 align="center">Lint Workspace</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="Lint Workspace" height="100">
</div>

<br />

<p align="center">
    Check workspace rules and apply available fixes.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/macOS-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="macOS" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-lint-workspace">What is Lint Workspace?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is Lint Workspace?

Check the workspace root, Markdown, skills and workflows. The linter applies available formatting fixes automatically and reports remaining violations. A clean check exits with 0. Violations or incomplete checks return 1, invalid options return 2 and unreadable input returns 3. Redirect output for a JSON report with `result.fixed`, `result.violations` and `result.errors`.

---

## 2. Requirements

### 2.1 Running Lint Workspace

- macOS and Python 3 for workflow syntax checks.

### 2.2 Building from source

- Apple silicon, macOS 26 or later, Xcode Command Line Tools and Python 3.9+ with pip.
- Internet access to download pinned build dependencies.

---

## 3. Installation

Run `./build.sh` from the project folder. The executable in `dist/` can then be copied to a directory on your PATH.

```bash
chmod +x ./dist/lint-workspace
./dist/lint-workspace --help
```

---

## 4. Usage

### 4.1 Commands

Build Lint Workspace from the project folder.

```bash
./build.sh
```

Check the workspace.

```bash
./dist/lint-workspace
```

Show available options.

```bash
./dist/lint-workspace --help
```

Export the machine-readable contract.

```bash
./dist/lint-workspace --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--workspace` (directory-path) — Path to the workspace root.

</details>

### 4.3 Examples

<details>
<summary><strong>Check a workspace</strong></summary>

```bash
./dist/lint-workspace \
    --workspace /path/to/workspace
```

</details>

---

## 5. Building the Binary

Build Lint Workspace from the project folder.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-lint-workspace)
