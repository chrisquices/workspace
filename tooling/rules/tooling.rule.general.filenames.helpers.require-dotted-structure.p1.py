"""Require domain.rule-helper.name.extension without a priority."""

import re


def check(files):
    for name, parts in files.items():
        if parts[1:2] != ["rule-helper"]:
            continue
        if len(parts) != 4 or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", parts[2]):
            yield name, "Use domain.rule-helper.name.extension with a lowercase kebab-case name and no priority."
