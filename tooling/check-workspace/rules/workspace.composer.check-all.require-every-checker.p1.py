from helpers.manifests import all_steps, checkers, scripts
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace) or {}
    aliases = {command for _, command, _ in all_steps(workspace)}
    for name in checkers(workspace):
        if name in registry and "@" + name not in aliases:
            yield Finding(workspace / "composer.json", f"Include '@{name}' in extra.check-all so the aggregate runs {name}.")
