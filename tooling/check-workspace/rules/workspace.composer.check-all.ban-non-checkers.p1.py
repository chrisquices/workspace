from helpers.manifests import all_steps
from helpers.paths import Finding


def check(shared):
    for index, name, _ in all_steps(shared):
        if not name.startswith("@check:"):
            yield Finding(shared / "composer.json", f"Replace step {index} of check:all with a registered @check:<name> alias "
                          "or remove that step. Publishing and other operations must have independent commands.")
