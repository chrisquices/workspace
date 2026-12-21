"""Keep each rule unique even when its priority changes."""

def check(files):
    seen = {}
    for name, parts in files.items():
        if len(parts) != 8 or parts[1] != "rule":
            continue
        identity = tuple(parts[:6])
        if identity in seen:
            yield name, f"Duplicate of {seen[identity]}. Keep a single priority for this rule."
        else:
            seen[identity] = name
