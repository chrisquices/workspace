"""Start each policy with require- or ban- followed by the behavior."""

import re


def check(files):
    for name, parts in files.items():
        if len(parts) == 8 and parts[1] == "rule" and not re.fullmatch(r"(?:ban|require)-[a-z0-9]+(?:-[a-z0-9]+)*", parts[5]):
            yield name, "Start the policy with require- or ban- followed by a lowercase kebab-case description."
