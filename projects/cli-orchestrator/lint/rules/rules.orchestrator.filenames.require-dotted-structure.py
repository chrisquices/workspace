"""Keep rules flat and name each file scope.domain.subject.action.py."""

import re


SEGMENT = r"[a-z0-9]+(?:-[a-z0-9]+)*"
FILENAME = re.compile(rf"(?:cli\.{SEGMENT}|rules\.orchestrator)\.{SEGMENT}\.(?:ban|require)-{SEGMENT}\.py")


def check(files):
    invalid = [path.name for path in files if not FILENAME.fullmatch(path.name)]
    if invalid:
        raise ValueError(
            "Expected scope.domain.subject.action.py with a ban- or require- action. "
            f"Invalid names: {', '.join(invalid)}"
        )
