from helpers.paths import Finding, descendants, is_file


def check(shared):
    for path in descendants(shared / "docs"):
        if is_file(path) and path.suffix != ".md":
            yield Finding(path, "Only Markdown files with the lowercase .md extension belong in shared/docs/. "
                          "Convert this document to Markdown or move it outside the docs tree. Update its links.")
