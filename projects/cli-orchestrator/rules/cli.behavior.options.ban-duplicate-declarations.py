"""Reject repeated flag declarations under Options in --help."""

from collections import Counter

from helpers.run import executable, help_entries, option_flags


def check(root):
    entries = help_entries(executable(root), "Options")
    counts = Counter(option_flags(entries))
    duplicates = sorted(flag for flag, count in counts.items() if count > 1)
    if duplicates:
        raise ValueError(f"Declare each flag only once under Options: {', '.join(duplicates)}")
