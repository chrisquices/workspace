from helpers.documents import documentation_lines
from helpers.paths import Finding


def check(workspace):
    for path, lines in documentation_lines(workspace):
        if not any(line.strip() for line in lines):
            yield Finding(path, "This document is empty. Restore its guidance or write the content "
                          "that readers following links to this file should find.")
