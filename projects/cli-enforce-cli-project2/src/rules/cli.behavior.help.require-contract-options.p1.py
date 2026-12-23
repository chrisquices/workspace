"""Require --help to show the current contract's options, constraints and descriptions."""

from helpers.run import check_discovery, executable, load_contract


def check(root):
    binary = executable(root)
    check_discovery(binary, load_contract(binary), "help")
