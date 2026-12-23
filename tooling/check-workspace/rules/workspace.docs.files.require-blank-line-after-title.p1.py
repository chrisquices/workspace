from helpers.documents import documentation_lines
from helpers.markdown import has_heading_one
from helpers.paths import Finding


def check(workspace):
    for path, lines in documentation_lines(workspace):
        if has_heading_one(lines) and (len(lines) < 2 or lines[1] != ""):
            yield Finding(path, "Leave line 2 completely empty after the document title. "
                          "Remove any spaces or tabs and start the body on line 3.", 2)
