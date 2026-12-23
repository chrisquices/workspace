from helpers.paths import Finding, entries, folders, is_folder


def check(workspace):
    for skill in folders(workspace / "skills"):
        folder = skill / "agents"
        if folder in entries(skill) and not is_folder(folder):
            yield Finding(folder, "The optional agents/ entry must be a real directory. "
                          "Keep openai.yaml inside it or omit agents/ when the skill has no interface metadata.")
