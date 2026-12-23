# @description The src/img folder must contain a file named logo.svg.

from helpers.match_directory_entries import has_entry


TARGET = "src/img/logo.svg"


def check(root):
    if not has_entry(root, "src", directory=True):
        return
    if not has_entry(root / "src", "img", directory=True):
        return
    if not has_entry(root / "src" / "img", "logo.svg"):
        raise ValueError("Expected file: src/img/logo.svg")
