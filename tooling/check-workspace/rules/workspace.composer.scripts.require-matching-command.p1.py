from helpers.manifests import scripts, tools
from helpers.paths import Finding


def check(shared):
    registry = scripts(shared)
    if registry is None:
        return
    for name, tool in tools(shared).items():
        if name not in registry:
            yield Finding(shared / "composer.json", f"Register {name!r} in scripts with 'bash tooling/{tool.name}/run.sh'. "
                          "Preserve any arguments required by the runner.")
