from helpers.manifests import all_steps
from helpers.paths import Finding


def check(workspace):
    seen = {}
    for index, name, _ in all_steps(workspace):
        if name in seen:
            yield Finding(workspace / "composer.json", f"Remove the duplicate {name!r} at check:all step {index}. "
                          f"It already runs at step {seen[name]}.")
        else:
            seen[name] = index
