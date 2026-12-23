from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, "TODO.md"):
        yield Finding(workspace / "TODO.md", "Restore the workspace task list as a regular TODO.md file "
                      "at the root. Recover existing items from version control before creating a new list.")
