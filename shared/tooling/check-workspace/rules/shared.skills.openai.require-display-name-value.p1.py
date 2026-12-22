from helpers.paths import Finding
from helpers.skills import interface_fields


def check(shared):
    for path, value in interface_fields(shared, 2, "display_name"):
        if value == "":
            yield Finding(path, "Give display_name a nonempty, single-line text value on line 2. "
                          "Use the skill's human-readable name and close any quotes on this line.", 2)
