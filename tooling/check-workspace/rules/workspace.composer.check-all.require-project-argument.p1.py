from helpers.manifests import all_steps, checkers
from helpers.paths import Finding


def check(workspace):
    project_checks = {"@" + name for name in checkers(workspace) if name != "check:workspace"}
    for index, name, args in all_steps(workspace):
        targets = ["javascript"] if name == "@check:eslint" else ["laravel"]
        if name in {"@check:eslint", "@check:phpstan"}:
            targets.append("tooling")
        if name in project_checks and args != targets:
            yield Finding(workspace / "composer.json", f"Use '{name} {' '.join(targets)}' at extra.check-all step {index}. "
                          "The runner discovers project directories automatically.")
