from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, "composer.json"):
        yield Finding(workspace / "composer.json", "Restore the workspace's Composer manifest with its PHP tools "
                      "and scripts registry.")
