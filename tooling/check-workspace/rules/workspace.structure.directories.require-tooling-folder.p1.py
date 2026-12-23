from helpers.paths import Finding, has_folder


def check(workspace):
    if not has_folder(workspace, "tooling"):
        yield Finding(workspace / "tooling", "Create a real tooling/ directory at the workspace root. "
                      "Restore the tool folders here so the Composer scripts resolve.")
