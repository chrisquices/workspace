from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, routers


def check(shared):
    for router in routers(shared):
        heading = router.heading(INSTRUCTIONS)
        if heading and not any(router.body(INSTRUCTIONS)):
            yield Finding(router.path, "Add a routing bullet below ## Instructions, for example "
                          "'- Read and apply [Instructions](references/instructions.md) completely.'. "
                          "Use an existing document in this skill.", heading + 2)
