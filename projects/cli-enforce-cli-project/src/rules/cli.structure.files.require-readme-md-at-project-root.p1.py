# @description The project root must contain a file named README.md.

from helpers.match_directory_entries import has_entry


TARGET = "README.md"
SUGGESTION = "Create README.md in the project root."


def check(root):
    if not has_entry(root, "README.md"):
        raise ValueError("README.md is missing or is not a regular file at the project root.")
