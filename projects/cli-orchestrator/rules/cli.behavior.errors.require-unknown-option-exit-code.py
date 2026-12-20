"""Require exit code 2 for an unknown option."""

from helpers.run import UNKNOWN_OPTION, run


def check(root):
    result = run(root, UNKNOWN_OPTION)
    if result.returncode != 2:
        raise ValueError(f"{UNKNOWN_OPTION} exited with {result.returncode}. Expected exit code 2.")
    return f"{UNKNOWN_OPTION} exited with code 2"
