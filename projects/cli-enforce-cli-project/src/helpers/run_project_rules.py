"""Discover local Python rules and collect each project's violations."""

from collections import Counter
from inspect import signature
import os
import re
import runpy

from helpers.locate_dist_executable import executable
from helpers.parse_cli_arguments import TOOL


SEGMENT = r"[a-z0-9]+(?:-[a-z0-9]+)*"
RULE = re.compile(rf"(cli\.{SEGMENT}\.{SEGMENT}\.(?:require|ban)-{SEGMENT})\.p([1-9][0-9]*)\.py")


def discover_rules():
    folder = TOOL / "rules"
    if folder.is_symlink() or not folder.is_dir():
        raise ValueError(f"Expected a rules folder at {folder}.")
    rules = {}
    for path in sorted(folder.iterdir()):
        if path.name in {".DS_Store", "__pycache__"}:
            continue
        match = RULE.fullmatch(path.name)
        if not match or path.is_symlink() or not path.is_file():
            raise ValueError(f"Invalid rule file: {path.name}")
        name, priority = match.groups()
        if name in rules:
            raise ValueError(f"Duplicate rule: {name}")
        with path.open(encoding="utf-8") as stream:
            description = next((line.partition("@description ")[2].strip()
                                for line in stream if line.strip().startswith("# @description ")), "")
        check = runpy.run_path(str(path)).get("check")
        if not description or not callable(check):
            raise ValueError(f"{path.name} needs @description and check(root).")
        rules[name] = (int(priority), name, description, check)
    if not rules:
        raise ValueError(f"No rules found in {folder}.")
    return sorted(rules.values())


def run_rules(root):
    rules = discover_rules()
    dist = root / "dist"
    built = dist.exists() or dist.is_symlink()
    skipped = Counter()
    violations = []
    errors = []
    passed = 0
    binary = None
    trusted = None
    if built:
        try:
            binary = executable(root)
        except ValueError:
            # Distribution rules report missing or invalid files.
            binary = None
        if binary is not None:
            if os.environ.get("CLI_TRUSTED_BINARY") == str(binary):
                trusted = binary
            else:
                errors.append({"message": f"To run this build, set CLI_TRUSTED_BINARY to {binary} only if trusted."})
    for priority, name, description, check in rules:
        rule = f"{name}.p{priority}"
        launches_cli = "trusted_binary" in signature(check).parameters
        if name.startswith(("cli.binary.", "cli.behavior.")):
            if not built:
                skipped["No dist folder"] += 1
                continue
            if binary is None and (launches_cli or not name.startswith("cli.binary.distribution.")):
                skipped["No usable executable"] += 1
                continue
        if launches_cli and trusted is None:
            skipped["No trusted executable supplied"] += 1
            continue
        kwargs = {"trusted_binary": trusted} if launches_cli else {}
        try:
            check(root, **kwargs)
        except ValueError as error:
            violations.append({"rule": rule, "description": description, "message": str(error)})
        except Exception as error:
            errors.append({"rule": rule, "message": f"{type(error).__name__}: {error}"})
        else:
            passed += 1
    return {"project": str(root), "total": len(rules), "passed": passed,
            "skipped": skipped, "violations": violations, "errors": errors}
