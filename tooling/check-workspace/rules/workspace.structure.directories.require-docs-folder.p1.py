from helpers.paths import Finding, has_folder


def check(workspace):
    if not has_folder(workspace, "docs"):
        yield Finding(workspace / "docs", "Create a real docs/ directory at the workspace root. "
                      "Keep the workspace documentation and local guidance here.")
