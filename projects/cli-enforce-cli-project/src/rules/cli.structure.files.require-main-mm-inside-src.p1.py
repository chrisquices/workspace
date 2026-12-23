# @description The CLI entry point must be a regular file named main.mm directly inside src.

from helpers.match_directory_entries import has_entry


TARGET = "src/main.mm"
SUGGESTION = "Provide an Objective-C++ entry point at src/main.mm."


def check(root):
    if has_entry(root, "src", directory=True) and not has_entry(root / "src", "main.mm"):
        raise ValueError("Missing regular file src/main.mm.")
