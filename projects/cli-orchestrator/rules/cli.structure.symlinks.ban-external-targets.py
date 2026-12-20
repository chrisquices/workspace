"""Reject tracked symlinks that resolve outside the CLI checkout."""

from helpers.tracked import tracked_paths


def check(root):
    root = root.resolve()
    findings = []
    for name in tracked_paths(root):
        path = root / name
        try:
            if path.is_symlink() and not path.resolve().is_relative_to(root):
                findings.append(f"{name} -> {path.readlink()}")
        except (OSError, RuntimeError) as error:
            raise ValueError(f"Cannot resolve {name} ({error}).")

    if findings:
        raise ValueError("\n".join(findings) + "\n\nFix: Keep symlink targets inside the repository.")
