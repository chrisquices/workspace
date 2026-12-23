# @description Symbolic links in the project must resolve to paths inside the project folder.

from helpers.report_findings import Finding, Violations

from helpers.find_project_symlinks import project_symlinks


def check(root):
    root = root.resolve()
    findings = []
    for path in project_symlinks(root):
        name = path.relative_to(root)
        try:
            if not path.resolve().is_relative_to(root):
                findings.append(Finding(f"Invalid symbolic link to {path.readlink()}.", str(name)))
        except RuntimeError:
            # Cycles belong to the broken link rule.
            continue
        except OSError as error:
            raise RuntimeError(f"Cannot resolve {name} ({error}).")

    if findings:
        raise Violations(findings)
