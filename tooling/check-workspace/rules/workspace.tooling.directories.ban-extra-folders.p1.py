from helpers.paths import Finding, folders


def check(workspace):
    for tool in folders(workspace / "tooling"):
        for folder in folders(tool):
            if folder.name not in {"config", "helpers", "rules", "scripts"}:
                yield Finding(folder, "The only directories beside run.sh are config/, helpers/, rules/ and scripts/. "
                              "Move these contents under the matching directory, update paths and remove the extra directory.")
