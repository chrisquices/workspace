"""Require a single JSON failure response on stdout for invalid arguments."""

from helpers.response import read_response
from helpers.run import UNKNOWN_OPTION, run


def check(root):
    if read_response(run(root, UNKNOWN_OPTION))["error"] is None:
        raise ValueError(f"Expected a failure response for {UNKNOWN_OPTION}.")
