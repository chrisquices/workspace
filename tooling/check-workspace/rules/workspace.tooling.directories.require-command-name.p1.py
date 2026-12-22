from helpers.manifests import tool_command
from helpers.paths import Finding, folders


def check(workspace):
    for folder in folders(workspace / "tooling"):
        if tool_command(folder.name) is None:
            yield Finding(folder, "Name this folder check-<name> or action-<name>. Replace only the first hyphen "
                          "with a colon for its Composer command. The name check-all is reserved for the aggregate.")
