from helpers.paths import Finding
from helpers.skills import interface_fields


def check(shared):
    for path, value in interface_fields(shared, 2, "display_name"):
        if value is None:
            yield Finding(path, "Put 'display_name: ' on line 2 under interface:, followed by the skill's "
                          "user-facing name on the same line.", 2)
