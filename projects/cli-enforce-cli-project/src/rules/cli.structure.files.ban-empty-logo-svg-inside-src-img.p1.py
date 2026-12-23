# @description The logo.svg file inside src/img must not be empty.

from helpers.match_directory_entries import has_entry


TARGET = "src/img/logo.svg"


def check(root):
    if not has_entry(root, "src", directory=True):
        return
    if not has_entry(root / "src", "img", directory=True):
        return
    folder = root / "src" / "img"
    if has_entry(folder, "logo.svg") and (folder / "logo.svg").stat().st_size == 0:
        raise ValueError("src/img/logo.svg must not be empty.")
