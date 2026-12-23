# @description Symbolic links in the project must resolve to paths inside the project folder.

from helpers.find_project_symlinks import project_symlinks


def check(root):
    root = root.resolve()
    findings = []
    for path in project_symlinks(root):
        name = path.relative_to(root)
        try:
            if not path.resolve().is_relative_to(root):
                findings.append(f"{name} -> {path.readlink()}")
        except RuntimeError:
            # Cycles belong to the broken link rule.
            continue
        except OSError as error:
            raise ValueError(f"Cannot resolve {name} ({error}).")

    if findings:
        raise ValueError("\n".join(findings) + "\n\nFix: Keep symlink targets inside the project.")
