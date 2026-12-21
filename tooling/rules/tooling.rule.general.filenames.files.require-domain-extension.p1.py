"""Match each rule or helper to its domain's language."""

EXTENSIONS = {"eslint": "js", "phpstan": "php", "tooling": "py", "workspace": "py"}


def check(files):
    for name, parts in files.items():
        domain = parts[0]
        if domain not in EXTENSIONS:
            yield name, f"Expected a domain from {', '.join(EXTENSIONS)}."
        elif parts[-1] != EXTENSIONS[domain]:
            yield name, f"Use .{EXTENSIONS[domain]} for the {domain} domain."
