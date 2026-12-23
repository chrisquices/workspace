"""Case-exact, deterministic directory lookups for a single validation pass."""

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import re
from typing import Optional


@dataclass(frozen=True)
class Finding:
    path: Path
    message: str
    line: Optional[int] = None


def is_folder(path):
    return not path.is_symlink() and path.is_dir()


def is_file(path):
    return not path.is_symlink() and path.is_file()


@lru_cache(maxsize=None)
def entries(folder):
    if not is_folder(folder):
        return ()
    return tuple(sorted(item for item in folder.iterdir()
                        if item.name != ".DS_Store" or not is_file(item)))


def has_folder(parent, name):
    path = parent / name
    return path in entries(parent) and is_folder(path)


def has_file(parent, name):
    path = parent / name
    return path in entries(parent) and is_file(path)


def folders(parent):
    return (item for item in entries(parent) if is_folder(item))


def descendants(parent):
    for item in entries(parent):
        yield item
        if is_folder(item):
            yield from descendants(item)


def naming_entries(workspace):
    for entry in entries(workspace):
        yield entry
        if entry.name in ("docs", "skills", "tooling"):
            yield from descendants(entry)


def tool_subfolders(workspace):
    """Visit real directories inside each tool without following links."""
    for tool in folders(workspace / "tooling"):
        for path in descendants(tool):
            if is_folder(path):
                yield path


def kebab(name):
    return re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name) is not None
