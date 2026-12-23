#!/usr/bin/env python3
"""Check each immediate projects/cli-* directory using the workspace CLI rules."""

import argparse
import json
from pathlib import Path
import re
import runpy
import sys


TOOL = Path(__file__).resolve().parents[1]
ROOT = TOOL.parents[1]
sys.dont_write_bytecode = True
sys.path[:0] = [str(TOOL), str(ROOT / "vendor" / "cli-projects")]

SEGMENT = r"[a-z0-9]+(?:-[a-z0-9]+)*"
RULE = re.compile(rf"(cli\.{SEGMENT}\.{SEGMENT}\.(?:ban|require)-{SEGMENT})\.p([0-9]+)\.py")


def projects():
    from helpers.command import GRAMMAR

    base = ROOT / "projects"
    if base.is_symlink() or not base.is_dir():
        raise ValueError("Expected a real projects/ directory.")
    return sorted(path for path in base.iterdir()
                  if path.name.startswith(GRAMMAR["project-prefix"]) and not path.is_symlink() and path.is_dir())


def discover():
    folder = TOOL / "rules"
    if folder.is_symlink() or not folder.is_dir():
        raise ValueError("Expected a real CLI rules directory.")
    rules = {}
    for path in sorted(folder.iterdir()):
        if path.name == ".DS_Store":
            continue
        match = RULE.fullmatch(path.name)
        if not match or path.is_symlink() or not path.is_file():
            raise ValueError(f"Expected cli.domain.subject.require-<policy>.p<number>.py or a ban- rule, got {path.name}.")
        name, priority = match.groups()
        if name in rules:
            raise ValueError(f"Duplicate CLI rule {name}.")
        try:
            module = runpy.run_path(str(path))
        except Exception as error:
            raise ValueError(f"Cannot load {path.name}: {error}") from error
        if not callable(module.get("check")) or not module.get("__doc__"):
            raise ValueError(f"{path.name} must define check(project) and a description.")
        rules[name] = (int(priority), module["check"], module["__doc__"])
    if not rules:
        raise ValueError("No CLI rules found.")
    return rules


def check_command(command_file, tokens):
    from helpers.contract import Contract
    from helpers.discovery import discovery

    contract = Contract.from_root(Path.cwd())
    if command_file is not None:
        text = command_file.read_text(encoding="utf-8-sig").removesuffix("\n")
        branch, values = contract.check_command(text)
    else:
        branch, values = contract.parse(tokens)
        if branch in contract.grammar["switches"]:
            sys.stdout.write(discovery(contract, branch))
            return
    print(json.dumps({"branch": branch, "options": values}, allow_nan=False))


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, allow_abbrev=False,
        epilog="From a CLI directory, use -- followed by arguments to validate a command without running it.",
    )
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--describe", action="store_true", help="List rule IDs and descriptions.")
    selection.add_argument("--rule", help="Run a single rule by its dotted ID.")
    selection.add_argument("--command-file", type=Path, help="Validate a written command from a CLI directory.")
    if sys.argv[1:2] == ["--"]:
        if len(sys.argv) == 2:
            parser.error("Expected CLI arguments after --.")
        check_command(None, sys.argv[2:])
        return 0
    args = parser.parse_args()
    if args.command_file is not None:
        check_command(args.command_file, None)
        return 0

    rules = discover()
    if args.describe:
        print(json.dumps({name: rule[2] for name, rule in rules.items()}, indent=2))
        return 0
    if args.rule is not None:
        if args.rule not in rules:
            parser.error(f"Unknown CLI rule {args.rule!r}. Use --describe to list rules.")
        rules = {args.rule: rules[args.rule]}

    targets = projects()
    if not targets:
        print("No CLI projects found.")
        return 0

    if not args.rule or args.rule.startswith(("cli.source.contract.", "cli.behavior.")):
        from helpers.contract import contract_schema

        contract_schema()

    ordered = sorted(rules.items(), key=lambda item: item[1][0])
    violations = errors = completed = skipped = 0
    for project in targets:
        dist = project / "dist"
        built = dist.exists() or dist.is_symlink()
        for name, (priority, check, _) in ordered:
            # Unbuilt checkouts have no ignored distribution artifacts. An incomplete dist/ still fails.
            if not built and not args.rule and name.startswith(("cli.binary.", "cli.behavior.")):
                skipped += 1
                continue
            completed += 1
            try:
                check(project)
            except ValueError as error:
                violations += 1
                print(f"{violations}. projects/{project.name}  [{name}.p{priority}]\n{error}\n", file=sys.stderr)
            except Exception as error:
                errors += 1
                print(f"projects/{project.name}  [{name}.p{priority}]  Rule failed ({type(error).__name__}): {error}",
                      file=sys.stderr)
        if not built and not args.rule:
            print(f"{project.name}: no dist/ directory. Binary and behavior checks skipped.")

    print(f"Projects: {len(targets)}. Rules: {len(rules)}. Checks: {completed}. Skipped: {skipped}. "
          f"Violations: {violations}. Rule errors: {errors}.")
    return 2 if errors else int(bool(violations))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except ModuleNotFoundError as error:
        requirements = (TOOL / "config/requirements.txt").relative_to(ROOT)
        print(f"{error}. Run python3 -m pip install --target vendor/cli-projects -r {requirements}", file=sys.stderr)
        sys.exit(2)
    except (OSError, ValueError, ImportError) as error:
        print(f"CLI checker: {error}", file=sys.stderr)
        sys.exit(2)
