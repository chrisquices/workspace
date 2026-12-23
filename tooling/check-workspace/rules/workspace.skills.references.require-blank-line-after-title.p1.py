from helpers.documents import reference_lines
from helpers.fixes import blank_at, edit_lines
from helpers.paths import Finding


def fix(path):
    def edit(lines):
        if lines and lines[0].startswith("# ") and lines[0][2:].strip():
            blank_at(lines, 1)

    return edit_lines(path, edit)


def check(workspace):
    for path, line in reference_lines(workspace, 2):
        if line != "":
            yield Finding(path, "Leave line 2 completely empty after the title. "
                          "Remove any spaces or tabs and start the body on line 3.", 2)
