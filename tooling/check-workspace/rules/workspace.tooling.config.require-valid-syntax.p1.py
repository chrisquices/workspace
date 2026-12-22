from helpers.manifests import read_manifest
from helpers.paths import Finding
from helpers.tooling import sources


def check(workspace):
    for path, facts in sources(workspace).items():
        if path.parent.name != "config":
            continue
        if path.suffix == ".json":
            document = read_manifest(path)
            if document.error:
                yield document.error
        elif "error" in facts:
            yield Finding(path, f"Correct the configuration syntax. The parser reported {facts['error']}",
                          facts.get("line"))
