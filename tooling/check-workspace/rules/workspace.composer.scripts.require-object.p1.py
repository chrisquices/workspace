from helpers.manifests import manifest, scripts
from helpers.paths import Finding


def check(workspace):
    if manifest(workspace, "composer.json") is not None and scripts(workspace) is None:
        yield Finding(workspace / "composer.json", "Add a scripts object to the workspace's Composer manifest. "
                      "Map check:workspace, run:<name> and action:<name> commands to their own tooling folders' run.sh files.")
