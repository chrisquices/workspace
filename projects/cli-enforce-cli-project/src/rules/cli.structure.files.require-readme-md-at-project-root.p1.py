# @description The project root must contain a file named README.md.

from helpers.match_directory_entries import has_entry


def check(root):
    if not has_entry(root, "README.md"):
        raise ValueError("Expected file: README.md")
