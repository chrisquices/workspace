from helpers.paths import Finding, folders, has_folder


def check(workspace):
    for tool in folders(workspace / "tooling"):
        for section in ("config", "helpers", "rules", "scripts"):
            if not has_folder(tool, section):
                continue
            root = tool / section
            # The ESLint loader visits one additional directory per project namespace.
            parents = folders(root) if (tool.name, section) == ("check-eslint", "rules") else (root,)
            for parent in parents:
                for folder in folders(parent):
                    yield Finding(folder, f"Unsupported nesting below {parent.relative_to(workspace)}/. "
                                  "Keep files directly in that directory and update their references. "
                                  "Only ESLint rules support one project namespace below rules/.")
