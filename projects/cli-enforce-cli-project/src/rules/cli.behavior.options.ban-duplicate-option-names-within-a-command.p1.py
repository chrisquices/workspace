# @description In --help, each command may list an option only once, including global options.

from helpers.invoke_trusted_cli import trusted_executable
from helpers.read_cli_help_output import help_entries, option_flags


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    entries = help_entries(binary, "Options")
    common = set()
    current = common
    for entry in entries:
        if entry.startswith('When --type "'):
            current = common.copy()
        for flag in option_flags([entry]):
            if flag in current:
                raise ValueError(f"Declare {flag} only once per command.")
            current.add(flag)
