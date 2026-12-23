from helpers.paths import Finding, entries, folders, has_file


def check(workspace):
    for skill in folders(workspace / "skills"):
        if not has_file(skill, "SKILL.md"):
            continue
        for item in entries(skill):
            if item.name.casefold() == "skill.md" and item.name != "SKILL.md":
                yield Finding(item, "This skill already has SKILL.md. Merge any unique routing instructions "
                              "into that file and remove this case variant so checkout also works on case-insensitive disks.")
