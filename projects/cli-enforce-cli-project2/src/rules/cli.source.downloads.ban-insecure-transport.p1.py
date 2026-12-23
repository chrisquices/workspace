"""Reject literal HTTP URLs in download commands and calls."""

import re

from helpers.downloads import ARGS, CURL, HTTP_CALL, WGET
from helpers.scan import check_patterns


DOWNLOAD = r"\b(?:download|fetch|urlopen|urlretrieve|Request)\s*\("
PATTERNS = (
    re.compile(
        rf"""(?:{CURL}|{WGET}|\bgit\s+clone\b|\bpip3?\s+install\b|\bfile\s*\(\s*DOWNLOAD\b)"""
        rf"""{ARGS}[ \t'"=]http://""", re.I,
    ),
    re.compile(rf"""(?:{HTTP_CALL}|{DOWNLOAD})[^()]*?['"]http://""", re.I),
)


def check(root):
    return check_patterns(root, PATTERNS, "Use an HTTPS URL for downloads.")
