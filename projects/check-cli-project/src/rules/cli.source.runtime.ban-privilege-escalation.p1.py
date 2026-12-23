"""Reject commands and APIs that request administrator privileges at runtime."""

import re

from helpers.scan import check_runtime


PATTERNS = (
    re.compile(r"""(?:^[ \t]*|["'`]|[;|&(=][ \t]*)(?:/usr/(?:local/)?bin/)?(?:sudo|doas|pkexec)(?=[ \t"'])""", re.M),
    re.compile(r"\bwith\s+administrator\s+privileges\b", re.I),
    re.compile(r"\bAuthorizationExecuteWithPrivileges\s*\("),
)


def check(root):
    return check_runtime(root, PATTERNS, "Run with the caller's permissions and use user-writable paths.")
