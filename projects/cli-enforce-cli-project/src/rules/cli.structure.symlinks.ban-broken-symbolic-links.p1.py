# @description Symbolic links in the project must resolve to existing targets without forming loops.

from helpers.report_findings import Finding, Violations

import errno

from helpers.find_project_symlinks import project_symlinks


def check(root):
    findings = []
    for path in project_symlinks(root):
        name = path.relative_to(root)
        try:
            path.stat()
        except OSError as error:
            if error.errno not in {errno.ENOENT, errno.ENOTDIR, errno.ELOOP}:
                raise RuntimeError(f"Cannot inspect {name} ({error}).") from error
            findings.append(Finding(f"Invalid symbolic link to {path.readlink()}.", str(name)))

    if findings:
        raise Violations(findings)
