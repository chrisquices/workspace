"""Require the shared exit code for an unknown option."""

from helpers.command import ERRORS
from helpers.run import UNKNOWN_OPTION, run


def check(root):
    result = run(root, UNKNOWN_OPTION)
    expected = ERRORS["unknown-option"]
    if result.returncode != expected:
        raise ValueError(f"{UNKNOWN_OPTION} exited with {result.returncode}. Expected exit code {expected}.")
    return f"{UNKNOWN_OPTION} exited with code {expected}"
