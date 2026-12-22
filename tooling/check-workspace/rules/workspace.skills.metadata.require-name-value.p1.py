from helpers.paths import Finding
from helpers.skills import routers


def check(workspace):
    for router in routers(workspace):
        if router.field(2, "name") == "":
            yield Finding(router.path, f"Set line 2 to 'name: {router.path.parent.name}'. "
                          "The name must have a nonempty value on that same line.", 2)
