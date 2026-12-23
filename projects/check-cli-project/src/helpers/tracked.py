"""Inspect paths tracked in the CLI checkout."""

from functools import cache
import os
from pathlib import Path
import subprocess


@cache
def tracked_paths(root, *pathspec):
    try:
        files = subprocess.check_output(["git", "-C", root, "ls-files", "-z", "--", *pathspec])
    except (OSError, subprocess.CalledProcessError) as error:
        raise ValueError(f"Cannot inspect the Git index ({error}).")

    return [Path(os.fsdecode(name)) for name in files.split(b"\0") if name]


def ban_tracked(root, directory):
    files = tracked_paths(root, directory)
    if files:
        raise ValueError(
            f"Git tracks files under {directory}\n\n"
            + "\n".join(map(str, files))
            + "\n\nFix: Remove the listed files from the Git index with git rm --cached."
        )

    return f"No tracked files under {directory}"
