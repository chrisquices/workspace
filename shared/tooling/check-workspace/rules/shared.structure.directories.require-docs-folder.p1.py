from helpers.paths import Finding, has_folder


def check(shared):
    if not has_folder(shared, "docs"):
        yield Finding(shared / "docs", "Create a real docs/ directory directly in shared/. "
                      "Keep the workspace documentation and local guidance here.")
