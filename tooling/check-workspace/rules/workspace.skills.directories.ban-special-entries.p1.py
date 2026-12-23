from helpers.paths import Finding, entries, folders, is_file, is_folder


def check(workspace):
    for skill in folders(workspace / "skills"):
        for item in entries(skill):
            if not is_file(item) and not is_folder(item):
                yield Finding(item, "Replace this link or special entry with a real file or folder. "
                              "Keep SKILL.md, references/ and optional agents/ inside the skill itself.")
