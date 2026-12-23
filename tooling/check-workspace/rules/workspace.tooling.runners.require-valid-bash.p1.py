import subprocess

from helpers.paths import Finding, folders, has_file


def check(workspace):
    for tool in folders(workspace / "tooling"):
        if not has_file(tool, "run.sh"):
            continue
        runner = tool / "run.sh"
        result = subprocess.run(["bash", "--noprofile", "--norc", "-n", "run.sh"], cwd=tool,
                                capture_output=True, text=True, errors="replace")
        if result.returncode:
            detail = " ".join(result.stderr.splitlines())
            yield Finding(runner, f"Correct the shell syntax before running the command. bash -n reported {detail}")
