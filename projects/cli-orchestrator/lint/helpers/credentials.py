"""Recognize credential names and distinguish literal values from references."""

import re


NAME = r"(?:password|passwd|pwd|api[_-]?key|(?:auth|access|refresh|bearer)?[_-]?token|client[_-]?secret|secret[_-]?(?:access[_-]?)?key)"
REFERENCE = re.compile(
    r"\$(?:\w+|\{.*\}|\(.*\))|\{.*\}|<[^>]+>|%\w+%|%[sd]|\*+",
    re.DOTALL,
)


def literal(value):
    value = value.strip()
    return bool(value) and not REFERENCE.fullmatch(value)
