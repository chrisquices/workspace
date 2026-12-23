from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, bullet, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in router.body(INSTRUCTIONS):
            if bullet(text) is None:
                yield Finding(router.path, "Use a top-level bullet beginning with '- ' under ## Instructions. "
                              "Put detailed instructions, examples and code in references/ and link to them here.", number)
