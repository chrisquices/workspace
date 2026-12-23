import json
from pathlib import Path
import re


TOOL = Path(__file__).resolve().parents[1]
GRAMMAR = json.loads((TOOL / "config/command-line.json").read_text(encoding="utf-8"))
EXIT_CODES = GRAMMAR["exit-codes"]
ERRORS = EXIT_CODES["failure"]
if (type(EXIT_CODES["success"]) is not int or EXIT_CODES["success"] != 0
        or not all(re.fullmatch(GRAMMAR["name"], name) and type(code) is int and 1 <= code <= 255
                   for name, code in ERRORS.items())):
    raise ValueError("Invalid error ID or exit code in command-line.json.")
STYLE = GRAMMAR["examples"]
QUOTE = STYLE["string-quote"]
CONTINUATION = " " + STYLE["continuation"]


def project_directory(base, name):
    project = base / name
    if project.name != name or base.is_symlink() or project.is_symlink() or not project.is_dir():
        raise ValueError(f"Expected one CLI directory directly under projects/, got {name!r}.")
    executable_name(project)
    return project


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


def string_value(literal):
    special = re.escape(QUOTE + "\\$`")
    if not re.fullmatch(rf'{QUOTE}(?:[^{special}\r\n]|\\[{special}])*{QUOTE}', literal):
        raise ValueError("Expected a single double-quoted string with shell metacharacters escaped")
    return re.sub(r"\\(.)", r"\1", literal[1:-1])


def read_command(text, executable, names):
    lines = text.split("\n")
    if len(lines) < 2 or lines[0] != executable + CONTINUATION:
        raise ValueError(f"Start with {executable}{CONTINUATION} and put each flag on its own line")
    tokens = []
    quoted = set()
    for number, line in enumerate(lines[1:], 2):
        suffix = CONTINUATION if number < len(lines) else ""
        if not line.startswith(STYLE["indent"]) or not line.endswith(suffix):
            raise ValueError(f"Line {number} needs {STYLE['indent']!r} indentation and {suffix!r} ending")
        row = line.removeprefix(STYLE["indent"]).removesuffix(suffix)
        flag, separator, literal = row.partition(" ")
        name = flag_name(flag)
        tokens.append(flag)
        if name in GRAMMAR["switches"]:
            if separator:
                raise ValueError(f"{flag} takes no value")
        elif literal.startswith(QUOTE):
            tokens.append(string_value(literal))
            quoted.add(name)
        elif literal in GRAMMAR["boolean"] or re.fullmatch(GRAMMAR["number"], literal):
            tokens.append(literal)
        else:
            raise ValueError(f"{flag} needs one double-quoted string, bare number or bare boolean")
    return tokenize(tokens, names), quoted


def written_commands(text, executable):
    program = rf"(?:[^\s`]*/)?{re.escape(executable)}"
    start = re.compile(rf"^([ \t]*)(?:\$ )?{program}(?=[ \t]+[-\\]|[ \t]*$)")
    inline = re.compile(rf"`(?:\$ )?{program}[ \t]+-.*?`")
    lines = text.splitlines()
    index = 0
    while index < len(lines):
        line = lines[index]
        index += 1
        match = start.match(line)
        if not match:
            if inline.search(line):
                raise ValueError(f"Line {index} contains an inline command. Use a multiline block.")
            continue
        number = index
        indent = match[1]
        command = [executable + line[match.end():]]
        while index < len(lines):
            next_line = lines[index]
            if not (command[-1].endswith(STYLE["continuation"]) or next_line.lstrip().startswith("-")):
                break
            if not next_line.startswith(indent):
                raise ValueError(f"Line {index + 1} starts outside the command block")
            command.append(next_line.removeprefix(indent))
            index += 1
        yield number, "\n".join(command)
