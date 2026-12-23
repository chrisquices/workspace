# @description Never nest core, helpers, img, models, rules, runtimes or tools inside any of those folders, even several levels deep.

from helpers.report_findings import Finding, Violations

from os import scandir
from pathlib import Path

from helpers.match_directory_entries import SRC_FOLDERS, has_entry


def check(root):
    if not has_entry(root, "src", directory=True):
        return

    src = root / "src"
    pending = [src]
    nested = []
    while pending:
        folder = pending.pop()
        with scandir(folder) as entries:
            for entry in entries:
                if not entry.is_dir(follow_symlinks=False):
                    continue
                if folder == src and entry.name not in SRC_FOLDERS:
                    continue
                path = Path(entry.path)
                if folder != src and entry.name in SRC_FOLDERS:
                    nested.append(str(path.relative_to(root)))
                pending.append(path)

    if nested:
        raise Violations(Finding("Unexpected nested folder.", name) for name in sorted(nested))
