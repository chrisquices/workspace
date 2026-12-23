# @description Project files must contain their actual data instead of unresolved Git LFS pointers.

from helpers.report_findings import Finding, Violations

import os
from pathlib import Path
import re
import stat


POINTER = re.compile(
    rb"version https://(?:git-lfs|hawser)\.github\.com/spec/v1\r?\n"
    rb"(?:ext-[^\r\n]+\r?\n)*"
    rb"oid sha256:[0-9a-f]{64}\r?\nsize [0-9]+(?:\r?\n)?"
)


def check(root):
    findings = []
    pending = [root]
    while pending:
        with os.scandir(pending.pop()) as entries:
            for entry in entries:
                if entry.name in {".git", ".github"} or entry.is_symlink():
                    continue
                path = Path(entry.path)
                if entry.is_dir(follow_symlinks=False):
                    pending.append(path)
                    continue
                info = entry.stat(follow_symlinks=False)
                if stat.S_ISREG(info.st_mode) and info.st_size < 1024:
                    with path.open("rb") as stream:
                        if POINTER.fullmatch(stream.read(1024)):
                            findings.append(str(path.relative_to(root)))
    if findings:
        raise Violations(Finding("Unresolved LFS pointer.", name, suggestion="Restore the actual file before packaging.")
                         for name in sorted(findings))
