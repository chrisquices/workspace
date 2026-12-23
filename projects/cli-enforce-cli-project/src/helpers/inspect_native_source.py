"""Inspect project-owned source with the bundled Clang frontend."""

from collections import deque
from dataclasses import dataclass
from functools import cache
import os
from pathlib import Path

from helpers.match_directory_entries import has_entry
from helpers.scan_source_files_for_patterns import raise_walk_error


SOURCE_EXTENSIONS = {".cpp", ".mm", ".hpp", ".metal"}
# Tools are build-time utilities. The remaining directories hold bundled assets.
NON_SOURCE = {"tools", "img", "models", "runtimes"}


def source_files(root):
    if not has_entry(root, "src", directory=True):
        return
    src = root / "src"
    for folder, dirs, files in os.walk(src, onerror=raise_walk_error):
        if Path(folder) == src:
            dirs[:] = sorted(set(dirs) - NON_SOURCE)
        for name in sorted(files):
            path = Path(folder) / name
            if not path.is_symlink() and path.is_file():
                yield path


@dataclass
class Syntax:
    objc_line: int = 0
    framework_line: int = 0
    framework: str = ""


@cache
def apple_frameworks():
    return {path.stem for path in Path("/System/Library/Frameworks").glob("*.framework")}


def inspect_tokens(unit, result):
    """Recover syntax that Clang could not resolve without the project's headers."""
    from clang.cindex import TokenKind

    window = deque(maxlen=4)
    for token in unit.get_tokens(extent=unit.cursor.extent):
        if token.kind == TokenKind.COMMENT:
            continue
        word = token.spelling
        line = token.location.line
        if word in {"@", "__bridge", "__bridge_retained", "__bridge_transfer"}:
            if not result.objc_line or line < result.objc_line:
                result.objc_line = line
        if len(window) >= 2 and window[-2][0] == "@" and window[-1][0] == "import":
            if word in apple_frameworks() and not result.framework_line:
                result.framework_line = line
                result.framework = word
        window.append((word, token.kind, line))
        if len(window) == 4 and window[0][0] == "[" and word in {"]", ":"}:
            if window[1][1] == window[2][1] == TokenKind.IDENTIFIER:
                if not result.objc_line or window[0][2] < result.objc_line:
                    result.objc_line = window[0][2]


@cache
def inspect_file(path):
    from clang.cindex import CursorKind, Index, TranslationUnit

    # Parse every extension as Objective-C++ so forbidden constructs still form
    # AST nodes. Keep going when generated headers or SDKs are unavailable.
    keep_going = 0x200
    unit = Index.create().parse(
        str(path), args=["-x", "objective-c++", "-std=c++20", "-nostdinc", "-ferror-limit=0"],
        options=TranslationUnit.PARSE_DETAILED_PROCESSING_RECORD | keep_going,
    )
    result = Syntax()
    pending = [unit.cursor]
    while pending:
        parent = pending.pop()
        for cursor in parent.get_children():
            location = cursor.location
            if not location.file or location.file.name != str(path):
                continue
            kind = cursor.kind
            if kind == CursorKind.INCLUSION_DIRECTIVE:
                framework = cursor.spelling.split("/")[0]
                if framework in apple_frameworks() and not result.framework_line:
                    result.framework_line = location.line
                    result.framework = framework
                continue
            if kind.name.startswith("OBJC_") or kind == CursorKind.MODULE_IMPORT_DECL:
                if not result.objc_line or location.line < result.objc_line:
                    result.objc_line = location.line
            if not kind.is_preprocessing():
                pending.append(cursor)
    inspect_tokens(unit, result)
    return result


def inspected_files(root, extension):
    for path in source_files(root):
        if path.suffix == extension:
            yield str(path.relative_to(root)), inspect_file(path)
