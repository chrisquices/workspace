from helpers.paths import Finding, entries, is_folder


def check(shared):
    for entry in entries(shared / "skills"):
        if not is_folder(entry):
            yield Finding(entry, "Only real skill directories belong directly under shared/skills/. "
                          "Move this entry into its owning skill or outside this directory. Replace symlinks with folders.")
