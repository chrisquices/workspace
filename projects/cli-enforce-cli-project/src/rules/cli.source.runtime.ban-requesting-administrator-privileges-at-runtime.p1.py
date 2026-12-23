# @description The CLI must not request administrator privileges while it runs.

import re

from helpers.scan_source_files_for_patterns import check_patterns


PATTERNS = (
    re.compile(r"""(?:^[ \t]*|["'`]|[;|&(=][ \t]*)(?:/usr/(?:local/)?bin/)?(?:sudo|doas|pkexec)(?=[ \t"'])""", re.M),
    re.compile(r"\bwith\s+administrator\s+privileges\b", re.I),
    re.compile(r"\bAuthorizationExecuteWithPrivileges\s*\("),
)


def check(root):
    return check_patterns(root, PATTERNS, "Run with the caller's permissions and use user-writable paths.", runtime=True)
