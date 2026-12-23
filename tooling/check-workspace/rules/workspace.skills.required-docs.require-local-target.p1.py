from helpers.markdown import file_exists, reference_path, skill_targets
from helpers.paths import Finding
from helpers.skills import DOCS, bullet, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in router.body(DOCS):
            item = bullet(text)
            if not item or item.casefold() == "none":
                continue
            for link in list(skill_targets(item)) or [item.strip("`")]:
                path = reference_path(link)
                if path is None or not file_exists(router.path.parent, path):
                    yield Finding(router.path, f"Required Docs must point to a file in this skill's references/. "
                                  f"Replace {link!r} with a local link such as [Setup](references/setup.md) "
                                  "and include that file here. Use '- None' for no prerequisites.", number)
