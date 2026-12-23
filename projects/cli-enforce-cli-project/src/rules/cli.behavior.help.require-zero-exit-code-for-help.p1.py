# @description Running the CLI with --help must return exit code 0.

from helpers.invoke_trusted_cli import invoke, trusted_executable


def check(root, *, trusted_binary=None):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    result = invoke(binary, "--help")
    if result.returncode != 0:
        raise ValueError(f"--help returned exit code {result.returncode}. Expected 0.")
