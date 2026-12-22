from helpers.manifests import manifests
from helpers.paths import Finding


def check(shared):
    for document in manifests(shared):
        for key in document.duplicates:
            yield Finding(document.path, f"The JSON key {key!r} appears twice in the same object. "
                          "Reconcile its values under one key so a parser cannot silently discard an earlier value.")
