from helpers.paths import Finding, has_folder


def check(workspace):
    if not has_folder(workspace, "projects"):
        yield Finding(workspace / "projects", "Restore the projects/ directory at the workspace root. "
                      "Use the exact lowercase name and a real directory so project discovery can find it.")
