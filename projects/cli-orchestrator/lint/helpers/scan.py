"""Report file locations only. Never include matching source text in diagnostics."""

import os
from pathlib import Path
import re
import subprocess

from helpers.paths import RUNTIME_SOURCES, SOURCES


def check_content(root, find_offsets, fix, *, sources=SOURCES, untracked=False):
    try:
        extra = ["--untracked"] if untracked else []
        result = subprocess.run(
            ["git", "-C", root, "grep", *extra, "-Ilz", "-e", ".", "--", *sources],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        )
        if result.returncode not in (0, 1):
            raise ValueError("Git could not list source files.")
        findings = []
        for raw in result.stdout.split(b"\0"):
            if not raw:
                continue
            path = Path(os.fsdecode(raw))
            source = (root / path).read_text(errors="replace")
            offsets = find_offsets(source, path)
            lines = {source.count("\n", 0, offset) + 1 for offset in offsets}
            findings.extend(f"{path}:{line}" for line in sorted(lines))
    except OSError as error:
        raise ValueError(f"Cannot inspect source files ({error}).")

    if findings:
        raise ValueError("\n".join(findings) + f"\n\nFix: {fix}")


def check_patterns(root, patterns, fix, *, sources=SOURCES):
    def find_offsets(source, path):
        # Preserve character offsets so multiline matches report their original line.
        text = re.sub(r"(?m)^[ \t]*(?:#|//).*", lambda m: " " * len(m[0]), source)
        text = text.replace("\\\n", "  ")
        return (m.start() for pattern in patterns for m in pattern.finditer(text))

    check_content(root, find_offsets, fix, sources=sources)


def check_runtime(root, patterns, fix):
    check_patterns(root, patterns, fix, sources=RUNTIME_SOURCES)
