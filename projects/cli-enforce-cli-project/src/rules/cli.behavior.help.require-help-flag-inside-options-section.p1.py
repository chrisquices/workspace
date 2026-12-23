# @description The Options section of --help must list the --help flag.

from helpers.invoke_trusted_cli import trusted_executable
from helpers.read_cli_help_output import help_entries, option_flags


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    entries = help_entries(binary, "Options")
    if "--help" not in option_flags(entries):
        raise ValueError("Document --help under Options.")
    return "Options lists --help"
