from helpers.fixes import make_executable as fix
from helpers.paths import Finding, folders, has_file


def check(workspace):
    for tool in folders(workspace / "tooling"):
        runner = tool / "run.sh"
        if has_file(tool, "run.sh") and not runner.stat().st_mode & 0o100:
            yield Finding(runner, "Set the owner execute bit with chmod u+x and preserve the executable mode in Git.")
