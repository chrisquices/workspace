from helpers.documents import reference_lines
from helpers.paths import Finding


def check(shared):
    for path, line in reference_lines(shared, 2):
        if line != "":
            yield Finding(path, "Leave line 2 completely empty after the title. "
                          "Remove any spaces or tabs and start the body on line 3.", 2)
