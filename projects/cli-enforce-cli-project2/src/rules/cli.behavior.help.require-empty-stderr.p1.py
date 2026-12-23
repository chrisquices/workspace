"""Require completely empty stderr when displaying --help."""

from helpers.run import run


def check(root):
    result = run(root, "--help")
    if result.stderr:
        raise ValueError(f"--help wrote {len(result.stderr)} bytes to stderr. Keep stderr empty.")
    return "--help left stderr empty"
