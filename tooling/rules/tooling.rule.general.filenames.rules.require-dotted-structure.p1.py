"""Require domain.rule.scope.category.subject.policy.priority.extension."""

import re


SEGMENT = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def check(files):
    for name, parts in files.items():
        if parts[1:2] == ["rule-helper"]:
            continue
        if len(parts) != 8 or parts[1] != "rule" or not all(SEGMENT.fullmatch(part) for part in parts[2:5]):
            yield name, "Use domain.rule.scope.category.subject.policy.priority.extension with lowercase kebab-case segments."
