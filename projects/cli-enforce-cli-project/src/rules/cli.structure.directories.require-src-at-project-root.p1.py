# @description The project root must contain a src folder.

from helpers.apply_project_fixes import create_folders as repair
from helpers.match_directory_entries import has_entry


TARGET = "src"


def check(root):
    if not has_entry(root, "src", directory=True):
        raise ValueError("Expected directory: src")
