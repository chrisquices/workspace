# @description The project root must contain a src folder.

from helpers.structure import has_entry


def check(root):
    if not has_entry(root, "src", directory=True):
        raise ValueError("Expected directory: src")
