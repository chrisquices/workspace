# @description The src folder must contain exactly one regular file named main with a single extension, such as main.py or main.mm.

from os import scandir

from helpers.match_directory_entries import has_entry, is_main_file


TARGET = "src"


def check(root):
    if not has_entry(root, "src", directory=True):
        return

    with scandir(root / "src") as entries:
        names = sorted(entry.name for entry in entries if is_main_file(entry))

    if len(names) != 1:
        found = ", ".join(names) or "none"
        raise ValueError(f"Expected exactly one main.<extension> file directly inside src. Found {found}.")
