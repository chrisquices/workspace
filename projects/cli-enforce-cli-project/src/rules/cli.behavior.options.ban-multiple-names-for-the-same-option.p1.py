# @description Each CLI option must have one name, including --help.

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_help_output import help_entries, option_flags


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    for entry in help_entries(binary, "Options"):
        flags = set(option_flags([entry]))
        if len(flags) > 1:
            raise ValueError(f"Declare only one name per option: {entry}")
    for alias in ("-h", "--h", "-help"):
        if invoke(binary, alias).returncode == 0:
            raise ValueError(f"Use --help as the only help flag. The CLI accepted {alias}.")
