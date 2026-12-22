from helpers.markdown import file_exists, reference_links
from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in router.body(INSTRUCTIONS):
            for target in reference_links(text):
                if not file_exists(router.path.parent, target):
                    yield Finding(router.path, f"The route to {str(target)!r} has no matching regular file in this skill. "
                                  "Correct the link including its case, or restore the referenced document.", number)
