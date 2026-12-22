"""Require the shared directory at the Workspace root."""

from helpers.projects import is_directory


def check(root):
    if not is_directory(root / "shared"):
        raise ValueError("Expected a shared/ directory at the Workspace root.")
