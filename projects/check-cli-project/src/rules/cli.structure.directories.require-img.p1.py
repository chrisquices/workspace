"""Require a real, nonempty src/img/ directory."""

from helpers.directory import require_directory


def check(root):
    return require_directory(root, "src/img/")
