#!/usr/bin/env python3
"""Run the CLI project enforcer from source."""

import json
from pathlib import Path
import sys


sys.dont_write_bytecode = True
if getattr(sys, "frozen", False):
    PROJECT = Path(sys._MEIPASS) / "cli-enforce-cli-project"
else:
    PROJECT = Path(__file__).resolve().parents[1]
    sys.path[:0] = [str(PROJECT / "src"), str(PROJECT.parents[1] / "vendor/cli-projects")]


def respond(output, status=0, *, stream=sys.stdout):
    text = output if isinstance(output, str) else json.dumps(output, ensure_ascii=False, indent=2)
    stream.write(text + "\n")
    return status


def fail(name, message, status):
    return respond({"result": None, "error": {"id": name, "message": message}}, status)


def help_text(contract):
    metadata = contract.document["metadata"]
    name = contract.executable
    lines = [metadata["title"], metadata["description"], "", "Usage",
             f"  {name} --project <folder>", "", "Options"]
    for flag, description in contract.grammar["switches"].items():
        lines.append(f"  --{flag}  {description}")
    for field in contract.document["options"]:
        lines.append(f'  --{field["name"]} <folder>  {field["description"]}')
    lines.extend(["", "Examples", f'  {name} --project "/path/to/workspace/projects/cli-example"'])
    return "\n".join(lines)


def main(args):
    from helpers.validate_cli_contract import Contract
    from helpers.run_project_rules import run_rules

    contract = Contract.from_root(PROJECT)
    grammar = contract.grammar
    errors = grammar["exit-codes"]["failure"]
    flags = {"--" + name for name in contract.names}
    for token in args:
        if token.startswith("-") and token not in flags:
            message = grammar["unknown-option"]["message"].format(option=token)
            return fail("unknown-option", message, errors["unknown-option"])
    if len(args) == 2 and args[0] == "--project" and args[1] in {".", ".."}:
        args = ["--project", str(Path(args[1]).resolve())]
    try:
        command, values = contract.parse(args)
    except ValueError as error:
        return fail("invalid-options", str(error), errors["invalid-options"])

    if command == "help":
        return respond(help_text(contract))
    if command == "describe":
        return respond(contract.document)

    try:
        root = Path(values["project"]).expanduser().resolve(strict=True)
        if not root.is_dir():
            raise ValueError(f"Expected a project folder, got {root}.")
    except (OSError, ValueError, RuntimeError) as error:
        return fail("unreadable-input", str(error), errors["unreadable-input"])

    report = run_rules(root)
    failed = bool(report["violations"] or report["errors"])
    return respond({"result": report, "error": None}, int(failed))


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except KeyboardInterrupt:
        sys.exit(fail("cancelled", "Check cancelled.", 130))
    except ModuleNotFoundError as error:
        sys.exit(fail("helper-unavailable", str(error), 5))
    except Exception as error:
        sys.exit(fail("internal-error", str(error), 1))
