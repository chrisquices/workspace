from helpers.documents import documentation_lines
from helpers.markdown import has_heading_one
from helpers.paths import Finding


def check(workspace):
    for path, lines in documentation_lines(workspace):
        if any(line.strip() for line in lines) and not has_heading_one(lines):
            yield Finding(path, "Start line 1 with '# ' followed by a nonempty document title. "
                          "Move any introductory text below the heading.", 1)
