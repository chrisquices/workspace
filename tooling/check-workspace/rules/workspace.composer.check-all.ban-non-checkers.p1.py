from helpers.manifests import all_steps, is_checker
from helpers.paths import Finding


def check(workspace):
    for index, name, _ in all_steps(workspace):
        if name != "@check:all" and not (name.startswith("@") and is_checker(name[1:])):
            yield Finding(workspace / "composer.json", f"Replace step {index} of check:all with @check:workspace or a registered @run:<name> alias "
                          "or remove that step. Publishing and other operations must have independent commands.")
