"""Reject option aliases in help and short spellings of the help flag."""

from helpers.command import flag_name
from helpers.run import executable, help_entries, invoke, option_flags


def check(root):
    binary = executable(root)
    for option in ("-h", "--h", "-help"):
        if invoke(binary, option).returncode != 2:
            raise ValueError(f"Reject {option} as an unknown option with exit code 2.")
    for entry in help_entries(binary, "Options"):
        if entry.startswith("-"):
            flags = list(option_flags([entry]))
            if len(flags) != 1:
                raise ValueError("Declare exactly one flag per option, without aliases.")
            flag_name(flags[0])
    return "Options lists one spelling per flag"
