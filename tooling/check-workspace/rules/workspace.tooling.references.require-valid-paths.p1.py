from helpers.markdown import target_exists
from helpers.paths import Finding
from helpers.tooling import references, sources


def check(workspace):
    for source, facts in sources(workspace).items():
        if "error" in facts and source.parent.name not in {"config", "scripts"}:
            yield Finding(source, f"Cannot inspect this file's references until its syntax is valid. "
                          f"The parser reported {facts['error']}", facts.get("line"))
    for source, line, name, target, allow_directory in references(workspace):
        if target is None or not target_exists(workspace, target, file_only=not allow_directory):
            detail = f"Expected {target}." if target is not None else "Check the path or package.json import mapping."
            yield Finding(source, f"Cannot resolve the internal reference {name!r}. {detail} "
                          "Correct the path, extension and capitalization or restore the referenced file.", line)
