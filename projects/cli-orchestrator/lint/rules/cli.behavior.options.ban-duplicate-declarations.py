"""Reject repeated flags within a single command, including global flags."""

from helpers.command import GRAMMAR
from helpers.run import executable, help_entries, option_flags


def check(root):
    entries = help_entries(executable(root), "Options")
    common = set()
    current = common
    for entry in entries:
        if entry.startswith(f'When {GRAMMAR["prefix"]}type "'):
            current = common.copy()
        for flag in option_flags([entry]):
            if flag in current:
                raise ValueError(f"Declare {flag} only once per command.")
            current.add(flag)
