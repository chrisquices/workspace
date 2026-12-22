from helpers.manifests import tool_command
from helpers.paths import Finding, folders


def check(shared):
    for folder in folders(shared / "tooling"):
        if tool_command(folder.name) is None:
            yield Finding(folder, "Name this folder check-<name> or action-<name>. Replace only the first hyphen "
                          "with a colon for its Composer command. The name check-all is reserved for the aggregate.")
