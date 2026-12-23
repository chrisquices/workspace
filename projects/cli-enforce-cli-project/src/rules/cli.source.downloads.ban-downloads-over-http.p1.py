# @description Download commands and calls must not use unencrypted HTTP URLs.

import re

from helpers.match_download_commands import ARGS, CURL, HTTP_CALL, WGET
from helpers.scan_source_files_for_patterns import check_patterns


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
