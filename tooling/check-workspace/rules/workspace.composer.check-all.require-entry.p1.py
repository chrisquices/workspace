from helpers.manifests import scripts
from helpers.paths import Finding


def check(workspace):
    registry = scripts(workspace)
    if registry is not None and registry.get("check:all") != [
        "Composer\\Config::disableProcessTimeout",
        "python3 tooling/check-workspace/scripts/check-all.py",
    ]:
        yield Finding(workspace / "composer.json", "Use Composer's disableProcessTimeout followed by "
                      "'python3 tooling/check-workspace/scripts/check-all.py' in scripts.check:all. "
                      "List the checker aliases in extra.check-all.")
