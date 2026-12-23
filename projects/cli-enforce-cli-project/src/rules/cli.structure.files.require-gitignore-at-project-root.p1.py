# @description The project root must contain a file named .gitignore.

from helpers.structure import has_entry


def check(root):
    if not has_entry(root, ".gitignore"):
        raise ValueError("Expected file: .gitignore")
