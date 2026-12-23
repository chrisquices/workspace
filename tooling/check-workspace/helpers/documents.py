"""Local Markdown sources owned by the workspace, excluding installed dependencies."""

from functools import lru_cache
from pathlib import Path

from helpers.markdown import links, local_path, prose_lines, skill_targets, target_exists
from helpers.paths import Finding, descendants, folders, has_file, has_folder, is_file


def root_documents(workspace):
    for name in ("AGENTS.md", "README.md", "TODO.md"):
        if has_file(workspace, name):
            yield workspace / name


def documentation_files(workspace):
    if has_folder(workspace, "docs"):
        for path in descendants(workspace / "docs"):
            if is_file(path) and path.suffix == ".md":
                yield path


def documents(workspace):
    yield from root_documents(workspace)
    yield from documentation_files(workspace)
    for _, path in reference_documents(workspace):
        yield path


def reference_documents(workspace):
    for skill in folders(workspace / "skills"):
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


def documentation_lines(workspace):
    for path in documentation_files(workspace):
        lines = read_lines(path)
        if not isinstance(lines, Finding):
            yield path, lines


def reference_lines(workspace, number):
    """Return the requested line, distinguishing a missing line from a blank one."""
    for _, path in reference_documents(workspace):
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


def local_link_findings(root, path, *, skill=False):
    targets = read_links(path, skill=skill)
    if isinstance(targets, Finding):
        return
    for number, link in targets:
        target = local_path(link)
        if target is None:
            continue
        relative = location(root, path, target)
        if relative is not None and not target_exists(root, relative):
            yield Finding(path, f"The link to {str(target)!r} does not resolve from this document. "
                          "Correct the relative path and capitalization, or restore the missing file or folder.", number)
