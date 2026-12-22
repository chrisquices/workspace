from helpers.documents import local_link_findings, reference_documents


def check(workspace):
    for root, path in reference_documents(workspace):
        yield from local_link_findings(root, path, skill=True)
