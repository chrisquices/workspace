"""Require the options exposed by --help to match the contract."""

from helpers.run import executable, help_entries, load_contract, option_flags


def check(root):
    binary = executable(root)
    contract = load_contract(binary)
    expected = {contract.grammar["prefix"] + name for name in contract.names}
    declared = set(option_flags(help_entries(binary, "Options")))
    if declared != expected:
        raise ValueError(
            f"Missing flags: {sorted(expected - declared)}\n"
            f"Unsupported flags: {sorted(declared - expected)}"
        )
    return "Help and contract flags match"
