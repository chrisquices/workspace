# @description Runtime code must send output through the CLI response writer and diagnostics to standard error.

import ast
import re

from helpers.report_findings import Finding, Violations
from helpers.scan_source_files_for_patterns import check_content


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


JS_OUTPUT = re.compile(r"\b(?:console\s*\.\s*(?:log|info|debug|dir|table)|process\s*\.\s*stdout\s*\.\s*write)\s*\(")
PHP_OUTPUT = re.compile(r"\b(?:echo\b|print\b|printf\s*\(|f(?:write|printf)\s*\(\s*STDOUT\b)", re.I)


def python_lines(source, path):
    try:
        tree = ast.parse(source)
    except SyntaxError as error:
        raise Violations([Finding("Cannot inspect Python stdout writes.", str(path), error.lineno,
                                  "Correct the Python syntax and rerun the check.")]) from error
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
        return

    suffix = path.suffix.lower()
    if suffix in C_FAMILY:
        pattern = DIRECT_OUTPUT
    elif suffix in {".js", ".mjs", ".cjs", ".ts", ".mts", ".cts", ".tsx", ".jsx"}:
        pattern = JS_OUTPUT
    elif suffix == ".php":
        pattern = PHP_OUTPUT
    else:
        return
    code = LITERALS.sub(lambda match: " " * len(match[0]), source)
    for match in pattern.finditer(code):
        yield match.start()


def check(root):
    check_content(root, offsets, "Return a Response. Send diagnostics to stderr.",
                  runtime=True)
