# @description URLs in source files must not contain passwords or tokens in the address or query string.

import re
from urllib.parse import unquote

from helpers.match_credential_literals import NAME, literal
from helpers.scan_source_files_for_patterns import check_content


URL = re.compile(r"""\b([a-zA-Z][\w+.-]*)://([^/\s?#"']+)([^\s#"'<>]*)""")
PARAMETER = re.compile(rf"[?&]{NAME}=([^&#\s]+)", re.IGNORECASE)


def find_offsets(source, path):
    for match in URL.finditer(source):
        scheme, authority, rest = match.groups()
        userinfo, _, _ = authority.rpartition("@")
        user, colon, password = userinfo.partition(":")
        # HTTP clients also accept tokens as the sole userinfo field.
        if not colon and scheme.lower() in {"http", "https", "git+https"}:
            password = user
        if literal(unquote(password)) or any(
            literal(unquote(param[1])) for param in PARAMETER.finditer(rest)
        ):
            yield match.start()


def check(root):
    return check_content(root, find_offsets, "Remove credentials from URLs and supply authentication separately.")
