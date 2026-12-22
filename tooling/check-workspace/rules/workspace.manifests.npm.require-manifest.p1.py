from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, "package.json"):
        yield Finding(workspace / "package.json", "Restore the workspace's npm manifest so the ESLint packages and import aliases resolve.")
