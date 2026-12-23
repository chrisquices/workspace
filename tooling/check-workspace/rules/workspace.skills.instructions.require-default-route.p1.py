from pathlib import Path

from helpers.markdown import links, reference_path
from helpers.paths import Finding
from helpers.skills import INSTRUCTIONS, routers


def check(workspace):
    for router in routers(workspace):
        first = next(router.body(INSTRUCTIONS), None)
        if first is None:
            continue
        number, text = first
        target = next(links(text), None)
        if target and reference_path(target) != Path("references/instructions.md"):
            yield Finding(router.path, f"The first Instructions link points to {target!r}. "
                          "Start with '- Read and apply [Instructions](references/instructions.md) completely.' "
                          "and put any additional routes below it.", number)
