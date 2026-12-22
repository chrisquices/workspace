from helpers.paths import Finding, descendants, is_folder, kebab


def check(shared):
    for path in descendants(shared / "docs"):
        if is_folder(path) and not kebab(path.name):
            yield Finding(path, "Rename the folder using lowercase words or digits separated by single hyphens, "
                          "such as setup-guides/. Update links to the folder and its contents.")
