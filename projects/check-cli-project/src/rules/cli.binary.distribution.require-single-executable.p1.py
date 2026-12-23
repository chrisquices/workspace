"""Require dist/ to contain only the final CLI executable."""

import stat

from helpers.command import executable_name


def check(root):
    name = executable_name(root)
    dist = root / "dist"
    try:
        if not stat.S_ISDIR(dist.lstat().st_mode):
            raise ValueError("dist must be a real directory.")
        entries = sorted(path.name for path in dist.iterdir())
        if entries != [name]:
            found = ", ".join(entries) or "(empty)"
            raise ValueError(f"Expected only dist/{name}. Found in dist/: {found}")
        info = (dist / name).lstat()
    except OSError as error:
        raise ValueError(f"Cannot inspect dist/ ({error}).")

    if not stat.S_ISREG(info.st_mode) or not info.st_mode & 0o111 or not info.st_size:
        raise ValueError(f"dist/{name} must be a nonempty regular executable file.")
    return f"dist/ contains only {name}"
