from helpers.markdown import file_exists, reference_links
from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in router.body(INSTRUCTIONS):
            for target in reference_links(text):
                if not file_exists(router.path.parent, target):
                    continue
                path = router.path.parent / target
                if not path.stat().st_size or (path.suffix == ".md" and not path.read_bytes().strip()):
                    yield Finding(router.path, f"The route to {str(target)!r} opens an empty file. "
                                  "Move the guidance into that file or link to the populated reference.", number)
