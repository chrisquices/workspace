from helpers.fixes import blank_at, edit_lines
from helpers.skills import expect_line


check = expect_line(
    5, "",
    "Leave line 5 empty after the closing metadata delimiter. Remove any spaces or tabs.",
)


def fix(path):
    def edit(lines):
        if len(lines) >= 4 and lines[0].rstrip("\r\n") == lines[3].rstrip("\r\n") == "---":
            blank_at(lines, 4)

    return edit_lines(path, edit)
