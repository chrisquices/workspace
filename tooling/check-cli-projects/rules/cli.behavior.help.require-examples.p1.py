"""Require at least one invocation of this CLI under Examples."""

from helpers.run import executable, help_entries, is_invocation


def check(root):
    binary = executable(root)
    entries = help_entries(binary, "Examples")
    if not any(is_invocation(entry, binary) for entry in entries):
        raise ValueError(f"Include an example command using {binary.name} under Examples.")
    return f"Examples includes an invocation of {binary.name}"
