# @description Source files must not hardcode passwords, API keys or tokens in assignments or authorization headers.

import re

from helpers.match_credential_literals import NAME, literal
from helpers.scan_source_files_for_patterns import check_content


ASSIGNMENT = re.compile(
    rf"""\b(?:[\w-]+[_-])?{NAME}\b["']?[ \t]*(?::=|=|:)\s*["']([^"'\r\n]+)["']""",
    re.IGNORECASE,
)
DEFINE = re.compile(
    rf"""^[ \t]*#\s*define\s+(?:[\w-]+_)?{NAME}\s+["']([^"'\r\n]+)["']""",
    re.MULTILINE | re.IGNORECASE,
)
SHELL = re.compile(
    rf"""^[ \t]*(?:export[ \t]+)?(?:[\w-]+_)?{NAME}=([^\s"'$;#]+)""",
    re.MULTILINE | re.IGNORECASE,
)
AUTHORIZATION = re.compile(
    r"""\bAuthorization["']?\s*:\s*["']?(?:Basic|Bearer)\s+([^\s"'\r\n]+)""",
    re.IGNORECASE,
)


def find_offsets(source, path):
    patterns = [ASSIGNMENT, DEFINE, AUTHORIZATION]
    if path.suffix in {".sh", ".bash", ".zsh", ".env"} or path.name == ".env":
        patterns.append(SHELL)
    for pattern in patterns:
        for match in pattern.finditer(source):
            if literal(match[1]):
                yield match.start()


def check(root):
    return check_content(root, find_offsets, "Read credentials from a secret store or environment variable.")
