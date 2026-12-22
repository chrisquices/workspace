from helpers.fixes import create_tool_folder as fix
from helpers.paths import Finding, folders, has_folder


def check(shared):
    for tool in folders(shared / "tooling"):
        if not has_folder(tool, "config"):
            yield Finding(tool / "config", "Create a real config/ directory beside run.sh for this tool's config files. "
                          "If it has no contents, add config/.gitkeep so the directory survives a clone.")
