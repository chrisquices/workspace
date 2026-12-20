"""Require completely empty stdout for an unknown option."""

from helpers.run import UNKNOWN_OPTION, run


def check(root):
    result = run(root, UNKNOWN_OPTION)
    if result.stdout:
        raise ValueError(
            f"{UNKNOWN_OPTION} wrote {len(result.stdout)} bytes to stdout. "
            "Send diagnostics to stderr and leave stdout empty."
        )
    return f"{UNKNOWN_OPTION} left stdout empty"
