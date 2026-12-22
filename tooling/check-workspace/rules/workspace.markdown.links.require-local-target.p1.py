from helpers.documents import documentation_files, local_link_findings, reference_documents


def check(workspace):
    for path in documentation_files(workspace):
        yield from local_link_findings(workspace, path)
    for root, path in reference_documents(workspace):
        yield from local_link_findings(root, path, skill=True)
