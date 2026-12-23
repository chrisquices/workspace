"""Scan source text without following links or reading bundled assets."""

import os
from pathlib import Path
import re


def raise_walk_error(error):
    raise error


def check_patterns(root, patterns, fix, *, runtime=False):
    src = root / "src"
    if src.is_symlink() or not src.is_dir():
        return
    findings = []
    for folder, dirs, names in os.walk(src, onerror=raise_walk_error):
        if folder == str(src):
            excluded = {"img", "models"}
            if runtime:
                excluded.add("tools")
            dirs[:] = [name for name in dirs if name not in excluded]
        for name in names:
            path = Path(folder) / name
            if path.is_symlink() or not path.is_file() or path.suffix.lower() == ".md":
                continue
            with path.open("rb") as stream:
                if b"\0" in stream.read(8192):
                    continue
                stream.seek(0)
                text = stream.read().decode(errors="replace")
            text = re.sub(r"(?m)^[ \t]*(?:#|//).*", lambda m: " " * len(m[0]), text)
            text = text.replace("\\\n", "  ")
            lines = {text.count("\n", 0, m.start()) + 1 for pattern in patterns for m in pattern.finditer(text)}
            findings.extend(f"{path.relative_to(root)}:{line}" for line in sorted(lines))
    if findings:
        raise ValueError("\n".join(sorted(findings)) + f"\n\nFix: {fix}")
