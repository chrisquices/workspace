#!/usr/bin/env python3
"""Check every sibling CLI project once. Run without arguments for the full scan."""

import json
from pathlib import Path
import runpy
import subprocess
import sys


sys.dont_write_bytecode = True
LINT = Path(__file__).resolve().parent
ROOT = LINT.parent
RULES = LINT / "rules"


def projects():
    from helpers.command import GRAMMAR

    prefix = GRAMMAR["project-prefix"]
    return sorted(
        path for path in ROOT.parent.iterdir()
        if path != ROOT and path.name.startswith(prefix) and not path.is_symlink() and path.is_dir()
    )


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
            print(f"ERROR  {root.name}  {name}\n{error}", file=sys.stderr)
        else:
            print(f"PASS  {root.name}  {name}" + (f"  {detail}" if detail else ""))
    return failures


def check_command(root, command_file, tokens):
    from helpers.contract import Contract

    contract = Contract.from_root(root)
    if command_file is not None:
        text = Path(command_file).read_text(encoding="utf-8-sig").removesuffix("\n")
        branch, values = contract.check_command(text)
    else:
        branch, values = contract.parse(tokens)
    if command_file is None and branch in contract.grammar["switches"]:
        from helpers.discovery import discovery

        sys.stdout.write(discovery(contract, branch))
    else:
        print(json.dumps({"branch": branch, "options": values}, allow_nan=False))


def main(args):
    from helpers.command import GRAMMAR, tokenize

    end = args.index("--") if "--" in args else len(args)
    switches = set(GRAMMAR["switches"])
    names = {"rule", "command-file"} | switches
    options = tokenize(args[:end], names)
    if options == {"help": True} and end == len(args):
        print(__doc__)
        print(f"Project directory: {ROOT.parent}")
        for name in sorted(names):
            print(f"  {GRAMMAR['prefix']}{name}" + ("" if name in switches else " <value>"))
        return 0
    validator = ROOT.parents[1] / "tooling/run-lint.py"
    if validator.is_file():
        result = subprocess.run([sys.executable, validator], stdout=subprocess.DEVNULL)
        if result.returncode:
            return result.returncode
    checks, descriptions = discover()
    if options == {"describe": True} and end == len(args):
        print(json.dumps(descriptions, indent=2, sort_keys=True))
        return 0
    if switches & options.keys():
        raise ValueError("Use --help or --describe alone.")
    if "command-file" in options or end < len(args):
        tokens = args[end + 1:]
        if "rule" in options or (end < len(args) and ("command-file" in options or not tokens)):
            raise ValueError("Use one command file or one argument list after -- without --rule.")
        check_command(Path.cwd(), options.get("command-file"), tokens)
        return 0
    if "rule" in options:
        name = options["rule"]
        if name not in descriptions:
            raise ValueError(f"Unknown CLI rule {name!r}. Use --describe to list rules.")
        if name not in checks:
            print(f"PASS  {name}")
            return 0
        checks = {name: checks[name]}
    targets = projects()
    if not targets:
        print("No CLI projects found.")
        return 0
    failures = sum(lint(root, checks) for root in targets)
    print(f"Projects checked: {len(targets)}. Checks run: {len(targets) * len(checks)}. Failures: {failures}.")
    return int(bool(failures))


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (ImportError, OSError, ValueError) as error:
        sys.exit(f"ERROR  {error}")
