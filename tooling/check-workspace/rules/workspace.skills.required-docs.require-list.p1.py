from helpers.paths import Finding
from helpers.skills import DOCS, is_heading, routers


def check(workspace):
    for router in routers(workspace):
        first = router.line(8) or ""
        if router.heading(DOCS) == 6 and (not first.strip() or is_heading(first)):
            yield Finding(router.path, "Start the Required Docs list on line 8. Add one bullet per prerequisite, "
                          "or write '- None' when there are no prerequisites.", 8)
