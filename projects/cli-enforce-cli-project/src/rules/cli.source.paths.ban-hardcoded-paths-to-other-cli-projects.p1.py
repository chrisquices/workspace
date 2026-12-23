# @description Source files must not hardcode paths to neighboring CLI projects.

import re

from helpers.scan_source_files_for_patterns import check_patterns


def check(root):
    return check_patterns(
        root,
        [re.compile(r"(([.][.]/)+|(~|\$HOME|\$\{HOME\})/Projects/)cli-[a-zA-Z0-9][a-zA-Z0-9_.-]*")],
        "Keep the build independent of neighboring CLI checkouts.",
    )
