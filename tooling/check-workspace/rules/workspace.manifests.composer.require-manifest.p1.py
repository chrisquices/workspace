from helpers.paths import Finding, has_file


def check(shared):
    if not has_file(shared, "composer.json"):
        yield Finding(shared / "composer.json", "Restore Shared's Composer manifest with its PHP tools "
                      "and scripts registry.")
