# @description The --help output must contain an Options section.

from helpers.invoke_trusted_cli import trusted_executable
from helpers.read_cli_help_output import help_entries


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    help_entries(binary, "Options")
