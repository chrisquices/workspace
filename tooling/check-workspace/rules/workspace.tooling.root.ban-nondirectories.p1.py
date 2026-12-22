from helpers.paths import Finding, entries, is_folder


def check(workspace):
    for entry in entries(workspace / "tooling"):
        if not is_folder(entry):
            yield Finding(entry, "Only real tool directories belong directly under tooling/. "
                          "Move this entry into its owning tool or outside this directory. Replace symlinks with folders.")
