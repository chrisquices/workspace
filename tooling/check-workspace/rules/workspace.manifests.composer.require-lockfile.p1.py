from helpers.paths import Finding, has_file


def check(shared):
    if not has_file(shared, "composer.lock"):
        yield Finding(shared / "composer.lock", "Restore the checked-in Composer lockfile. "
                      "Regenerate it from shared/composer.json only when dependency changes are intentional.")
