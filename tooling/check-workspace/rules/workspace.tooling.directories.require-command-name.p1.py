from helpers.manifests import tool_command
from helpers.paths import Finding, folders


def check(workspace):
    for folder in folders(workspace / "tooling"):
        if tool_command(folder.name) is None:
            yield Finding(folder, "Use run-<name> for run:<name>, build-<name> for build:<name> or publish-<name> for publish:<name>. "
                          "Only check-workspace and check-cli-projects use the check- prefix.")
