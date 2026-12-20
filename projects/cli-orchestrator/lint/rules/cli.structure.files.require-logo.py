"""Require a real, nonempty logo at src/img/logo.svg."""

from pathlib import Path
import stat


TARGET = Path("src/img/logo.svg")


def check(root):
    path = root
    try:
        for part in TARGET.parts:
            path /= part
            if path.is_symlink():
                raise ValueError(f"{path.relative_to(root)} must not be a symlink.")
        info = path.lstat()
    except (FileNotFoundError, NotADirectoryError):
        raise ValueError(f"Place the project logo at {TARGET}.")
    except OSError as error:
        raise ValueError(f"Cannot inspect {TARGET} ({error}).")

    if not stat.S_ISREG(info.st_mode) or info.st_size == 0:
        raise ValueError(f"{TARGET} must be a nonempty regular file.")

    return f"{TARGET} is a nonempty regular file"
