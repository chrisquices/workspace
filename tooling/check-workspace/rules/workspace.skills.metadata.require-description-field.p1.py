from helpers.paths import Finding
from helpers.skills import routers


def check(workspace):
    for router in routers(workspace):
        if router.field(3, "description") is None:
            yield Finding(router.path, "Start line 3 with 'description: ' and describe when to use the skill. "
                          "Keep this field flush left and on its own line.", 3)
