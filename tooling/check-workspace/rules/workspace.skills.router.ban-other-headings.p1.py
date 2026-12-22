import re

from helpers.paths import Finding
from helpers.skills import DOCS, INSTRUCTIONS, is_heading, routers


def check(workspace):
    for router in routers(workspace):
        for number, text in enumerate(router.lines, 1):
            if text in (DOCS, INSTRUCTIONS):
                continue
            # A list item or block quote can itself contain a heading.
            content = re.sub(r"^(?:>[ \t]*|(?:[-*+]|[0-9]{1,9}[.)])[ \t]+)+", "", text.lstrip())
            if is_heading(content) or re.match(r"<h[1-6](?:[ \t>]|$)", content, re.IGNORECASE):
                yield Finding(router.path, f"Move {text[:80]!r} and its detailed guidance into references/. "
                              "Keep only ## Required Docs and ## Instructions in SKILL.md.", number)
