"""Require the registered error ID and a message naming the unknown option."""

from helpers.response import check_unknown_option
from helpers.run import UNKNOWN_OPTION, executable, invoke


def check(root):
    binary = executable(root)
    for option in (UNKNOWN_OPTION, "--another-invalid-cli-orchestrator-option"):
        check_unknown_option(invoke(binary, option), option)
