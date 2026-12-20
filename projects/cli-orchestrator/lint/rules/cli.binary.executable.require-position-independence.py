"""Require position-independent executables on every architecture."""

from helpers.macho import header_flags


MH_PIE = 0x200000


def check(root):
    for label, flags in header_flags(root):
        if not flags & MH_PIE:
            raise ValueError(f"{label} is missing MH_PIE. Link the executable with PIE enabled.")
    return "All architectures have PIE enabled"
