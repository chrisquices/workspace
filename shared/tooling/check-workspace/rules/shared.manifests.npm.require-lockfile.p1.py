from helpers.paths import Finding, has_file


def check(shared):
    if not has_file(shared, "package-lock.json"):
        yield Finding(shared / "package-lock.json", "Restore the checked-in npm lockfile used by npm ci. "
                      "Reconcile it with shared/package.json without changing app dependencies.")
