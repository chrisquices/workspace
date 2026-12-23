# @description Running --describe with only the executable in a temporary folder must produce the same output.

from helpers.check_standalone_cli_output import check_standalone_output


def check(root, *, trusted_binary=None):
    check_standalone_output(root, trusted_binary, "--describe")
