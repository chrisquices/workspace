import re

from helpers.paths import Finding
from helpers.tooling import sources


def check(workspace):
    seen = {}
    for path, facts in sources(workspace).items():
        parts = path.relative_to(workspace / "tooling").parts
        if len(parts) < 3 or parts[1] != "rules":
            continue
        # Workspace already rejects duplicate identifiers before it imports rule modules.
        if parts[0] == "check-workspace":
            continue
        match = re.fullmatch(r"(.+)\.p[0-9]+\.(?:php|js)", path.name)
        identifiers = [match[1]] if match else facts.get("fixers", {}).values()
        for identifier in identifiers:
            first = seen.setdefault((path.parent, identifier), path)
            if first != path:
                yield Finding(path, f"Rule {identifier!r} is already defined in {first.name} in this namespace. "
                              "Priority does not distinguish rules. Compare the implementations, preserve distinct "
                              "behavior and give each independent rule a unique identifier.")
