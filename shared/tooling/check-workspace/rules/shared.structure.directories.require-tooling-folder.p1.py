from helpers.paths import Finding, has_folder


def check(shared):
    if not has_folder(shared, "tooling"):
        yield Finding(shared / "tooling", "Create a real tooling/ directory directly in shared/. "
                      "Restore the shared command folders here so the Composer scripts resolve.")
