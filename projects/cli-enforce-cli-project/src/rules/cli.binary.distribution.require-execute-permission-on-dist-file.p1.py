# @description The CLI file in dist must have execute permission.

from helpers.locate_dist_executable import expected_binary


def check(root):
    binary = expected_binary(root)
    if binary is None or binary.is_symlink() or not binary.is_file():
        return
    if not binary.stat().st_mode & 0o111:
        raise ValueError(f"dist/{binary.name}: The CLI file in dist must have execute permission.")
