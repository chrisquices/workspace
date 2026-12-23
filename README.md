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

## Overview

Install the shared tools once at the workspace root. Install each project's dependencies in its own directory.

---

## Requirements

Git, Python 3.9+, PHP 8.5 with Composer 2, and Node.js 26 with npm 11.

CLI projects also use Ruby with Psych. Checking built executables requires the macOS Command Line Tools.

---

## Download

```bash
git clone git@github.com:chrisquices/workspace.git
cd workspace
composer install
npm ci
python3 -m pip install --target vendor/cli-projects -r tooling/check-cli-project/src/config/requirements.txt
git config --local core.hooksPath .github/hooks
```

---

## Usage

```bash
composer check:workspace
composer check:cli-project cli-sneakpeek
```

The CLI checker launches the selected project’s executable in `dist/` when present. Use trusted builds only.

---

## Updating

Run `composer install` when `composer.lock` changes and `npm ci` when `package-lock.json` changes.
