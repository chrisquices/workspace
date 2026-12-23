from helpers.manifests import manifests
from helpers.paths import Finding


def check(workspace):
    for document in manifests(workspace):
        for key in document.duplicates:
            yield Finding(document.path, f"The JSON key {key!r} appears twice in the same object. "
                          "Reconcile its values under one key so a parser cannot silently discard an earlier value.")
