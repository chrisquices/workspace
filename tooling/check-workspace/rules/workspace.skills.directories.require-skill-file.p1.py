from helpers.paths import Finding, folders, has_file


def check(workspace):
    for skill in folders(workspace / "skills"):
        if not has_file(skill, "SKILL.md"):
            yield Finding(skill / "SKILL.md", "Create SKILL.md at the skill root with SKILL uppercase and .md lowercase. "
                          "If only the case differs, rename through a temporary filename so Git records it.")
