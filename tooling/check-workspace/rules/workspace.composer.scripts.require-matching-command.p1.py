from helpers.manifests import scripts, tools
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace)
    if registry is None:
        return
    for name, tool in tools(workspace).items():
        if name not in registry:
            yield Finding(workspace / "composer.json", f"Register {name!r} in scripts with 'bash tooling/{tool.name}/run.sh'. "
                          "Preserve any arguments required by the runner.")
