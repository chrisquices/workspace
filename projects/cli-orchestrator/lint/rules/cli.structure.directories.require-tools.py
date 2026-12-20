"""Require a real, nonempty tools/ directory."""

from helpers.directory import require_directory


def check(root):
    return require_directory(root, "tools/")
