from helpers.paths import Finding, folders, has_folder


def check(workspace):
    for skill in folders(workspace / "skills"):
        if not has_folder(skill, "references"):
            yield Finding(skill / "references", "Create a real references/ directory beside SKILL.md. "
                          "Move the detailed guidance there and link to it from the Instructions list.")
