from helpers.manifests import all_steps
from helpers.paths import Finding


def check(workspace):
    for index, name, args in all_steps(workspace):
        if name == "@check:workspace" and (index != 1 or args):
            yield Finding(workspace / "composer.json", "Put '@check:workspace' first in extra.check-all with no targets. "
                          "The workspace validator runs once without a project path.")
