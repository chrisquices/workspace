# @description An unknown option error must name the exact option the CLI rejected.

import re

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_json_response import UNKNOWN_OPTION, read_response


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    for option in (UNKNOWN_OPTION, "--another-invalid-cli-project-option"):
        error = read_response(invoke(binary, option)).get("error")
        message = error.get("message") if isinstance(error, dict) else None
        if not isinstance(message, str) or not re.search(rf"(?<![\w-]){re.escape(option)}(?![\w-])", message):
            raise ValueError(f"The error message must name {option}.")
