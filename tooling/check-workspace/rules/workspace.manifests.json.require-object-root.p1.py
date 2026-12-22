from helpers.manifests import manifests
from helpers.paths import Finding


def check(shared):
    for document in manifests(shared):
        if not document.error and not isinstance(document.data, dict):
            yield Finding(document.path, "Use a JSON object at the root of this manifest. Restore its named fields "
                          "so the package manager can read them.")
