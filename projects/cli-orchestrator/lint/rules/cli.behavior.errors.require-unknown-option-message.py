"""Require the standard unknown-option diagnostic, including its final newline."""

from helpers.command import GRAMMAR
from helpers.run import UNKNOWN_OPTION, executable, invoke


def check(root):
    binary = executable(root)
    # A second flag catches a hard-coded response to the usual probe.
    for option in (UNKNOWN_OPTION, "--another-invalid-cli-orchestrator-option"):
        expected = GRAMMAR["unknown-option"]["stderr"].format(option=option).encode()
        actual = invoke(binary, option).stderr
        if actual != expected:
            raise ValueError(
                f"Unexpected stderr for {option}.\n"
                f"Expected: {expected!r}\nActual:   {actual!r}"
            )
    return "Unknown options produce the standard diagnostic"
