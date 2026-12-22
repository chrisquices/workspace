from helpers.fixes import create_tool_folder as fix
from helpers.paths import Finding, folders, has_folder


def check(workspace):
    for tool in folders(workspace / "tooling"):
        if not has_folder(tool, "scripts"):
            yield Finding(tool / "scripts", "Create a real scripts/ directory beside run.sh for internal programs. "
                          "If it has no contents, add scripts/.gitkeep so the directory survives a clone.")
