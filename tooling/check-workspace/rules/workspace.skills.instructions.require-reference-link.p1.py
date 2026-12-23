from helpers.markdown import links, reference_path, skill_targets
from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, bullet, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in router.body(INSTRUCTIONS):
            content = bullet(text)
            if not content:
                continue
            if not any(links(content)):
                yield Finding(router.path, "Route this item to a file in this skill's references/ folder with a Markdown "
                              "link such as [Instructions](references/instructions.md). "
                              "Move detailed steps into that file.", number)
                continue
            for target in skill_targets(content):
                if reference_path(target) is None:
                    yield Finding(router.path, f"The instruction link {target!r} leaves this skill's references/. "
                                  "Keep every linked resource there and use a relative path starting with references/.", number)
