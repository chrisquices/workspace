from helpers.manifests import all_steps
from helpers.paths import Finding


def check(workspace):
    for index, name, args in all_steps(workspace):
        if name == "@check:workspace" and args != ["@no_additional_args"]:
            yield Finding(workspace / "composer.json", f"Use '@check:workspace @no_additional_args' at check:all step {index}. "
                          "The workspace validator accepts no project path.")
