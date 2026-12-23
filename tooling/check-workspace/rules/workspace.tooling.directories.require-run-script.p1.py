from helpers.paths import Finding, folders, has_file


def check(workspace):
    for tool in folders(workspace / "tooling"):
        if not has_file(tool, "run.sh"):
            yield Finding(tool / "run.sh", "Add an executable regular file named exactly run.sh at the tool root. "
                          "Keep any internal program under scripts/ and call it from this entry point.")
