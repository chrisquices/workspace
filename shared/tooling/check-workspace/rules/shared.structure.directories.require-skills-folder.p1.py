from helpers.paths import Finding, has_folder


def check(shared):
    if not has_folder(shared, "skills"):
        yield Finding(shared / "skills", "Create a real skills/ directory directly in shared/. "
                      "Restore the skill directories here so each SKILL.md can route to its references.")
