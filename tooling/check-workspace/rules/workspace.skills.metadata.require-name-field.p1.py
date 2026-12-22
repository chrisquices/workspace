from helpers.paths import Finding
from helpers.skills import routers


def check(workspace):
    for router in routers(workspace):
        if router.field(2, "name") is None:
            yield Finding(router.path, "Start line 2 with 'name: ' followed by the skill folder name. "
                          "Do not indent the field or put another key on this line.", 2)
