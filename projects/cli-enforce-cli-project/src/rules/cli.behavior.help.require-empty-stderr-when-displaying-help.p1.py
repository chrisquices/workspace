# @description Running the CLI with --help must leave standard error empty.

from helpers.read_cli_help_output import invoke, trusted_executable


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    result = invoke(binary, "--help")
    if result.stderr:
        raise ValueError(f"--help wrote {len(result.stderr)} bytes to stderr. Keep stderr empty.")
    return "--help left stderr empty"
