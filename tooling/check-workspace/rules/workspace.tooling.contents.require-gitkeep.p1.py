from helpers.paths import Finding, entries, tool_subfolders


def check(workspace):
    for folder in tool_subfolders(workspace):
        if not entries(folder):
            yield Finding(folder / ".gitkeep", "Add an empty .gitkeep file here so Git preserves this empty "
                          "tooling directory when cloning the workspace.")
