from helpers.paths import Finding
from helpers.skills import interface_fields


def check(workspace):
    for path, value in interface_fields(workspace, 3, "short_description"):
        if value == "":
            yield Finding(path, "Give short_description a nonempty, single-line text value on line 3. "
                          "Summarize what the skill does and close any quotes on this line.", 3)
