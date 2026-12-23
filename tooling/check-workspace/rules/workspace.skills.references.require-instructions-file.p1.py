from helpers.paths import Finding, folders, has_file, has_folder


def check(workspace):
    for skill in folders(workspace / "skills"):
        folder = skill / "references"
        if has_folder(skill, "references") and not has_file(folder, "instructions.md"):
            yield Finding(folder / "instructions.md", "Give this skill a regular references/instructions.md file. "
                          "Rename the sole guide if there is one, or use this file to introduce the other guides. "
                          "Update the first Instructions link in SKILL.md.")
