"""Require the projects directory at the Workspace root."""

from helpers.projects import is_directory


def check(root):
    if not is_directory(root / "projects"):
        raise ValueError("Expected a projects/ directory at the Workspace root.")
