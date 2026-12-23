#!/usr/bin/env python3
"""Run the registered checks independently so one failure cannot hide another."""

import os
from pathlib import Path
import subprocess
import sys


TOOL = Path(__file__).resolve().parents[1]
ROOT = TOOL.parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(TOOL))

from helpers.manifests import WORKSPACE_CHECKS, all_steps, checkers, runner_path, scripts
from helpers.paths import is_file, is_folder


def discover_projects(failures):
    projects = {"javascript": [], "laravel": []}
    base = ROOT / "projects"
    if not is_folder(base):
        return projects

    ignored = {".git", "node_modules", "vendor", "dist", "dist-ssr", "build", "coverage"}
    for directory, children, files in os.walk(base, onerror=lambda error: failures.append(str(error))):
        children[:] = sorted(name for name in children if name not in ignored)
        folder = Path(directory)
        if "package.json" in files and is_file(folder / "package.json"):
            projects["javascript"].append(folder.relative_to(ROOT))
        if ("composer.json" in files and is_file(folder / "composer.json")
                and is_folder(folder / "bootstrap") and is_file(folder / "bootstrap/app.php")):
            projects["laravel"].append(folder.relative_to(ROOT))
    return projects


def main():
    if len(sys.argv) != 1:
        sys.exit("Run composer check:all without a project argument. Use an individual checker to target one project.")

    failures = []
    targets = discover_projects(failures)
    print(f"Discovered {len(targets['javascript'])} JavaScript and {len(targets['laravel'])} Laravel projects.", flush=True)
    targets["tooling"] = [Path("tooling")]
    available = checkers(ROOT)
    registry = scripts(ROOT) or {}
    completed = 0
    seen = set()

    for index, alias, scopes in all_steps(ROOT):
        name = alias.removeprefix("@")
        tool = available.get(name)
        # Workspace validation can itself fail. Never dispatch a publishing command,
        # a recursive alias or an arbitrary path from a malformed manifest.
        if not alias.startswith("@") or not tool or name in seen:
            failures.append(f"Invalid or duplicate checker at step {index}: {alias!r}")
            continue
        seen.add(name)
        runner = tool / "run.sh"
        if not is_file(runner) or runner_path(registry.get(name)) != runner.relative_to(ROOT):
            failures.append(f"{name}: missing or incorrectly registered runner")
            continue

        paths = [None] if name in WORKSPACE_CHECKS else [
            path for scope in dict.fromkeys(scopes) for path in targets.get(scope, ())
        ]
        for path in paths:
            label = f"{name} {path}" if path else name
            print(f"\n--- {label} ---", flush=True)
            command = ["bash", runner]
            if path:
                command.append(path)
            try:
                result = subprocess.run(command, cwd=ROOT)
            except OSError as error:
                failures.append(f"{label}: {error}")
                continue
            completed += 1
            if result.returncode:
                failures.append(f"{label} (exit {result.returncode})")

    for name in WORKSPACE_CHECKS:
        if name not in seen:
            failures.append(f"Missing @{name} in extra.check-all.")
    print(f"\nCompleted {completed} checks. Failures: {len(failures)}.", flush=True)
    for failure in failures:
        print(f"  {failure}", file=sys.stderr)
    return int(bool(failures))


if __name__ == "__main__":
    sys.exit(main())
