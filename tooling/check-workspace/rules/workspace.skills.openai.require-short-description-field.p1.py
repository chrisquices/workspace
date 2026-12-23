from helpers.paths import Finding
from helpers.skills import interface_fields


def check(workspace):
    for path, value in interface_fields(workspace, 3, "short_description"):
        if value is None:
            yield Finding(path, "Put 'short_description: ' on line 3 under interface:, followed by a brief "
                          "description of the skill on the same line.", 3)
