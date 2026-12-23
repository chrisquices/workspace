# @description The src folder must contain an img folder.

from helpers.apply_project_fixes import create_folders as repair
from helpers.match_directory_entries import has_entry


TARGET = "src/img"


def check(root):
    if not has_entry(root, "src", directory=True):
        raise ValueError("Missing src/img folder.")
    if not has_entry(root / "src", "img", directory=True):
        raise ValueError("Expected directory: src/img")
