from helpers.paths import Finding, descendants, is_file


def check(workspace):
    for path in descendants(workspace / "docs"):
        if is_file(path) and path.suffix != ".md":
            yield Finding(path, "Only Markdown files with the lowercase .md extension belong in docs/. "
                          "Convert this document to Markdown or move it outside the docs tree. Update its links.")
