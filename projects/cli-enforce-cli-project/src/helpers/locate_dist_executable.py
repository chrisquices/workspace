"""Locate the optional distribution and its expected executable."""

import os
import stat


def distribution(root):
    dist = root / "dist"
    try:
        mode = dist.lstat().st_mode
    except FileNotFoundError:
        return None
    if not stat.S_ISDIR(mode):
        raise ValueError("dist must be a real directory.")
    return dist


def expected_binary(root):
    dist = distribution(root)
    if dist is None:
        return None
    name = root.name.removeprefix("cli-")
    if name in ("", ".", ".."):
        raise ValueError("Cannot derive the executable name from the project folder.")
    return dist / name


def executable(root):
    binary = expected_binary(root)
    if binary is None:
        return None
    if binary.is_symlink() or not binary.is_file() or not os.access(binary, os.X_OK) or not binary.stat().st_size:
        raise ValueError(f"Expected a nonempty executable file at dist/{binary.name}.")
    return binary
