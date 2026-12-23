from helpers.manifests import manifests


def check(workspace):
    for document in manifests(workspace):
        if document.error:
            yield document.error
