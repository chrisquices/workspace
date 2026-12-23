# @description The final executable in dist must not exceed 4 GB (4,000,000,000 bytes).

from helpers.locate_dist_executable import expected_binary


MAX_BYTES = 4_000_000_000


def check(root):
    binary = expected_binary(root)
    if binary is None or binary.is_symlink() or not binary.is_file():
        return
    target = binary.relative_to(root)
    size = binary.stat().st_size
    if size > MAX_BYTES:
        raise ValueError(
            f"{target} exceeds the 4 GB limit.\n\n"
            f"Maximum: {MAX_BYTES:,} bytes\n"
            f"Actual:  {size:,} bytes\n"
            f"Excess:  {size - MAX_BYTES:,} bytes"
        )

    return f"{target} ({size:,} of {MAX_BYTES:,} bytes)"
