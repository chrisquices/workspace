from helpers.manifests import TOOL_PREFIXES, WORKSPACE_CHECKS, scripts, tools
from helpers.paths import Finding


def check(workspace):
    available = tools(workspace)
    for name in scripts(workspace) or {}:
        prefix, separator, suffix = name.partition(":")
        if prefix == "check" and separator and name != "check:all" and name not in WORKSPACE_CHECKS:
            yield Finding(workspace / "composer.json", f"Use 'run:{suffix}' for tooling/run-{suffix}/. "
                          "The check: prefix is reserved for workspace-wide checks.")
        elif separator and (prefix in TOOL_PREFIXES or name in WORKSPACE_CHECKS) and name not in available:
            yield Finding(workspace / "composer.json", f"Command {name!r} has no matching tooling/{prefix}-{suffix}/ folder. "
                          "Restore the tool or remove the stale command and any references to it.")
