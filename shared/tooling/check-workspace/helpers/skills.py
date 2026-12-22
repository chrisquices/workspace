"""Read SKILL.md once and keep the source line numbers for every section."""

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import re
from typing import Tuple

from helpers.paths import Finding, folders, has_file


DOCS = "## Required Docs"
INSTRUCTIONS = "## Instructions"


@dataclass(frozen=True)
class Router:
    path: Path
    lines: Tuple[str, ...]

    def line(self, number):
        return self.lines[number - 1] if 1 <= number <= len(self.lines) else None

    def heading(self, title):
        return next((n for n, text in enumerate(self.lines, 1) if text == title), None)

    def body(self, title):
        start = self.heading(title)
        if start is None:
            return
        for number, text in enumerate(self.lines[start:], start + 1):
            if is_heading(text):
                break
            if text.strip():
                yield number, text

    def field(self, number, key):
        """Distinguish a missing field (None) from one without an inline value ("")."""
        text = self.line(number)
        if text == key + ":":
            return ""
        if text is None or not text.startswith(key + ": "):
            return None
        value = text[len(key) + 2:].strip()
        if value.startswith(("'", '"')):
            quoted = re.fullmatch(r"""(['"])(.*)\1(?:[ \t]+#.*)?""", value)
            return quoted[2] if quoted and quoted[2].strip() else ""
        value = re.split(r"[ \t]+#", value, maxsplit=1)[0]
        if value.startswith(("#", "|", ">")) or value.lower() in {"~", "null", "[]", "{}"}:
            return ""
        return value


def is_heading(text):
    return re.match(r"^ {0,3}#{1,6}(?:[ \t]|$)", text) is not None


def bullet(text):
    match = re.match(r"^[-*+](?:[ \t]+(.*)|$)", text)
    if not match:
        return None
    return (match.group(1) or "").strip()


def skill_files(shared):
    for folder in folders(shared / "skills"):
        if has_file(folder, "SKILL.md"):
            yield folder / "SKILL.md"


@lru_cache(maxsize=None)
def read_router(path):
    try:
        return Router(path, tuple(path.read_text(encoding="utf-8").splitlines()))
    except (OSError, UnicodeError) as error:
        return Finding(path, f"Make SKILL.md readable as UTF-8 before checking its layout. {error}")


def routers(shared):
    for path in skill_files(shared):
        result = read_router(path)
        if isinstance(result, Router):
            yield result


def expect_line(number, expected, instruction):
    """Build one fixed-position check. An absent line differs from an empty one."""
    def check(shared):
        for router in routers(shared):
            actual = router.line(number)
            if actual != expected:
                found = "the end of the file" if actual is None else repr(actual[:80])
                yield Finding(router.path, f"{instruction} Found {found}.", number)
    return check
