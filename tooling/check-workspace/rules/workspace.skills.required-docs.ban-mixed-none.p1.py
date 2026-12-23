from helpers.paths import Finding
from helpers.skills import DOCS, bullet, routers


def check(workspace):
    for router in routers(workspace):
        items = [(n, bullet(text)) for n, text in router.body(DOCS) if bullet(text)]
        if len(items) > 1:
            for number, value in items:
                if value.casefold() == "none":
                    yield Finding(router.path, "Remove this '- None' entry while other Required Docs items exist. "
                                  "Use '- None' as the only item when no documents are required.", number)
