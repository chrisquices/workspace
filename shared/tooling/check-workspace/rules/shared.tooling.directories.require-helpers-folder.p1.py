from helpers.fixes import create_tool_folder as fix
from helpers.paths import Finding, folders, has_folder


def check(shared):
    for tool in folders(shared / "tooling"):
        if not has_folder(tool, "helpers"):
            yield Finding(tool / "helpers", "Create a real helpers/ directory beside run.sh for reusable support code. "
                          "If it has no contents, add helpers/.gitkeep so the directory survives a clone.")
