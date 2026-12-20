"""Require a Usage section showing how to invoke the executable."""

from helpers.run import executable, help_entries, is_invocation


def check(root):
    binary = executable(root)
    entry = help_entries(binary, "Usage")[0]
    if not is_invocation(entry, binary):
        raise ValueError(f"Start the Usage section with an invocation of {binary.name}.")
    return f"Usage shows how to invoke {binary.name}"
