"""Require the root .gitignore to exclude .build/"""

from helpers.ignored import require_ignored


def check(root):
    return require_ignored(root, ".build/")
