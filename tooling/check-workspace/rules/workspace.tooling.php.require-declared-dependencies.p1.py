from helpers.paths import Finding
from helpers.tooling import undeclared_packages


def check(workspace):
    sections = ("require", "require-dev")
    for path, line, package in undeclared_packages(workspace, "composer.json", sections, {".php"}):
        yield Finding(path, f"Tooling uses {package!r} directly. Declare it in the workspace composer.json "
                      "and update composer.lock, or remove the reference.", line)
