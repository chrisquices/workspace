from helpers.links import link_index
from helpers.paths import Finding


def check(workspace):
    for path, document in link_index(workspace).items():
        if not path.is_relative_to(workspace / "docs"):
            continue
        for line in sorted(document["lines"]):
            yield Finding(path, "Keep docs/ self-contained. Replace the link, image or reference definition "
                          "with the explanation a reader needs here. Filenames and paths can appear as plain "
                          "text or inline code.", line)
