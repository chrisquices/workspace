from helpers.manifests import tool_command
from helpers.paths import Finding, folders


def check(workspace):
    for folder in folders(workspace / "tooling"):
        if tool_command(folder.name) is None:
            yield Finding(folder, "Use run-<name> for run:<name> or action-<name> for action:<name>. "
                          "Keep check-workspace for check:workspace. The aggregate check:all has no folder.")
