from helpers.paths import Finding
from helpers.skills import DOCS, INSTRUCTIONS, routers


def check(workspace):
    for router in routers(workspace):
        if router.heading(INSTRUCTIONS) is None:
            last_item = max((n for n, _ in router.body(DOCS)), default=8)
            yield Finding(router.path, "Add the exact level-two heading ## Instructions after the Required Docs list "
                          "and one empty line. Place the reference links below this heading.", last_item + 2)
