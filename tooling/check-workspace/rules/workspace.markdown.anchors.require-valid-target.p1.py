from html import unescape
from urllib.parse import unquote

from helpers.documents import location, reference_documents, root_documents
from helpers.links import link_index
from helpers.markdown import local_path
from helpers.paths import Finding
from helpers.skills import skill_files


def sources(workspace):
    for path in root_documents(workspace):
        yield workspace, path
    for path in skill_files(workspace):
        yield path.parent, path
    yield from reference_documents(workspace)


def check(workspace):
    index = link_index(workspace)
    # docs/ already rejects every link. Only check destinations in the local index.
    for root, path in sources(workspace):
        for line, link in index.get(path, {}).get("links", ()):
            destination, _, fragment = unescape(link).partition("#")
            if not fragment:
                continue
            target = path
            if destination.partition("?")[0]:
                relative = local_path(link)
                resolved = location(root, path, relative) if relative else None
                if resolved is None:
                    continue
                target = root / resolved
            if target in index and unquote(fragment) not in index[target]["anchors"]:
                yield Finding(path, f"Anchor #{fragment} does not exist in {target.relative_to(workspace)}. "
                              "Update the link to match a heading or an explicit HTML anchor.", line)
