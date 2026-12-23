from helpers.manifests import all_steps, is_checker, scripts
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace) or {}
    for index, name, _ in all_steps(workspace):
        if name.startswith("@") and is_checker(name[1:]) and name[1:] not in registry:
            yield Finding(workspace / "composer.json", f"Step {index} of check:all references {name!r}, which is absent "
                          "from scripts. Correct the alias or register its checker first.")
