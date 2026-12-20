"""Reject package manager installation commands in runtime code."""

import re

from helpers.scan import check_runtime


# Handle both shell commands and argument lists such as ["pip", "install"].
SEP = r"""(?:[ \t]+|["']\s*,\s*["'])"""
MANAGER = r"(?<![\w.-])(?:brew|pip(?:[23](?:\.\d+)?)?|pipx|npm|pnpm|yarn|bun|uv|cargo|conda|apt(?:-get)?|dnf|yum|gem|composer)"
PATTERNS = (
    re.compile(rf"{MANAGER}{SEP}(?:--?[\w=-]+{SEP})*install\b"),
    re.compile(rf"(?<![\w.-])(?:npm|pnpm|yarn|bun|uv|cargo){SEP}(?:add|i|ci)\b"),
)


def check(root):
    return check_runtime(root, PATTERNS, "Install dependencies at build time and bundle what the CLI needs.")
