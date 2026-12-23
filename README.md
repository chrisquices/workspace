<h1 align="center">Workspace</h1>

<p align="center">
    Shared checks for CLI, Laravel and JavaScript projects.
    <br />
    <br />
    <br />
    <a href="https://www.php.net/">
        <img height="32" src="https://img.shields.io/badge/PHP-777BB4?style=for-the-badge&logo=php&logoColor=white" alt="PHP" />
    </a>
    <a href="https://nodejs.org/">
        <img height="32" src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
    </a>
    <a href="https://www.python.org/">
        <img height="32" src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
    </a>
    <a href="https://git-scm.com/">
        <img height="32" src="https://img.shields.io/badge/Git-F05032?style=for-the-badge&logo=git&logoColor=white" alt="Git" />
    </a>
</p>

---

## Install workspace dependencies

Run these commands from the workspace root with Node.js 26, npm 11 and Python 3.9+ with pip.

```bash
npm ci --ignore-scripts
python3 -m pip install --upgrade --target vendor/native-cli nlohmann_json==3.12.0
python3 -m pip install --upgrade --target vendor/sneakpeek-build PyYAML==6.0.3
```

- npm installs JSONata in `node_modules/` for the SneakPeek and CLI linter builds.
- pip installs the shared C++ JSON headers in `vendor/native-cli/`.
- pip installs PyYAML in `vendor/sneakpeek-build/` for SneakPeek, the workspace index generator and the pre-commit hook.

Composer is only needed for the separate PHP tooling. Running the compiled CLIs requires no npm install.

Rerun `npm ci --ignore-scripts` when `package-lock.json` changes. Keep the pip versions aligned with [requirements.txt](projects/cli-sneakpeek/src/tools/requirements.txt).

## Native build tools

On Apple silicon macOS, install the Xcode Command Line Tools and Homebrew. Install the additional build dependencies with

```bash
brew install llvm@21 libyaml pcre2 zstd libarchive meson ninja pkgconf cmake
```

The [CLI linter build](projects/cli-lint-cli-project/build.sh) checks exact Homebrew versions. If Homebrew installs a different version, the build reports which one it expects.

## Usage

Run the index generator to refresh [workspace.yaml](workspace.yaml), which lists the available commands.

```bash
python3 workflows/generate-workspace-index/generate.py
```

Build and check SneakPeek from the workspace root with

```bash
./projects/cli-sneakpeek/build.sh
./projects/cli-lint-cli-project/build.sh
./projects/cli-lint-cli-project/dist/lint-cli-project --project "$PWD/projects/cli-sneakpeek"
```

The CLI linter launches the selected project’s executable in `dist/` when present. Use trusted builds only.
