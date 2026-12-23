# @description The executable in dist may link directly only to macOS system libraries.

from pathlib import PurePosixPath

from helpers.read_macho_headers import LIBRARY_COMMANDS, slices


SYSTEM_PATHS = ("/usr/lib/", "/System/Library/")


def check(root):
    violations = []
    for label, commands in slices(root):
        for command, path in commands:
            if command not in LIBRARY_COMMANDS:
                continue
            if not path.startswith(SYSTEM_PATHS) or ".." in PurePosixPath(path).parts:
                violations.append(f"{label}: {path}")
    if violations:
        raise ValueError("External library links:\n" + "\n".join(violations)
                         + "\n\nFix: Statically link or embed the dependencies.")
