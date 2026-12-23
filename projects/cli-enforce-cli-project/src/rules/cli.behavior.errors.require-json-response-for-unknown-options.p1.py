# @description An unknown option must produce a JSON error response on standard output.

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_json_response import UNKNOWN_OPTION, read_response


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    body = read_response(invoke(binary, UNKNOWN_OPTION))
    if not isinstance(body.get("error"), dict) or not body["error"] or body.get("result") is not None:
        raise ValueError(f"Expected a JSON error response for {UNKNOWN_OPTION}.")
