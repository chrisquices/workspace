"""Require the root .gitignore to exclude dist/"""

from helpers.ignored import require_ignored


def check(root):
    return require_ignored(root, "dist/")
