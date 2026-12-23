# @description The Usage section of --help must start with a command that invokes this CLI.

from helpers.invoke_trusted_cli import trusted_executable
from helpers.read_cli_help_output import help_entries, is_invocation


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    entry = help_entries(binary, "Usage")[0]
    if not is_invocation(entry, binary):
        raise ValueError(f"Start the Usage section with an invocation of {binary.name}.")
    return f"Usage shows how to invoke {binary.name}"
