# @description Only src, dist, .git and .github folders are allowed at the project root.

from helpers.report_findings import Finding, Violations

from os import scandir


ALLOWED = {"src", "dist", ".git", ".github"}


def check(root):
    with scandir(root) as entries:
        unexpected = sorted(
            entry.name for entry in entries
            if entry.name not in ALLOWED and entry.is_dir(follow_symlinks=False)
        )

    if unexpected:
        raise Violations(Finding("Unexpected folder.", name) for name in unexpected)
