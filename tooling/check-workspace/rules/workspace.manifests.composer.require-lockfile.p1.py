from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, "composer.lock"):
        yield Finding(workspace / "composer.lock", "Restore the checked-in Composer lockfile. "
                      "Regenerate it from composer.json only when dependency changes are intentional.")
