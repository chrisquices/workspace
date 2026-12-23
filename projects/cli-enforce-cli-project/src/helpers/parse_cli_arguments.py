import json
from pathlib import Path
import re
import sys


TOOL = Path(__file__).resolve().parents[1]
GRAMMAR = json.loads((TOOL / "helpers/command-line.json").read_text(encoding="utf-8"))
EXIT_CODES = GRAMMAR["exit-codes"]
ERRORS = EXIT_CODES["failure"]
if (type(EXIT_CODES["success"]) is not int or EXIT_CODES["success"] != 0
        or not all(re.fullmatch(GRAMMAR["name"], name) and type(code) is int and 1 <= code <= 255
                   for name, code in ERRORS.items())):
    raise ValueError("Invalid error ID or exit code in command-line.json.")


def executable_name(root):
    project = root.resolve().name
    prefix = GRAMMAR["project-prefix"]
    name = project.removeprefix(prefix)
    if name == project or not re.fullmatch(GRAMMAR["executable-name"], name):
        raise ValueError(f"Expected a {prefix}<executable> project directory, got {project!r}")
    return name


def flag_name(flag):
    name = flag.removeprefix(GRAMMAR["prefix"])
    if name == flag or not re.fullmatch(GRAMMAR["name"], name):
        raise ValueError(f"Expected one long option name, got {flag!r}")
    return name


def tokenize(tokens, names):
    values = {}
    args = iter(tokens)
    for flag in args:
        name = flag_name(flag)
        if name not in names:
            raise ValueError(f"Unknown option {flag}")
        if name in values:
            raise ValueError(f"Duplicate option {flag}")
        if name in GRAMMAR["switches"]:
            values[name] = True
        else:
            value = next(args, None)
            if value is None or not re.fullmatch(GRAMMAR["value"], value):
                raise ValueError(f"Missing separate value for {flag}")
            values[name] = value
    return values

def in_workspace(root):
    if not getattr(sys, "frozen", False):
        return root.parent == TOOL.parents[1]
    return root.parent.name == "projects" and root.parent.parent.name == "workspace"
