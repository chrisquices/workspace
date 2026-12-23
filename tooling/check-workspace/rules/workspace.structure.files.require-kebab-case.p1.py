from helpers.paths import Finding, is_file, kebab, naming_entries


def valid_filename(relative):
    parts = relative.parts
    if parts[0] == "skills" and len(parts) == 3 and relative.name == "SKILL.md":
        return True
    # Dedicated extension rules already cover docs and skill references.
    if parts[0] == "docs" or (parts[0] == "skills" and len(parts) >= 4 and parts[2] == "references"):
        return kebab(relative.stem)
    if parts[0] == "tooling" and len(parts) >= 4:
        if relative.name == ".gitkeep":
            return True
        if parts[2] in ("config", "rules"):
            return all(kebab(part) for part in relative.name.split("."))
    stem = relative.stem.removeprefix(".") if len(parts) == 1 else relative.stem
    return kebab(stem) and (not relative.suffix or kebab(relative.suffix[1:]))


def check(workspace):
    for path in naming_entries(workspace):
        if not is_file(path) or (path.parent == workspace and path.suffix.lower() == ".md"):
            continue
        if not valid_filename(path.relative_to(workspace)):
            yield Finding(path, "Use lowercase words or digits separated by single hyphens, such as setup-guide.md. "
                          "For dotted tool rules and configurations, apply this to each component. "
                          "Update links, imports and commands that use the old filename.")
