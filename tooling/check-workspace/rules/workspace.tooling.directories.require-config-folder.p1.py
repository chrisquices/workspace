from helpers.fixes import create_tool_folder as fix
from helpers.paths import Finding, folders, has_folder


def check(workspace):
    for tool in folders(workspace / "tooling"):
        if not has_folder(tool, "config"):
            yield Finding(tool / "config", "Create a real config/ directory beside run.sh for this tool's config files. "
                          "If it has no contents, add config/.gitkeep so the directory survives a clone.")
