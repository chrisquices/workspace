# @description When dist exists, it must contain a regular file named after the project without the cli- prefix.

from helpers.locate_dist_executable import expected_binary


def check(root):
    binary = expected_binary(root)
    if binary is None:
        return
    if binary.is_symlink() or not binary.is_file():
        raise ValueError(f"dist/{binary.name}: When dist exists, it must contain a regular file named after the project without the cli- prefix.")
