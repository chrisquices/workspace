"""Require --help to exit successfully and print nonempty help text."""

from helpers.run import require_help


def check(root):
    return require_help(root, "--help")
