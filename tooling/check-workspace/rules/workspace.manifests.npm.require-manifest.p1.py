from helpers.paths import Finding, has_file


def check(shared):
    if not has_file(shared, "package.json"):
        yield Finding(shared / "package.json", "Restore Shared's npm manifest so the ESLint packages and import aliases resolve.")
