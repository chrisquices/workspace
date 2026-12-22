from helpers.paths import Finding, descendants, folders, has_folder, is_folder, kebab


def check(workspace):
    for skill in folders(workspace / "skills"):
        if not has_folder(skill, "references"):
            continue
        for entry in descendants(skill / "references"):
            name = entry.name if is_folder(entry) else entry.stem
            if not kebab(name):
                yield Finding(entry, "Use a lowercase kebab-case reference name, for example routing-guide.md. "
                              "Update the router and any links in other reference files after renaming.")
