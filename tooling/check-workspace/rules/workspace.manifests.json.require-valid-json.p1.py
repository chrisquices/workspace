from helpers.manifests import manifests


def check(shared):
    for document in manifests(shared):
        if document.error:
            yield document.error
