from helpers.paths import Finding, entries, is_file, is_folder, tool_subfolders


def check(workspace):
    for folder in tool_subfolders(workspace):
        for item in entries(folder):
            if not is_file(item) and not is_folder(item):
                yield Finding(item, "Use a regular file or directory inside the tool. "
                              "Replace this link or special entry with the required content inside the tool itself.")
