from helpers.paths import Finding, entries, is_folder


def check(shared):
    for entry in entries(shared / "tooling"):
        if not is_folder(entry):
            yield Finding(entry, "Only real tool directories belong directly under shared/tooling/. "
                          "Move this entry into its owning tool or outside this directory. Replace symlinks with folders.")
