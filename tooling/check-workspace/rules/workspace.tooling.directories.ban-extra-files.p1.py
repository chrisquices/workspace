from helpers.paths import Finding, entries, folders, is_file


def check(workspace):
    for tool in folders(workspace / "tooling"):
        for entry in entries(tool):
            if is_file(entry) and entry.name != "run.sh":
                yield Finding(entry, "Only run.sh can be a file at the tool root, including hidden files. "
                              "Move configuration into config/, code into scripts/ or helpers/, and checks into rules/. "
                              "Keep any .gitkeep inside the empty folder it preserves.")
