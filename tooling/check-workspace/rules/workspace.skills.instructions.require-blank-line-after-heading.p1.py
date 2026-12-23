from helpers.fixes import beside_heading
from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, routers


fix = beside_heading(INSTRUCTIONS)


def check(workspace):
    for router in routers(workspace):
        heading = router.heading(INSTRUCTIONS)
        if heading and router.line(heading + 1) != "":
            yield Finding(router.path, f"Leave line {heading + 1} empty after ## Instructions. "
                          f"The first routing bullet belongs on line {heading + 2}.", heading + 1)
