"""Check one required directory without following symlinks in its path."""

from pathlib import Path


def require_directory(root, directory):
    target = root
    try:
        for part in Path(directory).parts:
            target /= part
            if target.is_symlink():
                raise ValueError(f"{target.relative_to(root)} must not be a symlink.")
            if not target.is_dir():
                raise ValueError(f"Create the required {directory} directory.")
        if not any(target.iterdir()):
            raise ValueError(f"{directory} is empty.")
    except OSError as error:
        raise ValueError(f"Cannot inspect {directory} ({error}).")

    return f"{directory} is a nonempty directory"
