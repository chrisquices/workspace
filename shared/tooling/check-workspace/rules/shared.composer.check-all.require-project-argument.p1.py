from helpers.manifests import all_steps, checkers
from helpers.paths import Finding


def check(shared):
    project_checks = {"@" + name for name in checkers(shared) if name != "check:workspace"}
    for index, name, args in all_steps(shared):
        if name in project_checks and args not in ([], ["@additional_args"]):
            yield Finding(shared / "composer.json", f"Use '{name}' by itself at check:all step {index}. "
                          "Composer forwards the caller's project directory. Remove extra arguments and suppression flags.")
