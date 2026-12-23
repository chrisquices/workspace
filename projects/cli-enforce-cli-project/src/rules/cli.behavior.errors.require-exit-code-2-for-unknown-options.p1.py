# @description The CLI must return exit code 2 when it receives an unknown option.

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_json_response import UNKNOWN_OPTION


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    result = invoke(binary, UNKNOWN_OPTION)
    if result.returncode != 2:
        raise ValueError(f"{UNKNOWN_OPTION} returned exit code {result.returncode}. Expected 2.")
