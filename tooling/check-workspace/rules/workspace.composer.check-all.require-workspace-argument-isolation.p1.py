from helpers.manifests import WORKSPACE_CHECKS, all_steps
from helpers.paths import Finding


def check(workspace):
    for index, name, args in all_steps(workspace):
        if name == "@check:workspace" and index != 1:
            yield Finding(workspace / "composer.json", "Put '@check:workspace' first in extra.check-all.")
        if name.removeprefix("@") in WORKSPACE_CHECKS and args:
            yield Finding(workspace / "composer.json", f"Run {name} once without targets in extra.check-all.")
