from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, bullet, routers


def check(shared):
    for router in routers(shared):
        for number, text in router.body(INSTRUCTIONS):
            if bullet(text) == "":
                yield Finding(router.path, "Fill in or remove this empty Instructions bullet. "
                              "Put detailed steps in references/ and link to them here.", number)
