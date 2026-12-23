# @description Symbolic links in the project must resolve to existing targets without forming loops.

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
                raise ValueError(f"Cannot inspect {name} ({error}).") from error
            findings.append(f"{name} -> {path.readlink()}")

    if findings:
        raise ValueError("\n".join(findings) + "\n\nFix: Restore the missing targets or correct the symlinks.")
