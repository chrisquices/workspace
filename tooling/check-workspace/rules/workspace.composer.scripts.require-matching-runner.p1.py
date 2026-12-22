from helpers.manifests import runner_path, scripts, tools
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace) or {}
    for name, tool in tools(workspace).items():
        expected = tool.relative_to(workspace) / "run.sh"
        if name in registry and runner_path(registry[name]) != expected:
            yield Finding(workspace / "composer.json", f"Point {name!r} directly at its own runner with 'bash {expected}'. "
                          "Keep any required arguments after the runner path.")
