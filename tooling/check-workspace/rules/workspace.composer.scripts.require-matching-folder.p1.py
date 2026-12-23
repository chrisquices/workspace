from helpers.manifests import TOOL_PREFIXES, scripts, tools
from helpers.paths import Finding


def check(workspace):
    available = tools(workspace)
    for name in scripts(workspace) or {}:
        prefix, separator, suffix = name.partition(":")
        if prefix == "check" and separator and suffix not in {"all", "workspace"}:
            yield Finding(workspace / "composer.json", f"Use 'run:{suffix}' for tooling/run-{suffix}/. "
                          "Only check:all and check:workspace use the check: prefix.")
        elif separator and (prefix in TOOL_PREFIXES or name == "check:workspace") and name not in available:
            yield Finding(workspace / "composer.json", f"Command {name!r} has no matching tooling/{prefix}-{suffix}/ folder. "
                          "Restore the tool or remove the stale command and any references to it.")
