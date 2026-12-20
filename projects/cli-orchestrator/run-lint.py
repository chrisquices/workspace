#!/usr/bin/env python3
"""Discover Orchestrator rules and check one CLI project in a single pass."""

import json
from pathlib import Path
import runpy
import sys


sys.dont_write_bytecode = True
RULES = Path(__file__).resolve().with_name("rules")
HELP = """Usage
  python3 run-lint.py [options]

Options
  --project <path>       Root directory of the CLI to check.
  --rule <name>          Run one CLI rule by its full dotted name.
  --command-file <path>  Check one written command against the project contract.
  --describe             List the discovered rules as JSON.
  --help                 Show this help.

Examples
  python3 run-lint.py \\
    --project "../../../cli-supermotion"

  python3 run-lint.py \\
    --project "../../../cli-sneakpeek" \\
    --rule "cli.source.contract.require-valid-schema"
"""


def load(path):
    module = runpy.run_path(str(path))
    if not callable(module.get("check")) or not module.get("__doc__"):
        raise ValueError(f"{path.name} must define check and a module description.")
    return module["check"], module["__doc__"]


def discover():
    if RULES.is_symlink():
        raise ValueError("rules/ must be a real directory.")
    files = sorted(path for path in RULES.iterdir() if path.name not in {".DS_Store", "__pycache__"})
    for path in files:
        if path.is_symlink() or not path.is_file() or path.suffix != ".py":
            raise ValueError(f"Only regular Python rule files belong in rules/: {path.name}")

    policies = [path for path in files if path.name.startswith("rules.orchestrator.")]
    if not policies or len(policies) == len(files):
        raise ValueError("Expected both Orchestrator and CLI rules.")

    descriptions = {}
    for path in policies:
        check, descriptions[path.stem] = load(path)
        try:
            check(files)
        except ValueError as error:
            raise ValueError(f"{path.stem}: {error}") from error

    checks = {}
    for path in files:
        if path not in policies:
            checks[path.stem], descriptions[path.stem] = load(path)
    return checks, descriptions


def lint(root, checks):
    failures = 0
    for name, check in checks.items():
        try:
            detail = check(root)
        except (ImportError, OSError, ValueError) as error:
            failures += 1
            print(f"ERROR  {name}\n{error}", file=sys.stderr)
        else:
            print(f"PASS  {name}" + (f"  {detail}" if detail else ""))
    label = "rule" if len(checks) == 1 else "rules"
    print(f"{len(checks)} CLI {label} checked, {failures} failed.")
    return int(bool(failures))


def check_command(root, command_file, tokens):
    from helpers.contract import Contract

    contract = Contract.from_root(root)
    if command_file is not None:
        text = Path(command_file).read_text(encoding="utf-8-sig").removesuffix("\n")
        branch, values = contract.check_command(text)
    else:
        branch, values = contract.parse(tokens)
    print(json.dumps({"branch": branch, "options": values}, allow_nan=False))


def main(args):
    from helpers.command import tokenize

    end = args.index("--") if "--" in args else len(args)
    options = tokenize(args[:end], {"project", "rule", "command-file", "help", "describe"})
    if options == {"help": True} and end == len(args):
        print(HELP, end="")
        return 0
    checks, descriptions = discover()
    if options == {"describe": True} and end == len(args):
        print(json.dumps(descriptions, indent=2, sort_keys=True))
        return 0
    if not options.get("project") or {"help", "describe"} & options.keys():
        raise ValueError("Supply --project, or use --help or --describe alone.")
    root = Path(options["project"]).resolve(strict=True)
    if not root.is_dir():
        raise ValueError(f"Expected a project directory: {root}")
    if "command-file" in options or end < len(args):
        tokens = args[end + 1:]
        if "rule" in options or (end < len(args) and ("command-file" in options or not tokens)):
            raise ValueError("Use one command file or one argument list after -- without --rule.")
        check_command(root, options.get("command-file"), tokens)
        return 0
    if "rule" in options:
        name = options["rule"]
        if name not in descriptions:
            raise ValueError(f"Unknown CLI rule {name!r}. Use --describe to list rules.")
        if name not in checks:
            print(f"PASS  {name}")
            return 0
        checks = {name: checks[name]}
    return lint(root, checks)


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (ImportError, OSError, ValueError) as error:
        sys.exit(f"ERROR  {error}")
