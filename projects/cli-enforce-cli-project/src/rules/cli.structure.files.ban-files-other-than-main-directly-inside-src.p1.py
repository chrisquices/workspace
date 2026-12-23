# @description Only main.<extension> may sit directly inside src. Put all other files in subfolders.

from helpers.report_findings import Finding, Violations

from os import scandir

from helpers.match_directory_entries import has_entry, is_main_file


def check(root):
    if not has_entry(root, "src", directory=True):
        return

    with scandir(root / "src") as entries:
        unexpected = sorted(
            entry.name for entry in entries
            if not entry.is_dir(follow_symlinks=False) and not is_main_file(entry)
        )

    if unexpected:
        raise Violations(Finding("Unexpected file.", "src/" + name) for name in unexpected)
