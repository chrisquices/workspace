from helpers.manifests import all_steps, scripts
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace)
    for index, name, _ in all_steps(workspace):
        if name.startswith("@check:") and name[1:] not in registry:
            yield Finding(workspace / "composer.json", f"Step {index} of check:all references {name!r}, which is absent "
                          "from scripts. Correct the alias or register its checker first.")
