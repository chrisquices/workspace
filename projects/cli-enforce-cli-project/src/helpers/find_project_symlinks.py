"""List project symlinks without descending into them or repository metadata."""

import os
from pathlib import Path


def project_symlinks(root):
    with os.scandir(root) as entries:
        for entry in entries:
            if entry.is_symlink():
                yield Path(entry.path)
            elif entry.name not in {".git", ".github"} and entry.is_dir(follow_symlinks=False):
                yield from project_symlinks(Path(entry.path))
