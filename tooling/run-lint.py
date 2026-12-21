#!/usr/bin/env python3
"""Check the filenames in tooling/rules before loading project rules."""

from pathlib import Path
import runpy
import sys


RULES = Path(__file__).resolve().parent / "rules"


def main():
    if RULES.is_symlink() or not RULES.is_dir():
        raise ValueError("Expected a real tooling/rules directory.")

    files = {}
    for path in sorted(RULES.iterdir()):
        if path.name == ".DS_Store":
            continue
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Expected a regular file directly in tooling/rules: {path.name}")
        files[path.name] = path.name.split(".")

    checks = [name for name in files if name.startswith("tooling.rule.") and name.endswith(".py")]
    if not checks:
        raise ValueError("No tooling rules found in tooling/rules.")

    failures = 0
    for name in checks:
        check = runpy.run_path(str(RULES / name)).get("check")
        if not callable(check):
            raise ValueError(f"{name} must define check(files).")
        for filename, message in check(files):
            print(f"tooling/rules/{filename}: {message} [{name}]", file=sys.stderr)
            failures += 1

    if failures:
        return 1
    print(f"Checked {len(files)} filenames with {len(checks)} tooling rules.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError) as error:
        sys.exit(str(error))
