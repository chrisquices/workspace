from helpers.paths import Finding
from helpers.skills import DOCS, INSTRUCTIONS, routers


def check(workspace):
    for router in routers(workspace):
        for heading in (DOCS, INSTRUCTIONS):
            first = router.heading(heading)
            if first is None:
                continue
            for number, text in enumerate(router.lines[first:], first + 1):
                if text == heading:
                    yield Finding(router.path, f"Merge these list items under {heading} on line {first} "
                                  "and remove the repeated heading.", number)
