from helpers.paths import Finding, has_folder


def check(workspace):
    if not has_folder(workspace, "skills"):
        yield Finding(workspace / "skills", "Create a real skills/ directory at the workspace root. "
                      "Restore the skill directories here so each SKILL.md can route to its references.")
