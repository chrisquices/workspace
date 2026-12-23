"""Check dist/<name> after signing and before archiving or publishing."""

from pathlib import Path
import stat

from helpers.command import executable_name


MAX_BYTES = 4_000_000_000


def check(root):
    name = executable_name(root)
    target = Path("dist") / name
    binary = root / target
    if binary.parent.is_symlink():
        raise ValueError("dist must be a directory in the repository.")

    try:
        info = binary.lstat()
    except OSError as error:
        raise ValueError(f"Cannot inspect {target} ({error.strerror}).")

    if not stat.S_ISREG(info.st_mode) or not info.st_mode & 0o111 or not info.st_size:
        raise ValueError(f"{target} must be a nonempty regular executable file.")

    size = info.st_size
    if size > MAX_BYTES:
        raise ValueError(
            f"{target} exceeds the 4 GB limit.\n\n"
            f"Maximum: {MAX_BYTES:,} bytes\n"
            f"Actual:  {size:,} bytes\n"
            f"Excess:  {size - MAX_BYTES:,} bytes"
        )

    return f"{target} ({size:,} of {MAX_BYTES:,} bytes)"
