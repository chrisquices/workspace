<h1 align="center">Lint App Project</h1>

<br />

<div align="center">
    <img src="./src/img/logo.svg" alt="Lint App Project" height="100">
</div>

<br />

<p align="center">
    Check an app or library, apply available fixes automatically and report remaining violations.
    <br />
    <br />
    <br />
    <img height="32" src="https://img.shields.io/badge/C%2B%2B-00599C?style=for-the-badge&amp;logo=cplusplus&amp;logoColor=white" alt="C++" />
    <img height="32" src="https://img.shields.io/badge/macOS-111111?style=for-the-badge&amp;logo=apple&amp;logoColor=white" alt="macOS" />
</p>

<br />

<p align="center">
    <a href="#1-what-is-lint-app-project">What is Lint App Project?</a> ·
    <a href="#2-requirements">Requirements</a> ·
    <a href="#3-installation">Installation</a> ·
    <a href="#4-usage">Usage</a> ·
    <a href="#5-building-the-binary">Building the Binary</a>
</p>

<br />

## 1. What is Lint App Project?

Run this first pass on `app-*` and `lib-*` folders directly inside `workspace/projects/`. For libraries, run `lint-lib-project` afterward for library-specific checks.

Rule filenames start with `general.` for both project types, `app.` or `lib.` for a project type, or the exact project folder name followed by a dot for a single project.

Bundled Node.js and ESLint apply 90 general JavaScript rules to JavaScript, TypeScript, JSX, TSX and Vue scripts. Another 111 rules check Vue components, templates and CSS. Ten rules cover comments, file formatting and optional code regions in scripts and Vue files. Two rules check attribute spacing and quotes in standalone HTML. Inline JavaScript in `.html` and `.blade.php` script tags is checked at the original file location. External scripts and data blocks are ignored. Blocks containing Blade expressions or potentially multiline strings are checked without rewriting them. Fixes run in priority order, then all rules check the result. The arrow rule converts simple const assignments to function declarations and inline callbacks to ordinary functions. Vue computed getters and setters may use arrows. Conversions that need manual review are reported.

Only `app-*` projects receive the 174 application rules for Vue, UI components, Strata headless factories, Inertia, Inertia Helper and type placement. Component prop checks use the sibling `lib-strata/tsconfig.json` when available, otherwise the app's root `tsconfig.json`. Missing configuration, ambiguous component names and unresolved prop types appear in `result.errors` without stopping other checks.

For Laravel projects, Rector runs first, Pint applies the Laravel style, PHP-CS-Fixer applies six custom rules, Deptrac checks architectural boundaries and PHPStan runs level 7 with Larastan and three general PHP rules. Laravel apps also receive 85 app-specific PHPStan rules. The executable includes PHP and all five tools. Rector currently has no active rules and reports that in `result.warnings`.

Before running PHP tools, the linter checks for `laravel/framework` in Composer requirements and `bootstrap/app.php`. Deptrac also needs an `app/` folder. PHPStan boots the application and needs its installed Composer dependencies. Only run on trusted projects. Inapplicable tools are skipped. An invalid `composer.json` reports an error and skips PHP checks while ESLint continues. A missing Laravel `app/` directory blocks Deptrac, and missing Composer dependencies block PHPStan. Run `composer install` in the Laravel project to install its dependencies. Blocked checks report errors and return exit code 1 after other eligible tools finish.

The linter prints a readable terminal report. Redirect output to get JSON, which lists repairs under `result.fixed`, unresolved findings under `result.violations` and incomplete checks under `result.errors`. Exit codes are 0 for success, 1 for violations or incomplete checks, 2 for invalid options and 3 for unreadable input.

---

## 2. Requirements

### 2.1 Running Lint App Project

- Apple silicon Mac.

### 2.2 Building from source

- Apple silicon, macOS 26 or later, Xcode Command Line Tools and Python 3.9+ with pip.
- Internet access to download pinned build dependencies.

---

## 3. Installation

Run `./build.sh` from the project folder. The executable in `dist/` can then be copied to a directory on your PATH.

```bash
chmod +x ./dist/lint-app-project
./dist/lint-app-project --help
```

---

## 4. Usage

### 4.1 Commands

Build Lint App Project from the project folder.

```bash
./build.sh
```

Run Lint App Project.

```bash
./dist/lint-app-project
```

Show available options.

```bash
./dist/lint-app-project --help
```

Export the machine-readable contract.

```bash
./dist/lint-app-project --describe
```

### 4.2 Parameters

<details>
<summary><strong>Parameters</strong></summary>

- `--project` (directory-path) — Path to an app-* or lib-* folder directly inside workspace/projects.

</details>

### 4.3 Examples

<details>
<summary><strong>Check an app project</strong></summary>

```bash
./dist/lint-app-project \
    --project /path/to/workspace/projects/app-example
```

</details>

<details>
<summary><strong>Run the first pass on a library</strong></summary>

```bash
./dist/lint-app-project \
    --project /path/to/workspace/projects/lib-strata
```

</details>

---

## 5. Building the Binary

Build Lint App Project from the project folder.

```bash
./build.sh
```

---

[Back to top ↑](#1-what-is-lint-app-project)
