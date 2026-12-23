# @description Only core, helpers, img, models, rules, runtimes and tools folders are allowed directly inside src.

from os import scandir

from helpers.match_directory_entries import SRC_FOLDERS, has_entry


def check(root):
    if not has_entry(root, "src", directory=True):
        return

    with scandir(root / "src") as entries:
        unexpected = sorted(
            entry.name for entry in entries
            if entry.name not in SRC_FOLDERS and entry.is_dir(follow_symlinks=False)
        )

    if unexpected:
        raise ValueError(f"Unexpected src directories: {', '.join(unexpected)}")
