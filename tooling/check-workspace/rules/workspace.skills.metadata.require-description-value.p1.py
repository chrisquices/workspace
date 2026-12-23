from helpers.paths import Finding
from helpers.skills import routers


def check(workspace):
    for router in routers(workspace):
        if router.field(3, "description") == "":
            yield Finding(router.path, "Write a nonempty description of when to use this skill after 'description: ' "
                          "on line 3. Keep the entire value and any closing quote on that line.", 3)
