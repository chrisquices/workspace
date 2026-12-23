"""Inspect explicit Markdown links without fetching URLs or following symlinks."""

from html import unescape
from pathlib import Path
import re
from urllib.parse import unquote

from helpers.paths import has_file, has_folder


LINK = re.compile(
    r'(?<![!\\])\[([^\]\n]+)\]\([ \t]*(?:<([^>]+)>|([^\s()]+))'
    r'(?:[ \t]+"[^"]*")?[ \t]*\)'
)


def has_heading_one(lines):
    return bool(lines and lines[0].startswith("# ") and lines[0][2:].strip())


def links(line):
    # Ignore demos in code spans but preserve links that use code as the label.
    spans = [m.span() for m in re.finditer(r"(`+).*?\1", line)]
    for match in LINK.finditer(line):
        if match[1].strip() and not any(start <= match.start() < end for start, end in spans):
            yield match[2] or match[3]


def skill_targets(line):
    """Include secondary links, images, reference definitions and explicit URLs in a skill."""
    yield from links(line)
    # Images and bare destinations are dependencies even when a valid routing link is present.
    remaining = LINK.sub("", line)
    definition = re.match(r"^ {0,3}\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))", remaining)
    if definition:
        yield definition[1] or definition[2]
        remaining = remaining[definition.end():]
    for match in re.finditer(
        r"""!\[[^\]]*\]\(\s*<?([^\s)>]+)|(?:href|src)\s*=\s*["']([^"']+)["']"""
        r"""|(?:[a-z][a-z0-9+.-]*://|(?<![\w/])(?:\.\./|//))[^\s<>"'`]+""",
        remaining, re.IGNORECASE,
    ):
        yield match[1] or match[2] or match[0]


def local_path(target):
    path = unquote(unescape(target).split("#", 1)[0].split("?", 1)[0])
    if not path or path.startswith("/") or "\\" in path or re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", path):
        return None
    return Path(path)


def reference_path(target):
    """Only a direct route below this SKILL.md's references/ can name a prerequisite."""
    path = local_path(target)
    if path and path.parts[:1] == ("references",) and len(path.parts) > 1 and ".." not in path.parts:
        return path
    return None


def reference_links(line):
    for target in links(line):
        path = reference_path(target)
        if path is not None:
            yield path


def target_exists(base, relative, *, file_only=False):
    if relative.is_absolute() or ".." in relative.parts:
        return False
    if not relative.name:
        return not file_only
    for part in relative.parts[:-1]:
        if not has_folder(base, part):
            return False
        base = base / part
    return has_file(base, relative.name) or (not file_only and has_folder(base, relative.name))


def file_exists(base, relative):
    return target_exists(base, relative, file_only=True)


def prose_lines(lines):
    """Skip fenced examples while preserving line numbers for diagnostics."""
    fence = None
    for number, line in enumerate(lines, 1):
        if fence:
            if re.fullmatch(r" {0,3}" + fence[0] + "{" + str(len(fence)) + r",}\s*", line):
                fence = None
            continue
        marker = re.match(r"^ {0,3}(`{3,}|~{3,})", line)
        if marker:
            fence = marker[1]
            continue
        yield number, line
