# @description Source files must not hardcode a specific user’s home directory.

import re

from helpers.scan_source_files_for_patterns import check_patterns


def check(root):
    return check_patterns(
        root,
        [re.compile(r"/(?!Users/Shared(?:/|$|[^a-zA-Z0-9_.-]))(Users|home)/[a-zA-Z0-9_.-]+")],
        "Use a project-relative path or resolve the current user's home directory.",
    )
