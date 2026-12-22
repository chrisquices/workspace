from helpers.manifests import scripts
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace) or {}
    if "check:all" in registry and not isinstance(registry["check:all"], list):
        yield Finding(workspace / "composer.json", "Use a JSON array for check:all. Give each checker its own Composer alias "
                      "entry so its runner stays defined in one place.")
