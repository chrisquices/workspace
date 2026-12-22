from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, routers


def check(shared):
    for router in routers(shared):
        heading = router.heading(INSTRUCTIONS)
        if heading and heading > 1 and router.line(heading - 1) != "":
            yield Finding(router.path, f"Leave one completely empty line immediately before ## Instructions on line {heading}. "
                          "Preserve every Required Docs item above it.", heading - 1)
