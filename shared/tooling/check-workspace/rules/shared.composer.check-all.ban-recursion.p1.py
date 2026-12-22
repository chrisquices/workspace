from helpers.manifests import all_steps
from helpers.paths import Finding


def check(shared):
    for index, name, _ in all_steps(shared):
        if name == "@check:all":
            yield Finding(shared / "composer.json", f"Remove @check:all at step {index} of check:all. "
                          "Refer only to individual checker commands so the aggregate cannot call itself.")
