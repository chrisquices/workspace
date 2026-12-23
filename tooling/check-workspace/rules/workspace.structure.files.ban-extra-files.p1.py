from helpers.manifests import FILES
from helpers.paths import Finding, entries, is_file, is_folder


def check(workspace):
    allowed = (".deptrac.cache", ".gitignore", "AGENTS.md", "README.md", "TODO.md", *FILES)
    for path in entries(workspace):
        if is_folder(path):
            continue
        if not is_file(path) or path.name not in allowed:
            yield Finding(path, f"Only {', '.join(allowed)} may be files at the workspace root. "
                          "Identify the owner of this entry and keep generated files outside the root.")
