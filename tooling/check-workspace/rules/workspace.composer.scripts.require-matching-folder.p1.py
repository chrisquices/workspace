from helpers.manifests import TOOL_PREFIXES, scripts, tools
from helpers.paths import Finding


def check(shared):
    available = tools(shared)
    for name in scripts(shared) or {}:
        prefix, separator, suffix = name.partition(":")
        if separator and prefix in TOOL_PREFIXES and name != "check:all" and name not in available:
            yield Finding(shared / "composer.json", f"Command {name!r} has no matching tooling/{prefix}-{suffix}/ folder. "
                          "Restore the tool or remove the stale command and any references to it.")
