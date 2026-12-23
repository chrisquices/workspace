from helpers.fixes import create_tool_folder as fix
from helpers.paths import Finding, folders, has_folder


def check(workspace):
    for tool in folders(workspace / "tooling"):
        if not has_folder(tool, "rules"):
            yield Finding(tool / "rules", "Create a real rules/ directory at the tool root. Place individual policy files here. "
                          "If it has no contents, add rules/.gitkeep so the directory survives a clone.")
