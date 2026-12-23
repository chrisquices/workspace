# @description The only files allowed at the project root are .gitignore, contract.yaml and README.md.

from helpers.report_findings import Finding, Violations

from os import scandir


ALLOWED = {".gitignore", "contract.yaml", "README.md"}


def check(root):
    with scandir(root) as entries:
        unexpected = sorted(
            entry.name for entry in entries
            if not entry.is_dir(follow_symlinks=False)
            and (entry.name not in ALLOWED or not entry.is_file(follow_symlinks=False))
        )

    if unexpected:
        raise Violations(Finding("Unexpected file.", name) for name in unexpected)
