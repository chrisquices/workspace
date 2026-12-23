# @description The project root must contain a file named .gitignore.

from helpers.apply_project_fixes import update_ignore_file as repair
from helpers.match_directory_entries import has_entry


TARGET = ".gitignore"
SUGGESTION = "Create .gitignore in the project root."


def check(root):
    if not has_entry(root, ".gitignore"):
        raise ValueError(".gitignore is missing or is not a regular file at the project root.")
