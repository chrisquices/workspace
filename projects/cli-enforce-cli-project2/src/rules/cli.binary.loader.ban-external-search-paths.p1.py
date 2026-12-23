"""Restrict runtime search paths to system and binary-relative locations."""

from pathlib import PurePosixPath
import re

from helpers.macho import slices


ALLOWED = ("/usr/lib", "/System/Library", "@executable_path", "@loader_path")


def check(root):
    for label, commands in slices(root):
        for command, block in commands:
            if command != "LC_RPATH":
                continue
            match = re.search(r"^[ \t]*path (.+) \(offset [0-9]+\)$", block, re.M)
            if not match:
                raise ValueError(f"Cannot read LC_RPATH in {label}.")
            path = match.group(1)
            allowed = any(path == base or path.startswith(base + "/") for base in ALLOWED)
            if not allowed or ".." in PurePosixPath(path).parts:
                raise ValueError(f"{label} contains an external runtime search path: {path!r}")
    return "No external runtime search paths"
