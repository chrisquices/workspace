from helpers.manifests import all_steps
from helpers.paths import Finding


def check(shared):
    for index, name, args in all_steps(shared):
        if name == "@check:workspace" and args != ["@no_additional_args"]:
            yield Finding(shared / "composer.json", f"Use '@check:workspace @no_additional_args' at check:all step {index}. "
                          "The workspace validator accepts no project path.")
