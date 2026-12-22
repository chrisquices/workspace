from helpers.documents import reference_lines
from helpers.paths import Finding


def check(workspace):
    for path, line in reference_lines(workspace, 1):
        if not line or not line.startswith("# "):
            yield Finding(path, "Start line 1 with one # and a space for the level-one title. "
                          "Move any preamble or attribution below the title and its blank line.", 1)
