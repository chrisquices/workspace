#!/usr/bin/env python3
"""Check Workspace structure and project metadata without modifying files."""

from pathlib import Path
import re
import runpy
import sys


TOOL = Path(__file__).resolve().parent
ROOT = TOOL.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(TOOL / "vendor"))

from helpers.metadata import metadata_file, read_metadata
from helpers.projects import get_projects


def discover():
    rules = {"root.structure": {}, "projects.structure": {}, "projects.metadata": {}}
    directory = TOOL / "rules"
    if directory.is_symlink():
        raise ValueError("Expected a real rules directory.")
    for path in sorted(directory.iterdir()):
        if path.name in {".DS_Store", "__pycache__"}:
            continue
        group, _, policy = path.stem.rpartition(".")
        if (path.is_symlink() or not path.is_file() or path.suffix != ".py" or group not in rules
                or not re.fullmatch(r"(?:require|ban)-[a-z0-9]+(?:-[a-z0-9]+)*", policy)):
            raise ValueError(f"Invalid Workspace rule file: {path.name}")
        check = runpy.run_path(str(path)).get("check")
        if not callable(check):
            raise ValueError(f"{path.name} must define check().")
        rules[group][path.stem] = check
    for group, checks in rules.items():
        if not checks:
            raise ValueError(f"No rules found for {group}.")
    return rules


def run(checks, path, *args):
    failures = 0
    for name, check in checks.items():
        try:
            check(path, *args)
        except (OSError, ValueError) as error:
            print(f"{path.relative_to(ROOT)}  {name}  {error}", file=sys.stderr)
            failures += 1
    return failures


def main():
    if len(sys.argv) != 1:
        raise ValueError("Run without arguments to check the whole Workspace.")
    rules = discover()
    failures = run(rules["root.structure"], ROOT)
    projects = get_projects(ROOT)
    for project in projects:
        failures += run(rules["projects.structure"], project)
        path = metadata_file(project)
        if path is None:
            continue
        try:
            metadata = read_metadata(path)
        except (OSError, ValueError) as error:
            print(f"{path.relative_to(ROOT)}  {error}", file=sys.stderr)
            failures += 1
            continue
        failures += run(rules["projects.metadata"], path, metadata)

    print(f"Projects: {len(projects)}. Rules: {sum(map(len, rules.values()))}. Violations: {failures}.")
    return int(bool(failures))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ImportError, OSError, ValueError) as error:
        print(error, file=sys.stderr)
        sys.exit(2)
