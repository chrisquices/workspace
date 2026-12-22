from helpers.paths import Finding
from helpers.skills import DOCS, bullet, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in router.body(DOCS):
            if bullet(text) == "":
                yield Finding(router.path, "Fill in or remove this empty Required Docs bullet. "
                              "Use '- None' if this skill has no prerequisites.", number)
