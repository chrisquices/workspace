# @description The Options section of --help must list every option declared in contract.yaml.

from helpers.invoke_trusted_cli import trusted_executable
from helpers.read_cli_help_output import help_entries, option_flags


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    from helpers.validate_cli_contract import Contract

    contract = Contract.from_root(root)
    expected = {"--" + name for name in contract.names - contract.grammar["switches"].keys()}
    shown = option_flags(help_entries(binary, "Options"))
    missing = expected.difference(shown)
    if missing:
        raise ValueError("Missing options in --help: " + ", ".join(sorted(missing)))
