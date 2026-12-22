from helpers.documents import location, read_links, reference_documents
from helpers.markdown import local_path
from helpers.paths import Finding


def check(workspace):
    for root, path in reference_documents(workspace):
        links = read_links(path, skill=True)
        if isinstance(links, Finding):
            continue
        for number, link in links:
            if link.startswith("#"):
                continue
            target = local_path(link)
            if target is None or location(root, path, target) is None:
                yield Finding(path, f"The link {link!r} leaves this skill's references/ folder. "
                              "Include the needed guidance here or link to a file inside this folder "
                              "using a path relative to this document.", number)
