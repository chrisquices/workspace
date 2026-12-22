from helpers.paths import Finding, entries, folders, has_folder


def check(workspace):
    for skill in folders(workspace / "skills"):
        folder = skill / "references"
        if has_folder(skill, "references") and not entries(folder):
            yield Finding(folder, "This references/ folder is empty. Add instructions.md with the skill's "
                          "guidance and link to it first under Instructions in SKILL.md.")
