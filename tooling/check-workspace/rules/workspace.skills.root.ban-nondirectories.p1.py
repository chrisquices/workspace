from helpers.paths import Finding, entries, is_folder


def check(workspace):
    for entry in entries(workspace / "skills"):
        if not is_folder(entry):
            yield Finding(entry, "Only real skill directories belong directly under skills/. "
                          "Move this entry into its owning skill or outside this directory. Replace symlinks with folders.")
