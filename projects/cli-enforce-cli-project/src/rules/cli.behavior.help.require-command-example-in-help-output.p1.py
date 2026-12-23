# @description The Examples section of --help must show at least one command using this CLI.

from helpers.invoke_trusted_cli import trusted_executable
from helpers.read_cli_help_output import help_entries, is_invocation


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    entries = help_entries(binary, "Examples")
    if not any(is_invocation(entry, binary) for entry in entries):
        raise ValueError(f"Include an example command using {binary.name} under Examples.")
    return f"Examples includes an invocation of {binary.name}"
