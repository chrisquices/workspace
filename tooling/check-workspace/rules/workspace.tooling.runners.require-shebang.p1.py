from helpers.paths import Finding, folders, has_file


def check(workspace):
    for tool in folders(workspace / "tooling"):
        if not has_file(tool, "run.sh"):
            continue
        runner = tool / "run.sh"
        with runner.open("rb") as source:
            first = source.readline()
        if not first.startswith(b"#!") or not first[2:].strip().startswith(b"/"):
            yield Finding(runner, "Start line 1 with an interpreter directive such as #!/usr/bin/env bash. "
                          "Remove any byte-order mark or whitespace before #!.", 1)
