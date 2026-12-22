from helpers.paths import Finding, folders, kebab


def check(workspace):
    for folder in folders(workspace / "skills"):
        if not kebab(folder.name):
            yield Finding(folder, "Rename this skill folder using lowercase words or digits separated by single hyphens, "
                          "such as resolve-pending-items. Keep its SKILL.md name and incoming links in sync.")
