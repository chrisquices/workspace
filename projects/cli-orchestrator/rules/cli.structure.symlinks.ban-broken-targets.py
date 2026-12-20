"""Reject tracked symlinks with missing or cyclic targets."""

from helpers.tracked import tracked_paths


def check(root):
    findings = []
    for name in tracked_paths(root):
        path = root / name
        try:
            if path.is_symlink() and not path.exists():
                findings.append(f"{name} -> {path.readlink()}")
        except OSError as error:
            raise ValueError(f"Cannot inspect {name} ({error}).")

    if findings:
        raise ValueError("\n".join(findings) + "\n\nFix: Restore the missing targets or correct the symlinks.")
