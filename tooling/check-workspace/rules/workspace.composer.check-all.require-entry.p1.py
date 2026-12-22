from helpers.manifests import scripts
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace)
    if registry is not None and "check:all" not in registry:
        yield Finding(workspace / "composer.json", "Add check:all to scripts as an ordered list of existing @check:<name> aliases. "
                      "Include each checker once and leave publishing separate.")
