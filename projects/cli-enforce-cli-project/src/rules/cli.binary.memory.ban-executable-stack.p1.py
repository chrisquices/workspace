# @description The dist executable must not request permission to run code from the stack.

from helpers.read_macho_headers import header_flags


MH_ALLOW_STACK_EXECUTION = 0x20000


def check(root):
    for label, flags in header_flags(root):
        if flags & MH_ALLOW_STACK_EXECUTION:
            raise ValueError(f"{label} sets MH_ALLOW_STACK_EXECUTION. Remove -allow_stack_execute.")
    return "No architecture requests an executable stack"
