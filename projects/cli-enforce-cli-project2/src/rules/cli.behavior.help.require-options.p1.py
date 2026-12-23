"""Require an Options section listing command-line flags."""

from helpers.command import GRAMMAR
from helpers.run import executable, help_entries


def check(root):
    entries = help_entries(executable(root), "Options")
    if not entries[0].startswith(GRAMMAR["prefix"]):
        raise ValueError("Start the Options section with a long flag.")
    return "Options lists command-line flags"
