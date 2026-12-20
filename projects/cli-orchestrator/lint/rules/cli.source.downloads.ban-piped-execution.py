"""Reject direct pipelines from curl or wget into a script interpreter."""

import re

from helpers.downloads import ARGS, CURL, WGET
from helpers.scan import check_patterns


INTERPRETER = r"(?:sh|bash|zsh|dash|ksh|fish|python(?:[23](?:\.\d+)?)?|ruby|perl|node|php|pwsh)"
PIPELINE = re.compile(
    rf"(?:{CURL}|{WGET}){ARGS}\|(?!\|)\s*"
    rf"(?:(?:sudo|env)\s+)*(?:(?:/[\w.-]+)+/)?{INTERPRETER}(?![\w.-])"
)


def check(root):
    return check_patterns(root, (PIPELINE,), "Download the script, verify its integrity, then run it separately.")
