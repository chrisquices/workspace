# @description The src folder must contain an img folder.

from helpers.match_directory_entries import has_entry


def check(root):
    if not has_entry(root, "src", directory=True):
        return
    if not has_entry(root / "src", "img", directory=True):
        raise ValueError("Expected directory: src/img")
