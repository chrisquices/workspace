from helpers.paths import Finding, has_file


def check(workspace):
    if not has_file(workspace, "package-lock.json"):
        yield Finding(workspace / "package-lock.json", "Restore the checked-in npm lockfile used by npm ci. "
                      "Reconcile it with package.json without changing app dependencies.")
