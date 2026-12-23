# @description Code that downloads files must not disable TLS certificate verification.

import re

from helpers.match_download_commands import ARGS, CURL, HTTP_CALL, WGET
from helpers.scan_source_files_for_patterns import check_patterns


PATTERNS = (
    re.compile(rf"""{CURL}{ARGS}[ \t'"](?:--insecure|-[A-Za-z]*k[A-Za-z]*)(?=[\s'";|&]|$)"""),
    re.compile(rf"""{WGET}{ARGS}[ \t'"]--no-check-certificate\b"""),
    re.compile(rf"(?:{HTTP_CALL}|\bhttpx\.(?:Async)?Client\s*\()[^()]*?\bverify\s*=\s*False\b"),
    re.compile(r"\bssl\._create_unverified_context\s*\("),
    re.compile(r"\bCURLOPT_SSL_VERIFY(?:PEER|HOST)\s*,\s*(?:0L?|false)\b", re.I),
    re.compile(r"\brejectUnauthorized\s*:\s*false\b"),
)


def check(root):
    return check_patterns(root, PATTERNS, "Enable certificate verification and configure a trusted CA if needed.")
