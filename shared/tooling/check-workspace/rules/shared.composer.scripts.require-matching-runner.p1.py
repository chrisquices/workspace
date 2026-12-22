from helpers.manifests import runner_path, scripts, tools
from helpers.paths import Finding


def check(shared):
    registry = scripts(shared) or {}
    for name, tool in tools(shared).items():
        expected = tool.relative_to(shared) / "run.sh"
        if name in registry and runner_path(registry[name]) != expected:
            yield Finding(shared / "composer.json", f"Point {name!r} directly at its own runner with 'bash {expected}'. "
                          "Keep any required arguments after the runner path.")
