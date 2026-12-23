from helpers.documents import local_link_findings, root_documents


def check(workspace):
    for path in root_documents(workspace):
        yield from local_link_findings(workspace, path)
