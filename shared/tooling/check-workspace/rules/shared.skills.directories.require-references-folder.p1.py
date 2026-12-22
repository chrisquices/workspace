from helpers.paths import Finding, folders, has_folder


def check(shared):
    for skill in folders(shared / "skills"):
        if not has_folder(skill, "references"):
            yield Finding(skill / "references", "Create a real references/ directory beside SKILL.md. "
                          "Move the detailed guidance there and link to it from the Instructions list.")
