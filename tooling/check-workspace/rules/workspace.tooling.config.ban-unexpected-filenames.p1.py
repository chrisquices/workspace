from helpers.paths import Finding
from helpers.tooling import reachable, sources


def check(workspace):
    active = reachable(workspace)
    for path in sources(workspace):
        if path.parent.name == "config" and path not in active:
            yield Finding(path, "No static reference from a tool runner reaches this configuration filename. "
                          "Check the name and capitalization against run.sh, its scripts and included configs. "
                          "Preserve any settings that still belong in the active configuration.")
