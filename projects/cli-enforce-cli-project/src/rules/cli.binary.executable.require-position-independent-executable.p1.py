# @description Every architecture in the dist executable must support loading at randomized memory addresses.

from helpers.read_macho_headers import header_flags


MH_PIE = 0x200000


def check(root):
    for label, flags in header_flags(root):
        if not flags & MH_PIE:
            raise ValueError(f"{label} is missing MH_PIE. Link the executable with PIE enabled.")
    return "All architectures have PIE enabled"
