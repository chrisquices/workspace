from helpers.paths import Finding
from helpers.tooling import undeclared_packages


def check(workspace):
    sections = ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies")
    for path, line, package in undeclared_packages(workspace, "package.json", sections, {".js", ".mjs", ".cjs"}):
        yield Finding(path, f"Tooling imports {package!r} directly. Declare it in the workspace package.json "
                      "and update package-lock.json, or remove the import.", line)
