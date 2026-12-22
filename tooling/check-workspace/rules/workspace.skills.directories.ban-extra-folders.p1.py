from helpers.paths import Finding, entries, folders


def check(workspace):
    for skill in folders(workspace / "skills"):
        for item in entries(skill):
            if item.name not in {"references", "agents"} and item.is_dir():
                yield Finding(item, "Only references/ and optional agents/ can sit beside SKILL.md. "
                              "Move guidance into references/ and update its links. Keep unrelated folders outside the skill.")
