"""Reserve stdout for Orchestrator's response writer and discovery commands."""

import ast
import re

from helpers.paths import RUNTIME_SOURCES
from helpers.scan import check_content


C_FAMILY = {".c", ".cc", ".cpp", ".cxx", ".h", ".hh", ".hpp", ".hxx", ".inc", ".m", ".mm"}
LITERALS = re.compile(
    r'//[^\n]*|/\*.*?\*/|R"([^\s()\\]{0,16})\(.*?\)\1"|"(?:[^"\\]|\\.)*"|\'(?:[^\'\\\n]|\\.)*\'',
    re.S,
)
DIRECT_OUTPUT = re.compile(
    r"\b(?:w?cout|stdout|fileHandleWithStandardOutput|standardOutput)\b"
    r"|\b(?:v?w?printf|puts|putchar|putwchar|putchar_unlocked)\s*\("
    r"|\b(?:writev?|v?dprintf)\s*\(\s*(?:1|STDOUT_FILENO)\s*,"
    r"|\b(?:std|fmt)\s*::\s*print(?:ln)?\s*\(\s*(?!\s*stderr\b)"
)


def python_lines(source, path):
    try:
        tree = ast.parse(source)
    except SyntaxError as error:
        raise ValueError(f"{path}:{error.lineno}  Cannot inspect Python stdout writes.") from error
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        name = ast.unparse(node.func)
        if name in ("print", "builtins.print"):
            target = next((ast.unparse(arg.value) for arg in node.keywords if arg.arg == "file"), None)
            if target in (None, "None", "sys.stdout", "sys.__stdout__"):
                yield node.lineno
        elif name.startswith(("sys.stdout.", "sys.__stdout__.")) and name.endswith((".write", ".writelines")):
            yield node.lineno
        elif name in ("os.write", "os.writev") and node.args and ast.unparse(node.args[0]) == "1":
            yield node.lineno


def offsets(source, path):
    if path.suffix.lower() == ".py":
        lines = set(python_lines(source, path))
        for number, match in enumerate(re.finditer("^", source, re.M), 1):
            if number in lines:
                yield match.start()
    elif path.suffix.lower() in C_FAMILY:
        code = LITERALS.sub(lambda match: " " * len(match[0]), source)
        for match in DIRECT_OUTPUT.finditer(code):
            yield match.start()


def check(root):
    check_content(root, offsets, "Return a Response. Send diagnostics to stderr.",
                  sources=RUNTIME_SOURCES, untracked=True)
