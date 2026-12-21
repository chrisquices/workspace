"""Require --describe to return the full project contract as JSON."""

from helpers.run import check_discovery, executable, load_contract


def check(root):
    binary = executable(root)
    check_discovery(binary, load_contract(binary), "describe")
