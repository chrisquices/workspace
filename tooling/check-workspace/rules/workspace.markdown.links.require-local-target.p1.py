from helpers.documents import documents, location, read_links
from helpers.markdown import local_path, target_exists
from helpers.paths import Finding


def check(workspace):
    for root, path in documents(workspace):
        links = read_links(path, skill=root != workspace)
        if isinstance(links, Finding):
            continue
        for number, link in links:
            target = local_path(link)
            if target is None:
                continue
            relative = location(root, path, target)
            if relative is not None and not target_exists(root, relative):
                yield Finding(path, f"The link to {str(target)!r} does not resolve from this document. "
                              "Correct the relative path and capitalization, or restore the missing file or folder.", number)
