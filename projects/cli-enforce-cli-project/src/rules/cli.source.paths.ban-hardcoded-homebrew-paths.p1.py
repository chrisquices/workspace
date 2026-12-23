# @description Source files must not hardcode Homebrew installation paths.

import re

from helpers.scan_source_files_for_patterns import check_patterns


def check(root):
    return check_patterns(
        root,
        [re.compile(r"/(opt/homebrew|usr/local/(Cellar|Homebrew|opt|Caskroom))(/|[^a-zA-Z0-9_.-]|$)")],
        "Discover the dependency through PATH, pkg-config or brew --prefix.",
    )
