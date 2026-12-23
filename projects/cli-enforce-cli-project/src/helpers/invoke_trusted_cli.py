"""Capture output only from an explicitly trusted local build."""

from functools import cache
from pathlib import Path
import subprocess

from helpers.locate_dist_executable import executable


TIMEOUT_SECONDS = 60


def trusted_executable(root, trusted_binary):
    binary = executable(root)
    if binary is None:
        return None
    if trusted_binary is None or Path(trusted_binary).absolute() != binary.absolute():
        raise ValueError(f"Cannot run CLI without a trusted local build at {binary}.")
    return binary.absolute()


@cache
def invoke(binary, option, *, cwd=None):
    try:
        result = subprocess.run(
            [binary, option], cwd=cwd, stdin=subprocess.DEVNULL, capture_output=True, timeout=TIMEOUT_SECONDS
        )
    except subprocess.TimeoutExpired:
        raise ValueError(f"{binary} {option} did not exit within {TIMEOUT_SECONDS} seconds.")
    except OSError as error:
        raise RuntimeError(f"Cannot run {binary} ({error}).")

    if result.returncode < 0:
        raise ValueError(f"{binary} {option} terminated by signal {-result.returncode}.")
    return result
