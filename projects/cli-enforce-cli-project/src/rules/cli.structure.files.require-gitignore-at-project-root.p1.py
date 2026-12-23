# @description The project root must contain a file named .gitignore.

from helpers.match_directory_entries import has_entry


def check(root):
    if not has_entry(root, ".gitignore"):
        raise ValueError("Expected file: .gitignore")
