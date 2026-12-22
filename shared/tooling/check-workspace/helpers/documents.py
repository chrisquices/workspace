"""Local Markdown sources owned by Shared, excluding installed dependencies."""

from functools import lru_cache
from pathlib import Path

from helpers.markdown import links, prose_lines, skill_targets
from helpers.paths import Finding, descendants, folders, has_folder, is_file


def documents(shared):
    if has_folder(shared, "docs"):
        for path in descendants(shared / "docs"):
            if is_file(path) and path.suffix == ".md":
                yield shared, path
    yield from reference_documents(shared)


def reference_documents(shared):
    for skill in folders(shared / "skills"):
        if has_folder(skill, "references"):
            for path in descendants(skill / "references"):
                if is_file(path):
                    yield skill / "references", path


@lru_cache(maxsize=None)
def read_lines(path):
    try:
        return tuple(path.read_text(encoding="utf-8").splitlines())
    except (OSError, UnicodeError) as error:
        return Finding(path, f"Restore readable UTF-8 Markdown before checking headings and links. {error}")


def reference_lines(shared, number):
    """Return the requested line, distinguishing a missing line from a blank one."""
    for _, path in reference_documents(shared):
        lines = read_lines(path)
        if not isinstance(lines, Finding):
            yield path, lines[number - 1] if number <= len(lines) else None


@lru_cache(maxsize=None)
def read_links(path, *, skill):
    lines = read_lines(path)
    if isinstance(lines, Finding):
        return lines
    targets = skill_targets if skill else links
    return tuple((number, target) for number, line in prose_lines(lines) for target in targets(line))


def location(root, source, target):
    """Resolve a relative link without allowing any step to leave its document tree."""
    parts = list(source.parent.relative_to(root).parts)
    for part in target.parts:
        if part == "..":
            if not parts:
                return None
            parts.pop()
        else:
            parts.append(part)
    return Path(*parts)
