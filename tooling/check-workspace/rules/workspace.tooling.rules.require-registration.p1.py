from helpers.paths import Finding, descendants, folders
from helpers.tooling import reachable, sources


def check_tool(tool, active, files):
    rules = tool / "rules"
    configs = [facts for path, facts in files.items() if path in active and path.parent == tool / "config"]
    # Report a broken loader once instead of declaring every rule in it orphaned.
    if any("error" in config for config in configs):
        return
    if tool.name == "check-eslint" and rules not in active:
        yield Finding(rules, "The active ESLint configuration does not reference this rules directory. "
                      "Restore the loader path before checking individual rule registrations.")
        return
    prefixes = tuple(prefix + "." for config in configs for prefix in config.get("prefixes", ()))
    registered = {name for config in configs for name in config.get("registered", ())}
    enabled = {name for config in configs for name in config.get("enabled", ())}

    for path in descendants(rules):
        if path not in files:
            continue
        if tool.name == "check-phpstan" and path.suffix == ".php":
            if path not in active and not (path.parent == rules and path.name.startswith(prefixes)):
                yield Finding(path, "No active PHPStan ruleFiles() prefix or explicit include selects this rule. "
                              "Check its scope and register the intended prefix in the appropriate PHPStan config.")
        elif tool.name == "check-php-cs-fixer" and path.suffix == ".php":
            if path not in active:
                yield Finding(path, "Include this fixer file from the active PHP CS Fixer config before registering it.")
                continue
            for name, identifier in files[path].get("fixers", {}).items():
                if name not in registered:
                    yield Finding(path, f"Register {name} in registerCustomFixers() in the active PHP CS Fixer config.")
                elif identifier not in enabled:
                    yield Finding(path, f"Enable {identifier!r} in setRules() in the active PHP CS Fixer config.")
        elif tool.name == "check-eslint" and path.suffix == ".js" and len(path.relative_to(rules).parts) > 2:
            yield Finding(path, "ESLint discovers rules directly in rules/ or one project namespace below it. "
                          "Preserve the intended namespace when relocating this rule.")
        elif tool.name == "check-workspace" and path.suffix == ".py" and path.parent != rules:
            yield Finding(path, "The workspace loader discovers Python rules directly in check-workspace/rules/. "
                          "Move the implementation there and preserve its rule identifier.")


def check(workspace):
    active, files = reachable(workspace), sources(workspace)
    for tool in folders(workspace / "tooling"):
        yield from check_tool(tool, active, files)
