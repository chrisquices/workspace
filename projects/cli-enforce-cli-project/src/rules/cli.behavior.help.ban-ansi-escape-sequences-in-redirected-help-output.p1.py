# @description Redirected --help output must not contain terminal escape sequences on standard output or standard error.

import re

from helpers.read_cli_help_output import invoke, trusted_executable


# ESC and the C1 sequence introducers, including their raw 8-bit forms.
ESCAPE = re.compile(r"[\x1b\x90\x98\x9b\x9d-\x9f\udc90\udc98\udc9b\udc9d-\udc9f]")


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    result = invoke(binary, "--help")
    for stream in ("stdout", "stderr"):
        text = getattr(result, stream).decode("utf-8", errors="surrogateescape")
        if ESCAPE.search(text):
            raise ValueError(f"Disable terminal escapes when --help {stream} is redirected.")
    return "Captured help contains no terminal escapes"
