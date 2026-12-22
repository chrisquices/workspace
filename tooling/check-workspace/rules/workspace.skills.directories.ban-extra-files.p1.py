from helpers.paths import Finding, entries, folders, is_file


def check(workspace):
    for skill in folders(workspace / "skills"):
        for item in entries(skill):
            if is_file(item) and item.name.casefold() != "skill.md":
                yield Finding(item, "SKILL.md is the only file allowed at the skill root. Move guidance to "
                              "references/ and keep optional interface metadata in agents/openai.yaml.")
