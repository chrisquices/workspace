from helpers.paths import Finding, entries, folders, is_file, is_folder


def check(workspace):
    for tool in folders(workspace / "tooling"):
        for entry in entries(tool):
            if not is_file(entry) and not is_folder(entry):
                yield Finding(entry, "Remove the link or special entry from the tool root. "
                              "Use real directories for config, helpers, rules and scripts and a regular file for run.sh.")
