from helpers.paths import Finding, descendants, is_file, kebab


def check(workspace):
    for path in descendants(workspace / "docs"):
        if is_file(path) and not kebab(path.stem):
            yield Finding(path, "Rename the file using lowercase words or digits separated by single hyphens, "
                          "such as setup-guide.md. Update links to the new filename.")
