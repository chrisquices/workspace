"""Reject embedded dynamic loader environment commands."""

from helpers.macho import slices


def check(root):
    for label, commands in slices(root):
        if any(command == "LC_DYLD_ENVIRONMENT" for command, _ in commands):
            raise ValueError(f"Remove LC_DYLD_ENVIRONMENT from {label}.")
    return "No embedded dynamic loader environment commands"
