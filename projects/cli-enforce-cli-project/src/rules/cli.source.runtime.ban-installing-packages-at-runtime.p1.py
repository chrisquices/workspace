# @description The CLI must not install packages at runtime.

import re

from helpers.scan_source_files_for_patterns import check_patterns


# Handle both shell commands and argument lists such as ["pip", "install"].
SEP = r"""(?:[ \t]+|["']\s*,\s*["'])"""
MANAGER = r"(?<![\w.-])(?:brew|pip(?:[23](?:\.\d+)?)?|pipx|npm|pnpm|yarn|bun|uv|cargo|conda|apt(?:-get)?|dnf|yum|gem|composer)"
PATTERNS = (
    re.compile(rf"{MANAGER}{SEP}(?:--?[\w=-]+{SEP})*install\b"),
    re.compile(rf"(?<![\w.-])(?:npm|pnpm|yarn|bun|uv|cargo){SEP}(?:add|i|ci)\b"),
)


def check(root):
    return check_patterns(root, PATTERNS, "Install dependencies at build time and bundle what the CLI needs.", runtime=True)
