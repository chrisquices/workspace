"""Require a real, nonempty tests/ directory."""

from helpers.directory import require_directory


def check(root):
    return require_directory(root, "tests/")
