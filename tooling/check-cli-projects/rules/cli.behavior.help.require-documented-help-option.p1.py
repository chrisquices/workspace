"""Require the help flag in the Options section of --help."""

from helpers.run import executable, help_entries, option_flags


def check(root):
    entries = help_entries(executable(root), "Options")
    if "--help" not in option_flags(entries):
        raise ValueError("Document --help under Options.")
    return "Options lists --help"
