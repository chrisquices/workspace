from helpers.fixes import beside_heading
from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, routers


fix = beside_heading(INSTRUCTIONS, before=True)


def check(workspace):
    for router in routers(workspace):
        heading = router.heading(INSTRUCTIONS)
        if heading and heading > 1 and router.line(heading - 1) != "":
            yield Finding(router.path, f"Leave one completely empty line immediately before ## Instructions on line {heading}. "
                          "Preserve every Required Docs item above it.", heading - 1)
