from helpers.manifests import all_steps, checkers, scripts
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace) or {}
    if not isinstance(registry.get("check:all"), list):
        return
    aliases = {command for _, command, _ in all_steps(workspace)}
    for name in checkers(workspace):
        if name in registry and "@" + name not in aliases:
            suffix = " @no_additional_args" if name == "check:workspace" else ""
            yield Finding(workspace / "composer.json", f"Add '@{name}{suffix}' to check:all so the aggregate includes {name}.")
