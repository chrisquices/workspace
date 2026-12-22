import re

from helpers.paths import Finding, entries, is_file


def check(workspace):
    for path in entries(workspace):
        if not is_file(path) or path.suffix.lower() != ".md":
            continue
        if not re.fullmatch(r"[A-Z0-9]+(?:-[A-Z0-9]+)*\.md", path.name):
            yield Finding(path, "Use uppercase words or digits separated by single hyphens for root Markdown "
                          "filenames. Keep the .md extension lowercase, as in AGENTS.md or TODO.md. "
                          "Update links to match the exact filename.")
