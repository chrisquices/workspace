<h1 align="center">Lint Lib Project</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="Lint Lib Project" height="100">
</div>

<br />

<p align="center">
    Check the location and folder name of a workspace library.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/macOS-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="macOS" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-lint-lib-project">What is Lint Lib Project?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is Lint Lib Project?

Lint Lib Project checks that the selected folder is directly inside `workspace/projects` and has a `lib-` prefix followed by a name. When `package.json` exists, its name must match the folder name. For `lib-strata`, it also checks required folders, allowed root directories and TypeScript entry points for headless modules, primitives and blocks. It checks font family folders and requires tsconfig.json and vite.config.ts. When package.json exists, it checks the module type, scripts, packaged files and export targets. It checks compiler options in tsconfig.json. Bundled ESLint checks headless TypeScript for factory structure, configuration, state, lifecycle, event listeners, error handling, callback isolation and framework imports. Only filenames ending in `-adapter.ts` are exempt from the import restriction. It does not edit library files. Redirect output to receive JSON.

---

## 2. Requirements

### 2.1 Running Lint Lib Project

- Apple silicon Mac.

### 2.2 Building from source

- Apple silicon, macOS 26 or later, Xcode Command Line Tools and Python 3.9+ with pip.
- Internet access to download pinned build dependencies.

---

## 3. Installation

Run `./build.sh` from the project folder. The executable in `dist/` can then be copied to a directory on your PATH.

```bash
chmod +x ./dist/lint-lib-project
./dist/lint-lib-project --help
```

---

## 4. Usage

### 4.1 Commands

Build Lint Lib Project from the project folder.

```bash
./build.sh
```

Run Lint Lib Project.

```bash
./dist/lint-lib-project
```

Show available options.

```bash
./dist/lint-lib-project --help
```

Export the machine-readable contract.

```bash
./dist/lint-lib-project --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--project` (directory-path) — Path to the library project folder directly inside workspace/projects.

</details>

### 4.3 Examples

<details>
<summary><strong>Check a library project</strong></summary>

```bash
./dist/lint-lib-project \
    --project /path/to/workspace/projects/lib-example
```

</details>

---

## 5. Building the Binary

Build Lint Lib Project from the project folder.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-lint-lib-project)
