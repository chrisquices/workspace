from helpers.manifests import manifest, scripts
from helpers.paths import Finding


def check(shared):
    if manifest(shared, "composer.json") is not None and scripts(shared) is None:
        yield Finding(shared / "composer.json", "Add a scripts object to Shared's Composer manifest. "
                      "Map each check:<name> and action:<name> command to its own tooling folder's run.sh.")
