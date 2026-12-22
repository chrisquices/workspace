from helpers.paths import Finding
from helpers.skills import DOCS, bullet, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in router.body(DOCS):
            if bullet(text) is None:
                yield Finding(router.path, "Use a top-level bullet beginning with '- ' under ## Required Docs. "
                              "List prerequisites here, using '- None' if there are none.", number)
