# @description The dist executable must not embed environment variables for the dynamic loader.

from helpers.read_macho_headers import slices


def check(root):
    for label, commands in slices(root):
        if any(command == "LC_DYLD_ENVIRONMENT" for command, _ in commands):
            raise ValueError(f"Remove LC_DYLD_ENVIRONMENT from {label}.")
    return "No embedded dynamic loader environment commands"
